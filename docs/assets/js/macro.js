/* LRC Global Macro — eight economies (US, Japan, South Africa, Canada, Australia, Switzerland, UK, euro area):
   up to 24 months of history, an indicator compare tool, line / bar / donut charts, release surprises and
   LRC currency calls. Data: data/macro_global.json (kept current by the LRC Global Macro Desk).
   No libraries: every chart is plain SVG so the page stays fast on a phone. */
(function () {
  "use strict";
  const DATA = (window.LRC_DATA || "data/") + "macro_global.json";
  const root = document.getElementById("gm-root");
  if (!root) return;

  /* ---------- helpers ---------- */
  const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const MLAB = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const f1 = v => v == null || isNaN(v) ? "—" : (Math.round(v * 100) / 100).toFixed(Math.abs(Math.round(v * 100) % 10) ? 2 : 1);
  const pc = (v, u) => v == null ? "—" : f1(v) + (u == null ? "%" : u);
  const uOf = s => s && s.unit != null ? s.unit : "%";
  const sgn = v => (v > 0 ? "+" : "") + f1(v);
  const todaySA = () => new Date(new Date().toLocaleString("en-US", { timeZone: "Africa/Johannesburg" }));
  const ymd = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  const daysUntil = s => { const [y, m, d] = s.split("-").map(Number), t = todaySA(); return Math.round((new Date(y, m - 1, d) - new Date(t.getFullYear(), t.getMonth(), t.getDate())) / 864e5); };
  const fmtDate = s => { if (!s) return "—"; const [y, m, d] = s.split("-").map(Number); return `${d} ${MLAB[m - 1]} ${y}`; };
  const whenTxt = s => { const n = daysUntil(s); return n < 0 ? "Released" : n === 0 ? "Today" : n === 1 ? "Tomorrow" : `In ${n} days`; };
  const link = (url, src) => url ? `<a href="${esc(url)}" target="_blank" rel="noopener">${esc(src || "Source")}</a>` : esc(src || "");
  const COL = { US: "#338ced", JP: "#e76624", ZA: "#00a888", CA: "#d28e05", AU: "#e24d8b", CH: "#0aac23", GB: "#9887ef", EU: "#eb6263" };
  const IND = [["cpi", "Inflation"], ["core", "Core inflation"], ["gdp", "GDP growth"], ["unemp", "Unemployment"], ["rate", "Policy rate"]];
  const IND_HELP = {
    cpi: "How fast prices are rising, year on year. Above the central bank's target usually means higher interest rates, which tends to support the currency and weigh on bonds and rate-sensitive shares.",
    core: "Inflation without food and energy: the underlying trend central banks watch most closely.",
    gdp: "How fast the economy is growing. Faster growth supports company earnings and the currency.",
    unemp: "The share of people looking for work who can't find it. Rising unemployment usually leads to lower rates and a weaker currency.",
    nfp: "How many jobs US employers added (non-farm payrolls). The biggest monthly market mover: strong hiring lifts the dollar and growth stocks.",
    adp: "Private-sector hiring from payroll firm ADP, out two days before the official jobs report. A preview, not a perfect predictor.",
    claims: "New unemployment claims each week. Low and falling = few layoffs (strong economy); a rising trend is an early recession warning.",
    jolts: "How many jobs are open. More openings = strong demand for workers, which supports wages and spending.",
    retail: "Change in shop sales. Consumers are about 70% of the US economy, so this is a direct read on growth.",
    ppi: "Prices at the factory gate. They tend to show up in consumer prices a few months later.",
    pce: "The Fed's preferred inflation measure. Above 2% keeps rates high.",
    wages: "Pay growth. Faster wages support spending but can keep inflation sticky.",
    cpimm: "The change in consumer prices from one month to the next. About 0.2% a month is in line with the 2% yearly target.",
    coremm: "Core prices (no food or energy) month on month. The underlying inflation pulse.",
    ism_m: "A survey of factory managers. Above 50 = expanding, below 50 = shrinking.",
    ism_s: "A survey of service companies. Above 50 = expanding, below 50 = shrinking.",
    conf: "How confident households feel. Confident consumers spend more.",
    rate: "The interest rate the central bank sets. Higher rates attract foreign money (bullish for the currency) but slow the economy and weigh on shares."
  };
  const DIR_HELP = "Compare each release with the forecast: the bigger the surprise, the bigger the market move. The 'What it means' note above explains which way it pushes.";
  const S = { d: null, tab: "overview", eco: "ZA", ind: "cpi", cmp: "cpi", freq: "M", range: 24, off: {} };

  /* ---------- data shaping ---------- */
  const qOf = m => Math.floor((m - 1) / 3) + 1;
  function cutKey(range) { const t = todaySA(); const d = new Date(t.getFullYear(), t.getMonth() - range, 1); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`; }
  function resample(s, f, range) {
    const cut = cutKey(range || 24);
    const pts = (s.pts || []).filter(p => p[1] != null && p[0] >= cut);
    if (s.freq === "Q" && f === "M") f = "Q";
    if (f === "M" || (f === "Q" && s.freq === "Q")) return pts.map(([k, v]) => { const [y, m] = k.split("-").map(Number); return { k, l: s.freq === "Q" ? `Q${qOf(m)} ${y}` : `${MLAB[m - 1]} ${String(y).slice(2)}`, v }; });
    const g = {}, per = s.freq === "Q" ? (f === "Y" ? 4 : 1) : (f === "Y" ? 12 : 3);
    pts.forEach(([k, v]) => { const [y, m] = k.split("-").map(Number); const key = f === "Y" ? `${y}` : `${y}-${qOf(m)}`; (g[key] = g[key] || []).push(v); });
    const out = Object.keys(g).sort().map(key => { const a = g[key], v = s.agg === "last" ? a[a.length - 1] : a.reduce((x, y) => x + y, 0) / a.length, [y, q] = key.split("-");
      return { k: f === "Y" ? `${y}-01` : `${y}-${String((q - 1) * 3 + 1).padStart(2, "0")}`, l: f === "Y" ? y + (a.length < per ? " YTD" : "") : `Q${q} ${y}` + (a.length < per ? "*" : ""), v: Math.round(v * 100) / 100, n: a.length }; });
    return out.filter((d, i) => i === out.length - 1 || d.n >= Math.ceil(per / 2));
  }
  const lastPt = s => { const p = (s && s.pts || []).filter(x => x[1] != null); return p.length ? p[p.length - 1] : null; };
  function trend(s) { const p = (s && s.pts || []).filter(x => x[1] != null); if (p.length < 4) return null; return Math.round((p[p.length - 1][1] - p[p.length - 4][1]) * 100) / 100; }
  const econs = () => S.d.order.map(k => Object.assign({ code: k }, S.d.economies[k])).filter(e => e.series);
  const realRate = e => { const c = lastPt(e.series.cpi); return e.rateNow != null && c ? Math.round((e.rateNow - c[1]) * 100) / 100 : null; };

  /* ---------- charts (SVG) ---------- */
  function ticks(lo, hi, n) { const span = hi - lo || 1, raw = span / n, mag = Math.pow(10, Math.floor(Math.log10(raw))); const st = [1, 2, 2.5, 5, 10].map(m => m * mag).find(x => span / x <= n) || mag * 10; const out = []; for (let t = Math.ceil(lo / st - 1e-9) * st; t <= hi + 1e-9; t += st) out.push(Math.round(t * 1000) / 1000); return out; }
  function lineChart(series, o) {
    o = o || {};
    const keys = [...new Set(series.flatMap(s => s.pts.map(p => p.k)))].sort(), n = keys.length;
    if (!n) return `<div class="gm-empty">No history loaded for this view yet.</div>`;
    const lab = {}; series.forEach(s => s.pts.forEach(p => { lab[p.k] = p.l; }));
    const W = Math.max(340, Math.min(760, (root.clientWidth || 760) - 44)), H = W < 500 ? Math.round((o.h || 280) * 0.8) : (o.h || 280), L = 42, R = series.length <= 4 ? 70 : 20, T = 16, B = 30;
    const vals = series.flatMap(s => s.pts.map(p => p.v)).concat(o.target != null ? [o.target] : []);
    let lo = Math.min(...vals), hi = Math.max(...vals); const pad = (hi - lo) * 0.12 || 0.5; lo -= pad; hi += pad;
    const tk = ticks(lo, hi, 5); lo = Math.min(lo, tk[0]); hi = Math.max(hi, tk[tk.length - 1]);
    const xi = {}; keys.forEach((k, i) => xi[k] = i);
    const x = i => L + (n === 1 ? (W - L - R) / 2 : i * (W - L - R) / (n - 1)), y = v => T + (hi - v) * (H - T - B) / (hi - lo);
    let g = tk.map(t => `<line x1="${L}" x2="${W - R}" y1="${y(t)}" y2="${y(t)}" class="g-grid"/><text x="${L - 7}" y="${y(t) + 4}" text-anchor="end" class="g-tick">${t}</text>`).join("");
    if (o.target != null) g += `<line x1="${L}" x2="${W - R}" y1="${y(o.target)}" y2="${y(o.target)}" class="g-target"/><text x="${L + 6}" y="${y(o.target) - 6}" class="g-tick">${o.unit === "" ? "Line" : "Target"} ${o.target}${o.unit == null ? "%" : o.unit}</text>`;
    if (lo < 0 && hi > 0) g += `<line x1="${L}" x2="${W - R}" y1="${y(0)}" y2="${y(0)}" class="g-zero"/>`;
    const every = Math.ceil(n / (W < 500 ? 4 : 8));
    g += keys.map((k, i) => (i % every === 0 || i === n - 1) && !(i !== n - 1 && n - 1 - i < every / 2) ? `<text x="${x(i)}" y="${H - 9}" text-anchor="middle" class="g-tick">${esc(lab[k])}</text>` : "").join("");
    const ends = [];
    series.forEach(s => {
      if (!s.pts.length) return;
      const d = s.pts.map((p, j) => j === 0 ? `M${x(xi[p.k])},${y(p.v)}` : o.step ? `H${x(xi[p.k])}V${y(p.v)}` : `L${x(xi[p.k])},${y(p.v)}`).join("");
      g += `<path d="${d}" fill="none" stroke="${s.color}" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"/>`;
      if (series.length === 1 || s.pts.length < 30) g += s.pts.map(p => `<circle cx="${x(xi[p.k])}" cy="${y(p.v)}" r="${series.length === 1 ? 3.6 : 2.6}" fill="${s.color}" stroke="var(--panel)" stroke-width="1.6"/>`).join("");
      const lp = s.pts[s.pts.length - 1]; ends.push({ y: y(lp.v), x: x(xi[lp.k]), t: (series.length > 1 ? s.name + " " : "") + f1(lp.v), c: s.color });
    });
    if (series.length <= 4) { ends.sort((a, b) => a.y - b.y); for (let i = 1; i < ends.length; i++) if (ends[i].y - ends[i - 1].y < 14) ends[i].y = ends[i - 1].y + 14;
      g += ends.map(e => `<text x="${e.x + 8}" y="${e.y + 4}" class="g-val">${esc(e.t)}</text>`).join(""); }
    const w = (W - L - R) / Math.max(n - 1, 1);
    g += keys.map((k, i) => { const rows = series.map(s => { const p = s.pts.find(q => q.k === k); return p ? `${s.name}: ${f1(p.v)}${s.unit == null ? "%" : s.unit}` : null; }).filter(Boolean);
      return `<rect x="${x(i) - w / 2}" y="${T}" width="${w}" height="${H - T - B}" class="g-hit" data-tip="${esc(lab[k] + "\n" + rows.join("\n"))}" data-cx="${x(i)}"/>`; }).join("");
    return `<svg viewBox="0 0 ${W} ${H}" class="g-svg" role="img" aria-label="${esc(o.label || "Line chart")}"><line class="g-cross" x1="0" x2="0" y1="${T}" y2="${H - B}" style="display:none"/>${g}</svg>`;
  }
  function changeChart(data) {
    const ch = data.slice(1).map((p, i) => ({ l: p.l, v: Math.round((p.v - data[i].v) * 100) / 100 }));
    if (!ch.length) return `<div class="gm-empty">Not enough history for this view.</div>`;
    const W = 380, H = 200, L = 36, R = 6, T = 10, B = 26, n = ch.length;
    const m = Math.max(...ch.map(c => Math.abs(c.v)), 0.1) * 1.1, tk = ticks(-m, m, 4), top = Math.max(m, tk[tk.length - 1]), bot = Math.min(-m, tk[0]);
    const y = v => T + (top - v) * (H - T - B) / (top - bot), bw = (W - L - R) / n, gw = Math.min(40, Math.max(1, bw - Math.max(2, bw * 0.25)));
    let g = tk.map(t => `<line x1="${L}" x2="${W - R}" y1="${y(t)}" y2="${y(t)}" class="g-grid"/><text x="${L - 5}" y="${y(t) + 4}" text-anchor="end" class="g-tick">${t > 0 ? "+" : ""}${t}</text>`).join("");
    g += ch.map((c, i) => { const y0 = y(0), y1 = y(c.v); return `<rect x="${L + i * bw + (bw - gw) / 2}" y="${Math.min(y0, y1)}" width="${gw}" height="${Math.max(1, Math.abs(y1 - y0))}" rx="2" class="${c.v >= 0 ? "g-up" : "g-dn"}" data-tip="${esc(c.l)}: ${sgn(c.v)} pts"/>`; }).join("");
    g += `<line x1="${L}" x2="${W - R}" y1="${y(0)}" y2="${y(0)}" class="g-zero"/>`;
    const every = Math.ceil(n / 5);
    g += ch.map((c, i) => (i % every === 0 || i === n - 1) && !(i !== n - 1 && n - 1 - i < every / 2) ? `<text x="${L + i * bw + bw / 2}" y="${H - 8}" text-anchor="middle" class="g-tick">${esc(c.l)}</text>` : "").join("");
    return `<svg viewBox="0 0 ${W} ${H}" class="g-svg" role="img" aria-label="Change from the previous period">${g}</svg>`;
  }
  function relChart(rel, u) {
    u = u == null ? "%" : u;
    const rs = (rel || []).filter(r => r.a != null).slice(-4); if (!rs.length) return `<div class="gm-empty">No releases loaded.</div>`;
    const keys = [["Previous", "p", "g-pv"], ["Forecast", "f", "g-fc"], ["Actual", "a", "g-ac"]], vals = [];
    rs.forEach(r => keys.forEach(([, k]) => r[k] != null && vals.push(r[k])));
    const W = 380, H = 200, L = 36, R = 6, T = 18, B = 26;
    let lo = Math.min(0, ...vals), hi = Math.max(0.1, ...vals) * 1.12; const tk = ticks(lo, hi, 4); lo = Math.min(lo, tk[0]); hi = Math.max(hi, tk[tk.length - 1]);
    const y = v => T + (hi - v) * (H - T - B) / (hi - lo), gw = (W - L - R) / rs.length, bw = Math.min(26, (gw - 14) / 3);
    let g = tk.map(t => `<line x1="${L}" x2="${W - R}" y1="${y(t)}" y2="${y(t)}" class="g-grid"/><text x="${L - 5}" y="${y(t) + 4}" text-anchor="end" class="g-tick">${t}</text>`).join("");
    rs.forEach((r, i) => { const x0 = L + i * gw + (gw - bw * 3 - 4) / 2;
      keys.forEach(([nm, k, cl], j) => { const v = r[k]; if (v == null) return; const y0 = y(0), y1 = y(v), bx = x0 + j * (bw + 2);
        g += `<rect x="${bx}" y="${Math.min(y0, y1)}" width="${bw}" height="${Math.max(1, Math.abs(y1 - y0))}" rx="2" class="${cl}" data-tip="${esc(r.r)} · ${nm}: ${f1(v)}${u}"/>`;
        if (k === "a") g += `<text x="${bx + bw / 2}" y="${v >= 0 ? Math.min(y0, y1) - 5 : Math.max(y0, y1) + 13}" text-anchor="middle" class="g-val">${f1(v)}</text>`; });
      g += `<text x="${L + i * gw + gw / 2}" y="${H - 8}" text-anchor="middle" class="g-tick">${esc(r.r)}</text>`; });
    if (lo < 0) g += `<line x1="${L}" x2="${W - R}" y1="${y(0)}" y2="${y(0)}" class="g-zero"/>`;
    return `<div class="g-leg">${keys.map(([nm, , cl]) => `<span><i class="${cl}"></i>${nm}</span>`).join("")}</div><svg viewBox="0 0 ${W} ${H}" class="g-svg" role="img" aria-label="Reported versus forecast">${g}</svg>`;
  }
  function vbar(data, o) {
    o = o || {}; const n = data.length; if (!n) return `<div class="gm-empty">No history loaded for this view yet.</div>`;
    const u = o.unit == null ? "%" : o.unit, W = Math.max(340, Math.min(760, (root.clientWidth || 760) - 44)), H = W < 500 ? 220 : 250, L = 42, R = 12, T = 18, B = 30;
    const vals = data.map(d => d.v).concat(o.target != null ? [o.target] : []); let lo = Math.min(0, ...vals), hi = Math.max(0, ...vals); if (hi === lo) hi = lo + 1;
    if (o.target != null && lo >= 0 && Math.min(...data.map(d => d.v)) > o.target * 0.5) lo = Math.floor(Math.min(...vals) * 0.9);
    const tk = ticks(lo, hi * 1.08, 5); lo = Math.min(lo, tk[0]); hi = Math.max(hi * 1.08, tk[tk.length - 1]);
    const y = v => T + (hi - v) * (H - T - B) / (hi - lo), bw = (W - L - R) / n, gw = Math.min(46, Math.max(2, bw - Math.max(2, bw * 0.22))), base = lo > 0 ? lo : 0;
    let g = tk.map(t => `<line x1="${L}" x2="${W - R}" y1="${y(t)}" y2="${y(t)}" class="g-grid"/><text x="${L - 7}" y="${y(t) + 4}" text-anchor="end" class="g-tick">${t}</text>`).join("");
    if (o.target != null) g += `<line x1="${L}" x2="${W - R}" y1="${y(o.target)}" y2="${y(o.target)}" class="g-target"/>`;
    g += data.map((d, i) => { const y0 = y(base), y1 = y(d.v), last = i === n - 1;
      return `<rect x="${L + i * bw + (bw - gw) / 2}" y="${Math.min(y0, y1)}" width="${gw}" height="${Math.max(1, Math.abs(y1 - y0))}" rx="2" fill="${d.v < 0 ? "#eb6263" : o.color || "#338ced"}" opacity="${last ? 1 : 0.78}" data-tip="${esc(d.l)}: ${f1(d.v)}${u}"/>` +
        (last || n <= 12 ? `<text x="${L + i * bw + bw / 2}" y="${d.v >= 0 ? Math.min(y0, y1) - 5 : Math.max(y0, y1) + 13}" text-anchor="middle" class="g-val"${last ? "" : ' style="opacity:.75;font-weight:600;font-size:10.5px"'}>${f1(d.v)}</text>` : ""); }).join("");
    if (lo < 0) g += `<line x1="${L}" x2="${W - R}" y1="${y(0)}" y2="${y(0)}" class="g-zero"/>`;
    const every = Math.ceil(n / (W < 500 ? 4 : 8));
    g += data.map((d, i) => (i % every === 0 || i === n - 1) && !(i !== n - 1 && n - 1 - i < every / 2) ? `<text x="${L + i * bw + bw / 2}" y="${H - 9}" text-anchor="middle" class="g-tick">${esc(d.l)}</text>` : "").join("");
    return `<svg viewBox="0 0 ${W} ${H}" class="g-svg" role="img" aria-label="${esc(o.label || "Bar chart")}">${g}</svg>`;
  }
  function gbar(series, last) {
    const keys = [...new Set(series.flatMap(s => s.pts.map(p => p.k)))].sort().slice(-(last || 6)); if (!keys.length || !series.length) return `<div class="gm-empty">No data.</div>`;
    const lab = {}; series.forEach(s => s.pts.forEach(p => lab[p.k] = p.l));
    const W = Math.max(340, Math.min(760, (root.clientWidth || 760) - 44)), H = 260, L = 42, R = 10, T = 14, B = 30;
    const vals = series.flatMap(s => s.pts.filter(p => keys.includes(p.k)).map(p => p.v)); let lo = Math.min(0, ...vals), hi = Math.max(0, ...vals); if (hi === lo) hi = 1;
    const tk = ticks(lo, hi * 1.06, 5); lo = Math.min(lo, tk[0]); hi = Math.max(hi * 1.06, tk[tk.length - 1]);
    const y = v => T + (hi - v) * (H - T - B) / (hi - lo), gw = (W - L - R) / keys.length, bw = Math.max(2, Math.min(18, (gw - 10) / series.length - 1));
    let g = tk.map(t => `<line x1="${L}" x2="${W - R}" y1="${y(t)}" y2="${y(t)}" class="g-grid"/><text x="${L - 7}" y="${y(t) + 4}" text-anchor="end" class="g-tick">${t}</text>`).join("");
    keys.forEach((k, i) => { const x0 = L + i * gw + (gw - series.length * (bw + 1)) / 2;
      series.forEach((s, j) => { const p = s.pts.find(q => q.k === k); if (!p) return; const y0 = y(0), y1 = y(p.v);
        g += `<rect x="${x0 + j * (bw + 1)}" y="${Math.min(y0, y1)}" width="${bw}" height="${Math.max(1, Math.abs(y1 - y0))}" rx="1.5" fill="${s.color}" data-tip="${esc(lab[k])} · ${esc(s.name)}: ${f1(p.v)}${s.unit == null ? "%" : s.unit}"/>`; });
      g += `<text x="${L + i * gw + gw / 2}" y="${H - 9}" text-anchor="middle" class="g-tick">${esc(lab[k])}</text>`; });
    if (lo < 0) g += `<line x1="${L}" x2="${W - R}" y1="${y(0)}" y2="${y(0)}" class="g-zero"/>`;
    return `<svg viewBox="0 0 ${W} ${H}" class="g-svg" role="img" aria-label="Grouped bar chart">${g}</svg>`;
  }
  function hbar(items, o) {
    o = o || {}; if (!items.length) return `<div class="gm-empty">No data.</div>`;
    const W = o.W || 380, rowH = 30, T = 6, B = 22, L = o.L || (o.wide ? 120 : 46), R = 52, H = T + B + items.length * rowH;
    const vals = items.map(i => i.v); let lo = Math.min(0, ...vals), hi = Math.max(0, ...vals); if (hi === lo) hi = lo + 1;
    const tk = ticks(lo, hi, 4); lo = Math.min(lo, tk[0]); hi = Math.max(hi, tk[tk.length - 1]);
    const x = v => L + (v - lo) * (W - L - R) / (hi - lo);
    let g = tk.map(t => `<line x1="${x(t)}" x2="${x(t)}" y1="${T}" y2="${H - B}" class="g-grid"/><text x="${x(t)}" y="${H - 6}" text-anchor="middle" class="g-tick">${t}</text>`).join("");
    items.forEach((it, i) => { const yy = T + i * rowH + 5, h = rowH - 10, x0 = x(0), x1 = x(it.v);
      g += `<text x="${L - 8}" y="${yy + h / 2 + 4}" text-anchor="end" class="g-lbl">${esc(it.name)}</text>`;
      g += `<rect x="${Math.min(x0, x1)}" y="${yy}" width="${Math.max(1.5, Math.abs(x1 - x0))}" height="${h}" rx="3" fill="${it.color}" data-tip="${esc(it.tip || it.name + ": " + f1(it.v) + (o.unit || "%"))}"${it.code ? ` data-go="${it.code}" style="cursor:pointer"` : ""}/>`;
      g += `<text x="${it.v >= 0 ? Math.max(x0, x1) + 5 : x0 + 5}" y="${yy + h / 2 + 4}" text-anchor="start" class="g-val">${sgn(it.v).replace(/^\+/, o.signed ? "+" : "")}${o.unit || ""}</text>`; });
    if (lo < 0) g += `<line x1="${x(0)}" x2="${x(0)}" y1="${T}" y2="${H - B}" class="g-zero"/>`;
    return `<svg viewBox="0 0 ${W} ${H}" class="g-svg" role="img" aria-label="${esc(o.label || "Bar chart")}">${g}</svg>`;
  }
  function donut(slices, center, sub) {
    const tot = slices.reduce((a, s) => a + s.v, 0); if (!tot) return `<div class="gm-empty">No data yet.</div>`;
    const R = 70, r = 46, cx = 90, cy = 90; let a0 = -Math.PI / 2, g = "";
    const pt = (rad, a) => [cx + rad * Math.cos(a), cy + rad * Math.sin(a)];
    slices.filter(s => s.v > 0).forEach(s => { const frac = s.v / tot, a1 = a0 + frac * Math.PI * 2;
      if (frac >= 0.9999) g += `<circle cx="${cx}" cy="${cy}" r="${(R + r) / 2}" fill="none" stroke="${s.color}" stroke-width="${R - r}" data-tip="${esc(s.label)}: ${s.v} (100%)"/>`;
      else { const lg = a1 - a0 > Math.PI ? 1 : 0, [x1, y1] = pt(R, a0), [x2, y2] = pt(R, a1), [x3, y3] = pt(r, a1), [x4, y4] = pt(r, a0);
        g += `<path d="M${x1},${y1}A${R},${R} 0 ${lg} 1 ${x2},${y2}L${x3},${y3}A${r},${r} 0 ${lg} 0 ${x4},${y4}Z" fill="${s.color}" stroke="var(--panel)" stroke-width="2" data-tip="${esc(s.label)}: ${s.v} (${Math.round(frac * 100)}%)"/>`; }
      a0 = a1; });
    g += `<text x="${cx}" y="${cy - 2}" text-anchor="middle" class="g-dc">${esc(center)}</text><text x="${cx}" y="${cy + 16}" text-anchor="middle" class="g-tick">${esc(sub || "")}</text>`;
    return `<div class="g-donut"><svg viewBox="0 0 180 180" class="g-svg g-dsvg" role="img" aria-label="Donut chart">${g}</svg><ul class="g-dleg">${slices.map(s => `<li><i style="background:${s.color}"></i><span>${esc(s.label)}</span><b>${s.v}</b><small>${Math.round(s.v / tot * 100)}%</small></li>`).join("")}</ul></div>`;
  }
  function spark(s, color) {
    const p = (s && s.pts || []).filter(x => x[1] != null).slice(-12); if (p.length < 2) return "";
    const W = 120, H = 34, v = p.map(x => x[1]), lo = Math.min(...v), hi = Math.max(...v), sp = hi - lo || 1;
    return `<svg viewBox="0 0 ${W} ${H}" class="g-spark" aria-hidden="true"><path d="${p.map((q, i) => `${i ? "L" : "M"}${i * W / (p.length - 1)},${H - 3 - (q[1] - lo) * (H - 6) / sp}`).join("")}" fill="none" stroke="${color}" stroke-width="2"/></svg>`;
  }

  /* ---------- small UI pieces ---------- */
  const callCls = b => b.score > 0 ? "up" : b.score < 0 ? "dn" : "flat";
  const callPill = b => b ? `<span class="gm-call ${callCls(b)}">${b.score > 0 ? "▲" : b.score < 0 ? "▼" : "●"} ${esc(b.call)}</span>` : "";
  const sigPill = (s, ccy) => s === "bull" ? `<span class="gm-call up">▲ Bullish ${esc(ccy)}</span>` : s === "bear" ? `<span class="gm-call dn">▼ Bearish ${esc(ccy)}</span>` : `<span class="gm-call flat">● Neutral</span>`;
  const chips = (act, opts, cur, extra) => `<div class="gm-chips" role="group">${opts.map(([k, l, dis]) => `<button type="button" class="gm-chip" data-act="${act}" data-v="${k}" aria-pressed="${String(cur) === String(k)}" ${dis ? "disabled" : ""}>${l}</button>`).join("")}${extra || ""}</div>`;
  const arrow = d => d == null ? "" : Math.abs(d) < 0.15 ? `<span class="gm-ar flat" title="Flat over 3 periods">→</span>` : d > 0 ? `<span class="gm-ar up" title="Up ${sgn(d)} pts over 3 periods">↗</span>` : `<span class="gm-ar dn" title="Down ${sgn(d)} pts over 3 periods">↘</span>`;
  const howTo = t => `<p class="gm-how"><b>How to read it:</b> ${t}</p>`;
  const RANGES = [[6, "6M"], [12, "1Y"], [24, "2Y"]], FREQS = [["M", "Monthly"], ["Q", "Quarterly"], ["Y", "Yearly"]];

  function calendar(list, limit) {
    const ev = [];
    list.forEach(e => (e.events || []).forEach(v => { if (daysUntil(v.date) < -1) return; const s = v.series && e.series[v.series];
      const r = s && (s.rel || []).find(x => x.a == null && x.d === v.date) || null;
      ev.push(Object.assign({ ccy: e.ccy, code: e.code, prev: r ? r.p : null, fc: r ? r.f : null, ft: r ? r.ft : null }, v)); }));
    ev.sort((a, b) => (a.date + (a.time || "")).localeCompare(b.date + (b.time || "")));
    const rows = ev.slice(0, limit || 30);
    if (!rows.length) return `<div class="gm-empty">No scheduled releases loaded.</div>`;
    return `<div class="gm-tbl"><table><thead><tr><th>Date</th><th>SA time</th><th>Ccy</th><th>Event</th><th class="n">Previous</th><th class="n">Forecast</th><th>When</th></tr></thead><tbody>${rows.map(v => `<tr><td>${fmtDate(v.date)}</td><td class="mono">${esc(v.time || "—")}</td><td><span class="gm-dot" style="background:${COL[v.code]}"></span><b>${esc(v.ccy)}</b></td><td class="wrap">${v.high ? '<span class="gm-hi">High impact</span> ' : ""}${esc(v.what)}</td><td class="n">${pc(v.prev)}</td><td class="n">${pc(v.fc)}${v.fc != null && v.ft === "TE" ? '<small class="mut"> model</small>' : v.fc != null && v.ft === "mkt" ? '<small class="mut"> market</small>' : ""}</td><td class="mut">${whenTxt(v.date)}</td></tr>`).join("")}</tbody></table></div>`;
  }
  const newsCards = (items, withCcy) => items.length ? `<div class="gm-news">${items.map(n => `<article class="gm-ncard ${n.impact === "high" ? "hi" : ""}"><div class="gm-nmeta">${n.impact === "high" ? '<span class="gm-hi">Market-moving</span>' : '<span class="gm-watch">Watch</span>'}${withCcy ? `<span class="gm-dot" style="background:${COL[n.code]}"></span><b>${esc(n.ccy)}</b>` : ""}<span class="mut">${fmtDate(n.date)}</span></div><h4>${esc(n.h)}</h4>${n.d ? `<p>${esc(n.d)}</p>` : ""}<span class="mut">${link(n.url, n.src)}</span></article>`).join("")}</div>` : `<div class="gm-empty">No news loaded.</div>`;

  /* ---------- heatmap (surprise vs forecast → currency and stocks impact) ---------- */
  const HC = { up: "#3550d6", dn: "#d9534f", nu: "#4b5163" };
  function impact(h) {
    const base = h.f != null ? h.f : h.p; if (h.a == null || base == null) return { s: null, c: 0, k: 0 };
    const sv = Math.round((h.a - base) * 100) / 100, big = sv !== 0 && Math.abs(sv) >= (h.thr || 0.1) - 1e-9, up = sv > 0; let c = 0, k = 0;
    if (big) { if (h.dir === "growth") c = k = up ? 1 : -1; else if (h.dir === "slack") c = k = up ? -1 : 1; else if (h.dir === "infl") { c = up ? 1 : -1; k = up ? -1 : 1; } }
    return { s: sv, c, k, vsPrev: h.f == null };
  }
  const hcell = v => `<td class="hm-c" style="background:${v > 0 ? HC.up : v < 0 ? HC.dn : HC.nu}">${v > 0 ? "Bullish" : v < 0 ? "Bearish" : "Neutral"}</td>`;
  function heatmap(e) {
    const rows = (e.heat || []).map(h => Object.assign({ im: impact(h) }, h)); if (!rows.length) return "";
    const cnt = key => { const b = rows.filter(r => r.im[key] > 0).length, s = rows.filter(r => r.im[key] < 0).length; return { b, s, n: rows.length - b - s, pct: b + s ? Math.round(b / (b + s) * 1000) / 10 : null }; };
    const C = cnt("c"), K = cnt("k");
    const fmt = (v, u) => v == null ? "—" : f1(v) + (u || "");
    const tbl = `<div class="gm-tbl hm"><table><thead><tr><th>${esc(e.ccy)} economic data</th><th>Date</th><th class="n">Surprise</th><th class="n">Actual</th><th class="n">Forecast</th><th class="n">Previous</th><th class="c">${esc(e.ccy)} impact</th><th class="c">Stocks impact</th></tr></thead><tbody>${rows.map(r => { const im = r.im, recent = r.date && daysUntil(r.date) >= -7;
      return `<tr${r.k && e.series[r.k] ? ` class="gm-row" data-act="ind" data-v="${r.k}" data-scroll="1" title="Chart this indicator"` : ""}><td>${esc(r.name)}${r.k && e.series[r.k] ? ' <span class="hm-ch">📈</span>' : ""}<div class="mut sm">${esc(r.period || "")}</div></td><td class="${recent ? "hm-new" : "mut"}">${r.date ? fmtDate(r.date) : "—"}</td>
        <td class="n hm-s" style="background:${im.k > 0 ? HC.up : im.k < 0 ? HC.dn : HC.nu}">${im.s == null ? "—" : sgn(im.s) + (r.unit || "")}${im.vsPrev && im.s != null ? '<small> vs prev</small>' : ""}</td>
        <td class="n" style="color:${im.k > 0 ? "#7f95ff" : im.k < 0 ? "#ff8a8d" : "var(--text)"};font-weight:700">${fmt(r.a, r.unit)}</td><td class="n">${fmt(r.f, r.unit)}</td><td class="n mut">${fmt(r.p, r.unit)}</td>${hcell(im.c)}${hcell(im.k)}</tr>`; }).join("")}
      </tbody><tfoot><tr><td colspan="6" class="mut sm">Share of bullish readings (bullish ÷ bullish + bearish)</td><td class="hm-c" style="background:${C.pct == null ? HC.nu : C.pct >= 50 ? HC.up : HC.dn}">${C.pct == null ? "—" : C.pct + "%"}</td><td class="hm-c" style="background:${K.pct == null ? HC.nu : K.pct >= 50 ? HC.up : HC.dn}">${K.pct == null ? "—" : K.pct + "%"}</td></tr></tfoot></table></div>`;
    const bars = rows.filter(r => r.im.s != null).map(r => ({ name: r.name.replace(/\s*\(.*?\)\s*/g, " ").trim(), v: Math.max(-5, Math.min(5, Math.round(r.im.s / (r.thr || 0.1) * 10) / 10)), color: r.im.k > 0 ? HC.up : r.im.k < 0 ? HC.dn : HC.nu, tip: `${r.name}: ${sgn(r.im.s)}${r.unit || ""} vs ${r.im.vsPrev ? "previous" : "forecast"} (${f1(r.im.s / (r.thr || 0.1))}× the usual move)` }));
    return `<div class="gm-card"><div class="gm-phead"><div><h3>${esc(e.name)} economic heatmap</h3><p class="mut sm">Each release against the forecast. Blue = good news for the economy, red = bad. Impact columns show what the surprise means for the ${esc(e.ccy)} and for local shares. Click a row with 📈 to chart it.</p></div>
        <div class="hm-score"><div style="background:${C.pct == null ? HC.nu : C.pct >= 50 ? HC.up : HC.dn}"><small>${esc(e.ccy)} score</small><b>${C.pct == null ? "—" : C.pct + "%"}</b><span>${C.b} bull · ${C.s} bear · ${C.n} neutral</span></div><div style="background:${K.pct == null ? HC.nu : K.pct >= 50 ? HC.up : HC.dn}"><small>Stocks score</small><b>${K.pct == null ? "—" : K.pct + "%"}</b><span>${K.b} bull · ${K.s} bear · ${K.n} neutral</span></div></div></div>
      ${tbl}
      <div class="gm-grid3" style="margin-top:14px">
        <div><h4>Surprise size <small class="mut">(in "usual moves")</small></h4>${hbar(bars, { L: 150, W: 420, unit: "×", signed: true, label: "Surprise size by indicator" })}</div>
        <div><h4>${esc(e.ccy)} impact</h4>${donut([{ label: "▲ Bullish", v: C.b, color: HC.up }, { label: "● Neutral", v: C.n, color: HC.nu }, { label: "▼ Bearish", v: C.s, color: HC.dn }], C.pct == null ? "—" : Math.round(C.pct) + "%", "bullish")}</div>
        <div><h4>Stocks impact</h4>${donut([{ label: "▲ Bullish", v: K.b, color: HC.up }, { label: "● Neutral", v: K.n, color: HC.nu }, { label: "▼ Bearish", v: K.s, color: HC.dn }], K.pct == null ? "—" : Math.round(K.pct) + "%", "bullish")}</div>
      </div>
      <p class="gm-how"><b>How it's scored:</b> surprise = actual minus forecast (or minus the previous figure when no forecast was published). A surprise smaller than the usual move counts as neutral. Stronger growth and jobs are bullish for both the currency and shares. Higher inflation is bullish for the currency (rates stay higher) but bearish for shares. Higher unemployment or jobless claims are bearish for both.</p></div>`;
  }
  function heatScore(e) { const rows = (e.heat || []).map(impact); const f = key => { const b = rows.filter(r => r[key] > 0).length, s = rows.filter(r => r[key] < 0).length; return b + s ? Math.round(b / (b + s) * 100) : null; }; return { c: f("c"), k: f("k") }; }

  /* ---------- views ---------- */
  function tabs() {
    const es = econs();
    return `<nav class="gm-tabs" aria-label="Macro views"><button class="gm-tab" data-act="tab" data-v="overview" aria-pressed="${S.tab === "overview"}">Overview</button><button class="gm-tab" data-act="tab" data-v="compare" aria-pressed="${S.tab === "compare"}">Compare</button><span class="gm-sep"></span>${es.map(e => `<button class="gm-tab eco" data-act="eco" data-v="${e.code}" aria-pressed="${S.tab === "eco" && S.eco === e.code}"><span class="gm-dot" style="background:${COL[e.code]}"></span>${esc(e.ccy)}<small>${esc(e.short || e.name)}</small></button>`).join("")}</nav>`;
  }
  function viewOverview() {
    const es = econs();
    const board = `<div class="gm-board">${es.map(e => { const c = lastPt(e.series.cpi);
      return `<button class="gm-bcard" data-act="eco" data-v="${e.code}" style="--c:${COL[e.code]}"><div class="gm-bh"><b>${esc(e.ccy)}</b><span>${esc(e.name)}</span></div>${callPill(e.bias)}<div class="gm-bkv"><div><small>Rate</small><b>${esc(e.rate)}</b></div><div><small>Inflation</small><b>${c ? f1(c[1]) + "%" : "—"}</b></div><div><small>Real rate</small><b>${realRate(e) == null ? "—" : sgn(realRate(e))}</b></div></div>${spark(e.series.cpi, COL[e.code])}<small class="mut">Inflation, last 12 months</small></button>`; }).join("")}</div>`;
    const calls = { up: 0, flat: 0, dn: 0 }; es.forEach(e => e.bias && calls[callCls(e.bias)]++);
    const cut = ymd(new Date(todaySA().getTime() - 92 * 864e5)); const sp = { above: 0, inline: 0, below: 0 };
    es.forEach(e => Object.entries(e.series).forEach(([k, s]) => { if (k === "rate") return; (s.rel || []).forEach(r => { if (r.a == null || r.f == null || r.d < cut) return; const d = Math.round((r.a - r.f) * 100) / 100; sp[d > 0 ? "above" : d < 0 ? "below" : "inline"]++; }); }));
    const rr = es.map(e => ({ name: e.ccy, code: e.code, v: realRate(e), color: COL[e.code] })).filter(i => i.v != null).sort((a, b) => b.v - a.v);
    const pr = es.map(e => ({ name: e.ccy, code: e.code, v: e.rateNow, color: COL[e.code] })).filter(i => i.v != null).sort((a, b) => b.v - a.v);
    const gap = es.map(e => { const c = lastPt(e.series.cpi), t = e.series.cpi && e.series.cpi.target; return c && t != null ? { name: e.ccy, code: e.code, v: Math.round((c[1] - t) * 100) / 100, color: COL[e.code], tip: `${e.name}: inflation ${f1(c[1])}% vs target ${t}%` } : null; }).filter(Boolean).sort((a, b) => b.v - a.v);
    const score = `<div class="gm-tbl"><table><thead><tr><th>Economy</th><th class="n">Inflation</th><th class="n">Core</th><th class="n">GDP</th><th class="n">Jobless</th><th class="n">Policy rate</th><th class="n">Real rate</th><th>Next decision</th><th>LRC call</th></tr></thead><tbody>${es.map(e => { const cell = k => { const s = e.series[k], p = lastPt(s); return `<td class="n">${p ? f1(p[1]) + "%" : "—"} ${arrow(trend(s))}</td>`; };
      return `<tr class="gm-row" data-act="eco" data-v="${e.code}"><td><span class="gm-dot" style="background:${COL[e.code]}"></span><b>${esc(e.ccy)}</b> ${esc(e.name)}</td>${cell("cpi")}${cell("core")}${cell("gdp")}${cell("unemp")}<td class="n">${esc(e.rate)}</td><td class="n">${realRate(e) == null ? "—" : sgn(realRate(e))}</td><td>${e.next ? `${fmtDate(e.next.date)} <small class="mut">${whenTxt(e.next.date)}</small>` : `<span class="mut">${esc(e.nextNote || "—")}</span>`}</td><td>${callPill(e.bias)}</td></tr>`; }).join("")}</tbody></table></div><p class="gm-how">↗ ↘ → show the direction over the last three releases. Real rate = policy rate minus inflation: the higher it is, the more a currency pays to hold. Click a row for the full page.</p>`;
    const themes = (S.d.themes || []).map(t => `<article class="gm-theme"><h4>${esc(t.h)}</h4><p>${esc(t.d)}</p><span class="mut">${link(t.url, t.src)}</span></article>`).join("");
    const news = es.flatMap(e => (e.news || []).map(n => Object.assign({ code: e.code, ccy: e.ccy }, n))).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 9);
    return `${board}
    <div class="gm-grid3">
      <div class="gm-card"><h3>Currency calls</h3><p class="mut">LRC view on each currency for the next 1–3 months.</p>${donut([{ label: "▲ Bullish", v: calls.up, color: "var(--green)" }, { label: "● Neutral", v: calls.flat, color: "#5C6478" }, { label: "▼ Bearish", v: calls.dn, color: "var(--red)" }], String(es.length), "currencies")}</div>
      <div class="gm-card"><h3>Releases vs forecast</h3><p class="mut">Last 3 months, all indicators: did the data come in above, in line with or below what economists expected?</p>${donut([{ label: "Above forecast", v: sp.above, color: COL.US }, { label: "In line", v: sp.inline, color: "#5C6478" }, { label: "Below forecast", v: sp.below, color: COL.JP }], String(sp.above + sp.inline + sp.below), "releases")}</div>
      <div class="gm-card"><h3>Real interest rate</h3><p class="mut">Policy rate minus inflation, in % points. Higher pays more to hold the currency.</p>${hbar(rr, { unit: "", signed: true, label: "Real interest rate by economy" })}</div>
    </div>
    <div class="gm-grid2">
      <div class="gm-card"><h3>Policy rates</h3><p class="mut">Where each central bank has set its rate (US: top of the Fed's range).</p>${hbar(pr, { unit: "%", label: "Policy rates" })}</div>
      <div class="gm-card"><h3>Inflation vs target</h3><p class="mut">How far inflation sits above (+) or below (−) each central bank's target, in % points.</p>${hbar(gap, { unit: "", signed: true, label: "Inflation minus target" })}</div>
    </div>
    <div class="gm-grid2">
      <div class="gm-card"><h3>Data score: currencies</h3><p class="mut">From each economy's heatmap: the share of recent releases that were bullish for its currency.</p>${hbar(es.map(e => ({ name: e.ccy, code: e.code, v: heatScore(e).c, color: COL[e.code] })).filter(i => i.v != null).sort((a, b) => b.v - a.v), { unit: "%", label: "Currency data score" })}</div>
      <div class="gm-card"><h3>Data score: stocks</h3><p class="mut">The share of recent releases that were bullish for local shares.</p>${hbar(es.map(e => ({ name: e.ccy, code: e.code, v: heatScore(e).k, color: COL[e.code] })).filter(i => i.v != null).sort((a, b) => b.v - a.v), { unit: "%", label: "Stocks data score" })}</div>
    </div>
    <div class="gm-card"><h3>Scorecard</h3>${score}</div>
    <h3 class="gm-h">Coming up <small>— rate decisions and data releases, SA time</small></h3>${calendar(es, 25)}
    <h3 class="gm-h">Big themes</h3><div class="gm-themes">${themes}</div>
    <h3 class="gm-h">Latest macro news</h3>${newsCards(news, true)}`;
  }
  function viewCompare() {
    const es = econs(), key = S.cmp, sel = es.filter(e => !S.off[e.code] && e.series[key]);
    const q = es.some(e => e.series[key] && e.series[key].freq === "Q") && key === "gdp"; let f = S.freq; if (q && f === "M") f = "Q";
    const ser = sel.map(e => ({ name: e.ccy, code: e.code, color: COL[e.code], pts: resample(e.series[key], f, S.range) }));
    const rank = sel.map(e => { const p = lastPt(e.series[key]); return p ? { name: e.ccy, code: e.code, v: p[1], color: COL[e.code], tip: `${e.name}: ${f1(p[1])}% (${p[0]})` } : null; }).filter(Boolean).sort((a, b) => b.v - a.v);
    const keys = [...new Set(ser.flatMap(s => s.pts.map(p => p.k)))].sort().reverse(), lab = {}; ser.forEach(s => s.pts.forEach(p => lab[p.k] = p.l));
    const table = `<div class="gm-tbl"><table><thead><tr><th>Period</th>${ser.map(s => `<th class="n"><span class="gm-dot" style="background:${s.color}"></span>${esc(s.name)}</th>`).join("")}</tr></thead><tbody>${keys.map(k => `<tr><td>${esc(lab[k])}</td>${ser.map(s => { const p = s.pts.find(x => x.k === k); return `<td class="n">${p ? f1(p.v) : "—"}</td>`; }).join("")}</tr>`).join("")}</tbody></table></div>`;
    S._csv = [["Period"].concat(ser.map(s => s.name))].concat(keys.map(k => [lab[k]].concat(ser.map(s => { const p = s.pts.find(x => x.k === k); return p ? p.v : ""; }))));
    const label = (IND.find(i => i[0] === key) || [])[1];
    return `<div class="gm-card gm-ctrl">
      <div class="gm-crow"><span class="mut">Indicator</span>${chips("cmp", IND, key)}</div>
      <div class="gm-crow"><span class="mut">Economies</span><div class="gm-chips">${es.map(e => `<button type="button" class="gm-chip eco" data-act="toggle" data-v="${e.code}" aria-pressed="${!S.off[e.code]}"><span class="gm-dot" style="background:${COL[e.code]}"></span>${esc(e.ccy)}</button>`).join("")}<button type="button" class="gm-chip ghost" data-act="all">All</button><button type="button" class="gm-chip ghost" data-act="none">Clear</button></div></div>
      <div class="gm-crow"><span class="mut">Range</span>${chips("range", RANGES, S.range)}<span class="mut" style="margin-left:12px">View</span>${chips("freq", FREQS.map(([k, l]) => [k, l, q && k === "M"]), f)}<button type="button" class="gm-chip ghost" data-act="csv">⬇ Download CSV</button></div>
    </div>
    <div class="gm-card"><h3>${esc(label)} <small class="mut">${key === "gdp" ? "% growth (US, Japan, Canada annualised; others q/q)" : "%"}</small></h3>
      ${sel.length ? `<div class="g-leg">${ser.map(s => `<span><i style="background:${s.color}"></i>${esc(s.name)}</span>`).join("")}</div>` + lineChart(ser, { step: key === "rate", label: label + " compared", h: 320 }) : `<div class="gm-empty">Pick at least one economy.</div>`}
      ${howTo(IND_HELP[key])}</div>
    <div class="gm-card"><h3>${esc(label)}: last 6 periods, bar view</h3>${sel.length ? `<div class="g-leg">${ser.map(s => `<span><i style="background:${s.color}"></i>${esc(s.name)}</span>`).join("")}</div>` + gbar(ser, 6) : ""}</div>
    <div class="gm-grid2"><div class="gm-card"><h3>Latest ${esc(label.toLowerCase())}, ranked</h3>${hbar(rank, { unit: "%", label: "Latest values ranked" })}${key === "gdp" ? '<p class="gm-how">GDP bases differ (annualised vs q/q), so compare direction rather than size.</p>' : ""}</div>
      <div class="gm-card"><h3>Data table</h3>${table}</div></div>`;
  }
  function chartPanel(e, key) {
    const s = e.series[key]; let f = S.freq; if (f === "M" && s.freq === "Q") f = "Q";
    const data = resample(s, f, S.range), unit = f === "M" ? "months" : f === "Q" ? "quarters" : "years";
    let tr = ""; if (data.length >= 4) { const d = Math.round((data[data.length - 1].v - data[data.length - 4].v) * 100) / 100;
      tr = Math.abs(d) < 0.15 ? `<span class="gm-call flat">→ Flat over 3 ${unit}</span>` : `<span class="gm-call warn">${d > 0 ? "↗ Rising" : "↘ Falling"} ${sgn(d)}${uOf(s) === "%" ? " pts" : uOf(s) === "" ? " pts" : uOf(s)} over 3 ${unit}</span>`; }
    const rel = s.rel || [], done = rel.filter(r => r.a != null), last = done[done.length - 1], next = rel.find(r => r.a == null);
    let sur = ""; if (last && last.f != null) { const d = Math.round((last.a - last.f) * 100) / 100; sur = d === 0 ? `<span class="gm-call flat">Latest: in line with forecast</span>` : `<span class="gm-call gold">Latest: ${d > 0 ? "above" : "below"} forecast by ${sgn(d)}${uOf(s) === "%" ? "" : uOf(s)}</span>`; }
    const relT = rel.length ? `<div class="gm-tbl"><table><thead><tr><th>Release</th><th>Date</th><th class="n">Previous</th><th class="n">Forecast</th><th class="n">Actual</th><th class="n">Surprise</th></tr></thead><tbody>${rel.map(r => { const d = r.a != null && r.f != null ? Math.round((r.a - r.f) * 100) / 100 : null;
      return `<tr${r.a == null ? ' class="next"' : ""}><td>${esc(r.r)}${r.a == null ? ' <span class="gm-watch">Next</span>' : ""}</td><td>${fmtDate(r.d)}</td><td class="n">${pc(r.p, uOf(s))}</td><td class="n">${pc(r.f, uOf(s))}${r.f != null && r.ft === "TE" ? '<small class="mut"> model</small>' : r.f != null && r.ft === "mkt" ? '<small class="mut"> market</small>' : ""}</td><td class="n"><b>${pc(r.a, uOf(s))}</b></td><td class="n">${d == null ? "—" : sgn(d)}</td></tr>`; }).join("")}</tbody></table></div>` : "";
    const aggNote = f === s.freq || f === "M" ? "" : s.agg === "last" ? " Quarterly and yearly points are end-of-period values." : " Quarterly and yearly points are averages; * = partial quarter, YTD = year so far.";
    return `<div class="gm-card">
      <div class="gm-phead"><div><h3>${esc(s.label)} <small class="mut">${esc(s.basis)}</small></h3><div class="gm-pills">${sigPill(s.signal, e.ccy)}${tr}${sur}</div></div>
        <div class="gm-crow">${chips("range", RANGES, S.range)}${chips("freq", FREQS.map(([k, l]) => [k, l, s.freq === "Q" && k === "M"]), f)}</div></div>
      <div class="gm-vt"><span class="mut sm">Line view</span></div>
      ${lineChart([{ name: e.ccy, code: e.code, color: COL[e.code], unit: uOf(s), pts: data }], { target: s.target, unit: uOf(s), step: s.agg === "last", label: s.label, h: 280 })}
      <div class="gm-vt"><span class="mut sm">Bar view</span></div>
      ${vbar(data, { unit: uOf(s), color: COL[e.code], target: s.target, label: s.label + " bar chart" })}
      <div class="gm-grid2 tight"><div><h4>Change vs previous ${f === "M" ? "month" : f === "Q" ? "quarter" : "year"} <small class="mut">(points)</small></h4>${changeChart(data)}</div><div><h4>Reported vs forecast</h4>${relChart(rel, uOf(s))}</div></div>
      ${relT}
      <div class="gm-means"><b>What it means:</b> ${esc(s.meaning)}</div>
      ${howTo(IND_HELP[key] || DIR_HELP)}
      ${next ? `<p class="mut sm">Next release: ${esc(next.r)} on ${fmtDate(next.d)}${next.f != null ? ` · forecast ${pc(next.f, uOf(s))}${next.ft === "TE" ? " (model)" : next.ft === "mkt" ? " (market pricing)" : ""}` : ""}${next.p != null ? ` · previous ${pc(next.p, uOf(s))}` : ""}.</p>` : ""}
      <p class="mut sm">Source: ${link(s.url, s.src)}${s.note ? " · " + esc(String(s.note).replace(/\.$/, "")) : ""}.${aggNote}</p>
      <details class="gm-det"><summary>Show the numbers</summary><div class="gm-tbl"><table><thead><tr><th>Period</th><th class="n">${esc(s.basis)}</th></tr></thead><tbody>${data.slice().reverse().map(d => `<tr><td>${esc(d.l)}</td><td class="n">${f1(d.v)}</td></tr>`).join("")}</tbody></table></div></details>
    </div>`;
  }
  function viewEconomy() {
    const e = Object.assign({ code: S.eco }, S.d.economies[S.eco]); if (!e.series) return `<div class="gm-empty">No data for this economy.</div>`;
    let key = S.ind; if (!e.series[key]) key = "cpi";
    const sig = { bull: 0, neutral: 0, bear: 0 }; IND.forEach(([k]) => { const s = e.series[k]; if (s) sig[s.signal || "neutral"]++; });
    const tiles = IND.filter(([k]) => e.series[k]).map(([k, l]) => { const t = k === "rate" ? { v: e.rate, p: e.rateLabel } : (e.ind && e.ind[k]) || {}; const s = e.series[k];
      return `<button class="gm-tile" data-act="ind" data-v="${k}" aria-pressed="${key === k}"><small>${esc(l)}</small><b>${esc(t.v || "—")}</b><span class="mut">${esc(t.p || "")}${t.prev ? " · prev " + esc(t.prev) : ""}</span>${spark(s, COL[e.code])}${sigPill(s.signal, e.ccy)}</button>`; }).join("");
    const b = e.bias;
    const news = (e.news || []).slice().sort((a, c) => c.date.localeCompare(a.date));
    return `<div class="gm-ehead" style="--c:${COL[e.code]}"><div><span class="eyebrow">${esc(e.bank)}</span><h2>${esc(e.name)} <span class="gold">${esc(e.ccy)}</span></h2></div>
      ${b ? `<div class="gm-bias ${callCls(b)}"><b>${esc(e.ccy)} outlook: ${b.score > 0 ? "▲" : b.score < 0 ? "▼" : "●"} ${esc(b.call)}</b><p>${esc(b.why)}</p>${b.assets ? `<p class="mut">${esc(b.assets)}</p>` : ""}<p class="mut sm">LRC research view for the next 1–3 months. Not financial advice.</p></div>` : ""}</div>
    ${heatmap(e)}
    <p class="mut sm" style="margin:6px 0 10px" id="gm-chart">Click a figure (or a 📈 heatmap row) to chart its history.</p><div class="gm-tiles">${tiles}</div>
    ${chartPanel(e, key)}
    <div class="gm-grid3">
      <div class="gm-card"><h3>Signal mix</h3><p class="mut">How the five indicators lean for the ${esc(e.ccy)}.</p>${donut([{ label: "▲ Bullish", v: sig.bull, color: "var(--green)" }, { label: "● Neutral", v: sig.neutral, color: "#5C6478" }, { label: "▼ Bearish", v: sig.bear, color: "var(--red)" }], String(sig.bull - sig.bear > 0 ? "+" + (sig.bull - sig.bear) : sig.bull - sig.bear), "net score")}</div>
      <div class="gm-card"><h3>${esc(e.bank)}</h3><div class="gm-kv"><div><small>${esc(e.rateLabel || "Policy rate")}</small><b>${esc(e.rate)}</b></div><div><small>Stance</small><b>${esc(e.stance)}</b></div><div><small>Next decision</small><b>${e.next ? fmtDate(e.next.date) : esc(e.nextNote || "—")}</b></div><div><small>Real rate</small><b>${realRate(e) == null ? "—" : sgn(realRate(e)) + " pts"}</b></div></div>
        ${e.lastMove ? `<p class="sm"><span class="mut">Last move:</span> ${esc(e.lastMove)}</p>` : ""}${e.next && e.next.expect ? `<p class="sm"><span class="mut">Expected:</span> ${esc(e.next.expect)}</p>` : ""}${e.markets ? `<p class="sm"><span class="mut">Markets:</span> ${esc(e.markets)}</p>` : ""}</div>
      <div class="gm-card gm-view"><h3>LRC desk view</h3><p>${esc(e.view || "")}</p><p class="mut sm">Research view, not financial advice.</p></div>
    </div>
    <h3 class="gm-h">Coming up</h3>${calendar([e], 12)}
    <h3 class="gm-h">News</h3>${newsCards(news, false)}`;
  }
  function render() {
    if (!S.d) return;
    const g = S.d.generated ? S.d.generated.slice(0, 10) : null, age = g ? -daysUntil(g) : null;
    let body = S.tab === "compare" ? viewCompare() : S.tab === "eco" ? viewEconomy() : viewOverview();
    root.innerHTML = `${tabs()}<p class="gm-stamp mut">Data as of ${g ? fmtDate(g) : "—"} · ${esc(S.d.agent || "")}. Every figure links to its source.${age != null && age > 7 ? ` <b class="gm-old">Some figures are more than a week old.</b>` : ""}</p>${body}<p class="gm-foot mut">${esc(S.d.note || "")}</p>`;
  }
  function setHash() { const h = S.tab === "eco" ? S.eco : S.tab; if (location.hash.slice(1) !== h) history.replaceState(null, "", "#" + h); }
  function fromHash() { const h = location.hash.slice(1).toUpperCase(); if (S.d && S.d.economies[h]) { S.tab = "eco"; S.eco = h; } else if (h === "COMPARE") S.tab = "compare"; else S.tab = "overview"; }

  /* ---------- events ---------- */
  root.addEventListener("click", ev => {
    const b = ev.target.closest("[data-act],[data-go]"); if (!b || b.disabled) return;
    if (b.dataset.go) { S.tab = "eco"; S.eco = b.dataset.go; }
    const a = b.dataset.act, v = b.dataset.v;
    if (a === "tab") S.tab = v;
    else if (a === "eco") { S.tab = "eco"; S.eco = v; }
    else if (a === "ind") S.ind = v;
    else if (a === "cmp") S.cmp = v;
    else if (a === "range") S.range = +v;
    else if (a === "freq") S.freq = v;
    else if (a === "toggle") S.off[v] = !S.off[v];
    else if (a === "all") S.off = {};
    else if (a === "none") S.d.order.forEach(k => S.off[k] = true);
    else if (a === "csv") { const csv = (S._csv || []).map(r => r.map(c => `"${String(c).replace(/"/g, '""')}"`).join(",")).join("\n");
      const url = URL.createObjectURL(new Blob([csv], { type: "text/csv" })), x = document.createElement("a"); x.href = url; x.download = `lrc-macro-${S.cmp}-${S.range}m.csv`; document.body.appendChild(x); x.click(); x.remove(); setTimeout(() => URL.revokeObjectURL(url), 1000); return; }
    const scroll = a === "tab" || a === "eco" || b.dataset.go; setHash(); render(); if (scroll) root.scrollIntoView({ behavior: "smooth", block: "start" }); else if (b.dataset.scroll) { const t = document.getElementById("gm-chart"); if (t) t.scrollIntoView({ behavior: "smooth", block: "start" }); }
  });
  window.addEventListener("hashchange", () => { fromHash(); render(); });
  let rw = root.clientWidth, rt; window.addEventListener("resize", () => { clearTimeout(rt); rt = setTimeout(() => { if (Math.abs(root.clientWidth - rw) > 40) { rw = root.clientWidth; render(); } }, 200); });
  const tip = document.createElement("div"); tip.className = "gm-tip"; document.body.appendChild(tip);
  root.addEventListener("mousemove", ev => {
    const t = ev.target.closest && ev.target.closest("[data-tip]"); const svg = ev.target.closest && ev.target.closest("svg");
    root.querySelectorAll(".g-cross").forEach(c => { if (!svg || !svg.contains(c)) c.style.display = "none"; });
    if (!t) { tip.style.display = "none"; return; }
    tip.textContent = t.getAttribute("data-tip"); tip.style.display = "block";
    tip.style.left = Math.max(8, Math.min(ev.clientX + 14, innerWidth - tip.offsetWidth - 8)) + "px"; tip.style.top = Math.max(8, ev.clientY - tip.offsetHeight - 12) + "px";
    if (t.dataset.cx && svg) { const c = svg.querySelector(".g-cross"); if (c) { c.setAttribute("x1", t.dataset.cx); c.setAttribute("x2", t.dataset.cx); c.style.display = ""; } }
  });
  root.addEventListener("mouseleave", () => { tip.style.display = "none"; });

  fetch(DATA, { cache: "no-cache" }).then(r => r.json()).then(d => { S.d = d; fromHash(); render(); })
    .catch(() => { root.innerHTML = `<div class="gm-empty">The macro data could not be loaded right now. Please try again shortly.</div>`; });
})();
