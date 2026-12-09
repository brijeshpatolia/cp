# Office Auction: Plan

A phone-first web app for an office event of up to 160 people, across one or more
locations. Everyone checks in by scanning a QR code, the app shuffles each location's
people into teams of the size set for that location, each team gets the same number of coins, and teams bid live for perks ("Unlimited work from home",
…) from their leader's phone while the big screen shows the action.

**Status:** built, with a Christmas theme (string lights, trees, snowflakes, falling snow,
fireworks, Christmas team names). An earlier edition was dressed for Diwali and asked for
department and position at check-in. See [README.md](README.md) for running the event and deploying.
Decisions so far and the remaining open questions are at the end.

---

## 1. The event, start to finish

| Phase | Big screen (`/board`) | Everyone's phone | Organizers (`/admin`) |
|---|---|---|---|
| 0. Setup (before the day) | | | Add perks, set coins per team, default team size, list of locations |
| 1. Check-in | Large QR code, live count ("73 checked in") and count per location, names appearing as they join | Scan QR → name, location → "You're in! Teams soon" | Watch the list, fix typos, add people who have no phone |
| 2. Teams | Location by location (or one team at a time, or all at once): name, colour, location, table, members, 👑 leader | "You're on **Jingle Bells**: Table 4 · Mumbai, leader Priya" | Set each location's team size → make teams → reshuffle/edit → reveal |
| 3. Auction | Current perk, top bid and team, countdown, recent bids, every team's coins left | Leader: bidding paddle. Everyone else: what's on the block and the team's coins | Start lot, pause, +15 s, undo bid, close, next |
| 4. Results | Who won what, coins left, overall winner | Team's winnings | Export CSV, reset |

## 2. Screens

### Check-in (`/join`, opened from the QR code)
- Fields: **name** and **location** (a dropdown of the organizers' locations, or free
  text when they set none; "pune" and "Pune " count as one place).
- The phone remembers the person through a secure cookie, so a refresh or a
  second scan doesn't create a duplicate. People can fix their name any time,
  and their location until they're on a team.
- People who arrive after teams are made join one of the smallest teams at their
  location, and their phone shows that team straight away. If their location has no
  teams, an organizer places them.

### Phone after the teams are announced
- Team card: team name and colour, table number and location, members, leader marked.
- During the auction: the perk on the block, the top bid and who holds it, the
  team's coins left, and the perks won so far ("Watch the big screen!").

### Leader's phone = the team's bidding paddle
- Same as above, plus big bid buttons: **+1 step**, **+2 steps**, **+5 steps**,
  and a custom amount.
- Clear status: **You're winning** (green), **Outbid!** (red, phone vibrates),
  **Not enough coins**.
- The screen stays awake while bidding (Wake Lock API).
- If the leader's phone dies, the admin shows a **paddle QR** for that team, and
  any phone that scans it becomes the team's paddle. The admin can also switch the leader.

### Big screen (`/board`)
Full screen, 16:9, readable from the back of the room. The admin picks which scene is showing:
1. **Check-in:** QR code, URL, live counter, recent names, count per location.
2. **Team reveal:** one team at a time (admin taps Next) with a short animation, then a grid of all teams.
3. **Live lot:** perk title, emoji and description; the top bid in large type in the
   leading team's colour; countdown ring with "Going once… going twice…" in the
   final seconds; recent bids; a coin bar for every team; **SOLD!** with confetti
   and a gavel sound.
4. **Leaderboard / results:** perks per team, coins left.
5. **Message:** any text the admin types ("Break, back in 10").

### Admin (`/admin`, password)
- **Dashboard:** phase controls, counts by location, board scene picker.
- **People:** search, edit, delete, add manually, move to another team, make leader.
- **Teams:** make teams (a team size per location, with a preview of the teams it makes),
  reshuffle, rename, change colour or table, adjust coins (bonus or penalty for
  fun challenges), lock, announce.
- **Perks (lots):** add, edit, reorder: title, emoji/image, description, starting bid, step, timer.
- **Auction console:** start lot, pause/resume, +15 s, undo last bid, close now,
  re-run an unsold lot, live bid log.
- **Export:** CSV of people, teams and results. **Reset** for rehearsals and after the event.

## 3. Teams per location

Goal: people sit with others in the same place, at tables of the size the organizers
choose for that place, and nobody can predict who ends up together.

1. People are grouped by location, ignoring case and extra spaces. Each group is named as
   the organizers spell it in their list, or else as most of its people typed it.
2. For each location, the organizers set a team size: the most people per team there
   (default from Settings, then whatever was used last time). 44 people at size 8 make
   6 teams of 7–8; 24 at size 6 make 4 teams of 6. The Teams tab previews this.
3. Everyone in a location is shuffled and dealt round the teams, so sizes there differ by
   at most one and never exceed the size asked for.

Teams never mix locations, and table numbers restart at 1 in each location. The admin can
reshuffle, or move people by hand.

**Leader:** a random member of each team. It can be re-rolled per team or set by hand.

**Team names:** assigned from a Christmas list (Jingle Bells, Snowflakes, Reindeer Rangers,
Elf Squad, Candy Canes, Gingerbread Gang, …, 24 in all, then numbered), each with a
colour. All of them are editable.

## 4. Auction rules (defaults; all adjustable)

- Every team starts with the same coins (default 1,000). The admin can give
  bonuses or penalties.
- One perk at a time. The opening bid must be at least the starting price; each
  later bid must be at least the top bid plus the step.
- Only the team's paddle (the leader's phone) can bid. A team can't outbid itself
  and can't bid more than the coins it has left.
- Timer per lot (default 45 s). **Anti-snipe:** a bid in the last 10 s resets the
  clock to 10 s, so a last-second bid can't steal a lot.
- When the timer reaches zero the lot goes to the top bid (or stays unsold if
  there were no bids), and the price comes off that team's coins. The admin can
  pause, add time, undo a mistaken bid, close early or re-run a lot.
- Optional twists for the organizers to choose from: a mystery lot (perk hidden
  until sold), a maximum number of perks per team, bonus coins for
  mini-challenges, power-up cards.

## 5. Architecture (built for Vercel)

```
 phones / big screen / admin ──HTTPS──▶ Next.js on Vercel (pages + API routes)
                                                  │
                                                  ▼
                                    Supabase Postgres (free plan)
                                    tables + one place_bid() function
```

- **Next.js (App Router, TypeScript) on Vercel** serves every page and the API.
- **Supabase Postgres** holds participants, teams, lots, bids and settings. Its
  table editor also works as an emergency admin tool on the day.
- **Every bid goes through one Postgres function** (`place_bid`). In a single
  transaction it locks the lot row, checks every rule, records the bid and
  extends the timer. If two leaders tap at the same instant, the bids are
  processed one after the other and the second one gets "Outbid: the minimum is
  now X". No team can overspend and no bid is lost.
- **Time** comes only from the database clock. Every refresh carries the server
  time, and each screen corrects for its own clock drift, so all countdowns show
  the same value.
- **Single statements on the busy paths.** Supabase's pooler, in transaction mode (port
  6543), stops answering a connection that sends a query before the previous one has
  answered ([supavisor#1239](https://github.com/supabase/supavisor/issues/1239)), so the
  app never pipelines (`max_pipeline: 0`). It then copes with single statements, even
  many at once, but in production it lost or mixed up replies when 3 to 5 check-ins,
  each a transaction, ran together. So a check-in is one database function call
  (`check_in`), like a bid (`place_bid`).
- **Transactions on a connection of their own.** Admin actions and late check-ins run on
  a session-mode connection (port 5432), opened for the transaction and closed right
  after. A pool of them used up the project's ~15 session slots once: Vercel pauses idle
  functions with their connections still open. If the slots are full anyway, the
  transaction falls back to transaction mode, which copes with one at a time.
- **A connection per request.** Each request opens a connection on its first query and
  closes it before answering. A pool per server instance used up the pooler's 200
  client connections (`EMAXCONN`) during a check-in rush on the live site: Vercel ran
  dozens of instances, and froze idle ones with their connections still open. Opening
  one costs ~12 ms with Nagle's algorithm off (postgres.js leaves it on, which cost
  ~40 ms more per connection).
- **No request waits on the database for long.** After 10 s (30 s for admin actions)
  a request gets a "busy, try again" answer instead of hanging until Vercel's 5-minute
  limit, and its database connection is dropped.

### How screens stay live (and why not websockets)

Vercel Functions can't keep websocket connections open, so live updates need
either a separate realtime service or polling. Supabase Realtime's free plan
allows **100 messages per second** and counts one message **per receiving
screen**. One bid pushed to ~85 screens is ~86 messages, so two bids in the same second
are over the cap, and connections over the cap get dropped. Paid plans raise the limit,
but at this size polling is simpler, works through corporate firewalls and costs nothing:

| Screen | Refreshes | Delay |
|---|---|---|
| Big screen | every 0.5 s | ≤ 0.5 s |
| Admin console, up to 10 leader phones | every 1 s | ≤ 1 s (a leader's own bid shows instantly) |
| ~70 other phones | every 3 s, from Vercel's CDN cache (2 s) | ≤ 5 s (they're watching the big screen anyway) |

Each refresh is a small JSON response (< 2 KB) that includes a `version`
number. A phone fetches its personal data (team, leader status) again only when
`version` changes. Phones also refresh straight away when they wake from sleep.

If the big screen feels slow in rehearsal, Supabase Realtime can be added for
the big screen alone. That's only a handful of listeners, far inside the free cap.

### Load math for 160 people

- Check-in burst: ~160 check-ins over a few minutes, which is trivial. Each is one
  statement; even all 160 in the same second finish in about a second, and a request
  that finds the pooler out of connections waits a moment instead of failing.
- ~140 phones refreshing every 3 s ≈ 47 requests/s. Vercel's CDN cache answers
  almost all of them, so the function behind it runs about once every 2 s.
- Big screen, admin and ~20 leaders ≈ 23 requests/s to functions, each a few small queries.
- A 2.5-hour event with every screen on ≈ 150k function calls, ~500k CDN requests,
  ~20 minutes of CPU and ~2.7 GB of database egress. Vercel Hobby includes 1,000,000 of
  each a month and 4 hours of CPU; Supabase Free includes 5 GB of egress. Phones that
  sleep stop polling, so the real numbers are lower.
- Supabase Realtime isn't used, so none of its message caps apply. The database
  handles a few queries per second.

### Security

- **Participants** have no passwords. An unguessable token in an httpOnly cookie
  identifies each phone. Bidding needs the token of the team's paddle, so a
  non-leader can't bid even by calling the API directly.
- **Admin** uses one organizer password (a Vercel environment variable), a signed
  session cookie and rate-limited login attempts.
- The Supabase service key stays on the server; browsers never talk to the database directly.
- The API keeps team assignments hidden until the admin announces them, so nobody can spoil the reveal.
- Each paddle is rate-limited (for example one bid per 0.5 s) to absorb double taps.

## 6. Data model (Postgres)

```
event         phase, board_scene, version, settings (team size, team size per location,
              coins, timers, step, currency name, locations)
participants  id, name, location, device_token_hash, team_id, created_at
              (department and level: from the earlier edition, unused)
teams         id, name, colour, location, table_no, coins, leader_id
paddles       token_hash, team_id, created_at        -- devices allowed to bid for a team
lots          id, sort_order, title, emoji, description, start_price, step, duration_s,
              status (queued | live | paused | sold | unsold), ends_at, paused_ms_left,
              winner_team_id, price
bids          id, lot_id, team_id, participant_id, amount, created_at, voided
```

Coins left = team coins − total price of lots won.

## 7. Build steps (each ends in something to try on a phone)

1. **Skeleton and check-in:** Next.js app in `auction/`, Supabase schema, Vercel
   deploy, QR check-in, admin login, people list.
2. **Teams:** making teams per location (unit-tested); preview, reshuffle, edit and lock;
   announce, with the reveal on the big screen and a "your team" phone screen;
   leader selection; paddle QR.
3. **Auction:** lot editor, `place_bid` and the lot lifecycle, leader paddle,
   live big-screen scene, admin console.
4. **Polish and proof:** animations, sounds, confetti, results, CSV export, and a
   load-test script run against the deployed site (80 fake phones checking in,
   10 bots bidding as fast as the rules allow) that checks no team ever
   overspends and the top bid always wins.

## 8. Accounts and setup

- A free **Supabase** project in the region nearest the office. Run the SQL file
  from this repo in its SQL editor.
- A **Vercel** project linked to this GitHub repo, with **Root Directory =
  `auction`** and these environment variables: Supabase URL and service key,
  `ADMIN_PASSWORD`, `SESSION_SECRET`.
- Put Vercel Functions in the same region as Supabase.
- Vercel's free Hobby plan is for non-commercial personal use. If the company
  wants the app on a company account, that needs Pro.

## 9. Event-day checklist

- **A week before:** full rehearsal with 5–10 organizers' phones on the office
  Wi-Fi (corporate networks sometimes block new sites, so check early); a
  load-test run; reset the data.
- **Day before:** open the Supabase dashboard (free projects pause after a week
  without activity); enter the final perks and coins; print QR posters for the
  entrance and each table.
- **On the day:** big-screen laptop on mains power with sleep turned off and the
  browser full screen on `/board`; admin on a second device; a few spare phones
  for paddle QRs; an organizer at the door to add people who have no phone.
- **After:** export the CSV, then reset to delete everyone's data.

## 10. Decisions

Decided:
- Up to about 160 people, in one or more locations. Check-in asks only for a name and a
  location; teams are made per location, at a team size set for each (default 8).
- Leaders are picked at random. Defaults, all changeable in **Settings**: 1,000 coins per
  team; overall winner = most perks, then most coins left.

Still open (each one is a setting, so the app doesn't wait on them):
1. How is the overall winner decided: most perks won, best value, or a judges'
   "most fun" vote? Do you want fun twists (mystery perks are built in; bonus coins
   can be given by editing a team's coins)?
2. Coins per team, currency name, list of perks, default timer and step.
3. Event date, which sets the rehearsal timeline.
