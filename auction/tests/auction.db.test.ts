// Integration tests against a real Postgres (TEST_DATABASE_URL). Skipped when unset.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import postgres from "postgres";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const url = process.env.TEST_DATABASE_URL;
process.env.DATABASE_URL = url;
process.env.ADMIN_PASSWORD ??= "test";

type Admin = typeof import("@/lib/admin");
type Participant = typeof import("@/lib/participant");
type State = typeof import("@/lib/state");

describe.skipIf(!url)("auction (database)", () => {
  let admin: Admin["runAdminAction"];
  let register: Participant["register"];
  let placeBid: Participant["placeBid"];
  let state: State;
  let raw: postgres.Sql;
  const tokens = new Map<number, string>(); // participant id → device token

  // Three in four people are in Mumbai, the rest in Pune.
  async function checkIn(i: number, location = i % 4 === 0 ? "Pune" : "Mumbai") {
    const { token } = await register(undefined, { name: `Person ${i}`, location });
    const me = await state.getMeState({ participant: token! });
    tokens.set(me.participant!.id, token!);
    return { token: token!, id: me.participant!.id };
  }

  async function leaders() {
    const rows = await raw<{ id: number; leader_id: number }[]>`select id, leader_id from teams order by id`;
    return rows.map((t) => ({ teamId: t.id, token: tokens.get(t.leader_id)! }));
  }

  const bid = (token: string, lotId: number, amount: number) => placeBid({ participant: token }, { lotId, amount });
  const bidError = (token: string, lotId: number, amount: number) =>
    bid(token, lotId, amount).then(
      () => null,
      (e: { message: string; status: number }) => e,
    );

  beforeAll(async () => {
    raw = postgres(url!, { onnotice: () => {} });
    await raw.unsafe("drop schema public cascade; create schema public;");
    await raw.unsafe(readFileSync(join(__dirname, "..", "db", "schema.sql"), "utf8"));
    ({ runAdminAction: admin } = await import("@/lib/admin"));
    ({ register, placeBid } = await import("@/lib/participant"));
    state = await import("@/lib/state");
  });

  afterAll(async () => {
    await raw.end();
    await (await import("@/lib/db")).db().end();
  });

  it("checks in 80 people concurrently and makes teams within each location, at its size", async () => {
    await Promise.all(Array.from({ length: 80 }, (_, i) => checkIn(i + 1)));
    // Until the teams are made, a phone can change its details, location included.
    const [[firstId, firstToken]] = tokens;
    expect(await register(firstToken, { name: "First", location: " pune " })).toEqual({ token: null });
    expect((await raw`select name, location from participants where id = ${firstId}`)[0]).toEqual({ name: "First", location: "pune" });
    await admin({ action: "teams.generate", sizes: { Mumbai: 8, Pune: 6 } });

    const people = await raw<{ id: number; location: string; team_id: number | null }[]>`select id, location, team_id from participants`;
    const teams = await raw<{ id: number; location: string; table_no: number; leader_id: number | null }[]>`
      select id, location, table_no, leader_id from teams order by location, table_no`;
    expect(people.every((p) => p.team_id !== null)).toBe(true);
    for (const [place, size] of [["Mumbai", 8], ["Pune", 6]] as const) {
      // "pune" and "Pune" are one location, named as most people typed it.
      const here = people.filter((p) => p.location.toLowerCase() === place.toLowerCase());
      const own = teams.filter((t) => t.location === place);
      expect(own).toHaveLength(Math.ceil(here.length / size));
      expect(own.map((t) => t.table_no)).toEqual(own.map((_, i) => i + 1)); // tables numbered per location
      const sizes = own.map((t) => here.filter((p) => p.team_id === t.id).length);
      expect(sizes.reduce((a, b) => a + b, 0)).toBe(here.length); // nobody from elsewhere
      expect(Math.max(...sizes)).toBeLessThanOrEqual(size);
      expect(Math.max(...sizes) - Math.min(...sizes)).toBeLessThanOrEqual(1);
      for (const t of own) expect(people.find((p) => p.id === t.leader_id)?.team_id).toBe(t.id);
    }
    expect(new Set(teams.map((t) => t.location))).toEqual(new Set(["Mumbai", "Pune"]));
    // The sizes are remembered for next time.
    expect((await state.getAdminOverview()).settings.teamSizes).toEqual({ Mumbai: 8, Pune: 6 });
  });

  it("hides teams until revealed, then shows a phone its own team", async () => {
    const [someone] = [...tokens.values()];
    const [{ n: teamCount }] = await raw<{ n: number }[]>`select count(*)::int as n from teams`;
    expect((await state.getMeState({ participant: someone })).team).toBeNull();
    expect((await state.getPublicState()).teams).toHaveLength(0);

    await admin({ action: "reveal.next" });
    expect((await state.getPublicState()).teams).toHaveLength(1);
    await admin({ action: "reveal.all" });
    const me = await state.getMeState({ participant: someone });
    expect(me.team?.members.some((m) => m.id === me.participant?.id)).toBe(true);
    expect(me.team?.location).toBe(me.participant?.location.trim().toLowerCase() === "mumbai" ? "Mumbai" : "Pune");
    const pub = await state.getPublicState();
    expect(pub.teams).toHaveLength(teamCount);
    expect(pub.stats.byLocation.map((l) => l.location)).toEqual(["Mumbai", "Pune"]);
  });

  it("reveals the teams location by location, in the organizers' order", async () => {
    await admin({ action: "settings.update", settings: { locations: ["Pune", "Mumbai"] } });
    await admin({ action: "teams.generate", sizes: { Mumbai: 8, Pune: 6 } });
    const teams = await raw<{ location: string; table_no: number; reveal_order: number }[]>`
      select location, table_no, reveal_order from teams order by reveal_order`;
    const pune = teams.filter((t) => t.location === "Pune").length;
    // Pune's teams first, by table, then Mumbai's.
    expect(teams.map((t) => t.location)).toEqual([...Array(pune).fill("Pune"), ...Array(teams.length - pune).fill("Mumbai")]);
    expect(teams.map((t) => t.table_no)).toEqual([...Array(pune).keys(), ...Array(teams.length - pune).keys()].map((i) => i + 1));
    expect(teams.map((t) => t.reveal_order)).toEqual(teams.map((_, i) => i + 1));

    // A whole location at a time.
    expect(await admin({ action: "reveal.location" })).toMatchObject({ revealCount: pune });
    const pub = await state.getPublicState();
    expect(pub.teams.map((t) => t.location)).toEqual(Array(pune).fill("Pune"));
    expect(pub.teamsByLocation).toEqual([
      { location: "Pune", teams: pune },
      { location: "Mumbai", teams: teams.length - pune },
    ]);
    // One team, then the rest of its location, then nothing is left.
    expect(await admin({ action: "reveal.next" })).toMatchObject({ revealCount: pune + 1 });
    expect(await admin({ action: "reveal.location" })).toMatchObject({ revealCount: teams.length });
    expect(await admin({ action: "reveal.location" })).toMatchObject({ revealCount: teams.length });
    expect((await state.getPublicState()).teams).toHaveLength(teams.length);
    await admin({ action: "settings.update", settings: { locations: [] } });
  });

  it("puts a late arrival in a smallest team at their location, or none if it has no teams", async () => {
    const late = await checkIn(81, "PUNE");
    const [row] = await raw<{ location: string; team_id: number | null }[]>`
      select t.location, p.team_id from participants p left join teams t on t.id = p.team_id where p.id = ${late.id}`;
    expect(row.location).toBe("Pune");
    const sizes = await raw<{ n: number }[]>`
      select count(p.id)::int as n from teams t left join participants p on p.team_id = t.id where t.location = 'Pune' group by t.id`;
    expect(Math.max(...sizes.map((s) => s.n)) - Math.min(...sizes.map((s) => s.n))).toBeLessThanOrEqual(1);

    const elsewhere = await checkIn(82, "Delhi");
    const [other] = await raw<{ team_id: number | null }[]>`select team_id from participants where id = ${elsewhere.id}`;
    expect(other.team_id).toBeNull(); // an organizer places them
    await admin({ action: "participant.delete", id: elsewhere.id });
  });

  it("lets a phone on a team change its name but not its location", async () => {
    const [[id, token]] = tokens;
    const [before] = await raw<{ location: string; v: number }[]>`
      select location, (select people_version from app_state) as v from participants where id = ${id}`;
    expect(await register(token, { name: "Renamed", location: "Delhi" })).toEqual({ token: null });
    const [after] = await raw<{ name: string; location: string; v: number }[]>`
      select name, location, (select people_version from app_state) as v from participants where id = ${id}`;
    expect(after).toEqual({ name: "Renamed", location: before.location, v: before.v + 1 });
  });

  it("asks for a location, and turns new phones away once check-in is closed (checked-in ones may still edit)", async () => {
    await expect(register(undefined, { name: "Nowhere", location: "  " })).rejects.toThrow("Please enter your location");
    await admin({ action: "checkin.set", open: false });
    await expect(register(undefined, { name: "Too late", location: "Mumbai" })).rejects.toMatchObject({ status: 403 });
    const [[, token]] = tokens;
    expect(await register(token, { name: "Renamed again", location: "Mumbai" })).toEqual({ token: null });
    await admin({ action: "checkin.set", open: true });
  });

  it("enforces the bidding rules", async () => {
    const { id: lotId } = (await admin({ action: "lot.create", title: "Unlimited WFH", startPrice: 100, step: 10, durationS: 60 })) as { id: number };
    expect(await bidError((await leaders())[0].token, lotId, 100)).toMatchObject({ message: "Bidding on this perk has closed" });
    await admin({ action: "lot.start", id: lotId });

    const [a, b] = await leaders();
    const [notLeader] = await raw<{ id: number }[]>`
      select p.id from participants p join teams t on t.id = p.team_id where p.id <> t.leader_id limit 1`;
    expect(await bidError(tokens.get(notLeader.id)!, lotId, 200)).toMatchObject({ status: 403 });

    expect(await bidError(a.token, lotId, 90)).toMatchObject({ message: expect.stringContaining("minimum bid is now 100") });
    await bid(a.token, lotId, 100);
    expect(await bidError(a.token, lotId, 150)).toMatchObject({ message: "You already have the top bid" });
    expect(await bidError(b.token, lotId, 105)).toMatchObject({ message: expect.stringContaining("now 110") });
    expect(await bidError(b.token, lotId, 5000)).toMatchObject({ message: expect.stringContaining("Not enough coins") });
    await bid(b.token, lotId, 110);
    // Team A bid moments ago: a second bid within 400 ms is rejected as a double tap.
    expect(await bidError(a.token, lotId, 120)).toMatchObject({ status: 429 });
  });

  it("serializes simultaneous bids: amounts strictly climb and no team outbids itself", async () => {
    await new Promise((r) => setTimeout(r, 450));
    const [{ id: lotId }] = await raw<{ id: number }[]>`select id from lots where status = 'live'`;
    const all = await leaders();
    // Every leader fires 5 bids at once, each trying to beat the current top by one step.
    await Promise.all(
      all.flatMap((l, i) =>
        Array.from({ length: 5 }, async (_, k) => {
          await new Promise((r) => setTimeout(r, k * 450 + (i % 3)));
          const s = await state.getPublicState();
          await bid(l.token, lotId, s.lot!.minNext).catch(() => {});
        }),
      ),
    );
    const bids = await raw<{ team_id: number; amount: number }[]>`
      select team_id, amount from bids where lot_id = ${lotId} and not voided order by id`;
    expect(bids.length).toBeGreaterThan(5);
    for (let i = 1; i < bids.length; i++) {
      expect(bids[i].amount).toBeGreaterThanOrEqual(bids[i - 1].amount + 10);
      expect(bids[i].team_id).not.toBe(bids[i - 1].team_id);
    }
  });

  it("extends the clock on a last-second bid (anti-snipe)", async () => {
    const [{ id: lotId }] = await raw<{ id: number }[]>`select id from lots where status = 'live'`;
    await raw`update lots set ends_at = clock_timestamp() + interval '3 seconds' where id = ${lotId}`;
    const s = await state.getPublicState();
    const bidder = (await leaders()).find((l) => l.teamId !== s.lot!.top!.teamId)!;
    await bid(bidder.token, lotId, s.lot!.minNext);
    const [{ left }] = await raw<{ left: number }[]>`
      select extract(epoch from ends_at - clock_timestamp()) as left from lots where id = ${lotId}`;
    expect(Number(left)).toBeGreaterThan(9);
  });

  it("pauses, resumes, adds time and undoes a bid", async () => {
    const [{ id }] = await raw<{ id: number }[]>`select id from lots where status = 'live'`;
    await admin({ action: "lot.pause", id });
    let s = await state.getPublicState();
    expect(s.lot!.status).toBe("paused");
    const top = s.lot!.top!;
    expect(await bidError((await leaders()).find((l) => l.teamId !== top.teamId)!.token, id, s.lot!.minNext)).toMatchObject({
      message: "Bidding on this perk has closed",
    });
    await admin({ action: "lot.addTime", id, seconds: 15 });
    await admin({ action: "lot.resume", id });
    await admin({ action: "lot.undo", id });
    s = await state.getPublicState();
    expect(s.lot!.status).toBe("live");
    expect(s.lot!.top!.amount).toBeLessThan(top.amount);
  });

  it("sells to the top bid when the timer runs out and charges the winner", async () => {
    const [{ id }] = await raw<{ id: number }[]>`select id from lots where status = 'live'`;
    const before = await state.getPublicState();
    const top = before.lot!.top!;
    await raw`update lots set ends_at = clock_timestamp() - interval '1 second' where id = ${id}`;
    const after = await state.getPublicState();
    expect(after.lot).toMatchObject({ id, status: "sold", winnerTeamId: top.teamId, price: top.amount });
    const winner = after.teams.find((t) => t.id === top.teamId)!;
    expect(winner.coinsLeft).toBe(winner.coins - top.amount);
    expect(winner.perks.map((p) => p.title)).toEqual(["Unlimited WFH"]);
  });

  it("runs only one perk at a time, hides mystery perks, and re-auctions", async () => {
    const one = (await admin({ action: "lot.create", title: "Leave early Friday", mystery: true })) as { id: number };
    const two = (await admin({ action: "lot.create", title: "Pick the team lunch" })) as { id: number };
    await admin({ action: "lot.start", id: one.id });
    await expect(admin({ action: "lot.start", id: two.id })).rejects.toMatchObject({ status: 409 });

    let s = await state.getPublicState();
    expect(s.lot).toMatchObject({ id: one.id, title: "Mystery perk" });
    await admin({ action: "lot.close", id: one.id });
    s = await state.getPublicState();
    expect(s.lot).toMatchObject({ id: one.id, status: "unsold", title: "Leave early Friday" });

    await admin({ action: "lot.reopen", id: one.id });
    s = await state.getPublicState();
    expect(s.lots.find((l) => l.id === one.id)?.status).toBe("queued");
  });

  it("enforces the max-perks rule", async () => {
    await admin({ action: "settings.update", settings: { maxPerksPerTeam: 1 } });
    const [{ winner }] = await raw<{ winner: number }[]>`select winner_team_id as winner from lots where status = 'sold'`;
    const [{ id }] = await raw<{ id: number }[]>`select id from lots where status = 'queued' order by sort_order limit 1`;
    await admin({ action: "lot.start", id });
    const team = (await leaders()).find((l) => l.teamId === winner)!;
    const minNext = (await state.getPublicState()).lot!.minNext;
    expect(await bidError(team.token, id, minNext)).toMatchObject({ message: expect.stringContaining("maximum number of perks") });
    await admin({ action: "lot.close", id });
    await admin({ action: "settings.update", settings: { maxPerksPerTeam: 0 } });
  });

  it("lets a phone with a paddle QR bid for that team", async () => {
    const [team] = await raw<{ id: number }[]>`select id from teams order by id limit 1`;
    const { paddlePath } = (await admin({ action: "team.paddle", teamId: team.id })) as { paddlePath: string };
    const token = paddlePath.split("/").pop()!;
    const me = await state.getMeState({ paddle: token });
    expect(me.participant).toBeNull();
    expect(me.bidTeam?.id).toBe(team.id);

    const { id } = (await admin({ action: "lot.create", title: "Paddle test", startPrice: 5 })) as { id: number };
    await admin({ action: "lot.start", id });
    await placeBid({ paddle: token }, { lotId: id, amount: 5 });
    expect((await state.getPublicState()).lot?.top).toEqual({ teamId: team.id, amount: 5 });
    await admin({ action: "lot.close", id });

    await admin({ action: "team.revokePaddles", teamId: team.id });
    expect((await state.getMeState({ paddle: token })).bidTeam).toBeNull();
  });

  it("resets the auction but keeps people and teams", async () => {
    const [{ n: teamsBefore }] = await raw<{ n: number }[]>`select count(*)::int as n from teams`;
    await admin({ action: "reset", scope: "auction" });
    const [counts] = await raw<{ bids: number; open: number; people: number; teams: number }[]>`
      select (select count(*) from bids)::int as bids,
             (select count(*) from lots where status <> 'queued')::int as open,
             (select count(*) from participants)::int as people,
             (select count(*) from teams)::int as teams`;
    expect(counts).toEqual({ bids: 0, open: 0, people: 81, teams: teamsBefore });
  });
});
