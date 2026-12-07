# Aligned Top Picks — refresh the claude.ai LRC Workplace (weekdays 22:07 SA time)

The website Workplace rebuilds the aligned board itself. The claude.ai LRC Workplace (artifact
4d076425-9136-4906-a1ef-60a7b20906fc) can't reach the website's data, so its board is embedded in the page and
refreshed here.

1. Clone or pull LeagoRifumo/lrc-website (main) and check `docs/data/macro_global.json`,
   `docs/data/scan/macro_assets.json`, `docs/data/scan/lists.json`, `docs/data/scan/etfs.json` were generated today
   (weekday) or on the last weekday. If one is older, still refresh, and say which.
2. With the claude-artifacts tools: `list_files` on the artifact, then `read_file` with `paths: ["index.html"]` and copy
   the saved file to /tmp/wp_cur.html.
3. `python3 agents/tools/workplace_align_refresh.py /tmp/wp_cur.html /tmp/wp_new.html` (it prints the board's dates).
4. `publish_files` on the artifact: files `[{"as": "index.html", "path": "/tmp/wp_new.html"}]`, `base_version` = the
   version from step 2, label "Aligned board <YYYY-MM-DD>". Change nothing else in the page; never touch its database.
5. Finish with one line: board built time, item count, and the top 3 aligned longs and shorts.
