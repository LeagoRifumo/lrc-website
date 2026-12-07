#!/usr/bin/env python3
"""Refresh the aligned Top Picks board inside a saved copy of the claude.ai LRC Workplace page.
Usage: python3 agents/tools/workplace_align_refresh.py <saved index.html> <out index.html>
Builds the board from docs/data (macro_global, scan/macro_assets, scan/lists, scan/etfs) with docs/assets/js/align.js,
then swaps the embedded board and engine in the page. The page itself is published by the caller."""
import json, os, subprocess, sys
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
src, out = sys.argv[1], sys.argv[2]
js = os.path.join(ROOT, "docs/assets/js/align.js")
d = lambda p: os.path.join(ROOT, "docs/data", p)
node = ("const A=require(%r),fs=require('fs'),j=p=>JSON.parse(fs.readFileSync(p));"
        "const b=A.build(j(%r),j(%r),j(%r),j(%r));process.stdout.write(JSON.stringify(A.pack(b)));") % (
        js, d("macro_global.json"), d("scan/macro_assets.json"), d("scan/lists.json"), d("scan/etfs.json"))
board = subprocess.run(["node", "-e", node], check=True, capture_output=True, text=True).stdout
b = json.loads(board)
assert len(b["items"]) > 50 and len(b["ccys"]) >= 8, "board looks incomplete"
s = open(src, encoding="utf-8").read()
start = s.index("window.LRC_ALIGNED_BOARD = ")
end = s.index("</script>", start)
engine = open(js, encoding="utf-8").read()
s = s[:start] + "window.LRC_ALIGNED_BOARD = " + board.replace("</", "<\\/") + ";\n" + engine + "\n" + s[end:]
open(out, "w", encoding="utf-8").write(s)
print(json.dumps({"generated": b["generated"], "asOf": b["asOf"], "items": len(b["items"]), "bytes": len(s)}))
