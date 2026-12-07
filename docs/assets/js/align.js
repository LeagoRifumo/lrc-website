/* LRC Aligned Top Picks — one board that lines up the macro heatmaps, the forex and commodities scan
   and the stock scanner. Works in the browser (window.LRCAlign) and in Node (module.exports).
   build(G, A, L, X) -> board   G = data/macro_global.json, A = data/scan/macro_assets.json, L = data/scan/lists.json, X = data/scan/etfs.json
   view(board, ui) -> HTML    ui = {cls, align, q} filters */
(function (root) {
  "use strict";
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const r0 = x => Math.round(x);
  const num = v => { const n = parseFloat(String(v == null ? "" : v).replace(/[^0-9.\-]/g, "")); return isNaN(n) ? null : n; };
  const dirOf = (x, t = 15) => x == null ? null : x >= t ? 1 : x <= -t ? -1 : 0;
  const word = d => d === 1 ? "bullish" : d === -1 ? "bearish" : "neutral";

  function impact(h) {
    const base = h.f != null ? h.f : h.p; if (h.a == null || base == null) return { c: 0, k: 0 };
    const sv = Math.round((h.a - base) * 100) / 100, big = sv !== 0 && Math.abs(sv) >= (h.thr || 0.1) - 1e-9, up = sv > 0; let c = 0, k = 0;
    if (big) { if (h.dir === "growth") c = k = up ? 1 : -1; else if (h.dir === "slack") c = k = up ? -1 : 1; else if (h.dir === "infl") { c = up ? 1 : -1; k = up ? -1 : 1; } }
    return { c, k };
  }
  /* Currency score −100..+100: half the desk's bias call, half the data surprises in the heatmap. */
  function currencies(G) {
    const out = {};
    Object.entries((G && G.economies) || {}).forEach(([code, e]) => {
      let cb = 0, cs = 0, kb = 0, ks = 0;
      (e.heat || []).forEach(h => { const i = impact(h); if (i.c > 0) cb++; if (i.c < 0) cs++; if (i.k > 0) kb++; if (i.k < 0) ks++; });
      const bias = e.bias && e.bias.score != null ? clamp(e.bias.score * 50, -100, 100) : 0;
      const heatC = cb + cs >= 3 ? (cb - cs) / (cb + cs) * 100 : null, heatK = kb + ks >= 3 ? (kb - ks) / (kb + ks) * 100 : null;
      const cpi = num(e.ind && e.ind.cpi && e.ind.cpi.v), rate = e.rateNow != null ? e.rateNow : num(e.rate);
      out[e.ccy] = { code, ccy: e.ccy, name: e.short || e.name, bank: e.bank, rate, stance: e.stance || "", cpi, real: rate != null && cpi != null ? Math.round((rate - cpi) * 100) / 100 : null,
        call: (e.bias && e.bias.call) || "Neutral", why: (e.bias && e.bias.why) || "", assets: (e.bias && e.bias.assets) || "",
        heatC: heatC == null ? null : r0(heatC), heatK: heatK == null ? null : r0(heatK), nHeat: (e.heat || []).length,
        score: r0(heatC == null ? bias : 0.5 * bias + 0.5 * heatC), stocks: heatK == null ? r0(bias * 0.5) : r0(heatK) };
    });
    return out;
  }
  const PREC = /precious/i, GROWTHY = /energy|industrial/i;
  /* Index ETFs: which economy's macro drives each one (weights), or null when the macro desk doesn't cover it. */
  const IDX = { SPY: { US: 1 }, DIA: { US: 1 }, RSP: { US: 1 }, QQQ: { US: 1 }, IWM: { US: 1 }, "STX500.JO": { US: 1 }, "STXNDQ.JO": { US: 1 },
    "STX40.JO": { ZA: 1 }, "STXCAP.JO": { ZA: 1 }, EZA: { ZA: 1 }, EWJ: { JP: 1 },
    EFA: { JP: 0.25, GB: 0.15, EU: 0.35, CH: 0.1, AU: 0.08, CA: 0.07 }, "STXWDM.JO": { US: 0.7, JP: 0.06, GB: 0.04, EU: 0.11, CH: 0.03, CA: 0.03, AU: 0.03 } };
  const IDXG = /broad market|international/i;
  function build(G, A, L, X) {
    const C = currencies(G), usd = C.USD ? C.USD.score : 0;
    const grow = Object.values(C).map(c => c.stocks).filter(x => x != null), growth = grow.length ? r0(grow.reduce((a, b) => a + b, 0) / grow.length) : 0;
    const items = [];
    const finish = it => {
      const soft = (it.cls === "jse" || it.cls === "us") && it.macro.dir === 0; /* single shares: a mild market backdrop doesn't block alignment */
      const ds = [it.tech.dir].concat(soft ? [] : [it.macro.dir]).concat(it.fund ? [it.fund.dir] : []).filter(d => d != null);
      const side = it.conv > 0 ? 1 : it.conv < 0 ? -1 : 0;
      const nz = ds.filter(d => d !== 0);
      it.align = it.macro.dir == null ? "Chart only" : nz.length && nz.every(d => d === nz[0]) && ds.every(d => d !== 0) && nz.length >= 2 ? "Agree" : nz.some(d => d === 1) && nz.some(d => d === -1) ? "Conflict" : "Mixed";
      it.side = it.align === "Agree" ? nz[0] : side;
      it.grade = it.align === "Agree" ? (Math.abs(it.conv) >= 45 ? "A" : "B") : it.align === "Conflict" ? "D" : "C";
      const wind = (it.cls === "jse" || it.cls === "us") && it.macro.score != null && Math.abs(it.macro.score) >= 15 && it.align === "Agree" ? ` The market backdrop is a ${Math.sign(it.macro.score) === it.side ? "tailwind" : "headwind"} (${it.macro.score > 0 ? "+" : ""}${it.macro.score}).` : "";
      it.action = (it.align === "Agree" ? (it.plan ? `${it.side > 0 ? "Long" : "Short"} on the trigger: ${it.plan.how || "entry level"}.` : `${it.side > 0 ? "Long" : "Short"} bias. No setup yet, so wait for one.`)
        : it.align === "Conflict" ? "Stand aside. The macro picture and the chart disagree." : it.align === "Chart only" ? "Chart signal only. Macro data isn't covered for this market." : "Watch. Only part of the picture agrees.") + wind;
      items.push(it);
    };
    ((A && A.rows) || []).forEach(r => {
      const tech = { score: r.score, dir: r.bias === "Bull" ? 1 : r.bias === "Bear" ? -1 : 0, v: r.v, setup: r.setup, rsi: r.rsi };
      let macro, why;
      if (r.cls === "fx") {
        const [b, q] = r.code === "DXY" ? ["USD", null] : r.code.split("/");
        const cb = C[b], cq = q ? C[q] : null;
        if (!cb || (q && !cq)) { macro = { score: null, dir: null }; why = `${[b, q].filter(x => x && !C[x]).join(" and ")} not on the macro desk yet`; }
        else if (!q) { macro = { score: cb.score, dir: dirOf(cb.score) }; why = `USD macro ${cb.score > 0 ? "+" : ""}${cb.score} (${cb.call.toLowerCase()})`; }
        else {
          const gap = cb.rate != null && cq.rate != null ? cb.rate - cq.rate : 0, carry = clamp(gap * 8, -25, 25);
          const s = r0(clamp((cb.score - cq.score) / 2 + carry, -100, 100));
          macro = { score: s, dir: dirOf(s), gap: Math.round(gap * 100) / 100 };
          why = `${b} ${cb.score > 0 ? "+" : ""}${cb.score} vs ${q} ${cq.score > 0 ? "+" : ""}${cq.score}; rate gap ${gap > 0 ? "+" : ""}${macro.gap} pts (${cb.rate}% vs ${cq.rate}%)`;
        }
      } else {
        let s;
        if (PREC.test(r.g)) { s = -0.7 * usd; why = `US dollar macro ${usd > 0 ? "+" : ""}${usd}: a ${usd > 0 ? "firm dollar is a headwind" : usd < 0 ? "soft dollar is a tailwind" : "neutral dollar"}`; }
        else if (GROWTHY.test(r.g)) { s = -0.4 * usd + 0.6 * growth; why = `Global growth surprises ${growth > 0 ? "+" : ""}${growth}, dollar ${usd > 0 ? "+" : ""}${usd}`; }
        else { s = -0.4 * usd; why = `Dollar ${usd > 0 ? "+" : ""}${usd}; weather and supply drive this market more than macro`; }
        s = r0(clamp(s, -100, 100)); macro = { score: s, dir: dirOf(s) };
      }
      macro.why = why;
      const t = (r.score - 50) * 2, conv = macro.score == null ? r0(t * 0.5) : r0(0.5 * t + 0.5 * macro.score);
      finish({ id: r.cls + ":" + r.code, cls: r.cls, code: r.code, name: r.n, group: r.g, unit: r.unit, px: r.px, chg: r.chg, p1m: r.p1m, date: r.date,
        tech, macro, fund: null, conv, plan: r.plan || null, sup: r.sup, res: r.res });
    });
    const byCode = {}; Object.values(C).forEach(c => byCode[c.code] = c);
    ((X && X.rows) || []).filter(r => IDXG.test(r.g || "") && r.kind === "equity").forEach(r => {
      const map = IDX[r.t], tdir = r.score >= 60 ? 1 : r.score <= 40 ? -1 : 0;
      let ms = null, why = "Not covered by the macro desk (emerging market)";
      if (map && Object.keys(map).every(k => byCode[k])) {
        ms = r0(Object.entries(map).reduce((a, [k, w]) => a + w * byCode[k].stocks, 0));
        why = Object.keys(map).length === 1 ? `${byCode[Object.keys(map)[0]].name} data for shares ${ms > 0 ? "+" : ""}${ms} · ${byCode[Object.keys(map)[0]].call.toLowerCase()} ${byCode[Object.keys(map)[0]].ccy}` : `Blend of ${Object.keys(map).length} economies' data for shares: ${ms > 0 ? "+" : ""}${ms}`;
      }
      const hs = (r.hold || []).filter(h => h.fs != null && h.w != null), wsum = hs.reduce((a, h) => a + h.w, 0);
      const fsc = hs.length >= 4 && wsum > 0 ? r0(hs.reduce((a, h) => a + h.w * h.fs, 0) / wsum) : null;
      const fund = fsc == null ? null : { score: fsc, dir: fsc >= 60 ? 1 : fsc <= 40 ? -1 : 0, v: `Top holdings score ${fsc}`, val: "" };
      const t = (r.score - 50) * 2, conv = ms == null ? r0(0.5 * t + (fund ? 0.2 * (fsc - 50) * 2 : 0)) : r0(fund ? 0.4 * t + 0.3 * (fsc - 50) * 2 + 0.3 * ms : 0.6 * t + 0.4 * ms);
      const it = { id: "ix:" + r.t, cls: "ix", code: String(r.t).replace(/\.JO$/, ""), name: r.full || r.n, group: `${r.m === "JSE" ? "JSE-listed" : "US-listed"} · ${r.n}`, unit: r.cur, px: r.px, chg: r.chg,
        tech: { score: r.score, dir: tdir, v: r.v, setup: r.setup, rsi: r.rsi }, fund, macro: { score: ms, dir: ms == null ? null : dirOf(ms), why }, conv,
        plan: r.plan || null, sup: r.sup, res: r.res, what: r.note && r.note.what };
      finish(it);
    });
    const seen = {};
    ["JSE", "US"].forEach(mkt => {
      const ls = (L && L.lists && L.lists[mkt]) || {}, mc = mkt === "JSE" ? C.ZAR : C.USD;
      ["trading_buy", "trading_sell", "invest_buy", "invest_sell"].forEach(k => (Array.isArray(ls[k]) ? ls[k] : []).forEach(x => {
        const id = "eq:" + x.t; if (seen[id]) return; seen[id] = 1;
        const tdir = /BUY/.test(x.v || "") ? 1 : /SELL/.test(x.v || "") ? -1 : 0;
        const fdir = /BUY/.test(x.iv_v || "") ? 1 : /SELL/.test(x.iv_v || "") ? -1 : 0;
        const ms = mc ? mc.stocks : null;
        const macro = { score: ms, dir: dirOf(ms, 50), why: mc ? `${mkt === "JSE" ? "SA" : "US"} data for shares ${ms > 0 ? "+" : ""}${ms} · ${mc.call.toLowerCase()} ${mc.ccy}` : "" };
        const t = (x.score - 50) * 2, f = x.iv_score != null ? (x.iv_score - 50) * 2 : fdir * 40;
        const conv = r0(0.4 * t + 0.3 * f + 0.3 * (ms || 0));
        const plan = x.entry != null ? { side: tdir >= 0 ? "Long" : "Short", how: x.setup ? `${x.setup} setup near ${x.lvl}` : "", entry: x.entry, stop: x.stop, t1: x.t1, t2: x.t2 } : null;
        finish({ id, cls: mkt === "JSE" ? "jse" : "us", code: String(x.t).replace(/\.JO$/, ""), ticker: x.t, name: x.n, group: x.sec, unit: x.cur, px: x.px, chg: x.chg,
          tech: { score: x.score, dir: tdir, v: x.v, setup: x.setup }, fund: { score: x.iv_score, dir: fdir, v: x.iv_v, val: x.val, tgt: x.tgt, up: x.tgt_up },
          macro, conv, plan, list: k, next: x.ne });
      }));
    });
    const ccys = Object.values(C).sort((a, b) => b.score - a.score);
    return rank({ generated: new Date().toISOString(), asOf: { macro: G && G.generated, fxcm: A && A.generated, stocks: L && L.generated }, usd, growth, ccys, items });
  }
  /* Rankings are rebuilt from the items, so a stored board only needs items + ccys. */
  function rank(b) {
    const items = b.items, ccys = b.ccys, usd = b.usd, growth = b.growth;
    const top = (cls, side) => items.filter(i => i.cls === cls && i.align === "Agree" && i.side === side).sort((a, b) => Math.abs(b.conv) - Math.abs(a.conv)).slice(0, 5);
    const best = items.filter(i => i.align === "Agree").sort((a, b) => Math.abs(b.conv) - Math.abs(a.conv)).slice(0, 10);
    const n = k => items.filter(i => i.align === k).length;
    const strong = ccys[0], weak = ccys[ccys.length - 1];
    return { generated: b.generated, asOf: b.asOf, usd, growth, ccys, items, best,
      top: { fx: { long: top("fx", 1), short: top("fx", -1) }, cm: { long: top("cm", 1), short: top("cm", -1) }, ix: { long: top("ix", 1), short: top("ix", -1) }, jse: { long: top("jse", 1), short: top("jse", -1) }, us: { long: top("us", 1), short: top("us", -1) } },
      counts: { Agree: n("Agree"), Mixed: n("Mixed"), Conflict: n("Conflict"), "Chart only": n("Chart only") },
      summary: strong && weak ? `Macro favours ${strong.ccy} (${strong.score > 0 ? "+" : ""}${strong.score}) and leans against ${weak.ccy} (${weak.score > 0 ? "+" : ""}${weak.score}). The US dollar scores ${usd > 0 ? "+" : ""}${usd}, a ${usd > 15 ? "headwind for metals" : usd < -15 ? "tailwind for metals" : "neutral force"}. Global data for shares scores ${growth > 0 ? "+" : ""}${growth}.` : "" };
  }

  /* ---------- view ---------- */
  const E = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const P = x => x == null || isNaN(x) ? "—" : (x > 0 ? "+" : "") + (x * 100).toFixed(1) + "%";
  const F = x => { if (x == null || isNaN(x)) return "—"; const a = Math.abs(x); return Number(x).toLocaleString("en-US", { maximumFractionDigits: a >= 1000 ? 0 : a >= 100 ? 2 : a >= 10 ? 2 : a >= 1 ? 4 : 5 }); };
  const S = x => x == null ? "—" : (x > 0 ? "+" : "") + x;
  const CLS = { fx: "Forex", cm: "Commodities", ix: "Indices", jse: "JSE", us: "US" };
  const sideP = d => d === 1 ? `<span class="pill buy">Bull</span>` : d === -1 ? `<span class="pill sell">Bear</span>` : d === 0 ? `<span class="pill">Neutral</span>` : `<span class="pill outline">n/a</span>`;
  const alP = a => `<span class="pill ${a === "Agree" ? "buy" : a === "Conflict" ? "sell" : a === "Mixed" ? "warn" : "outline"}">${E(a)}</span>`;
  const grP = (g, side) => g === "A" ? `<span class="pill accent" title="All signals agree and the conviction is high">A · ${side > 0 ? "Long" : "Short"}</span>` : g === "B" ? `<span class="pill outline">B · ${side > 0 ? "Long" : "Short"}</span>` : "";
  function convBar(v) {
    const w = 120, m = w / 2, x = clamp(v, -100, 100) / 100 * (m - 2), c = v > 0 ? "var(--buy)" : "var(--sell)";
    return `<svg width="${w}" height="14" viewBox="0 0 ${w} 14" role="img" aria-label="Conviction ${v}"><rect x="0" y="6" width="${w}" height="2" fill="var(--line)"/><rect x="${x >= 0 ? m : m + x}" y="2" width="${Math.max(Math.abs(x), 1)}" height="10" rx="3" fill="${c}"/><rect x="${m - 0.5}" y="0" width="1" height="14" fill="var(--muted)"/></svg> <b class="mono">${S(v)}</b>`;
  }
  function meter(ccys) {
    const W = 560, rowH = 30, L = 120, R = 50, H = ccys.length * rowH + 26, m = L + (W - L - R) / 2, half = (W - L - R) / 2;
    const rows = ccys.map((c, i) => { const y = 12 + i * rowH, x = c.score / 100 * half;
      return `<g><title>${E(c.ccy)} ${S(c.score)} · ${E(c.call)}${c.heatC != null ? ` · data surprises ${S(c.heatC)}` : ""}</title><text x="${L - 10}" y="${y + 15}" text-anchor="end" class="al-t"><tspan font-weight="700">${E(c.ccy)}</tspan> <tspan class="al-m">${E(c.name)}</tspan></text>
        <rect x="${x >= 0 ? m : m + x}" y="${y + 4}" width="${Math.max(Math.abs(x), 2)}" height="16" rx="4" fill="${c.score > 0 ? "var(--buy)" : c.score < 0 ? "var(--sell)" : "var(--muted)"}"/>
        <text x="${x >= 0 ? m + x + 6 : m + x - 6}" y="${y + 16}" text-anchor="${x >= 0 ? "start" : "end"}" class="al-t mono">${S(c.score)}</text></g>`; }).join("");
    return `<svg viewBox="0 0 ${W} ${H}" width="100%" style="max-width:${W}px" role="img" aria-label="Currency strength from macro"><line x1="${m}" x2="${m}" y1="6" y2="${H - 18}" stroke="var(--muted)" stroke-width="1"/>${rows}
      <text x="${L}" y="${H - 4}" class="al-m">← bearish</text><text x="${W - R}" y="${H - 4}" text-anchor="end" class="al-m">bullish →</text></svg>`;
  }
  function donut(counts) {
    const cols = { Agree: "var(--buy)", Mixed: "var(--warn)", Conflict: "var(--sell)", "Chart only": "var(--muted)" }, ks = Object.keys(cols).filter(k => counts[k]);
    const tot = ks.reduce((a, k) => a + counts[k], 0) || 1, R = 52, r = 32, cx = 64, cy = 64; let a0 = -Math.PI / 2;
    const arcs = ks.map(k => { const a1 = a0 + counts[k] / tot * Math.PI * 2 - 0.02, big = a1 - a0 > Math.PI ? 1 : 0;
      const p = (rr, a) => `${cx + rr * Math.cos(a)},${cy + rr * Math.sin(a)}`;
      const d = `M${p(R, a0)} A${R},${R} 0 ${big} 1 ${p(R, a1)} L${p(r, a1)} A${r},${r} 0 ${big} 0 ${p(r, a0)} Z`; a0 = a1 + 0.02;
      return `<path d="${d}" fill="${cols[k]}"><title>${k}: ${counts[k]}</title></path>`; }).join("");
    return `<div class="al-donut"><svg viewBox="0 0 128 128" width="128" height="128" role="img" aria-label="Alignment mix">${arcs}<text x="64" y="62" text-anchor="middle" class="al-big">${counts.Agree || 0}</text><text x="64" y="78" text-anchor="middle" class="al-m">agree</text></svg>
      <ul class="al-leg">${ks.map(k => `<li><i style="background:${cols[k]}"></i>${k} <b>${counts[k]}</b></li>`).join("")}</ul></div>`;
  }
  function topBars(list) {
    if (!list.length) return `<p class="subtle">Nothing lines up today.</p>`;
    const W = 560, rowH = 26, L = 150, H = list.length * rowH + 8, half = (W - L - 46) / 2, m = L + half;
    return `<svg viewBox="0 0 ${W} ${H}" width="100%" style="max-width:${W}px" role="img" aria-label="Highest-conviction aligned picks">${list.map((i, n) => { const y = 4 + n * rowH, x = i.conv / 100 * half;
      return `<g><title>${E(i.name)} · conviction ${S(i.conv)}</title><text x="${L - 8}" y="${y + 15}" text-anchor="end" class="al-t"><tspan font-weight="700">${E(i.code)}</tspan> <tspan class="al-m">${CLS[i.cls]}</tspan></text>
        <rect x="${x >= 0 ? m : m + x}" y="${y + 4}" width="${Math.max(Math.abs(x), 2)}" height="15" rx="4" fill="${i.conv > 0 ? "var(--buy)" : "var(--sell)"}"/><text x="${x >= 0 ? m + x + 5 : m + x - 5}" y="${y + 16}" text-anchor="${x >= 0 ? "start" : "end"}" class="al-t mono">${S(i.conv)}</text></g>`; }).join("")}
      <line x1="${m}" x2="${m}" y1="0" y2="${H}" stroke="var(--muted)" stroke-width="1"/></svg>`;
  }
  const lvl = p => p ? `<div class="mono" style="font-size:12px;line-height:1.5;white-space:nowrap"><span class="subtle">Entry</span> ${F(p.entry)}<br><span class="subtle">Stop</span> ${F(p.stop)}<br><span class="subtle">Target</span> ${F(p.t2 != null ? p.t2 : p.t1)}</div>` : `<span class="subtle">No setup yet. Wait.</span>`;
  function card(title, side, list) {
    return `<div class="tblwrap"><div class="tbl-title">${title} · ${side > 0 ? "aligned longs" : "aligned shorts"}</div><table><thead><tr><th>Instrument</th><th class="num">Price</th><th>Conviction</th><th>Trade levels</th></tr></thead><tbody>
      ${list.length ? list.map(i => `<tr style="cursor:pointer" data-act="alopen" data-id="${E(i.id)}"><td><b class="mono">${E(i.code)}</b> ${grP(i.grade, i.side)}<div class="subtle" style="white-space:normal">${E(i.name)}</div></td><td class="num">${F(i.px)}<div class="subtle ${i.chg > 0 ? "pos" : i.chg < 0 ? "neg" : ""}">${P(i.chg)}</div></td><td>${convBar(i.conv)}</td><td>${lvl(i.plan)}</td></tr>`).join("")
        : `<tr><td colspan="4" class="subtle">No ${side > 0 ? "long" : "short"} where every signal agrees today.</td></tr>`}</tbody></table></div>`;
  }
  function view(b, ui) {
    ui = ui || {};
    if (!b) return `<div class="empty">Loading the aligned board…</div>`;
    if (!b.top) b = rank(b);
    const cls = ui.cls || "all", al = ui.align || "all";
    const d = s => s ? new Date(s).toLocaleString("en-ZA", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Africa/Johannesburg" }) : "—";
    const rows = b.items.filter(i => (cls === "all" || i.cls === cls) && (al === "all" || i.align === al)).sort((a, c) => Math.abs(c.conv) - Math.abs(a.conv));
    const chip = (k, v, l) => `<button class="chip" aria-pressed="${(k === "alcls" ? cls : al) === v}" data-act="${k}" data-f="${v}">${l}</button>`;
    const strong = b.ccys[0], weak = b.ccys[b.ccys.length - 1];
    return `<style>.al-t{font:12px var(--font-body);fill:var(--ink)}.al-m{font:11px var(--font-body);fill:var(--muted)}.al-big{font:700 22px var(--font-display);fill:var(--ink)}.al-donut{display:flex;gap:16px;align-items:center;flex-wrap:wrap}.al-leg{list-style:none;margin:0;padding:0;display:grid;gap:6px;font-size:13px}.al-leg i{display:inline-block;width:10px;height:10px;border-radius:3px;margin-right:6px}.al-box{background:var(--surface);border:1px solid var(--line);border-radius:var(--radius);padding:14px}.al-box h3{margin:0 0 8px;font-size:15px}.al-3{display:grid;grid-template-columns:1.3fr 1fr;gap:12px}@media(max-width:860px){.al-3{grid-template-columns:1fr}}</style>
    <p class="subtle" style="margin:0">One board for every market. Each instrument is scored three ways: the <b>chart</b> (LRC technical score), the <b>macro</b> (our 8-economy heatmaps and desk calls, plus the interest-rate gap for currency pairs) and, for shares, the <b>fundamentals</b> (LRC investment rating; for index ETFs, the weighted score of the top holdings). <b>Agree</b> means every signal points the same way. Built ${d(b.generated)} · macro ${d(b.asOf.macro)} · forex and commodities ${d(b.asOf.fxcm)} · stocks and index ETFs ${d(b.asOf.stocks)}.</p>
    ${Date.now() - new Date(b.generated).getTime() > 36 * 3600e3 ? `<div class="note warn">This board was built ${d(b.generated)} and may be out of date. It refreshes every weekday evening.</div>` : ""}
    <div class="note">${E(b.summary)}</div>
    <div class="tiles">
      <div class="tile"><span>Aligned longs</span><b>${b.items.filter(i => i.align === "Agree" && i.side > 0).length}</b><small>every signal bullish</small></div>
      <div class="tile"><span>Aligned shorts</span><b>${b.items.filter(i => i.align === "Agree" && i.side < 0).length}</b><small>every signal bearish</small></div>
      <div class="tile"><span>Conflicts</span><b>${b.counts.Conflict}</b><small>stand aside</small></div>
      <div class="tile"><span>Strongest / weakest</span><b class="mono">${E(strong ? strong.ccy : "—")} / ${E(weak ? weak.ccy : "—")}</b><small>macro currency score</small></div>
    </div>
    <div class="al-3"><div class="al-box"><h3>Top 10 aligned picks, all markets</h3>${topBars(b.best)}<p class="subtle" style="margin:6px 0 0">Conviction runs from −100 (strong short) to +100 (strong long). It blends the chart and the macro, and for shares the fundamentals too.</p></div>
      <div class="al-box"><h3>How the board lines up</h3>${donut(b.counts)}<p class="subtle" style="margin:8px 0 0">"Mixed" means one signal is neutral. "Chart only" means a currency or market the macro desk doesn't cover yet (NZD, MXN, CNY, TRY, BRL; India, China, Brazil and emerging-market indices).</p></div></div>
    <div class="al-box"><h3>Currency strength from macro</h3>${meter(b.ccys)}<p class="subtle" style="margin:6px 0 0">Half the desk's call for each economy, half its data surprises (from the heatmap). A pair favours the stronger currency, with an extra lift for the higher interest rate (carry).</p></div>
    <div class="grid2">${card("Forex", 1, b.top.fx.long)}${card("Forex", -1, b.top.fx.short)}</div>
    <div class="grid2">${card("Commodities", 1, b.top.cm.long)}${card("Commodities", -1, b.top.cm.short)}</div>
    <div class="grid2">${card("Indices (ETFs)", 1, b.top.ix.long)}${card("Indices (ETFs)", -1, b.top.ix.short)}</div>
    <div class="grid2">${card("JSE shares", 1, b.top.jse.long)}${card("JSE shares", -1, b.top.jse.short)}</div>
    <div class="grid2">${card("US shares", 1, b.top.us.long)}${card("US shares", -1, b.top.us.short)}</div>
    <h2 style="font-size:19px;margin-bottom:0">Full board</h2>
    <div class="filters" role="group" aria-label="Market">${chip("alcls", "all", "All markets")}${chip("alcls", "fx", "Forex")}${chip("alcls", "cm", "Commodities")}${chip("alcls", "ix", "Indices (ETFs)")}${chip("alcls", "jse", "JSE")}${chip("alcls", "us", "US")}</div>
    <div class="filters" role="group" aria-label="Alignment">${chip("alal", "all", "Any alignment")}${chip("alal", "Agree", "Agree")}${chip("alal", "Mixed", "Mixed")}${chip("alal", "Conflict", "Conflict")}${chip("alal", "Chart only", "Chart only")}</div>
    <div class="tblwrap"><table><thead><tr><th>Instrument</th><th>Market</th><th>Chart</th><th>Macro</th><th>Fundamental</th><th>Alignment</th><th>Conviction</th><th>What it means</th></tr></thead><tbody>
    ${rows.length ? rows.map(i => `<tr style="cursor:pointer" data-act="alopen" data-id="${E(i.id)}"><td><b class="mono">${E(i.code)}</b> ${grP(i.grade, i.side)}<div class="subtle" style="white-space:normal">${E(i.name)}</div></td><td>${CLS[i.cls]}<div class="subtle">${E(i.group || "")}</div></td>
      <td>${sideP(i.tech.dir)}<div class="subtle">score ${i.tech.score}${i.tech.setup ? " · " + E(i.tech.setup) : ""}</div></td><td>${sideP(i.macro.dir)}<div class="subtle">${i.macro.score == null ? "not covered" : S(i.macro.score)}</div></td>
      <td>${i.fund ? `${sideP(i.fund.dir)}<div class="subtle">${E(i.fund.v || "")}${i.fund.val ? " · " + E(i.fund.val.toLowerCase()) : ""}</div>` : `<span class="subtle">—</span>`}</td><td>${alP(i.align)}</td><td>${convBar(i.conv)}</td><td style="white-space:normal;min-width:220px">${E(i.action)}</td></tr>`).join("")
      : `<tr><td colspan="8" class="subtle">Nothing matches these filters.</td></tr>`}</tbody></table></div>
    <p class="subtle">Rules, not opinions: the chart counts 50%, the macro 50% (shares and index ETFs: chart 40%, fundamentals 30%, macro 30%). Grade A = every signal agrees and conviction is 45 or more. A screen for ideas, not advice: a name becomes a trade only through the Work-sheet and the handover desk.</p>`;
  }
  function detail(b, id) {
    const i = b && b.items.find(x => x.id === id); if (!i) return null;
    const c = (i.cls === "fx" ? (i.code === "DXY" ? ["USD"] : i.code.split("/")) : []).map(k => b.ccys.find(x => x.ccy === k)).filter(Boolean);
    const row = (k, v) => `<div><div class="subtle">${k}</div><div>${v}</div></div>`;
    const body = `<div class="idea-h" style="padding:0"><span class="asset">${E(i.code)}</span>${alP(i.align)}${grP(i.grade, i.side)}<span class="pill outline">${CLS[i.cls]}</span></div>
      <div class="subtle">${E(i.name)} · ${E(i.group || "")} · price ${F(i.px)} ${E(i.unit || "")} (${P(i.chg)} on the day)</div>
      ${i.what ? `<p style="margin:0">${E(i.what)}</p>` : ""}<div class="note">${E(i.action)}</div>
      <div class="grid2" style="gap:12px">
        ${row("Chart", `${sideP(i.tech.dir)} score ${i.tech.score} · ${E(i.tech.v || "")}${i.tech.setup ? " · " + E(i.tech.setup) + " setup" : ""}${i.tech.rsi != null ? ` · RSI ${Math.round(i.tech.rsi)}` : ""}`)}
        ${row("Macro", `${sideP(i.macro.dir)} ${i.macro.score == null ? "not covered" : S(i.macro.score)}<div class="subtle">${E(i.macro.why || "")}</div>`)}
        ${i.fund ? row("Fundamental", `${sideP(i.fund.dir)} ${E(i.fund.v || "—")} · ${E((i.fund.val || "").toLowerCase())}${i.fund.tgt ? ` · 6-month target ${F(i.fund.tgt)} (${P(i.fund.up)})` : ""}`) : ""}
        ${row("Conviction", convBar(i.conv))}
      </div>
      ${i.plan ? `<div class="levels"><div><span>Entry</span><b>${F(i.plan.entry)}</b></div><div><span>Stop</span><b>${F(i.plan.stop)}</b></div><div><span>First target</span><b>${F(i.plan.t1)}</b></div><div><span>Target</span><b>${F(i.plan.t2)}</b></div></div>${i.plan.how ? `<p class="subtle" style="margin:0">${E(i.plan.side || "")} · ${E(i.plan.how)}</p>` : ""}` : `<p class="subtle">No trade setup on the chart yet${i.sup || i.res ? ` · support ${F(i.sup)}, resistance ${F(i.res)}` : ""}.</p>`}
      ${c.map(x => `<div class="al-box"><b class="mono">${E(x.ccy)}</b> · ${E(x.bank)} · ${x.rate != null ? x.rate + "%" : "—"} · ${E(x.stance)} · CPI ${x.cpi != null ? x.cpi + "%" : "—"} · real rate ${x.real != null ? S(x.real) + " pts" : "—"}<div>Macro ${S(x.score)} (${E(x.call)}). ${E(x.why)}</div></div>`).join("")}
      ${i.next ? `<p class="subtle">Next results: ${E(i.next)}. Results within 14 days count as event risk.</p>` : ""}`;
    return { title: E(i.name), body, item: i };
  }
  /* Compact copy for storage: items and currencies only, numbers rounded. */
  function pack(b) {
    const rd = (o) => JSON.parse(JSON.stringify(o, (k, v) => v === null || k === "p1m" || k === "list" || k === "ticker" || k === "date" || k === "assets" ? undefined : typeof v === "number" && !Number.isInteger(v) ? Math.round(v * 1e4) / 1e4 : v));
    return rd({ generated: b.generated, asOf: b.asOf, usd: b.usd, growth: b.growth, ccys: b.ccys, items: b.items });
  }
  const api = { build, view, detail, currencies, rank, pack };
  if (typeof module !== "undefined" && module.exports) module.exports = api; else root.LRCAlign = api;
})(typeof window !== "undefined" ? window : this);
