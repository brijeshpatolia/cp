# Office Auction

A phone-first web app for an office event of up to ~160 people, across one or more
locations. Everyone checks in by scanning a QR code with just their name and location, the
app shuffles each location's people into teams of the size the organizers choose for it,
each team gets the same coins, and team leaders bid for perks ("Unlimited work from
home", …) from their phones while the big screen shows the action.

| Page | Who | What |
| --- | --- | --- |
| `/` | Everyone (the QR code points here) | Check in, see your team, follow the auction. Leaders get the bid buttons. |
| `/board` | The projector / TV | Check-in QR and counter, team reveal, live perk with countdown, SOLD!, standings |
| `/admin` | Organizers (password) | People, teams, perks, the live auction console, settings, CSV export, reset |

It's dressed for Christmas: a string of twinkling lights across the top, Christmas trees,
snowflakes and gently falling snow on the big screen, Christmas team names (Jingle Bells,
Reindeer Rangers, Gingerbread Gang…), red-green-gold fireworks on every SOLD and at the
final results, sleigh bells, and the first line of "Jingle Bells" for the winners. The big
screen has a light **snowy day** theme (default, best on a projector) and a **silent
night** theme (the ☾ button, best on a TV); phones follow their own light/dark setting.

The design and the reasoning behind it are in [PLAN.md](PLAN.md).

## Running the event

**Before the day** (in `/admin`)
1. **Perks** tab: add the perks in running order (there are one-click ideas). Tick
   *Mystery perk* to hide a perk's name until it's sold.
2. **Settings** tab: event name, coins per team (rename the currency too, e.g. "candy
   canes"), the default team size, timer defaults, and the **locations** people pick from
   when they check in (one per line). With no list, people type their location, and
   spellings like "pune" and "Pune " still count as one place; a list avoids typos.
3. Rehearse with a few phones on the office Wi-Fi, then **Settings → Reset everything**.

**On the day**
1. **Check-in:** open `/board` on the projector laptop, click ⛶ for full screen and 🔇 to
   turn sound on (the buttons sit faintly in the top-right corner). People scan the QR and check in; the counter climbs. Anyone without a
   phone: **People → Add**.
2. **Teams:** on the **Teams** tab, set the team size for each location (the most people
   per team there: 44 people at size 8 make 6 teams of 7–8) and press **Make teams**.
   Teams never mix locations, and table numbers start at 1 in each location. Leaders are
   picked at random (change one with 👑, or 🎲 Re-roll). Someone who checks in afterwards
   joins one of the smallest teams at their location. Then **Live → 2. Teams**. Teams are
   revealed location by location, in the order of **Settings → Locations** (by table within
   each): **Reveal Gurugram (5 teams)** puts all of that location's teams on the big screen
   together, with their table numbers and members, so its people can find their tables
   and settle in; the button then offers the next location. **Reveal next team** goes one
   team at a time in the same order, for some suspense, and **Reveal all at once** shows
   every team together. Once every location is out, the big screen shows all the teams
   together. Each team appears on its members' phones at the same moment.
3. **Auction:** **Live → Start next**. Leaders bid from their phones; the big screen shows
   the top bid, countdown and every team's coins. A bid in the last 10 s puts the clock
   back to 10 s. At zero the perk is sold automatically. You can **Pause**, add **+15 s**,
   **Undo last bid**, or **Sell now**.
4. **Results:** **Live → 4. Results** shows the final standings (most perks, then most
   coins left). **Settings → Export** gives CSVs.

**The big screen**
- The board scales to any screen. It has been checked at 1080p and 4K TVs, a 16:10 laptop
  mirrored to a screen, a 4:3 projector and an ultrawide, with prices up to 10,000.
- Open `/board` in Chrome on the laptop connected to the screen. If the laptop *extends*
  its display, drag the window onto the big screen first, then click ⛶ (or press F11).
- Projector on a whiteboard: keep the default light theme. TV: the ☾ "silent night"
  theme looks best.
- Keep the laptop on mains power. The board asks the browser to keep the screen awake,
  but turn off the laptop's own sleep timer too.

**If something goes wrong**
- *A leader's phone dies:* **Teams → Paddle QR** for that team, and scan it with any
  phone; that phone can now bid for the team. Or pick a different leader in the dropdown.
- *A mistaken bid:* **Live → Undo last bid** (while the perk is running), or
  **Re-auction** afterwards.
- *Someone checked in twice:* **People → Remove** one of them.
- *The big screen shows the wrong thing:* **Live → Big screen shows** switches scenes, or
  shows any message you type.

## Deploying (Vercel + Supabase, about 15 minutes)

Vercel builds from GitHub, and its production site (the URL everyone uses) is built from
`main`. Preview deployments of other branches ask visitors to log in to Vercel, so they
won't work for phones at the event. Make sure this code is on `main` before you start.

1. **Import the project.** On [vercel.com](https://vercel.com) (sign up with GitHub),
   choose **Add New → Project** and import this repository.
   - **Root Directory:** click **Edit** and choose `auction`. The framework shows as
     Next.js; leave the build settings alone.
   - **Environment Variables:** add `ADMIN_PASSWORD` (the organizers' password) and
     `SESSION_SECRET` (any long random string, e.g. from `openssl rand -hex 32`).
   - Click **Deploy**. The first build succeeds without a database. The site isn't usable
     yet; the next steps add the database.
2. **Add the database.** In the new project, open **Storage → Create Database → Supabase**
   (free plan). Pick the region nearest the office (for India: Mumbai), leave the
   environment-variable prefix empty, and connect it to the project. This sets
   `POSTGRES_URL` and friends for you; the app reads them as they are.
3. **Match the regions.** In **Settings → Functions → Function Region**, choose the same
   region as the database (Mumbai is `bom1`). Every request talks to the database
   several times, so this matters.
4. **Redeploy.** In **Deployments**, open the latest one, choose **⋯ → Redeploy**. This
   build creates the database tables (`scripts/migrate.ts` runs before `next build`), and
   every later deploy keeps them up to date.
5. **Check it.** Open `https://<your-project>.vercel.app/api/health`. It should say
   `"ok": true`, with `dbLatencyMs` in single or low double digits. Otherwise `problem`
   says what's missing, and `hint` says which Function Region to pick if the app and
   the database are in different regions. Then log in at `/admin`.
6. **Load test** before setting up for real (it wipes the event data):

   ```bash
   cd auction && npm install
   ADMIN_PASSWORD=... npm run simulate -- --url https://<your-project>.vercel.app --yes
   ```

   This checks in 80 fake phones at once (add `--people 160` for the full crowd), spread
   over two locations, makes teams of 8, has every leader bid as fast as the rules allow
   while the other phones poll like real ones, checks that the results are consistent,
   prints latencies, and resets. Add `--keep` to look at the result in
   `/admin` and `/board` first.

You can also skip the Storage tab: create the project at [supabase.com](https://supabase.com),
open **Connect**, copy the **Transaction pooler** connection string (port 6543) and add it
as `DATABASE_URL`. A [Neon](https://neon.tech) database from the Storage tab works too.

Free Supabase projects pause after about a week without activity, so open the dashboard
the day before the event. Vercel's free Hobby plan is meant for non-commercial personal
use; if the company wants this on a company account, that's the Pro plan.

## How it copes with 160 phones

Vercel Functions can't hold open websocket connections, and a hosted realtime service's
free tier counts every message delivered to every phone, so screens poll instead:

| Screen | Polls | Notes |
| --- | --- | --- |
| Big screen | every 0.5 s | |
| Leaders' phones, admin | every 1 s | a leader's own bid shows instantly |
| Everyone else | every 3 s | `/api/state?cdn=1` is cached by Vercel's CDN for 2 s, so these barely reach the database |

Every bid runs through one Postgres function (`place_bid` in `db/schema.sql`) that locks
the perk's row, checks all the rules and records the bid in one transaction, so
simultaneous bids are handled one after another and no team can overspend. The clock is
the database's; perks are sold by whichever request first notices the timer ran out, so
no background job is needed.

Supabase's connection pooler needs some care, learned the hard way on the live site:

- Its transaction mode (port 6543) stops answering a connection that sends a query
  before the previous one has answered
  ([supavisor#1239](https://github.com/supabase/supavisor/issues/1239)), so every
  connection carries one query at a time.
- It copes with single statements, even many at once, but loses or mixes up replies when
  a few multi-statement transactions run together. So the busy paths are single
  statements: a bid is one database function (`place_bid`), and so is a check-in
  (`check_in`).
- Admin actions, and check-ins after the teams are made, are transactions. Each runs on
  a session-mode connection (port 5432) of its own, which passes straight through to
  the database, and is closed as soon as it's done. Session mode has room for only about
  15 connections per project, and Vercel pauses idle functions with their connections
  still open, so none is kept around. If they're all taken anyway, the transaction falls
  back to transaction mode, which copes with one at a time.
- Every request opens its own connection, on its first query, and closes it before
  answering. A pool of connections per server instance ran the pooler out of its 200
  client connections (`EMAXCONN`) in a check-in rush: Vercel starts dozens of instances
  for one, and freezes idle ones with their connections still open. Now the connections
  open at any moment are the requests in flight (81 at the peak of 80 phones checking
  in at the same second, a handful otherwise). Nagle's algorithm is off on them, or each
  new connection would wait ~40 ms for a delayed ACK.
- If the database is out of connections anyway (160 phones checking in at the same
  second come close to the 200), a request waits a moment and tries again, for up to
  8 seconds, instead of failing: a refused connection has run nothing. Locally, with
  Postgres's limit of 100 connections, 160 simultaneous check-ins all succeed in 1.3 s.

No request waits on the database for more than 10 seconds (30 for admin actions): it
gets a "busy, try again" answer, and its connection is dropped.

## Developing

Needs Node 20+ and Postgres.

```bash
cp .env.example .env.local      # then edit it
createdb auction_dev && createdb auction_test
npm install
npm run db:migrate
npm run dev                     # http://localhost:3000, /board, /admin
```

| Command | |
| --- | --- |
| `npm test` | Unit tests (making teams, locations) and database tests (bidding rules, concurrent bids, anti-snipe, settling, and the connection settings through a proxy that behaves like Supabase's pooler). The database tests use `TEST_DATABASE_URL`, which they wipe, and are skipped if it isn't set. |
| `npm run lint` / `npm run typecheck` | ESLint / TypeScript |
| `npm run simulate -- --url http://localhost:3000 --yes` | The 80-phone simulation, locally (`--locations Mumbai,Pune --size 8` by default) |

Code map: `db/schema.sql` (tables + bidding SQL), `src/lib/` (state, admin actions,
making teams, locations, sessions), `src/app/api/` (route handlers), `src/components/` (phone,
board and admin UIs).
