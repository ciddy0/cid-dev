# cid.dev — LA Metro transit map art piece

A minimalist, animated schematic map of the LA Metro rail network: thick colored lines,
white station circles, 45°/90° bends, little trains gliding along. Inspired by the
schematic-map style (Beck, Vignelli, Mini Metro) — own palette, fonts, and art, no game assets.

**Stack:** plain HTML + SVG + vanilla JS in `public/`, one Node script in `scripts/` that
turns GTFS into a small JSON file. No framework, no build step for the site itself.
Deploys with `npx wrangler deploy` like the gag page. See `README.md` for where things live.

---

## 1. Setup

- [x] `git init`, add `.gitignore` (`node_modules/`, `.wrangler/`, `data/raw/`)
- [x] Move the gag page to `public/meow.html` so it lives on at cid.dev/meow
- [x] Create `scripts/`, `data/raw/`, `public/data/`

## 2. Get the data

Source: LA Metro rail GTFS — https://gitlab.com/LACMTA/gtfs_rail

- [x] Script `scripts/fetch-gtfs.mjs` that downloads `routes.txt`, `trips.txt`, `stops.txt`,
      `stop_times.txt`, `shapes.txt` into `data/raw/`
- [x] Note the feed date in the output so it's obvious when it's stale
- [x] Decide scope: rail only for v1 (A, B, C, D, E, K). G/J busways maybe later as dashed lines

## 3. Process into map data

Script `scripts/build-map.mjs` → writes `public/data/metro.json`

- [x] For each route: pick the longest/most common shape as the canonical path
- [x] Get the ordered station list per line (from a representative trip's `stop_times`)
- [x] Merge platforms into one station by `parent_station` (e.g. 7th St/Metro, Union Station)
- [x] Mark transfer stations (served by 2+ lines)
- [x] Project lat/lon → x/y (simple equirectangular around ~34.05°N is fine)
- [x] Grab line colors from `routes.txt` (`route_color`) as a starting point, tweak later
- [x] Keep the JSON small: lines, ordered station ids, station names + x/y, transfer flags

## 4. Schematize (the hard/fun part)

- [x] Simplify each line to just its stations (drop the wiggly shape points)
- [x] Snap each segment to octilinear directions (0/45/90/135°), adding one bend where needed
- [x] Nudge stations to keep min spacing so labels don't collide
- [x] Offset parallel lines where they share track (A/E downtown, B/D trunk) so both colors show
- [x] Draw the A Line's one-way Long Beach loop (`extraPaths` in metro.json) without it looking messy
- [x] Allow a hand-tuned override file (`data/overrides.json`) for stations that look bad
- [x] Sanity check: it should still _feel_ like LA — Santa Monica left, Long Beach bottom,
      North Hollywood top, Pomona/APU far right

## 5. Render (static first)

- [x] `public/index.html` + `public/js/` load `metro.json` and draw an SVG
- [x] Lines: thick strokes, round caps/joins, line color
- [x] Stations: white circles with colored outline; transfers as bigger white circles / pills
- [x] Fit to viewport with padding, works on phone portrait and desktop landscape
- [x] Hover/tap a station → name label (no permanent label clutter)
- [x] Camera: drag / pinch / wheel to pan and zoom; the view opens close in on the hub at a
      readable size and zooms out as far as the whole map

## 6. Animate

- [x] Intro: lines draw in one after another (`stroke-dashoffset`, `public/js/intro.js`), each
      T popping in as its line reaches it. Stations stay hidden until the view screen
- [ ] Stations pop in as the view screen opens
- [x] Trains: small rounded rectangles moving along each line's path
- [x] Trains ease into stations, pause briefly, ease out; reverse at terminals
- [x] Rough frequency from GTFS (trains per line ~ headway), but simulated — not real-time
- [ ] Day/night: background + palette shift based on current LA time (`America/Los_Angeles`)
- [ ] Respect `prefers-reduced-motion` (skip intro, slow/stop trains)

## 7. Polish

- [ ] Pick a typeface for labels (clean sans; self-host or system stack)
- [ ] Tiny corner signature: "cid" + a couple links
- [ ] Favicon (a station dot?)
- [ ] `<meta>` title/description + an OG image (screenshot of the map) for link previews
- [ ] Check performance on a phone — keep it smooth at 60fps

## 8. Ship

- [ ] `npx wrangler deploy`
- [ ] Check cid.dev on desktop + phone, check cid.dev/meow still works

## 9. Live trains

Diagram: `docs/live-trains-architecture.svg`. One Durable Object holds the only sockets to Metro
(rail, and the G Line's buses) and fans out to every visitor, so Metro sees the same two
connections however many people are watching. Live trains run at real speed, so the view opens
with a catch-up: the last 60 minutes in 30 s, every car calling at its stations, slowing into now.

- [x] Find a keyless feed: `wss://api.metro.net/ws/LACMTA_Rail/vehicle_positions` streams GTFS-rt
      vehicle positions every 3s, no API key (optionally filter: `/ws/LACMTA_Rail/vehicle_positions/801,802`)
- [ ] Note: the REST `trip_detail/route_code/{route}` endpoints returned `[]` while the socket
      had trains — retest in the daytime before relying on them
- [x] Prototype: connect straight to Metro's socket, look at what comes in per line (from Node:
      a message per vehicle, parked ones with no `trip`; G is `/ws/LACMTA/vehicle_positions/901`)
- [x] Adapter (`worker/adapt.js`): Metro's `route_code` / `directionId` / `stopId` /
      `currentStatus` / position → the states `show(states)` takes (line, from station, to
      station, progress), using `metro.json`, which now has each line's `route` and `platforms`
- [x] Durable Object hub (`worker/index.js`): keeps the latest state per train, broadcasts a
      snapshot to all browsers every 5s
- [x] Close the upstream sockets when the last viewer leaves; reopen on the next one
- [x] Worker route `/live` that upgrades to a websocket and forwards to the hub
- [x] Add the Durable Object binding + migration to `wrangler.jsonc`
- [x] Page (`public/js/live.js`): open `/live`, ease cars toward each snapshot; fall back to
      `timetable.js` when the socket fails or a snapshot is older than `FRESH` (120s)
- [x] The record: the hub stores a snapshot a minute (an alarm rings Metro up for ~8s when
      nobody is watching) and serves the last half hour at `/live/history`
- [x] Catch-up: `follower().replay()` in `public/js/live.js` runs the record through on
      `cubic-bezier(0.33, 1, 0.68, 1)` each time the view opens, notes and all, then goes live
- [x] Smooth hand-off from the catch-up to live: the first snapshot becomes the record's last
      frame when it comes in time, else cars ease up to date over 12s; after that they glide at
      the train's own speed (no lurch every snapshot), and finish their run before turning back
- [x] Cars vanishing and coming back (B, G and others): the hub dropped a train once Metro's
      report of it was 5 min old, but Metro goes on sending trains whose report is up to ~10 min
      old (end-of-line layovers, G buses in batches). It now drops a train only when Metro hasn't
      mentioned it for `GONE` (5 min). Side effect: layovers and a bus with a dead tracker stand
      still on the map instead of vanishing
- [x] Fewer hard cuts to the timetable and back: `FRESH` 30s → 120s rides out a reconnect (two
      retries + the hub waking, or a deploy), and back on a tab hidden longer than that runs the
      catch-up again instead of timetable → live
- [ ] Check the tab-return catch-up in a browser (no test covers it)
- [ ] First load with an empty record (`/live/history` frames ≤ 1) still goes timetable → live
      with a hard cut — maybe hold an empty map a few seconds longer for the first snapshot
- [x] A Metro socket that stays open but goes silent was never redialled (2026-12-22): since
      2026-12-11 about half of Metro's sockets open and never say a word. `due()` in
      `worker/dial.js` has the hub ring again every `AGAIN` until a call talks, and when one that
      did is silent for `QUIET`
- [ ] An outage past `FRESH` still swaps timetable cars for live ones (different ids) with a cut;
      a cross-fade between the two would smooth it
- [x] Catch-up like the game: each car takes a hop at a time, standing at the stations either
      end (`STAND`) while passengers get off and on one by one (`SWAP`), on a steady clock that
      only slows over the last stretch (`RAMP`). Every snapshot that comes during it is folded
      in, so it still ends on now
- [x] Catch-up over the last 60 minutes instead of 30, in 30 s instead of 6: `PAST` in
      `public/js/live.js`, `KEEP` in `worker/index.js` (65 min), `CATCH_UP` in `trains.js`. A
      full replay needs the hub to have been recording for an hour; less is run through at the
      same speed
- [x] Cars snapping across or going missing where a train changed runs: one that turns back
      short of the end of the line (A trains do, a lot) or carries on as another line (B → D at
      Union Station) now rides to the station it turned at first, and takes the new line's name
- [ ] Look at it in a browser, day and night: tune `CATCH_UP` (`trains.js`) and `PAST`, `LAG`,
      `GLIDE`, `STAND`, `SWAP`, `RAMP` (`live.js`); maybe a "live" mark
- [ ] Trains whose tracker reports in bursts (G buses, the A's Long Beach loop) still dash a
      couple of hops in the catch-up. Cap the pace and let them run late?
- [ ] Deploy, then watch the Durable Object's usage: awake while anyone has the map open, and
      for ~8s of every minute otherwise (up to 25s when a feed is slow), for ever
- [ ] Check Metro's terms of use / rate limits; the API has `/login` + `/token`, so the socket may
      need auth one day — the fallback keeps the page working if it does

## 10. The archive

What Metro's feed says about every vehicle, a sample a minute, kept in R2 as Parquet, for a
weekly page of numbers. How it works and how to look at it: "The archive" in `README.md`.

- [x] `worker/archive.js` and the hub: a sample a minute into SQLite, a file to R2 every six hours
- [x] Deployed 2026-11-14; the first file came at 00:00 UTC and reads back in DuckDB
- [x] First look, 2026-11-15, at 30 hours of a weekend: every file there, but 155 minutes of
      1813 missing and 122 samples without the trains or without the G buses. The alarm gave
      Metro 8s flat, would drop the minute when a feed had only just answered, and saved it
      without a feed that hadn't. It now waits up to `HOLD` (25s) for both (`hear()` in
      `worker/index.js`) and logs a `record:` line when a minute is still lost or partial
- [x] After that deployed (2026-11-16, 07:29 UTC): the missing minutes and the feedless samples
      are rarer. In the 10.5 hours since, 2 minutes of 629 missing and 5 samples of 627 without
      a feed (4 the G buses, 1 the trains). Mostly a night and one weekday morning, so look
      again with a few days more
- [x] Second look, 2026-11-16, at all 8 files (3.43 MB, none missing, none stray), questions 1
      to 4 of the check-up. No vehicle twice in a sample, none without a position. What it
      turned up is the next three
- [ ] Skipped stops aren't rare: a step of 2 or more is 1% of all steps (0.3% in the first 13
      minutes), and since the fix still 2.9% of the steps that move: 5% on the 801, 3.6% on the
      901, under 1.5% on the rest. And 78 steps go backwards. Counting stops off
      `stop_sequence` alone undercounts those two lines, so fill a skipped stop in, or sample
      them more often
- [ ] Old positions: 1 in 10 rows with a trip has a `reported_at` over 2 minutes before its
      `sampled_at`, 11 minutes at worst. Time a stop by `reported_at`
- [ ] Vehicles nobody knows: 2026-11-16, 11:31 to 11:40 UTC, every sample has about 1,677
      vehicles without a trip, most with 10-digit ids seen at no other time (15,362 rows, why
      `date=2026-11-16/06` is 66% tripless). Find which feed sends them, and whether to keep
      rows that have no trip and aren't trains
- [ ] Check-up, around 2026-11-18: questions 5 and 6 under "Check-up" in `README.md` (the
      timetable in `data/raw/` is of 2026-11-10, too old to match trips against; the cost is
      in the dashboard), and 1 and 2 again for the days since the fix
- [x] Timetables: a day's trips match the last rail timetable published on or before it, and
      GitLab keeps every version, so the hub needn't keep a copy (2026-11-21)
- [ ] The numbers: a weekly GitHub Action runs DuckDB over the week's files and the timetable
      and writes `stats/latest.json` to R2: stops made per train and per line, arrivals 5+
      minutes late, and how much of the week is missing
- [x] The page, a first one (2026-11-16): the graph in the corner of the map opens a stats
      screen (`public/js/stats.js`) with the trains out each hour of a day, from
      `public/data/stats.json`, which `npm run stats` builds from the downloaded files
- [x] Build `stats.json` without me, the code (2026-11-21): the SQL in `worker/stats.js` gives
      the old `stats.json` exactly, in DuckDB and in Basin SQL (the spike: see "The lake" in
      `README.md`). The hub streams from an `outbox`, and `worker/lake.js` loads timetables and
      counts days on two crons
- [x] The lake in production (2026-11-22): create `cid-dev-lake` and its streams, sinks and pipelines (names
      and schemas in `scripts/lake/`), add the two `pipelines` bindings and the crons to
      `wrangler.jsonc`, set `BASIN_TOKEN`, deploy, backfill with `scripts/lake-load.mjs` up to the
      first streamed sample, load the bus timetable of 2026-10-11, seed `stats/latest.json`, and
      check with `scripts/lake-check.mjs`
- [ ] After a few weeks of `lake-check` matching: drop the Parquet flush (`flush()`, `samples`,
      `hyparquet-writer`) and `public/data/stats.json`
- [x] Delete the bucket `cid-dev-spike` (2026-11-22)
- [ ] The spike didn't answer: the largest `--roll-interval`, where a dropped record shows up,
      and whether Basin Catalog's compaction runs
- [ ] `pick()` in `worker/stats.js` falls back to an older timetable when a day's isn't there,
      and trips it doesn't list just drop out. The daily job should skip such a day instead
- [x] Show late arrivals on the stats screen (2026-11-22): each line's share 5+ minutes late
      over the week around the day picked, the 801 "not timed", an `off` day "off timetable"
- [x] A train named twice (2026-11-16): a set of cars that has been split up goes on reporting
      from the yard under its old id, and a train on the line can turn up under a second id.
      `unique()` in `worker/adapt.js` keeps one of two trains with a car in common, or within
      150 m of each other and headed for the same stop: the hub's snapshots and
      `build-stats.mjs` both go by it. It drops 1 row in 4 on the 801 and under 4% elsewhere,
      and a Sunday on the 801 goes from 30 to 52 trains an hour to 27 to 31
- [x] Runs (2026-11-16): on the 801 a `trip_id` is shared by several runs at once (1,029 ids,
      1,849 runs in two days), told apart by `start_time`. The step query in `README.md`
      goes by (`start_date`, `trip_id`, `start_time`) now
- [ ] Before measuring lateness on the 801: how its `stop_times.txt` and `frequencies.txt` give
      a run its times, since a trip id alone doesn't
- [ ] `wrangler.jsonc` binds the bucket twice (`cid_dev_metro`, which
      `wrangler r2 bucket create` added); drop the second

---

## Later / maybe

- [x] G busway line, drawn as a full line like on Metro's own map
- [ ] J busway line
- [ ] Future extensions as faint dotted lines ("coming soon")
- [ ] Click a line → it highlights, others fade
- [x] Sound: soft chime when a train arrives (off by default)
- [ ] Train crowding: G is still the busiest-looking line (cars cover ~51% of it). Try
      `LANE = 0.15` in `scripts/lib/schematize.mjs`, or shorter bus-sized cars for G
- [ ] Lines get thin zoomed all the way out (~4.6px on desktop, less on a phone) — maybe a
      floor on line thickness, or a tighter zoom-out cap
- [ ] On-screen zoom +/− buttons, for desktop visitors with no wheel or trackpad
- [ ] Tune the view's opening crop (`LINE_VIEW` in `public/js/menu.js`): on desktop the G Line sits right
      on the top edge of the window

## From the code review (unverified, 2026-11-12)

Live map — a visitor could see these:

- [x] Stalled feed never redialled (`connect()` in `worker/index.js`): a Metro socket that goes
      quiet but stays open counts as healthy while anyone is watching. Needs a per-feed
      staleness check
- [ ] Stale trains shown as live (`settle()` in `public/js/live.js`): the record's last frame
      goes through `take()`, which stamps `heard = now`, so trains up to 3 min old pass as
      fresh for another 2 min before the timetable takes over

Build scripts — only when the data is refreshed:

- [ ] `extract()` in `scripts/fetch-gtfs.mjs` never checks `unzip`'s exit status: a bad
      download writes empty bus tables and the build drops the G Line without a word
- [ ] `head()` in `scripts/fetch-gtfs.mjs` doesn't check `res.ok`, and runs after the raw data
      is already overwritten, so `_source.json` can name the wrong commit
- [ ] `longest(dir)` and `busiest` in `scripts/lib/network.mjs` call `reduce` with no initial
      value: a route with trips in one direction only crashes the build without naming it
- [ ] The `extraPaths` scan in `scripts/lib/network.mjs` starts at `i = 1` and can run off the
      end of `back`: stations only the way back serves, at either terminus, are dropped

Latent or minor:

- [x] `snapshot()` in `worker/index.js` compares `now - this.woke >= WARM` right after a
      `setTimeout(WARM)`: a timer a millisecond early loses that minute's record frame. The
      alarm now looks at the clock each second (`hear()`) instead of trusting one timer
- [ ] `moved` in `public/js/timetable.js` divides by `hop.arr - hop.dep - DWELL`: a hop of 20s
      or less gives NaN and kills the animation loop (shortest hop today is 60s)
- [ ] `drone()` in `public/js/trains.js` schedules two `setTargetAtTime` per animation frame.
      Throttle it to when `share` really changes
- [ ] `seat()` in `public/js/menu.js` reruns its brute-force search on every resize event, so
      the menu janks while a window edge is dragged. Debounce it
