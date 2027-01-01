/* LRC Stock Scorecard (shared by the Workplace Top picks and the public Top Picks page). Same look as the Forex Scorecard.
   window.LRCSTK.html(data, {market, href})  -> HTML       data = data/scan/stock_scorecard.json (agents/tools/stock_score.py)
   The box re-draws itself when filters, sorting or search change, so the host page only has to insert the HTML once.
   Scores only: no entries, stops, targets or setups. Research and education, not financial advice. */
(function () {
  const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const css = `
.stk-box{color:#e9e3d4;background:#0b0f19;border-radius:14px;padding:10px 14px 14px;font-family:inherit}
.stk-box *{box-sizing:border-box}
.stk-wrap{overflow:auto;border:1px solid rgba(217,169,62,.35);border-radius:12px;background:#0d1320;max-height:78vh}
.stk{border-collapse:separate;border-spacing:1px;width:100%;font-size:11px;min-width:1040px;table-layout:auto}
.stk th{border:0;position:sticky;top:0;z-index:2;background:#0f1626;color:#d9a93e;font-weight:700;font-size:9.5px;letter-spacing:0;padding:4px 2px;text-align:center;white-space:nowrap;line-height:1.15;cursor:pointer;user-select:none}
.stk thead tr.g th{top:0;font-size:9px;letter-spacing:.6px;color:#0f1626;background:#d9a93e;cursor:default;padding:2px}
.stk thead tr.g th.x{background:#0f1626}
.stk thead tr.h th{top:16px}
.stk th.on{color:#fff;text-decoration:underline}
.stk th.l,.stk td.l{text-align:left}
.stk td{border:0;padding:3px 2px;line-height:1.2;text-align:center;border-radius:4px;color:#e9e3d4;white-space:nowrap;font-variant-numeric:tabular-nums}
.stk td.sym{position:sticky;left:0;z-index:1;background:#0d1320;font-weight:800;color:#fff;min-width:112px;max-width:135px;overflow:hidden;text-overflow:ellipsis}
.stk td.sym a{color:#fff;text-decoration:none}.stk tr:hover td.sym a{color:#d9a93e}
.stk td.sym small{display:block;color:#8b93a1;font-weight:500;font-size:9px;overflow:hidden;text-overflow:ellipsis}
.stk .c2,.stk-legend .c2{background:#15803d;color:#fff;font-weight:700}.stk .c1,.stk-legend .c1{background:#1f9d55;color:#fff}
.stk .c0,.stk-legend .c0{background:#2a3040;color:#aab1bf}.stk .cm1,.stk-legend .cm1{background:#c2413b;color:#fff}.stk .cm2,.stk-legend .cm2{background:#991b1b;color:#fff;font-weight:700}
.stk .cna,.stk-legend .cna{background:#161c29;color:#4b5363}
.stk .sc{font-weight:800;font-size:12px}.stk .sub{font-weight:700;color:#cbd2dc}.stk .p{color:#22c55e;font-weight:700}.stk .n{color:#ef4444;font-weight:700}
.stk-b{display:inline-block;padding:1px 6px;border-radius:999px;font-weight:700;font-size:9.5px}
.stk-b.vb{background:#15803d;color:#fff}.stk-b.b{background:rgba(34,197,94,.18);color:#4ade80;border:1px solid rgba(34,197,94,.45)}
.stk-b.nn{background:#2a3040;color:#cbd2dc}.stk-b.s{background:rgba(239,68,68,.15);color:#f87171;border:1px solid rgba(239,68,68,.45)}.stk-b.vs{background:#991b1b;color:#fff}
.stk-ctl{display:flex;flex-wrap:wrap;gap:5px;align-items:center;margin:6px 0}
.stk-box .stk-ctl button{width:auto;margin:0;line-height:1.2;box-shadow:none;background:transparent;border:1px solid rgba(217,169,62,.45);color:#e9e3d4;border-radius:999px;padding:3px 9px;font-size:11.5px;cursor:pointer}
.stk-box .stk-ctl button.on{background:#d9a93e;color:#0f1626;border-color:#d9a93e;font-weight:700}
.stk-box .stk-ctl select,.stk-box .stk-ctl input{width:auto;max-width:220px;margin:0;height:auto;line-height:1.2;box-shadow:none;background:#0f1626;border:1px solid rgba(217,169,62,.45);color:#e9e3d4;border-radius:999px;padding:3px 9px;font-size:11.5px}
.stk-box .stk-ctl input{width:150px}.stk-ctl .sep{width:1px;height:22px;background:rgba(217,169,62,.3);margin:0 4px}
.stk-box .stk-fs{margin-left:auto!important;background:#d9a93e!important;color:#0f1626!important;border-color:#d9a93e!important;font-weight:700}
.stk-legend{display:flex;flex-wrap:wrap;gap:6px;align-items:center;font-size:11px;color:#aab1bf;margin:6px 0 8px}
.stk-legend span.k{display:inline-block;width:22px;text-align:center;border-radius:4px;padding:2px 0;font-weight:700}
.stk-note{font-size:12.5px;color:#8b93a1;line-height:1.5;margin:8px 0 0}
.stk-box .stk-more{width:auto;display:block;margin:10px auto 0;background:transparent;border:1px solid rgba(217,169,62,.45);color:#d9a93e;border-radius:999px;padding:6px 16px;cursor:pointer;font-weight:700}
.stk-box.stk-max{position:fixed;inset:0;z-index:9999;border-radius:0;padding:14px 20px;overflow:auto}
.stk-box.stk-max .stk-wrap{max-height:calc(100vh - 120px)}
.stk-box.stk-max .stk-note{display:none}
.stk-count{font-size:12px;color:#8b93a1}
.stk tr.det td{background:#0f1626;white-space:normal;text-align:left;padding:12px 14px;border-radius:8px}
.stk-det{display:grid;grid-template-columns:1.25fr 1fr;gap:16px;font-size:12.5px;line-height:1.55;color:#d8dde6}
.stk-det h4{margin:0 0 6px;color:#d9a93e;font-size:11px;letter-spacing:.8px;text-transform:uppercase}
.stk-det p{margin:0 0 10px}.stk-det ul{margin:0 0 10px;padding-left:16px}.stk-det li{margin:2px 0}
.stk-det .pp{color:#4ade80;font-weight:700}.stk-det .nn{color:#f87171;font-weight:700}
.stk-det table{border-collapse:separate;border-spacing:1px;width:100%;font-size:11.5px}
.stk-det th{color:#8b93a1;font-weight:600;text-align:right;padding:3px 5px;white-space:nowrap}.stk-det th:first-child,.stk-det td:first-child{text-align:left}
.stk-det td{padding:3px 5px;text-align:right;white-space:nowrap;background:#121a2b;border-radius:3px}
.stk-det td a{color:#fff;font-weight:700;text-decoration:none}.stk-det td a:hover{color:#d9a93e}
.stk-det small{color:#8b93a1}.stk td.sym.op{cursor:pointer}.stk td.sym.op:hover{color:#d9a93e}
@media(max-width:900px){.stk-det{grid-template-columns:1fr}}

`;
  if (!document.getElementById("stk-css")) { const st = document.createElement("style"); st.id = "stk-css"; st.textContent = css; document.head.appendChild(st); }

  const cellCls = v => v == null ? "cna" : v >= 1.5 ? "c2" : v >= 0.5 ? "c1" : v > -0.5 ? "c0" : v > -1.5 ? "cm1" : "cm2";
  const sgn = v => v == null ? "·" : (v > 0 ? "+" : "") + (Number.isInteger(v) ? v : v.toFixed(1));
  const biasCls = b => ({ "Very Bullish": "vb", Bullish: "b", Neutral: "nn", Bearish: "s", "Very Bearish": "vs" }[b] || "nn");
  const date = s => { if (!s) return "—"; const d = new Date(s); return isNaN(d) ? esc(s) : d.toLocaleDateString("en-ZA", { day: "numeric", month: "short", year: "numeric" }); };
  const PCT = new Set(["momentum", "tgt_up", "inst", "short_float", "rev_growth", "eps_growth", "eps_cagr3", "roe", "profit_margin", "div_yield"]);
  const MULT = new Set(["tpe", "fpe", "ps", "pfcf", "ev_ebitda", "current_ratio"]);
  const TREND = { 2: "strong uptrend", 1: "uptrend", 0: "flat", "-1": "downtrend", "-2": "strong downtrend" };
  function raw(k, v) {
    if (v == null) return "no data";
    if (k === "trend") return TREND[v] || String(v);
    if (PCT.has(k)) return (v * 100).toFixed(1) + "%";
    if (MULT.has(k)) return v.toFixed(1) + "×";
    if (k === "stretch") return "RSI " + v.toFixed(0);
    if (k === "volume") return v.toFixed(2) + "× up-day vs down-day volume";
    if (k === "rec_mean") return v.toFixed(2) + " (1 = strong buy · 3 = hold · 5 = sell)";
    if (k === "de") return v.toFixed(0) + "%";
    return String(v);
  }

  // module state: survives the host page re-drawing itself
  const ST = { m: null, bias: "all", sec: "all", liq: false, ix: "", q: "", sort: "score", dir: -1, view: "stocks", lim: 300 };
  let DATA = null, OPT = {}, MAX = false;
  const BIAS = ["all", "Very Bullish", "Bullish", "Neutral", "Bearish", "Very Bearish"];

  // nulls always last; dir -1 = high to low
  const cmp = key => (a, b) => { const x = key(a), y = key(b), tie = String(a.t || a.sec).localeCompare(String(b.t || b.sec));
    if (x == null || y == null) return x == null && y == null ? tie : x == null ? 1 : -1;
    return (typeof x === "string" ? x.localeCompare(y) : x - y) * ST.dir || tie; };
  function rowsNow() {
    const d = DATA, q = ST.q.trim().toLowerCase(), ci = d.cols.findIndex(c => c[0] === ST.sort);
    let rs = d.rows.filter(r => (ST.m === "all" || r.m === ST.m) && (!ST.liq || r.liq) && (!ST.ix || r.ix === ST.ix) && (ST.bias === "all" || r.bias === ST.bias) && (ST.sec === "all" || r.sec === ST.sec) &&
      (!q || r.t.toLowerCase().includes(q) || String(r.n || "").toLowerCase().includes(q)));
    const key = ci >= 0 ? r => r.c[ci] : ST.sort === "bias" ? r => r.score : r => r[ST.sort];
    rs.sort(cmp(key));
    return rs;
  }
  function head(d, first) {
    const gs = d.groups.map(([g, l]) => [l, d.cols.filter(c => c[2] === g).length]);
    const th = (k, l, cls, tip) => `<th class="${cls || ""}${ST.sort === k ? " on" : ""}" data-stk="sort" data-k="${k}"${tip ? ` title="${esc(tip)}"` : ""}>${l}${ST.sort === k ? (ST.dir < 0 ? " ▼" : " ▲") : ""}</th>`;
    return `<tr class="g"><th class="x" colspan="${first.length}"></th>${gs.map(([l, n]) => `<th colspan="${n}">${esc(l.toUpperCase())}</th>`).join("")}</tr>
      <tr class="h">${first.map(a => th(...a)).join("")}${d.cols.map(c => th(c[0], esc(c[1]).replace(/ (?=\S+$)/, "<br>"), "", c[3])).join("")}</tr>`;
  }
  function stocks() {
    const d = DATA, rs = rowsNow(), shown = rs.slice(0, ST.lim), href = OPT.href || (t => "analyzer.html?t=" + encodeURIComponent(t));
    const first = [["t", "Symbol", "l"], ["chg", "1D<br>chg"], ["score", "Score", "", "Sum of all 21 readings (−42 to +42)"], ["bias", "Bias"], ["bus", "Busi-<br>ness", "", "Valuation + growth + quality + income: the company itself"], ["mkt", "Mar-<br>ket", "", "Technical + sentiment: how the market is treating the share"], ["dw", "Δ<br>week", "", "Change in the score since " + date(d.weekOf)]];
    const body = shown.map(r => `<tr><td class="l sym"><a href="${esc(href(r.t))}" ${OPT.newTab ? 'target="_blank" rel="noopener"' : ""}>${esc(r.t.replace(/\.JO$/, ""))}</a><small title="${esc(r.n)} · ${esc(r.sec)}">${esc(r.n || "")} · ${esc(r.sec || "")}</small></td>
      <td class="${r.chg > 0 ? "p" : r.chg < 0 ? "n" : ""}">${r.chg == null ? "—" : ((x => x === "-0.0" ? "0.0" : (r.chg > 0 && x !== "0.0" ? "+" : "") + x)((r.chg * 100).toFixed(1))) + "%"}</td>
      <td class="sc" title="${r.k} of 21 readings have data">${r.score > 0 ? "+" : ""}${r.score}</td><td><span class="stk-b ${biasCls(r.bias)}">${esc(r.bias)}</span></td>
      <td class="sub">${sgn(r.bus)}</td><td class="sub">${sgn(r.mkt)}</td><td class="${r.dw > 0 ? "p" : r.dw < 0 ? "n" : ""}">${r.dw == null ? "new" : sgn(r.dw)}</td>
      ${r.c.map((v, i) => `<td class="${cellCls(v)}" title="${esc(d.cols[i][1])}: ${esc(raw(d.cols[i][0], r.x[i]))}${v == null ? "" : " · score " + sgn(v)}">${sgn(v)}</td>`).join("")}</tr>`).join("");
    return `<div class="stk-wrap"><table class="stk"><thead>${head(d, first)}</thead><tbody>${body || `<tr><td colspan="40" class="l" style="padding:14px">No stocks match these filters.</td></tr>`}</tbody></table></div>
      ${rs.length > shown.length ? `<div style="text-align:center"><button class="stk-more" style="display:inline-block;margin:10px 4px 0" data-stk="more">Show 500 more · ${shown.length} of ${rs.length}</button><button class="stk-more" style="display:inline-block;margin:10px 4px 0" data-stk="all">Show all ${rs.length}</button></div>` : `<p class="stk-count" style="text-align:center;margin:8px 0 0">Showing all ${rs.length} stocks</p>`}`;
  }
  function sectors() {
    const d = DATA, rs = d.sectors.filter(s => ST.m === "all" || s.m === ST.m), ci = d.cols.findIndex(c => c[0] === ST.sort);
    rs.sort(cmp(ci >= 0 ? s => s.c[ci] : s => s[ST.sort]));
    const first = [["sec", "Sector", "l"], ["n", "Stocks"], ["score", "Avg score"], ["bus", "Busi-<br>ness"], ["mkt", "Mar-<br>ket"]];
    return `<div class="stk-wrap"><table class="stk"><thead>${head(d, first)}</thead><tbody>${rs.map(s => `<tr><td class="l sym" style="cursor:pointer" data-stk="gosec" data-m="${esc(s.m)}" data-s="${esc(s.sec)}">${esc(s.sec)}<small>${s.m === "JSE" ? "JSE" : "New York"} · tap to list the stocks</small></td><td>${s.n}</td>
      <td class="sc">${sgn(s.score)}</td><td class="sub">${sgn(s.bus)}</td><td class="sub">${sgn(s.mkt)}</td>${s.c.map((v, i) => `<td class="${cellCls(v)}" title="${esc(d.cols[i][1])}: sector average ${sgn(v)}">${sgn(v)}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;
  }
  function body() { return ST.view === "sectors" ? sectors() : stocks(); }
  function html(d, o) {
    o = o || {};
    if (!d || !(d.rows || []).length) return `<div class="stk-note">The stock scorecard arrives after the next LRC Stock Scanner run.</div>`;
    DATA = d; OPT = o;
    if (ST.m == null) ST.m = o.market || "US";
    const secs = [...new Set(d.rows.filter(r => (ST.m === "all" || r.m === ST.m) && r.sec).map(r => r.sec))].sort();
    if (ST.sec !== "all" && !secs.includes(ST.sec)) ST.sec = "all";
    const n = (m) => d.rows.filter(r => (m === "all" || r.m === m) && (!ST.liq || r.liq)).length;
    const b = (act, v, l, on) => `<button class="${on ? "on" : ""}" data-stk="${act}" data-v="${esc(v)}">${l}</button>`;
    const ctl = `<div class="stk-ctl" role="group">${b("m", "US", "New York · " + n("US"), ST.m === "US")}${b("m", "JSE", "JSE · " + n("JSE"), ST.m === "JSE")}${b("m", "all", "Both", ST.m === "all")}<span class="sep"></span>${b("ix", ST.ix === "sp500" ? "" : "sp500", "S&amp;P 500" + (ST.ix === "sp500" ? " ✓" : ""), ST.ix === "sp500")}${b("ix", ST.ix === "jse100" ? "" : "jse100", "JSE Top 100" + (ST.ix === "jse100" ? " ✓" : ""), ST.ix === "jse100")}<span class="sep"></span>
      ${b("view", "stocks", "Stocks", ST.view === "stocks")}${b("view", "sectors", "Sector averages", ST.view === "sectors")}<span class="sep"></span>
      ${b("liq", ST.liq ? "0" : "1", ST.liq ? "Most traded only ✓" : "Most traded only", ST.liq)}
      <select data-stk="bias" aria-label="Bias">${BIAS.map(x => `<option value="${esc(x)}" ${ST.bias === x ? "selected" : ""}>${x === "all" ? "Any bias" : esc(x)}</option>`).join("")}</select>
      <select data-stk="sec" aria-label="Sector"><option value="all">All sectors</option>${secs.map(s => `<option ${ST.sec === s ? "selected" : ""}>${esc(s)}</option>`).join("")}</select>
      <input data-stk="q" type="search" placeholder="Find a ticker or name" value="${esc(ST.q)}" aria-label="Search">
      <button class="stk-fs" data-stk="full">${MAX ? "✕ Exit full screen" : "⤢ Full screen"}</button></div>`;
    const legend = `<div class="stk-legend"><span class="k c2">+2</span><span class="k c1">+1</span> strong vs its sector · <span class="k c0">0</span> in line · <span class="k cm1">−1</span><span class="k cm2">−2</span> weak · <span class="k cna">·</span> no data · hover any cell for the number behind it · tap a column to sort · tap a ticker to open it in the Analyzer</div>`;
    const note = `<p class="stk-note"><b>How it scores.</b> Every stock gets 21 readings, each −2 to +2, scored against the other companies in its own sector (a bank is compared with banks, a miner with miners). <b>Technical:</b> trend (price vs its 50- and 200-day averages), 6-month momentum, over-extension (RSI: stretched above 70 = −1, washed out below 30 = +1) and up-day vs down-day volume. <b>Sentiment:</b> analysts' average rating and upside to their median target, institutional ownership and short interest (a high short interest scores negative). <b>Valuation:</b> cheaper than the sector scores higher. <b>Growth, Quality &amp; health, Income:</b> stronger than the sector scores higher; less debt scores higher. <b>Score</b> = the sum (−42 to +42); <b>Business</b> = valuation + growth + quality + income (the company); <b>Market</b> = technical + sentiment (the share price). <b>Bias:</b> ${esc(d.bias)}. Missing data shows as · and counts as 0, so check how many readings a stock has (hover the score). Every stock the LRC Stock Scanner covers is listed. <b>S&amp;P 500</b> = the index members; <b>JSE Top 100</b> = the 100 largest JSE shares by market value; "Most traded only" narrows it to the ${d.liquid.US} most traded New York and ${d.liquid.JSE} most traded JSE shares. Built ${date(d.generated)} from the LRC Stock Scanner; Δ week vs ${date(d.weekOf)}. A score describes the numbers today; it is not a recommendation to buy or sell. Research and education, not financial advice.</p>`;
    return `<div class="stk-box${MAX ? " stk-max" : ""}">${ctl}${legend}<div class="stk-body">${body()}</div>${note}</div>`;
  }
  function redraw(all) {
    document.querySelectorAll(".stk-box:not(.stb)").forEach(box => {
      if (all) { const t = document.createElement("div"); t.innerHTML = html(DATA, OPT); box.replaceWith(t.firstElementChild); }
      else box.querySelector(".stk-body").innerHTML = body();
    });
  }
  function full() {
    MAX = !MAX; document.body.style.overflow = MAX ? "hidden" : "";
    try { if (MAX && !document.fullscreenElement && document.documentElement.requestFullscreen) document.documentElement.requestFullscreen().catch(() => {}); else if (!MAX && document.fullscreenElement) document.exitFullscreen().catch(() => {}); } catch (e) {}
    redraw(true);
  }
  document.addEventListener("click", e => {
    const el = e.target.closest("[data-stk]"); if (!el || el.closest(".stb") || !DATA || el.tagName === "SELECT" || el.tagName === "INPUT") return;
    const a = el.dataset.stk, v = el.dataset.v;
    if (a === "m") { ST.m = v; if ((v === "JSE" && ST.ix === "sp500") || (v === "US" && ST.ix === "jse100")) ST.ix = ""; ST.lim = 300; return redraw(true); }
    if (a === "view") { ST.view = v; if (v === "sectors" && !["score", "bus", "mkt", "n"].includes(ST.sort) && !DATA.cols.some(c => c[0] === ST.sort)) ST.sort = "score"; return redraw(true); }
    if (a === "ix") { ST.ix = v; if (v === "sp500" && ST.m === "JSE") ST.m = "US"; if (v === "jse100" && ST.m === "US") ST.m = "JSE"; ST.lim = 300; return redraw(true); }
    if (a === "liq") { ST.liq = v === "1"; ST.lim = 300; return redraw(true); }
    if (a === "more") { ST.lim += 500; return redraw(false); }
    if (a === "all") { ST.lim = 1e6; return redraw(false); }
    if (a === "full") return full();
    if (a === "gosec") { ST.view = "stocks"; ST.m = el.dataset.m; ST.sec = el.dataset.s; ST.sort = "score"; ST.dir = -1; return redraw(true); }
    if (a === "sort") { const k = el.dataset.k; if (ST.sort === k) ST.dir = -ST.dir; else { ST.sort = k; ST.dir = k === "t" || k === "sec" ? 1 : -1; } return redraw(true); }
  });
  document.addEventListener("change", e => {
    const el = e.target.closest("select[data-stk]"); if (!el || !DATA) return;
    ST[el.dataset.stk] = el.value; ST.lim = 300; redraw(true);
  });
  let qT = null;
  document.addEventListener("input", e => {
    const el = e.target.closest("input[data-stk=q]"); if (!el || !DATA) return;
    clearTimeout(qT); qT = setTimeout(() => { ST.q = el.value; ST.lim = 300; redraw(false); }, 150);
  });
  document.addEventListener("keydown", e => { if (e.key === "Escape" && MAX && !BMAX) full(); });
  document.addEventListener("fullscreenchange", () => { if (!document.fullscreenElement && MAX && !BMAX) full(); });

  /* ---------- ETF & Commodities scorecards (same look), data = data/scan/asset_scorecard.json ---------- */
  const BS = {}, BD = {}, BO = {}; let BMAX = null;
  const BRAW = (k, v) => v == null ? "no data" : typeof v === "string" ? v : k === "trend" || k === "momentum" || k === "volume" ? "LRC reading " + sgn(v)
    : k === "stretch" ? "RSI " + Number(v).toFixed(0) : k === "range" ? Math.round(v * 100) + "% of the way from the 52-week low to the high"
    : (v * 100).toFixed(1) + "%";
  function bRows(key) {
    const d = BD[key], b = d.boards[key], st = BS[key], q = st.q.trim().toLowerCase(), ci = b.cols.findIndex(c => c[0] === st.sort);
    const rs = b.rows.filter(r => (st.m === "all" || r.m === st.m) && (st.g === "all" || r.g === st.g) && (st.bias === "all" || r.bias === st.bias) &&
      (!q || String(r.t).toLowerCase().includes(q) || String(r.n || "").toLowerCase().includes(q)));
    const key2 = ci >= 0 ? r => r.c[ci] : st.sort === "bias" ? r => r.score : st.sort.startsWith("sub_") ? r => (r.sub || {})[st.sort.slice(4)] : r => r[st.sort];
    const dir = st.dir;
    rs.sort((a, c) => { const x = key2(a), y = key2(c), tie = String(a.t).localeCompare(String(c.t));
      if (x == null || y == null) return x == null && y == null ? tie : x == null ? 1 : -1;
      return (typeof x === "string" ? x.localeCompare(y) : x - y) * dir || tie; });
    return rs;
  }
  function detail(r) {
    const why = r.why || { pos: [], neg: [] }, hl = r.hold || [];
    const li = (a, cls) => a.length ? a.map(([l, v, note]) => `<li><span class="${cls}">${sgn(v)}</span> ${esc(l)}${note ? ` <small>· ${esc(note)}</small>` : ""}</li>`).join("") : "<li><small>none</small></li>";
    const src = r.hsrc === "estimate" ? "Largest companies in what it tracks (LRC estimate from the Stock Scanner, not the issuer's list)" : r.hsrc === "proxy" ? "Top holdings (LRC estimate; weights not published)" : "Top holdings from the issuer's list";
    const hold = hl.length ? `<table><thead><tr><th>Company</th><th>Weight</th><th>Score</th><th>Bias</th><th>Business</th><th>Market</th><th>Δ week</th></tr></thead><tbody>${hl.map(h => `<tr><td>${h.sc != null ? `<a href="analyzer.html?t=${encodeURIComponent(h.t)}">${esc(String(h.t).replace(/\.JO$/, ""))}</a>` : esc(String(h.t))} <small>${esc(h.n || "")}</small></td><td>${h.w ? (h.w * 100).toFixed(1) + "%" : "—"}</td>
      <td class="${h.sc > 0 ? "pp" : h.sc < 0 ? "nn" : ""}">${h.sc == null ? "<small>not scanned</small>" : sgn(h.sc)}</td><td>${h.b ? `<span class="stk-b ${biasCls(h.b)}">${esc(h.b)}</span>` : "—"}</td><td>${h.bus == null ? "—" : sgn(h.bus)}</td><td>${h.mkt == null ? "—" : sgn(h.mkt)}</td><td>${h.dw == null ? "—" : sgn(h.dw)}</td></tr>`).join("")}</tbody></table><p style="margin-top:6px"><small>${esc(src)}${r.hnote ? " · fundamentals from " + esc(r.hnote) : ""}. Scores are from the LRC Stock Scorecard; tap a company to analyse it.</small></p>` : `<p><small>No company holdings for this ETF (commodity, bond or an index we don't scan).</small></p>`;
    return `<div class="stk-det"><div><h4>Analyst read</h4><p>${esc(r.th || "")}</p><div style="display:grid;grid-template-columns:1fr 1fr;gap:12px"><div><h4>Why it scores up</h4><ul>${li(why.pos, "pp")}</ul></div><div><h4>What holds it back</h4><ul>${li(why.neg, "nn")}</ul></div></div>
      <p><small>Rules-based read of the scores, written for research and education. It describes the numbers; it is not a recommendation to buy or sell.</small></p></div><div><h4>What it holds</h4>${hold}</div></div>`;
  }
  function bBody(key) {
    const d = BD[key], b = d.boards[key], st = BS[key], o = BO[key], rs = bRows(key), href = o.href;
    const cols = b.cols, groups = b.groups, n2 = cols.length * 2;
    const short = l => l.replace("Fundamentals", "Fund.").replace("Performance", "Perf.").replace("Technical", "Tech.");
    const first = [["t", "Symbol", "l"], ["chg", "1D<br>chg"], ["score", "Score", "", `Sum of the ${cols.length} readings (−${n2} to +${n2})`], ["bias", "Bias"]]
      .concat(groups.map(([g, l]) => ["sub_" + g, short(l), "", l + " subtotal"])).concat([["dw", "Δ<br>week", "", "Change in the score since " + date(b.weekOf)]]);
    const gs = groups.map(([g, l]) => [l, cols.filter(c => c[2] === g).length]);
    const th = (k, l, cls, tip) => `<th class="${cls || ""}${st.sort === k ? " on" : ""}" data-stb="sort" data-b="${key}" data-k="${k}"${tip ? ` title="${esc(tip)}"` : ""}>${l}${st.sort === k ? (st.dir < 0 ? " ▼" : " ▲") : ""}</th>`;
    const head = `<tr class="g"><th class="x" colspan="${first.length}"></th>${gs.map(([l, n]) => `<th colspan="${n}">${esc(l.toUpperCase())}</th>`).join("")}</tr><tr class="h">${first.map(a => th(...a)).join("")}${cols.map(c => th(c[0], esc(c[1]).replace(/ (?=\S+$)/, "<br>"), "", c[3])).join("")}</tr>`;
    const body = rs.map(r => { const lab = esc(String(r.t).replace(/\.JO$/, "")), link = href ? href(r) : null;
      const can = !!(r.th || (r.hold || []).length);
      return `<tr><td class="l sym${can ? " op" : ""}"${can ? ` data-stb="open" data-b="${key}" data-t="${esc(r.t)}" title="Tap for the analyst read and what it holds"` : ""}>${link ? `<a href="${esc(link)}">${lab}</a>` : lab}${can ? ` <span style="color:#d9a93e;font-size:9px">${st.open === r.t ? "▲" : "▼"}</span>` : ""}<small title="${esc(r.n)}">${esc(r.n || "")}${r.g ? " · " + esc(r.g) : ""}</small></td>
      <td class="${r.chg > 0 ? "p" : r.chg < 0 ? "n" : ""}">${r.chg == null ? "—" : ((x => x === "-0.0" ? "0.0" : (r.chg > 0 && x !== "0.0" ? "+" : "") + x)((r.chg * 100).toFixed(1))) + "%"}</td>
      <td class="sc" title="${r.k} of ${cols.length} readings have data">${r.score > 0 ? "+" : ""}${r.score}</td><td><span class="stk-b ${biasCls(r.bias)}">${esc(r.bias)}</span></td>
      ${groups.map(([g]) => `<td class="sub">${sgn((r.sub || {})[g] ?? 0)}</td>`).join("")}<td class="${r.dw > 0 ? "p" : r.dw < 0 ? "n" : ""}">${r.dw == null ? "new" : sgn(r.dw)}</td>
      ${r.c.map((v, i) => `<td class="${cellCls(v)}" title="${esc(cols[i][1])}: ${esc(BRAW(cols[i][0], r.x[i]))}${v == null ? "" : " · score " + sgn(v)}">${sgn(v)}</td>`).join("")}</tr>${st.open === r.t ? `<tr class="det"><td colspan="${first.length + cols.length}">${detail(r)}</td></tr>` : ""}`; }).join("");
    return `<div class="stk-wrap"><table class="stk" style="min-width:860px"><thead>${head}</thead><tbody>${body || `<tr><td colspan="30" class="l" style="padding:14px">Nothing matches these filters.</td></tr>`}</tbody></table></div><p class="stk-count" style="text-align:center;margin:6px 0 0">${rs.length} of ${b.rows.length} shown</p>`;
  }
  function boardHtml(d, key, o) {
    o = o || {};
    const b = d && d.boards && d.boards[key];
    if (!b || !(b.rows || []).length) return `<div class="stk-note">This scorecard arrives after the next scan.</div>`;
    BD[key] = d; BO[key] = o;
    const st = BS[key] = BS[key] || { m: o.market || "all", g: "all", bias: "all", q: "", sort: "score", dir: -1 };
    const grps = [...new Set(b.rows.filter(r => st.m === "all" || r.m === st.m).map(r => r.g).filter(Boolean))];
    if (st.g !== "all" && !grps.includes(st.g)) st.g = "all";
    const btn = (act, v, l, on) => `<button class="${on ? "on" : ""}" data-stb="${act}" data-b="${key}" data-v="${esc(v)}">${l}</button>`;
    const n = m => b.rows.filter(r => m === "all" || r.m === m).length;
    const ctl = `<div class="stk-ctl" role="group">${b.markets ? btn("m", "all", "All · " + n("all"), st.m === "all") + btn("m", "US", "New York · " + n("US"), st.m === "US") + btn("m", "JSE", "JSE · " + n("JSE"), st.m === "JSE") + `<span class="sep"></span>` : ""}
      ${btn("g", "all", "All groups", st.g === "all")}${grps.map(g => btn("g", g, esc(g), st.g === g)).join("")}<span class="sep"></span>
      <select data-stb="bias" data-b="${key}" aria-label="Bias">${BIAS.map(x => `<option value="${esc(x)}" ${st.bias === x ? "selected" : ""}>${x === "all" ? "Any bias" : esc(x)}</option>`).join("")}</select>
      <input data-stb="q" data-b="${key}" type="search" placeholder="Find a name" value="${esc(st.q)}" aria-label="Search">
      <button class="stk-fs" data-stb="full" data-b="${key}">${BMAX === key ? "✕ Exit full screen" : "⤢ Full screen"}</button></div>`;
    const legend = `<div class="stk-legend"><span class="k c2">+2</span><span class="k c1">+1</span> strong · <span class="k c0">0</span> in line · <span class="k cm1">−1</span><span class="k cm2">−2</span> weak · <span class="k cna">·</span> no data · hover any cell for the number behind it · tap a column to sort</div>`;
    const note = `<p class="stk-note"><b>How it scores.</b> ${b.cols.length} readings, each −2 to +2 (hover any cell to see the number and source behind it). <b>Technical:</b> the LRC chart readings for trend, momentum and volume, plus over-extension (RSI above 70 = −1, below 30 = +1). <b>Performance:</b> ${key === "etf" ? "the 6-month return against the market (SPY for New York ETFs, the JSE All Share for JSE ETFs), " : ""}the 1-month to 1-year returns ranked against the rest of this board (top fifth +2, bottom fifth −2) and where the price sits in its 52-week range. ${key === "etf" ? "<b>Fundamentals:</b> the median forward P/E, revenue growth, return on equity, analyst target upside and dividend yield of the companies the ETF holds (its sector, industry or index in the LRC Stock Scanner, a proxy for the exact holdings), compared with the whole market and ranked against the other ETFs; international, commodity and bond ETFs have no company data (·). <b>Macro:</b> the economy it invests in (latest GDP, PMI, retail, confidence and jobs data vs forecast), the central bank's direction (hiking = negative), inflation (hot = negative for shares and bonds, positive for gold and miners), the currency move that helps or hurts it (rand for JSE ETFs, US dollar for New York commodity and international ETFs, from the Forex Scorecard), the commodity behind it (Commodities Scorecard) and COT positioning of large speculators in the matching futures (CFTC). " : "<b>Macro:</b> the Fed's direction (hiking = negative), US inflation (hot = positive), the US dollar (stronger = negative, from the Forex Scorecard) and COT positioning of large speculators (CFTC). "}<b>Score</b> = the sum; <b>Bias:</b> ${esc(b.bias || d.bias || "")}. Built ${date(b.generated)}${b.weekOf ? "; Δ week vs " + date(b.weekOf) : "; Δ week starts once a week of history exists"}. A score describes the numbers today; it is not a recommendation to buy or sell. Research and education, not financial advice.</p>`;

    return `<div class="stk-box stb${BMAX === key ? " stk-max" : ""}" data-board="${key}">${ctl}${legend}<div class="stk-body">${bBody(key)}</div>${note}</div>`;
  }
  function bRedraw(key, all) {
    document.querySelectorAll(`.stb[data-board="${key}"]`).forEach(box => {
      if (all) { const t = document.createElement("div"); t.innerHTML = boardHtml(BD[key], key, BO[key]); box.replaceWith(t.firstElementChild); }
      else box.querySelector(".stk-body").innerHTML = bBody(key);
    });
  }
  function bFull(key) {
    BMAX = BMAX ? null : key; document.body.style.overflow = BMAX ? "hidden" : "";
    try { if (BMAX && !document.fullscreenElement && document.documentElement.requestFullscreen) document.documentElement.requestFullscreen().catch(() => {}); else if (!BMAX && document.fullscreenElement) document.exitFullscreen().catch(() => {}); } catch (e) {}
    bRedraw(key, true);
  }
  document.addEventListener("click", e => {
    const el = e.target.closest("[data-stb]"); if (!el || el.tagName === "SELECT" || el.tagName === "INPUT") return;
    const key = el.dataset.b, st = BS[key], a = el.dataset.stb, v = el.dataset.v; if (!st) return;
    if (a === "m") { st.m = v; return bRedraw(key, true); }
    if (a === "g") { st.g = v; return bRedraw(key, true); }
    if (a === "full") return bFull(key);
    if (a === "open") { if (e.target.closest("a")) return; st.open = st.open === el.dataset.t ? null : el.dataset.t; return bRedraw(key, false); }
    if (a === "sort") { const k = el.dataset.k; if (st.sort === k) st.dir = -st.dir; else { st.sort = k; st.dir = k === "t" ? 1 : -1; } return bRedraw(key, true); }
  });
  document.addEventListener("change", e => { const el = e.target.closest("select[data-stb]"); if (!el || !BS[el.dataset.b]) return; BS[el.dataset.b][el.dataset.stb] = el.value; bRedraw(el.dataset.b, true); });
  let bqT = null;
  document.addEventListener("input", e => { const el = e.target.closest("input[data-stb=q]"); if (!el || !BS[el.dataset.b]) return; clearTimeout(bqT); bqT = setTimeout(() => { BS[el.dataset.b].q = el.value; bRedraw(el.dataset.b, false); }, 150); });
  document.addEventListener("keydown", e => { if (e.key === "Escape" && BMAX) bFull(BMAX); });
  document.addEventListener("fullscreenchange", () => { if (!document.fullscreenElement && BMAX) bFull(BMAX); });
  window.LRCSTK = { html, state: ST, board: boardHtml };
})();
