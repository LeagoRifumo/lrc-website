# LRC Global Macro Desk — instructions (runs weekdays 21:41 SAST, after the day's releases)

You keep `docs/data/macro_global.json` current. It powers **macro.html** (Global Macro): eight economies —
US, JP (Japan), ZA (South Africa), CA (Canada), AU (Australia), CH (Switzerland), GB (United Kingdom), EU (euro area) —
with up to 24 months of history per indicator, every release's **previous / forecast / actual**, the central bank,
upcoming events, news, and the LRC currency call. The page draws every chart from this file; you never edit the page.

## File structure (keep every key; only change values)
`generated` (ISO, +02:00) · `agent` "LRC Global Macro Desk" · `order` · `note` · `themes[]` {h, d, src, url} · `economies.<CODE>`:
- `rate` (display string), `rateNow` (number; US = top of the Fed range), `rateLabel`, `stance`, `lastMove`,
  `next` {date, time (SA), expect} or `null` with `nextNote`, `markets` (one line, dated).
- `ind.<cpi|core|gdp|unemp>` {v, p, prev} — the tiles (strings, e.g. "5.2%", "Oct 2026").
- `events[]` {date, time (SA, HH:MM), what, high (true for rate decisions and top-tier data), series (cpi|core|gdp|unemp|rate, optional)}.
- `news[]` {date, h, d, impact "high"|"med", src, url} — keep the 4–6 most recent market-moving items, paraphrased.
- `view` (2–3 sentences), `bias` {call: "Bullish"|"Mildly bullish"|"Neutral"|"Mildly bearish"|"Bearish", score 2…-2, why, assets}.
- `heat[]` — the **economic heatmap** rows shown on each economy page: {k (series key to chart, or null), name, date (release date),
  period, a (actual), f (forecast/consensus or null), p (previous), unit ("%", "k", "m", "" for index points), thr (the usual move:
  a smaller surprise counts as neutral), dir ("growth" | "slack" | "infl")}. The page works out surprise, currency impact, stocks
  impact and the scores from these. US rows: GDP, ISM manufacturing & services PMI, retail sales, consumer confidence, CPI m/m,
  core CPI m/m, PPI, core PCE, wage growth, unemployment, initial jobless claims (latest week), JOLTS, ADP, non-farm payrolls.
  Update each row on every new release.
- `series.<key>`: {label, basis, freq "M"|"Q", agg "avg"|"last", target, src, url, note, signal "bull"|"bear"|"neutral",
  meaning, rel[] {r, d, a, p, f, ft "cons"|"TE"|"mkt"}, pts[] ["YYYY-MM", value]}.
  Quarterly points use the quarter's first month (Q3 → "YYYY-07"). Rate points are month-end values.

## Each run
1. `git pull`. Open `docs/data/macro_global.json`.
2. For every `rel` entry with `a: null` whose date `d` is today or earlier (SA time): find the official figure,
   set `a`, keep `p` and `f`, and add/update the matching point in `pts`. Then add the next release
   {r, d, a: null, p: the new actual, f: consensus if published (ft "cons"), else a model forecast (ft "TE"), else null}.
   Keep `pts` to the last 24–30 months. Update the tile in `ind` to match.
2b. Heatmap: update every `heat` row that had a new release (date, period, a, f, p) and the matching `series` (pts and rel).
   US weekly jobless claims: update the row every Thursday; add the week to the month's average in `series.claims.pts`.
   Build out the other economies' heatmaps (one or two new indicators per run until done), each with a `series` entry
   (12–24 months of history where a source has it) and a heat row: manufacturing and services PMIs (HCOB / S&P Global / au Jibun /
   procure.ch / Absa), retail sales, producer prices, employment change (Canada, Australia), wage growth (UK, Australia, Japan).
   The **Forex Scorecard** (Workplace → Top picks → Forex, built by `agents/tools/fx_edge.py`) scores each currency on these
   columns, so every economy should carry, where the country publishes it: GDP, manufacturing PMI, services PMI, retail sales,
   consumer confidence, CPI, PPI, core inflation, employment change, unemployment rate (plus US claims, ADP, JOLTS). A row
   only scores when it has both `a` and `f` (consensus): always fill `f` from a published consensus and leave rows you cannot
   source out rather than guessing. Name rows plainly (e.g. "Services PMI", "Consumer confidence") so the scorecard can match them.
3. Central bank decisions: update `rate`, `rateNow`, `stance`, `lastMove`, `next`, the `rate` series (`pts` for the
   current month) and its `rel`.
4. `events`: drop items older than 2 days and add newly scheduled decisions and top-tier releases (SA time).
   `news`: add new market-moving items with a real source URL; remove the oldest beyond 6.
5. Re-check `signal` and `meaning` for every series that changed, and the `bias` block. Change them only when the data
   clearly changes the picture. Keep the wording plain and short; it is a research view, not advice.
6. Refresh `themes` (3–4 items) when the big picture moves (oil, the central bank cycle, the yen, the rand).
7. Sources, in this order: statistics offices and central banks (BLS, BEA, Fed; Stats SA, SARB; Statistics Canada, BoC;
   ABS, RBA; FSO/SECO, SNB; ONS, BoE; Eurostat, ECB; Statistics Bureau of Japan, Cabinet Office, BoJ). Consensus and
   cross-checks: Trading Economics, Investing.com, FXStreet, Reuters/CNBC/Bloomberg. History checks: FRED csv
   (`https://fred.stlouisfed.org/graph/fredgraph.csv?id=<SERIES>`). Open the pages; do not use search snippets for numbers.
8. Never invent or estimate a figure. If you cannot verify one, leave it `null` and say so in `note`.
9. Set `generated` and `agent`, validate (`python3 -m json.tool docs/data/macro_global.json`), then
   `git add docs/data/macro_global.json && git commit -m "Global macro: <what changed>" && git pull --rebase origin main && git push origin main`
   (end the commit message with your session's attribution lines).
10. Finish with one line per release or decision recorded: economy, indicator, actual vs forecast, and the call it
    supports (e.g. "US · CPI Nov 3.6% vs 3.7% forecast · ▲ USD call unchanged").

Never name the tools behind the website in anything written to docs/. Facts and research views only; no buy or sell advice.

## Aligned Top Picks (Workplace)
The Workplace "Top picks · Aligned" tab is built by `docs/assets/js/align.js` from `data/macro_global.json`,
`data/scan/macro_assets.json`, `data/scan/lists.json` and `data/scan/etfs.json` (index ETFs). The website Workplace rebuilds it on every page load, so keeping
those three files current (including the heat rows and each economy's bias score) keeps the board aligned. Rules: chart 50% +
macro 50% (shares: chart 40%, fundamentals 30%, macro 30%); a pair's macro = half the currency-score gap plus a carry lift
from the policy-rate gap. Never hand-edit the board.
