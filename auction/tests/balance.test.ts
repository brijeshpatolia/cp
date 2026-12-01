import { describe, expect, it } from "vitest";
import { makeTeams, pickLeader, pickSmallest, teamCountFor, teamSizesFor } from "@/lib/balance";
import { compareLocations, groupByLocation } from "@/lib/locations";
import { teamSizeFor, withDefaults } from "@/lib/settings";

// Deterministic PRNG so failures are reproducible.
function rng(seed: number) {
  return () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
}

const spread = (ns: number[]) => Math.max(...ns) - Math.min(...ns);

describe("making teams", () => {
  it("never goes over the team size, and team sizes differ by at most one", () => {
    const random = rng(7);
    for (let trial = 0; trial < 500; trial++) {
      const n = 1 + Math.floor(random() * 120);
      const size = 2 + Math.floor(random() * 15);
      const people = Array.from({ length: n }, (_, id) => id);
      const teams = makeTeams(people, size, random);
      const sizes = teams.map((t) => t.length);
      expect(teams).toHaveLength(Math.ceil(n / size));
      expect(Math.max(...sizes)).toBeLessThanOrEqual(size);
      expect(spread(sizes)).toBeLessThanOrEqual(1);
      expect(teams.flat().sort((a, b) => a - b)).toEqual(people); // everyone exactly once
      expect([...sizes].sort((a, b) => b - a)).toEqual(teamSizesFor(n, size)); // what the admin page previews
    }
  });

  it("previews team sizes", () => {
    expect(teamSizesFor(23, 5)).toEqual([5, 5, 5, 4, 4]);
    expect(teamSizesFor(80, 8)).toEqual(Array(10).fill(8));
    expect(teamSizesFor(3, 8)).toEqual([3]);
    expect(teamCountFor(0, 8)).toBe(0);
    expect(makeTeams([], 8)).toEqual([]);
  });

  it("shuffles who ends up together", () => {
    const people = Array.from({ length: 40 }, (_, id) => id);
    const first = makeTeams(people, 8, rng(1));
    const second = makeTeams(people, 8, rng(2));
    expect(first).not.toEqual(second);
  });

  it("seats a late arrival at one of the smallest tables", () => {
    const random = rng(3);
    for (let i = 0; i < 100; i++) expect([1, 3]).toContain(pickSmallest([8, 7, 8, 7], random));
  });

  it("picks a leader from the team, or none for an empty team", () => {
    const members = [{ id: 1 }, { id: 2 }, { id: 3 }];
    const random = rng(4);
    for (let i = 0; i < 50; i++) expect(members).toContain(pickLeader(members, random));
    expect(pickLeader([])).toBeNull();
  });
});

describe("locations", () => {
  const p = (location: string) => ({ location });

  it("groups locations ignoring case and spacing, named as most people typed them", () => {
    const groups = groupByLocation([p("pune"), p("Pune"), p(" Pune "), p("Mumbai"), p("mumbai  "), p("")]);
    expect(groups.map((g) => [g.location, g.people.length])).toEqual([
      ["Mumbai", 2],
      ["Pune", 3],
      ["", 1], // no location: last
    ]);
  });

  it("puts the organizers' locations first, in their order and spelling", () => {
    const groups = groupByLocation([p("delhi"), p("pune"), p("mumbai")], ["Pune", "Mumbai"]);
    expect(groups.map((g) => g.location)).toEqual(["Pune", "Mumbai", "delhi"]);
    expect(["Zurich", "", "Mumbai", "Abu Dhabi"].sort(compareLocations(["Mumbai"]))).toEqual(["Mumbai", "Abu Dhabi", "Zurich", ""]);
  });

  it("uses each location's own team size, else the default", () => {
    const settings = { teamSize: 8, teamSizes: { Pune: 5 } };
    expect(teamSizeFor(settings, "pune")).toBe(5);
    expect(teamSizeFor(settings, "Mumbai")).toBe(8);
  });
});

describe("settings", () => {
  it("drops settings that no longer exist and renames the old default event", () => {
    const s = withDefaults({ eventName: "Diwali Perks Auction", teamCount: 10, leaderRule: "senior", departments: ["Ops"], startingCoins: 500 });
    expect(s.eventName).toBe("Christmas Perks Auction");
    expect(s.startingCoins).toBe(500);
    expect(s).not.toHaveProperty("teamCount");
    expect(s).not.toHaveProperty("departments");
    expect(withDefaults({ eventName: "Office Party" }).eventName).toBe("Office Party");
  });
});
