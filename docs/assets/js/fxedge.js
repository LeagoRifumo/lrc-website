/* LRC Forex Scorecard + COT tracker views (shared by the Workplace and the public COT page).
   window.LRCFX.scorecard(data, {filter, onRow})  -> HTML   data = data/scan/fx_edge.json
   window.LRCFX.cot(data, {group})                 -> HTML   data = data/cot.json
   Research and education, not financial advice. */
(function () {
  const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const css = `
.fxe-wrap{overflow:auto;max-height:78vh;border:1px solid rgba(217,169,62,.35);border-radius:12px;background:#0d1320}
.fxe{border-collapse:separate;border-spacing:1px;width:100%;font-size:11px;min-width:960px}
.fxe th{position:sticky;top:0;background:#0f1626;color:#d9a93e;font-weight:700;font-size:9.5px;letter-spacing:0;padding:4px 2px;text-align:center;white-space:nowrap;line-height:1.15;z-index:2}
.fxe th.l,.fxe td.l{text-align:left}
.fxe td{padding:3px 2px;line-height:1.2;text-align:center;border-radius:4px;color:#e9e3d4;white-space:nowrap;font-variant-numeric:tabular-nums}
.fxe td.sym{font-weight:800;color:#fff;cursor:pointer}.fxe td.sym small{display:block;color:#8b93a1;font-weight:500;font-size:9px;max-width:130px;overflow:hidden;text-overflow:ellipsis}
.fxe tr:hover td.sym{color:#d9a93e}
.fxe .c2,.fxe-legend .c2{background:#15803d;color:#fff;font-weight:700}.fxe .c1,.fxe-legend .c1{background:#1f9d55;color:#fff}
.fxe .c0,.fxe-legend .c0{background:#2a3040;color:#aab1bf}.fxe .cm1,.fxe-legend .cm1{background:#c2413b;color:#fff}.fxe .cm2,.fxe-legend .cm2{background:#991b1b;color:#fff;font-weight:700}
.fxe .cna,.fxe-legend .cna{background:#161c29;color:#4b5363}
.fxe .sc{font-weight:800;font-size:12px}.fxe .d1p{color:#22c55e;font-weight:700}.fxe .d1n{color:#ef4444;font-weight:700}
.fxe-b{display:inline-block;padding:1px 6px;border-radius:999px;font-weight:700;font-size:9.5px}
.fxe-b.vb{background:#15803d;color:#fff}.fxe-b.b{background:rgba(34,197,94,.18);color:#4ade80;border:1px solid rgba(34,197,94,.45)}
.fxe-b.n{background:#2a3040;color:#cbd2dc}.fxe-b.s{background:rgba(239,68,68,.15);color:#f87171;border:1px solid rgba(239,68,68,.45)}.fxe-b.vs{background:#991b1b;color:#fff}
.fxe-legend{display:flex;flex-wrap:wrap;gap:6px;align-items:center;font-size:11px;color:#aab1bf;margin:8px 0}
.fxe-legend span.k{display:inline-block;width:22px;text-align:center;border-radius:4px;padding:2px 0;font-weight:700}
.fxe-chips{display:flex;flex-wrap:wrap;gap:5px;margin:6px 0}
.fxe-chips button{background:transparent;border:1px solid rgba(217,169,62,.45);color:#e9e3d4;border-radius:999px;padding:3px 9px;font-size:11.5px;cursor:pointer}
.fxe-chips button.on{background:#d9a93e;color:#0f1626;border-color:#d9a93e;font-weight:700}
.fxe-box.fxe-max{position:fixed;inset:0;z-index:9999;background:#0b0f19;padding:14px 20px;overflow:auto}
.fxe-box.fxe-max .fxe-wrap{max-height:calc(100vh - 110px);overflow:auto}
.fxe-box.fxe-max .fxe-note{display:none}

.fxe-fs{margin-left:auto;background:#d9a93e!important;color:#0f1626!important;border-color:#d9a93e!important;font-weight:700}
.fxe-note{font-size:12.5px;color:#8b93a1;line-height:1.5;margin:8px 0 0}
.cot{border-collapse:separate;border-spacing:0 2px;width:100%;font-size:13.5px;min-width:1100px}
.cot th{color:#d9a93e;font-size:11.5px;text-align:right;padding:8px 10px;white-space:nowrap;font-weight:700;letter-spacing:.3px}
.cot td{padding:9px 10px;text-align:right;background:#111827;color:#e9e3d4;white-space:nowrap;font-variant-numeric:tabular-nums}
.cot th.l,.cot td.l{text-align:left}.cot td.l b{color:#fff}.cot td.l small{display:block;color:#8b93a1;font-size:11px}
.cot .pos{color:#4ade80}.cot small.sub{display:block;color:#8b93a1;font-size:11px;font-weight:500}
.cot .lsbar{display:inline-block;width:46px;height:8px;border-radius:4px;background:#c2413b;vertical-align:middle;margin-right:6px;overflow:hidden}.cot .lsbar i{display:block;height:100%;background:#1f9d55}.cot .neg{color:#f87171}
.cot .bar{position:relative;width:80px;height:10px;background:#2a3040;border-radius:6px;display:inline-block;vertical-align:middle;margin-right:6px}
.cot .bar i{position:absolute;top:-3px;width:4px;height:16px;border-radius:2px;background:#d9a93e}
.cot-g{color:#d9a93e;font-weight:800;font-size:14px;letter-spacing:.5px;margin:18px 0 6px}
`;
  if (!document.getElementById("fxe-css")) { const st = document.createElement("style"); st.id = "fxe-css"; st.textContent = css; document.head.appendChild(st); }

  const cellCls = v => v == null ? "cna" : v >= 2 ? "c2" : v === 1 ? "c1" : v === 0 ? "c0" : v === -1 ? "cm1" : "cm2";
  const sgn = v => v == null ? "·" : (v > 0 ? "+" : v < 0 ? "" : "+") + v;
  const biasCls = b => ({ "Very Bullish": "vb", Bullish: "b", Neutral: "n", Bearish: "s", "Very Bearish": "vs" }[b] || "n");
  const date = s => { if (!s) return "—"; const d = new Date(s); return isNaN(d) ? esc(s) : d.toLocaleDateString("en-ZA", { day: "numeric", month: "short", year: "numeric" }); };
  const big = n => n == null ? "—" : Math.abs(n) >= 1e6 ? (n / 1e6).toFixed(2) + "m" : Math.abs(n) >= 1e3 ? Math.round(n / 1e3).toLocaleString("en-ZA") + "k" : Math.round(n).toLocaleString("en-ZA");
  const signed = n => n == null ? "—" : (n > 0 ? "+" : n < 0 ? "−" : "") + big(Math.abs(n));

  const GROUPS = [["all", "All"], ["usd", "USD pairs"], ["zar", "Rand"], ["cross", "Crosses"], ["metal", "Gold & silver"]];
  const inGroup = (r, g) => g === "all" ? true : g === "metal" ? r.kind === "metal" : g === "zar" ? /ZAR/.test(r.code) : g === "usd" ? r.kind === "fx" && /USD|DXY/.test(r.code) : r.kind === "fx" && !/USD|DXY/.test(r.code);

  function scorecard(d, o) {
    o = o || {};
    if (!d || !(d.rows || []).length) return `<div class="fxe-note">The forex scorecard arrives after the next Forex &amp; Commodities scan.</div>`;
    const g = o.filter || "all", rows = d.rows.filter(r => inGroup(r, g));
    const cols = d.cols || [];
    const head = `<tr><th>1 Day<br>Change</th><th class="l">Symbol</th><th>Bias</th><th>Score</th>${cols.map(c => `<th>${esc(c[1]).replace(" / ", "<br>")}</th>`).join("")}</tr>`;
    const body = rows.map(r => `<tr><td class="${r.d1 > 0 ? "d1p" : r.d1 < 0 ? "d1n" : ""}">${r.d1 == null ? "—" : (r.d1 > 0 ? "+" : "") + r.d1}</td>
      <td class="l sym" data-act="${esc(o.rowAct || "fxeRow")}" data-cls="${r.kind === "metal" ? "cm" : "fx"}" data-code="${esc(r.code)}">${esc(r.label)}<small>${esc(r.n || "")}</small></td>
      <td><span class="fxe-b ${biasCls(r.bias)}">${esc(r.bias)}</span></td><td class="sc">${r.score > 0 ? "+" : ""}${r.score}</td>
      ${cols.map(c => { const v = (r.cells || {})[c[0]]; const t = c[0] === "season" && r.season ? ` title="Last ${r.season.years} years: up ${Math.round(r.season.up * 100)}% of the time, average ${(r.season.avg * 100).toFixed(2)}% over the next month"` : ""; return `<td class="${cellCls(v)}"${t}>${sgn(v)}</td>`; }).join("")}</tr>`).join("");
    const chips = `<div class="fxe-chips" role="group">${GROUPS.map(([k, l]) => `<button class="${g === k ? "on" : ""}" data-act="${esc(o.filterAct || "fxeFilter")}" data-f="${k}">${l} · ${d.rows.filter(r => inGroup(r, k)).length}</button>`).join("")}${fsBtn()}</div>`;
    const legend = `<div class="fxe-legend"><span class="k c2">+2</span><span class="k c1">+1</span> bullish for the pair · <span class="k c0">0</span> neutral · <span class="k cm1">−1</span><span class="k cm2">−2</span> bearish · <span class="k cna">·</span> no data yet</div>`;
    return `<div class="fxe-box${MAX ? " fxe-max" : ""}">` + chips + legend + `<div class="fxe-wrap"><table class="fxe"><thead>${head}</thead><tbody>${body}</tbody></table></div>
      <p class="fxe-note"><b>How it scores.</b> Each column is −2 to +2 for the pair (base currency minus quote currency): <b>Trend</b> = LRC chart trend · <b>Seasonality</b> = how often the pair rose over the next month in the last 10 years (70%+ = +1) · <b>COT</b> = speculators net long/short and adding/cutting (CFTC) · <b>economic columns</b> = latest release vs forecast (beat = +1 for that currency; hot inflation counts as bullish because it means higher rates; higher unemployment or claims bearish) · <b>Interest Rates</b> = central-bank stance plus the rate gap. Gold and silver use the US reading inverted. <b>Bias:</b> 7+ Very Bullish · 4 to 6 Bullish · −3 to 3 Neutral · −4 to −6 Bearish · −7 or less Very Bearish. Crowd sentiment is not included (no reliable free feed). Built ${date(d.generated)} · macro ${date(d.asOf && d.asOf.macro)} · chart scan ${date(d.asOf && d.asOf.scan)} · COT ${date(d.asOf && d.asOf.cot)}. Research and education, not financial advice.</p></div>`;
  }

  const COT_G = ["Currencies", "Metals & energy", "US indices", "US Treasuries"];
  function spark(h) {
    if (!h || h.length < 2) return "";
    const v = h.map(x => x.net), lo = Math.min(...v, 0), hi = Math.max(...v, 0), W = 110, H = 26, y = n => H - 2 - (H - 4) * (n - lo) / ((hi - lo) || 1);
    const pts = v.map((n, i) => `${(i * W / (v.length - 1)).toFixed(1)},${y(n).toFixed(1)}`).join(" ");
    return `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" style="vertical-align:middle"><line x1="0" x2="${W}" y1="${y(0)}" y2="${y(0)}" stroke="#4b5363" stroke-dasharray="2 2"/><polyline points="${pts}" fill="none" stroke="${v[v.length - 1] >= 0 ? "#22c55e" : "#ef4444"}" stroke-width="1.8"/></svg>`;
  }
  function cot(d, o) {
    o = o || {};
    if (!d || !(d.rows || []).length) return `<div class="fxe-note">COT data arrives after the next run (the CFTC publishes every Friday).</div>`;
    const g = o.group || "all";
    const chips = `<div class="fxe-chips" role="group">${[["all", "All markets"]].concat(COT_G.map(x => [x, x])).map(([k, l]) => `<button class="${g === k ? "on" : ""}" data-act="${esc(o.groupAct || "cotGroup")}" data-f="${esc(k)}">${esc(l)}</button>`).join("")}${fsBtn()}</div>`;
    const tbl = grp => { const rs = d.rows.filter(r => r.group === grp); if (!rs.length) return "";
      return `<div class="cot-g">${esc(grp.toUpperCase())} <span style="color:#8b93a1;font-weight:500;font-size:12px;letter-spacing:0">· report of ${date(rs[0].date)}</span></div><div class="fxe-wrap" style="background:transparent;border:0"><table class="cot"><thead><tr><th class="l">Market</th><th>Long</th><th>Short</th><th>Δ Long</th><th>Δ Short</th><th>Long % / Short %</th><th>Δ Long %</th><th>Net position</th><th>Δ Net</th><th>Open interest</th><th>Δ OI</th><th class="l">COT index (52 wk)</th><th class="l">Net, last 26 weeks</th></tr></thead><tbody>
      ${rs.map(r => `<tr><td class="l"><b>${esc(r.name)}</b><small>${esc(r.key)}</small></td><td>${big(r.long)}</td><td>${big(r.short)}</td>
        <td class="${r.dLong > 0 ? "pos" : r.dLong < 0 ? "neg" : ""}">${signed(r.dLong)}</td><td class="${r.dShort > 0 ? "neg" : r.dShort < 0 ? "pos" : ""}">${signed(r.dShort)}</td>
        <td>${r.longPct == null ? "—" : `<span class="lsbar"><i style="width:${r.longPct}%"></i></span><span class="pos">${r.longPct.toFixed(1)}%</span> / <span class="neg">${(100 - r.longPct).toFixed(1)}%</span>`}</td>
        <td class="${r.dLongPct > 0 ? "pos" : r.dLongPct < 0 ? "neg" : ""}">${r.dLongPct == null ? "—" : (r.dLongPct > 0 ? "+" : "") + r.dLongPct.toFixed(2) + " pts"}</td>
        <td class="${r.net > 0 ? "pos" : r.net < 0 ? "neg" : ""}"><b>${signed(r.net)}</b><small class="sub">${r.netOI == null ? "" : (r.netOI > 0 ? "+" : "") + r.netOI.toFixed(1) + "% of OI"}</small></td><td class="${r.chg > 0 ? "pos" : r.chg < 0 ? "neg" : ""}">${signed(r.chg)}</td>
        <td>${big(r.oi)}</td><td class="${r.dOI > 0 ? "pos" : r.dOI < 0 ? "neg" : ""}">${signed(r.dOI)}</td>
        <td class="l"><span class="bar"><i style="left:calc(${r.cotIndex}% - 2px)"></i></span>${r.cotIndex}${r.cotIndex >= 90 ? ` <span class="pos">52-wk high</span>` : r.cotIndex <= 10 ? ` <span class="neg">52-wk low</span>` : ""}</td><td class="l">${spark(r.hist)}</td></tr>`).join("")}</tbody></table></div>`; };
    return `<div class="fxe-box${MAX ? " fxe-max" : ""}">` + chips + (g === "all" ? COT_G.map(tbl).join("") : tbl(g)) +
      `<p class="fxe-note"><b>How to read it.</b> Positions of <b>non-commercial traders</b> (large speculators such as hedge funds) in US futures, from the CFTC Commitments of Traders report. Positions are as of Tuesday and published on Friday. <b>Net</b> = long minus short contracts. <b>Δ</b> = change since last week's report (more longs = green, more shorts = red). <b>Δ OI</b> = change in open interest: rising open interest with a move shows new money behind it. <b>COT index</b> = where this week's net position sits in its 52-week range (0 = most short of the year, 100 = most long); readings above 90 or below 10 are crowded and can mean a reversal is near. For currencies, a long position is a bet on that currency against the US dollar. Latest report ${date(d.rows[0].date)} · source: CFTC (publicreporting.cftc.gov). Research and education, not financial advice.</p></div>`;
  }
  // full screen: fixed overlay over the whole window (and the browser's full-screen mode where allowed)
  let MAX = false;
  function fsBtn() { return `<button class="fxe-fs" onclick="LRCFX.full(this)">${MAX ? "✕ Exit full screen" : "⤢ Full screen"}</button>`; }
  function full(btn) {
    MAX = !MAX;
    const box = btn.closest(".fxe-box"); if (box) box.classList.toggle("fxe-max", MAX);
    document.querySelectorAll(".fxe-fs").forEach(b => b.textContent = MAX ? "✕ Exit full screen" : "⤢ Full screen");
    document.body.style.overflow = MAX ? "hidden" : "";
    try { if (MAX && !document.fullscreenElement && document.documentElement.requestFullscreen) document.documentElement.requestFullscreen().catch(() => {}); else if (!MAX && document.fullscreenElement) document.exitFullscreen().catch(() => {}); } catch (e) {}
  }
  document.addEventListener("keydown", e => { if (e.key === "Escape" && MAX) { const b = document.querySelector(".fxe-fs"); if (b) full(b); } });
  document.addEventListener("fullscreenchange", () => { if (!document.fullscreenElement && MAX) { const b = document.querySelector(".fxe-fs"); if (b) full(b); } });
  window.LRCFX = { scorecard, cot, full };
})();
