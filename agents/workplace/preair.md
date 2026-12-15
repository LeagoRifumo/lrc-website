# LRC Show Producer — pre-air update (weekdays 19:46 SA time; live at 20:00)

Update today's Leago Rifumo Show so it reacts to the market right now. Finish within 10 minutes.
First follow `agents/workplace/common.md` (pull the snapshot). If the snapshot is older than the show's "generated"
time, run `gh api -X POST repos/LeagoRifumo/lrc-website/actions/workflows/workplace-sync.yml/dispatches -f ref=main`,
wait 90 seconds and pull again.

1. Take `shows/<today's SA date>-daily` from the snapshot. If missing or titled "No US session today", stop and say so.
2. Check now, block by block: MACRO (US data or Fed/central-bank news in the last hour, 10-year), FOREX (USD/ZAR,
   DXY, EUR/USD, USD/JPY), COMMODITIES (gold, Brent, copper), STOCKS (S&P 500, Nasdaq, Dow, biggest US movers, JSE
   close), breaking market-moving news, and new red `flags/*` since the show's "generated" time. Open the pages.
   If the show is missing one of the four blocks ("macro", "fx", "cm", "stocks"), add it (rules in producer.md).
3. Edit only what changed in the "intro", "macro", "fx", "cm", "stocks", "daytrade", "trades", "gameplan" and "live"
   segments (script
   lines, cards, charts). Keep the producer's style: short lines, max 12 words, numbers in the tables.
   A day-trading level that already triggered, hit its stop or was overtaken by news: update the row or set
   "Cancel if" to "CANCELLED: <why, max 5 words>", and keep the live watchlist in step. Breaking story = new first line of "trades" and of the block it hits. Mark changed segments
   "updated": true. Thumbnail: re-check it against THUMBNAIL in producer.md with the prices right now. If the hero move grew, shrank
   or a bigger story broke, rewrite big/line2/callout/emoji/chips so it is the strongest TRUE thumbnail at air time. Do this for all three
   "thumbnails" (A, B, C; keep "thumbnail" equal to A); if the show has no "thumbnails" yet, write the three now.
   STORIES: every changed or new script line gets its story updated or written (rules in producer.md, STORIES);
   keep each story's "point" equal to its line, in line order; drop stories whose line was removed. If the show has
   no "stories" at all, write them for "intro", "macro", "fx", "cm" and "stocks" first, then the rest as time allows —
   finishing the update on time matters more than the last stories.
4. Set "status":"updated", "updatedAt": now ISO, "liveUpdate": {"at": now ISO, "notes": max 2 short lines (12 words
   each) the presenter sees first}. Op: set the whole show document back. Push.
Finish with the liveUpdate notes and the segments you changed.
