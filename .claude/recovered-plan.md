# Recovered: Iceberg + Basin SQL stats plan (2026-11-21)

## You (09:40 UTC)

create a plan to do this Iceberg + Cloudflare's SQL engine. Rewrite the archive as Iceberg tables so their serverless SQL can query it. Biggest change; I haven't confirmed it supports my query.


im thinking we only run the query once a day and then cache it that way im not rerunnig the sql query everytime

---

## Claude (09:57 UTC)

# Plan: archive in Iceberg, stats from Basin SQL once a day

Yes, query once a day and cache the result. Each morning a scheduled Worker asks Basin SQL for any day it hasn't counted yet and writes the result to one JSON file in R2. The Stats screen only ever reads that file. A finished day never changes, so nothing is queried twice. To recount after a rule change, delete those days from the file and the next run redoes them.

The hub's only new job is to send the rows it already builds to a stream. All the counting, including the duplicate-train rule, stays in SQL, so it can always be re-run over the full history.

```
hub ──each minute──▶ stream → pipeline → sink ──▶ metro.vehicle_positions (Iceberg, new bucket)
 └──every 6 h──▶ Parquet in cid-dev-metro (unchanged, still the archive of record)
cron 10:00 UTC ──▶ Basin SQL, one query per missing LA day ──▶ stats/latest.json in R2
Stats screen ──▶ GET /stats ──▶ that file, cached
```

I've marked which facts come from Cloudflare's docs and which still need confirming in step 2.

## Before you start

- **Ship what's uncommitted first.** Everything since `f595c30` (stats screen, `unique()`, the Back fix) is only on your machine, so production doesn't de-duplicate trains yet. Commit and deploy that on its own.
- **Workers Paid plan.** Pipelines only runs on Workers Paid (documented). If you're on Free, upgrading is the first decision. Basin SQL and Basin Catalog also need an active R2 subscription with a card on file (documented).
- **Three API tokens, which you create yourself:**
  - one for the sink and table maintenance (R2 Admin Read & Write);
  - one read-only token for Basin SQL, stored as a Worker secret;
  - one with Pipelines Send, for the backfill.
- **Wrangler version.** CI pins 4.160.1 while you run 4.166.0 locally. Bump CI to whatever the spike used, and check the CI token can deploy a Worker with a Pipelines binding (to confirm).

## Step 1: port the query, locally and for free

Basin SQL can't run today's DuckDB query as written. These are the rewrites, based on its docs:

| Today (DuckDB) | In Basin SQL |
|---|---|
| `unnest(string_split(id, '-'))`, but there is no `UNNEST` | `split_part(id, '-', 1…6)` combined with `UNION ALL`. Ids have had at most 6 cars so far; the job refuses an id with 7 |
| `quantile_disc(n, 0.5)`, but there is no `PERCENTILE_DISC` | `ROW_NUMBER` ordered by count, keeping the lower middle row as now. Not `ROUND(MEDIAN)`: that turns 1, 2, 3, 4 into 3 instead of 2 |
| `timezone('America/Los_Angeles', …)`, but there is no `AT TIME ZONE` | the Worker passes the day's UTC window and LA offset, and SQL groups by the shifted `date_part('hour', …)` |
| `epoch(sampled_at - reported_at)` | `date_part('epoch', …)` on each timestamp |
| `ANTI JOIN`, `USING`, row-value `<`, `concat_ws` (none documented) | `NOT EXISTS`, `ON`, comparisons written out in full, and comparing the route, direction and stop columns directly |

- **Where it lives.** The query goes in one pure module (for example `worker/stats.js`) that builds it for a single LA day. That returns at most 168 rows, so it gets an explicit `LIMIT`: the default is 500, and three days at once would be 504.
- **Local check.** `build-stats.mjs` becomes a check that runs the same SQL text in DuckDB over the downloaded Parquet.
- **Daylight saving.** Grouping by LA hour means the 23-hour day in March leaves 2 AM empty, and the 25-hour day in November folds both 1 AMs into one median. A unit test covers both.

**Done when:** it reproduces today's `stats.json` exactly for 14–16 November.

## Step 2: spike on throwaway resources

- **Expect to recreate things.** Stream schemas can't be changed, and a sink can't attach to an existing table (both documented).
- **Use a new scratch bucket, never `cid-dev-metro`.** The docs don't say what enabling the catalog does to existing objects or where table files go, and snapshot expiration deletes files.

It has to answer these, none of which are documented:
- Can a Durable Object call `send()`?
- Do RFC 3339 timestamps arrive as Iceberg timestamps? The docs say mismatched records are accepted and then silently dropped, so also check how a deliberately bad record shows up.
- What Basin SQL's response looks like, its maximum `LIMIT`, and whether the one-day query passes the scan budget. Window functions and `DISTINCT` are checked against that budget before running (documented).
- How long it takes from `send()` until rows can be queried, and the largest roll interval allowed. The docs give a 60 s minimum and a 300 s default.

**Done when:** 15 November, sent through the HTTP endpoint, has the same row count in the table as in the Parquet, and step 1's query gives the same output in Basin SQL as in DuckDB. Then delete the scratch resources.

## Step 3: the hub streams rows (production)

- **New bucket** (for example `cid-dev-lake`) with Basin Catalog on. Turn on compaction and snapshot expiration too; at 5-minute rolls it would otherwise collect about 288 small files and snapshots a day.
- **Pipeline:** a stream with the archive's 13 columns, a sink to `metro.vehicle_positions`, and a pipeline running `INSERT INTO … SELECT * FROM …`.
- **Hub:** in `alarm()`, after `flush()`, one `send()` of the rows it already builds, in its own try/catch. A stream failure then can never skip a sample or a Parquet file. The six-hour flush stays exactly as it is.

## Step 4: backfill history

- A script posts the Parquet rows since 14 November to the stream's HTTP endpoint. Requests are capped at 5 MB (documented), so that's about 11 requests per day of history. It sends only rows from before the first streamed sample.
- Reconcile row counts day by day, table against Parquet, because bad records disappear without an error.

## Step 5: daily job and cache

- **Cron `0 10 * * *`.** Cron schedules are always UTC (documented). That's 2 AM in LA now and 3 AM in summer, leaving time for the sink to write the last of the day.
- **`scheduled()`:** reads `stats/latest.json` and queries every LA day after the last one stored, up to yesterday. It calls `POST https://api.sql.cloudflarestorage.com/api/v1/accounts/{ACCOUNT_ID}/basin-sql/query/{BUCKET}` (documented), replaces those days and writes the file back. The docs don't say whether failed cron runs are retried, so a missed run is simply caught up the next day.
- **`/stats`** serves that file with `Cache-Control`. The page fetches it instead of `data/stats.json`; the shape is the same, so `stats.js` barely changes.

**Done when:** the first run's numbers for 14–16 November equal today's `stats.json`.

## Step 6: clean up

Remove `public/data/stats.json` and `npm run stats`, and update the README and TO-DO.

## Cost

- **Pipelines:** about 164,000 rows a day at about 309 bytes each as JSON is roughly 51 MB a day, or 1.5 GB a month. Sinks include 50 GB a month (documented).
- **Basin SQL:** one query a day, billed at the 10 MB minimum, is about 0.3 GB a month against 10 GB included (documented).
- **Catalog operations and compaction** should stay inside their included amounts.

So no usage charges are expected. The real cost is needing the Workers Paid plan.

## What you give up

- **Up to a day behind.** Yesterday appears around 10:00 UTC and today never shows. If you want today later, run the same job hourly for the current day; 24 queries a day still fits the included 10 GB.
- **The duplicate rule in two languages.** It's in JavaScript for the live map and SQL for the stats. Step 1's check is the guard against them drifting apart.
- **Retiring the Parquet flush is a separate decision**, after a few weeks of matching counts.

I haven't created anything or edited any files. I can also add this to TO-DO.md or publish it as a page for your mentor.

Should I start step 1, the local query port, or hold off?

---

## You (10:03 UTC)

why do we still need ot dump parquet files into r2 if well have our pipeline.

also wanna be able to show how many times trains were late that day

---

## Claude (10:09 UTC)

## Why keep the Parquet dump for now

You don't need it long term; it's a safety net while the pipeline proves itself.

- **It's the only way to know the table is complete.** Pipelines accepts records that don't fit the schema and drops them later, with only an error metric to show for it (documented). Comparing each day's row count against an independent copy is how you'd catch that.
- **Sending from a Durable Object is undocumented, and this data can't be collected again.** If the stream turns out to lose minutes, the Parquet still has them.
- **It's already the source for backfilling history** since 14 November.

After a couple of weeks of matching daily counts, delete `flush()`, the `samples` table, the Parquet writer and the `hyparquet-writer` package. One thing first: give `send()` a retry buffer, so a failed batch waits in the Durable Object's SQLite and goes out the next minute, the way `flush()` retries R2 today. Without it, a Pipelines outage loses those minutes for good.

You also keep Parquet in R2 either way: an Iceberg table is Parquet files plus metadata. Retiring the flush leaves you one copy instead of two.

## Late trains: what the data supports

I checked this on the archive with Metro's past timetables from GitLab. I downloaded them to a scratch folder; nothing in the repo changed.

- **Which timetable applies to which day.** Metro publishes a new timetable Tuesday to Saturday at 01:30, and trip ids change between versions. Saturday 14 November's version matched 100% of the trips on Saturday, Sunday and Monday; versions from later in the week matched only 37–80%. So the rule is "the latest timetable published on or before the day". I've only checked this on one weekend.
- **The G Line works too.** It runs on the bus timetable, last changed 11 October, which matched all 484 runs.
- **The A Line can't be measured against the timetable.** Its realtime start times are the trains' actual departures (they include seconds), and up to five trains share one trip id: 2,225 runs on 1,228 ids. None start at their trip's scheduled time, while on the other lines 100% do.
- **Rough first numbers.** For Monday until about 4 PM, 1,334 of 11,700 measured stop arrivals were 5 or more minutes late (11%). Median lateness was 0.3–1.6 minutes for the E, K and G Lines and Monday's B and D Lines.
- **Not every number is real lateness.** On Sunday the B Line's lateness climbs steadily from 4 minutes in the morning to 44 at night (the D Line from 15 to 32), then is back to 1–2 minutes on Monday. That pattern means service didn't follow the timetable that day, probably planned work, not trains running 44 minutes late. The C Line reads 50% late on Monday, which also needs a look.

Each arrival time is the first report at or past the stop, so with a sample a minute it can read up to a minute late.

## What changes in the plan

- **Step 1 (local):** port the lateness query too. Decide how to flag a line-day whose lateness keeps growing, instead of reporting it as "90% late". Check both queries against 14–16 November.
- **Step 2 (spike):** also load one timetable version through a stream, and run the lateness query in Basin SQL. It joins on a range condition, so check it passes the scan budget.
- **Step 3:** add the `send()` retry buffer.
- **New step, timetables in the lake:**
  - A `stop_times` table holding feed date, trip id, stop sequence and scheduled arrival.
  - A nightly Worker job loads Metro's new version when GitLab has a new commit (about 14 MB).
  - The G Line's rows load from the local bus extract whenever Metro updates it, which is rare.
  - History back to 14 November comes from GitLab's commits.
- **Step 5:**
  - The daily job moves to 12:00 UTC (4 AM in LA), so trains still running after midnight have finished.
  - It also counts each line's arrivals and late arrivals for the day, using the latest timetable on or before that day.
  - The Worker passes the day's start as a number, because Basin SQL has no time zones.
- **Page:** the day's late arrivals in total and per line. The A Line shows "not measured", and flagged lines show "didn't follow the timetable".
- **Last step:** retire the Parquet flush after the trial.
- **Cost:** timetables add about 0.25 GB a month to Pipelines, still inside the 50 GB included.

For later: the A Line could be measured by the gaps between trains instead, which doesn't need trip ids to match.

Should I start step 1, porting both queries and checking them locally, or not yet?

---

## You (10:12 UTC)

so should i have a job to get the time schedule everyday?

---

## Claude (10:13 UTC)

Yes, a small daily job, but it only loads something when Metro has actually published a new timetable.

**Why daily.** Trip ids change with almost every version: the timetable from a few days later matched only 37–80% of a day's trips. So each day has to be matched against the version that was current that day. And because Basin SQL can only query tables in the catalog, that version has to be loaded into the lake before the stats job runs. It can't fetch from GitLab on the fly.

**What each run does:**
- Asks GitLab for the latest commit on `gtfs_rail` and compares it with the last one it loaded, kept in a small R2 file such as `timetables/loaded.json`.
- If there's a new one, downloads `stop_times.txt` (about 14 MB) and sends just the trip id, stop sequence and scheduled arrival to a `stop_times` stream, tagged with the version's date.
- On Sundays and Mondays there's nothing new, so it's one API call and done. Metro publishes Tuesday to Saturday.

**When it runs.** Metro publishes at 01:30 in LA (09:30 UTC in winter), so run the loader around 10:00 UTC. The stats job that needs that version runs at 12:00 UTC the next day, more than a day later. That gap matters, because rows sent to a stream aren't queryable until the sink writes a file. The sink writes at least once a minute, and how long it takes in practice isn't documented. So never load and query in the same run. Both jobs can live in the same Worker as two cron schedules.

**If a night is missed.** GitLab keeps every past version, so the next run loads everything since the last one it loaded, oldest first. If the stats job finds a day whose timetable isn't loaded yet, it skips that day and picks it up on the next run.

**The G Line is the exception.** Its timetable is in Metro's bus feed, which only ships as one big zip (about 300 MB unzipped), too big to handle in a Worker. It last changed on 11 October, so load its rows from your local extract by hand. The daily job can log a warning when the bus repo has a newer commit than the one you loaded.

This also settles the open TO-DO item about fetching from GitLab's history or having the hub keep its own copy. GitLab's history is enough, so the hub doesn't need to keep a timetable.
