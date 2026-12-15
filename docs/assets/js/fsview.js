/* LRC financial statements view (TradingView-style): Overview + Income statement + Balance sheet + Cash flow,
   chartable rows, values like 383.29B with the year-on-year change under each one, a TTM column and key ratios.
   Shared by the one-page summary (stock.html), the Stock Analyzer, the company pages and the company snapshot.
   Use: LRCFS.draw(el, fs, row, { head: true|false, title: '...' })  ·  LRCFS.load(el, ticker, row, opts) */
(function () {
  const ok = x => x !== null && x !== undefined && isFinite(x);
  const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const CUR = c => (c === 'ZAR' ? 'R' : c === 'USD' ? '$' : c === 'GBP' ? '£' : c === 'EUR' ? '€' : '');
  function draw(el, fs, r, opts) {
    opts = opts || {};
    /* TradingView-style statements: Overview + Income statement + Balance sheet + Cash flow, a chart of the rows you pick,
       values like 383.29B with the year-on-year change under each one, a TTM column, and the key ratios. */
    const cur = fs.cur || r.cur, sym = (CUR(cur) || (cur + ' ')).trim();
    const FINCO = /Financial/.test(r.sec || '');
    const LBL = {}; (fs.lines || []).forEach(([k, l, st, kind]) => LBL[k] = { l, st, kind });
    const NAME = { rev: 'Total revenue', cogs: 'Cost of goods sold', gp: 'Gross profit', opex: 'Operating expenses', sga: 'Selling, general & admin', rnd: 'Research & development',
      op: 'Operating income', nii: 'Net interest income', intexp: 'Interest expense', pti: 'Pretax income', tax: 'Income tax', ni: 'Net income', ebitda: 'EBITDA',
      eps: 'EPS (diluted)', eps_b: 'EPS (basic)', shares: 'Diluted shares outstanding', cash: 'Cash & short-term investments', recv: 'Receivables', inv: 'Inventory',
      ca: 'Total current assets', ppe: 'Property, plant & equipment', gw: 'Goodwill & intangibles', ta: 'Total assets', ap: 'Accounts payable', cl: 'Total current liabilities',
      std: 'Short-term debt', ltd: 'Long-term debt', debt: 'Total debt', tl: 'Total liabilities', eq: "Total shareholders' equity", netdebt: 'Net debt', wc: 'Working capital',
      tbv: 'Tangible book value', so: 'Shares in issue', cfo: 'Cash from operating activities', da: 'Depreciation & amortisation', sbc: 'Share-based pay',
      cfi: 'Cash from investing activities', capex: 'Capital expenditure', cff: 'Cash from financing activities', div: 'Dividends paid', buyback: 'Share buybacks',
      debt_in: 'Debt raised', debt_out: 'Debt repaid', chg_cash: 'Change in cash', fcf: 'Free cash flow' };
    const HELP = { rev: 'Everything the company sold in the period.', gp: 'Revenue minus the direct cost of what was sold.', op: 'Profit from the business itself, before interest and tax.',
      ni: 'The profit left for shareholders after every cost, interest and tax.', ebitda: 'Operating profit before depreciation and amortisation: a rough cash-profit measure.',
      eps: 'Net income for each share (diluted for options and convertibles).', ta: 'Everything the company owns.', tl: 'Everything the company owes.',
      eq: "What is left for shareholders: assets minus liabilities.", debt: 'Borrowings: loans and bonds.', netdebt: 'Debt minus cash. Negative = more cash than debt.',
      cfo: 'Cash the business actually brought in from its operations.', capex: 'Cash spent on equipment, buildings and other long-term assets.',
      fcf: 'Operating cash flow minus capital expenditure: the cash left over for dividends, buybacks and debt.', nii: 'For banks and lenders: interest earned minus interest paid.' };
    // statement layout: [key, depth, total?]
    const TREE = {
      is: [['rev', 0, 1], ['nii', 0, 1], ['cogs', 1], ['gp', 0, 1], ['opex', 0], ['sga', 1], ['rnd', 1], ['op', 0, 1], ['intexp', 1], ['pti', 0, 1], ['tax', 1], ['ni', 0, 1], ['ebitda', 0], ['eps', 0, 1], ['eps_b', 1], ['shares', 1]],
      bs: [['ta', 0, 1], ['ca', 1, 1], ['cash', 2], ['recv', 2], ['inv', 2], ['ppe', 1], ['gw', 1], ['tl', 0, 1], ['cl', 1, 1], ['ap', 2], ['std', 2], ['ltd', 1], ['debt', 1], ['eq', 0, 1], ['netdebt', 0], ['wc', 0], ['tbv', 0], ['so', 0]],
      cf: [['cfo', 0, 1], ['da', 1], ['sbc', 1], ['cfi', 0, 1], ['capex', 1], ['cff', 0, 1], ['div', 1], ['buyback', 1], ['debt_in', 1], ['debt_out', 1], ['chg_cash', 0], ['fcf', 0, 1]]
    };
    const FLOW = new Set(['rev', 'cogs', 'gp', 'opex', 'sga', 'rnd', 'op', 'nii', 'intexp', 'pti', 'tax', 'ni', 'ebitda', 'eps', 'eps_b', 'cfo', 'da', 'sbc', 'cfi', 'capex', 'cff', 'div', 'buyback', 'debt_in', 'debt_out', 'chg_cash', 'fcf']);
    const kindOf = k => (LBL[k] || {}).kind || (/^eps/.test(k) ? 'e' : k === 'shares' || k === 'so' ? 's' : 'm');
    const COLS = ['#E3B341', '#2BB673', '#5B8DEF', '#E0703A'];
    const DEF = { is: ['rev', 'ni'], bs: ['ta', 'tl', 'eq'], cf: ['cfo', 'fcf', 'capex'] };
    const LINE = { is: ['Net margin', 'ni', 'rev'], bs: ['Debt to equity', 'debt', 'eq'], cf: ['FCF margin', 'fcf', 'rev'] };
    const ST = { ov: 'Overview', is: 'Income statement', bs: 'Balance sheet', cf: 'Cash flow' };
    if (FINCO) { DEF.cf = ['cfo', 'cfi', 'cff']; LINE.bs = ['Equity to assets', 'eq', 'ta']; LINE.cf = null; }
    let per = 'annual', st = 'ov', yoyOn = true; const pick = { is: DEF.is.slice(), bs: DEF.bs.slice(), cf: DEF.cf.slice() };

    // ---- clean the period table: free cash flow = CFO + capex; merge stray part-year columns into the nearest full year
    const clean = p => {
      const src = fs[p] || { dates: [], rows: {} }; let dates = src.dates.slice(); const rows = {};
      Object.keys(src.rows).forEach(k => rows[k] = src.rows[k].slice());
      if (p === 'annual' && dates.length > 1) {
        const cnt = i => Object.values(rows).filter(a => ok(a[i])).length;
        for (let i = dates.length - 1; i >= 0; i--) {
          const nb = [i - 1, i + 1].filter(j => j >= 0 && j < dates.length && Math.abs(new Date(dates[j]) - new Date(dates[i])) < 300 * 864e5);
          if (!nb.length) continue;
          const j = nb.sort((a, b) => cnt(b) - cnt(a))[0];
          if (cnt(i) > cnt(j)) continue;   // keep the fuller column; the other is folded in below when it comes round
          Object.keys(rows).forEach(k => { if (!ok(rows[k][j]) && ok(rows[k][i])) rows[k][j] = rows[k][i]; rows[k].splice(i, 1); });
          dates.splice(i, 1);
        }
      }
      if (rows.cfo && rows.capex) { rows.fcf = rows.fcf || dates.map(() => null); dates.forEach((_, i) => { if (ok(rows.cfo[i]) && ok(rows.capex[i])) rows.fcf[i] = rows.cfo[i] + (rows.capex[i] > 0 ? -rows.capex[i] : rows.capex[i]); }); }
      if (!FINCO && rows.nii && rows.rev && rows.rev.some(ok)) delete rows.nii;   // net interest income is a bank line
      return { dates, rows };
    };
    const DATA = { annual: clean('annual'), quarterly: clean('quarterly') };
    const step = () => per === 'annual' ? 1 : (fs.interim ? 2 : 4);
    // TTM: last 4 quarters for flows (US), latest quarter for balance-sheet lines
    const ttm = k => { const q = DATA.quarterly, a = (q.rows[k] || []); if (fs.interim || q.dates.length < 4) return null;
      if (!FLOW.has(k)) return ok(a[a.length - 1]) ? a[a.length - 1] : null;
      if (/^eps/.test(k) || k === 'shares') { if (k === 'shares') return ok(a[a.length - 1]) ? a[a.length - 1] : null; }
      const l = a.slice(-4); if (l.length < 4 || !l.every(ok)) return null;
      const span = (new Date(q.dates[q.dates.length - 1]) - new Date(q.dates[q.dates.length - 4])) / 864e5; if (span > 300) return null;
      return l.reduce((s, v) => s + v, 0); };

    // ---- number formats: 383.29B like TradingView, always a "." decimal
    const NFX = (v, d) => v.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
    const short = v => { const a = Math.abs(v), s = v < 0 ? '−' : ''; return a >= 1e12 ? s + NFX(a / 1e12, 2) + 'T' : a >= 1e9 ? s + NFX(a / 1e9, 2) + 'B' : a >= 1e6 ? s + NFX(a / 1e6, 2) + 'M' : a >= 1e3 ? s + NFX(a / 1e3, 2) + 'K' : s + NFX(a, 0); };
    const val = (v, k) => !ok(v) ? '—' : kindOf(k) === 'e' ? (v < 0 ? '−' : '') + NFX(Math.abs(v), 2) : short(v);
    const pcs = v => (v > 0 ? '+' : v < 0 ? '−' : '') + NFX(Math.abs(v * 100), Math.abs(v) < 0.1 ? 2 : 1) + '%';
    const chg = (a, b) => ok(a) && ok(b) && b !== 0 && a !== 0 ? (a - b) / Math.abs(b) : null;
    const colLbl = (dte, p) => { const x = new Date(dte + 'T00:00:00'), mo = x.toLocaleString('en-GB', { month: 'short' });
      return p === 'annual' ? `${x.getFullYear()}${x.getMonth() === 11 ? '' : `<small>FY · ${mo}</small>`}` : `${mo} ${x.getFullYear()}`; };
    const derivedAt = (k, d) => ((((fs.derived || {})[per] || {})[k]) || []).includes(d);

    // ---- chart: grouped bars for the rows you pick + a ratio line on the right axis
    const chart = (data, keys, line) => {
      const narrow = window.innerWidth < 700; if (narrow && data.dates.length > 5) { const c = data.dates.length - 5; data = { dates: data.dates.slice(c), rows: Object.fromEntries(Object.entries(data.rows).map(([k, a]) => [k, (a || []).slice(c)])) }; }
      const n = data.dates.length; keys = keys.filter(k => (data.rows[k] || []).some(ok)); if (!keys.length || !n) return '<p class="fsx-empty">Tick a row below to chart it.</p>';
      const W = narrow ? 420 : 860, H = narrow ? 300 : 260, L = 60, R = line ? 54 : 14, T = 14, B = 30, w = W - L - R, h = H - T - B;
      const vals = keys.flatMap(k => (data.rows[k] || []).filter(ok)); let hi = Math.max(0, ...vals), lo = Math.min(0, ...vals); if (hi === lo) hi = lo + 1;
      const pad = (hi - lo) * 0.08; hi += hi > 0 ? pad : 0; lo -= lo < 0 ? pad : 0;
      const Y = v => T + (hi - v) / (hi - lo) * h, gw = w / n, bw = Math.min(30, (gw - 12) / keys.length);
      let g = '';
      for (let t = 0; t <= 4; t++) { const v = lo + (hi - lo) * t / 4; g += `<line x1="${L}" x2="${W - R}" y1="${Y(v)}" y2="${Y(v)}" class="fsx-grid"/><text x="${L - 8}" y="${Y(v) + 4}" class="fsx-ax" text-anchor="end">${kindOf(keys[0]) === 'e' ? NFX(v, 2) : short(v)}</text>`; }
      g += `<line x1="${L}" x2="${W - R}" y1="${Y(0)}" y2="${Y(0)}" class="fsx-zero"/>`;
      data.dates.forEach((dte, i) => { const x0 = L + i * gw + (gw - bw * keys.length) / 2, lab = colLbl(dte, per).replace(/<small>.*<\/small>/, '');
        keys.forEach((k, j) => { const v = (data.rows[k] || [])[i]; if (!ok(v)) return; const y1 = Y(Math.max(0, v)), y2 = Y(Math.min(0, v)), c = COLS[pick[st].indexOf(k) % 4] || COLS[j];
          g += `<rect x="${(x0 + j * bw).toFixed(1)}" y="${y1.toFixed(1)}" width="${Math.max(2, bw - 3).toFixed(1)}" height="${Math.max(1, y2 - y1).toFixed(1)}" fill="${c}" rx="2" opacity="${v < 0 ? .75 : 1}"><title>${esc(NAME[k] || k)} · ${lab}: ${val(v, k)}</title></rect>`; });
        g += `<text x="${(L + i * gw + gw / 2).toFixed(1)}" y="${H - 9}" class="fsx-ax" text-anchor="middle">${lab}</text>`; });
      let leg = keys.map(k => `<span><i style="background:${COLS[pick[st].indexOf(k) % 4]}"></i>${esc(NAME[k] || k)}</span>`).join('');
      if (line) { const [nm, a, b] = line, rv = data.dates.map((_, i) => { const x = (data.rows[a] || [])[i], y = (data.rows[b] || [])[i]; return ok(x) && ok(y) && y !== 0 && !(b === 'eq' && y < 0) ? x / y : null; });
        if (rv.some(ok)) { const pv = rv.filter(ok); let mx = Math.max(0, ...pv), mn = Math.min(0, ...pv); if (mx === mn) mx = mn + 1; const Y2 = v => T + (mx - v) / (mx - mn) * h, pctl = b !== 'eq';
          const pts = rv.map((v, i) => ok(v) ? `${(L + i * gw + gw / 2).toFixed(1)},${Y2(v).toFixed(1)}` : null);
          let seg = [], path = ''; pts.forEach(p => { if (p) seg.push(p); else { if (seg.length) path += `<polyline points="${seg.join(' ')}" class="fsx-line"/>`; seg = []; } }); if (seg.length) path += `<polyline points="${seg.join(' ')}" class="fsx-line"/>`;
          g += path + rv.map((v, i) => ok(v) ? `<circle cx="${(L + i * gw + gw / 2).toFixed(1)}" cy="${Y2(v).toFixed(1)}" r="3.5" class="fsx-dot"><title>${nm}: ${pctl ? pcs(v).replace('+', '') : NFX(v, 2) + 'x'}</title></circle>` : '').join('');
          [mn, (mn + mx) / 2, mx].forEach(v => { g += `<text x="${W - R + 8}" y="${Y2(v) + 4}" class="fsx-ax fsx-ax2">${pctl ? NFX(v * 100, 0) + '%' : NFX(v, 1) + 'x'}</text>`; });
          leg += `<span><i class="ln"></i>${nm} (right axis)</span>`; } }
      return `<svg viewBox="0 0 ${W} ${H}" class="fsx-svg" role="img" aria-label="${esc(ST[st])} chart">${g}</svg><div class="fsx-leg">${leg}</div>`;
    };
    const spark = (a, c) => { const p = a.map((v, i) => [i, v]).filter(x => ok(x[1])); if (p.length < 2) return ''; const vs = p.map(x => x[1]), mx = Math.max(...vs), mn = Math.min(...vs), n = a.length - 1 || 1;
      return `<svg viewBox="0 0 100 30" class="fsx-spark" preserveAspectRatio="none"><polyline points="${p.map(([i, v]) => `${(i / n * 100).toFixed(1)},${(27 - (mx === mn ? 12 : (v - mn) / (mx - mn) * 24)).toFixed(1)}`).join(' ')}" fill="none" stroke="${c}" stroke-width="2" vector-effect="non-scaling-stroke"/></svg>`; };

    // ---- overview: the numbers that matter, with their trend
    const overview = () => {
      const A = DATA.annual, n = A.dates.length, lastI = k => { const a = A.rows[k] || []; for (let i = a.length - 1; i >= 0; i--) if (ok(a[i])) return i; return -1; };
      const ratioArr = (a, b) => A.dates.map((_, i) => { const x = (A.rows[a] || [])[i], y = (A.rows[b] || [])[i]; return ok(x) && ok(y) && y !== 0 ? x / y : null; });
      const card = (title, arr, fmtv, k, c, note) => { let i = arr.length - 1; while (i >= 0 && !ok(arr[i])) i--; if (i < 0) return '';
        const ch = per === 'annual' && i >= 1 && ok(arr[i - 1]) ? (k === 'ratio' ? arr[i] - arr[i - 1] : chg(arr[i], arr[i - 1])) : null;
        const good = ok(ch) ? (k === 'debt' ? ch <= 0 : ch >= 0) : null;
        return `<div class="fsx-kpi"><span>${title}</span><b>${fmtv(arr[i])}</b><small class="${good === null ? '' : good ? 'up' : 'dn'}">${ok(ch) ? (k === 'ratio' ? (ch >= 0 ? '+' : '−') + NFX(Math.abs(ch * 100), 1) + ' pts' : pcs(ch)) + ' vs ' + A.dates[i - 1].slice(0, 4) : (note || '&nbsp;')}</small>${spark(arr, c)}<em>FY${A.dates[i].slice(0, 4)}</em></div>`; };
      const fcf = A.rows.fcf || [], rev = A.rows.rev && A.rows.rev.some(ok) ? A.rows.rev : (A.rows.nii || []);
      const stale = arr => { let i = arr.length - 1; while (i >= 0 && !ok(arr[i])) i--; return i < n - 2; };
      const C = (t, arr, f, k, c) => arr && !stale(arr) ? card(t, arr, f, k, c) : '';
      const cards = (FINCO ? [C(A.rows.rev && A.rows.rev.some(ok) ? 'Revenue' : 'Net interest income', rev, short, 'rev', COLS[0]), C('Net income', A.rows.ni || [], short, 'ni', COLS[1]),
          C('Net margin', ratioArr('ni', 'rev'), v => pcs(v).replace('+', ''), 'ratio', COLS[2]), C('EPS (diluted)', A.rows.eps || [], v => sym + NFX(v, 2), 'eps', COLS[0]),
          C('Return on equity', ratioArr('ni', 'eq').map(v => ok(v) && Math.abs(v) < 5 ? v : null), v => pcs(v).replace('+', ''), 'ratio', COLS[1]), C('Book value (equity)', A.rows.eq || [], short, 'eq', COLS[2]),
          C('Total assets', A.rows.ta || [], short, 'ta', COLS[0]), C('Equity to assets', ratioArr('eq', 'ta'), v => pcs(v).replace('+', ''), 'ratio', COLS[3])]
        : [C(A.rows.rev && A.rows.rev.some(ok) ? 'Revenue' : 'Net interest income', rev, short, 'rev', COLS[0]), C('Net income', A.rows.ni || [], short, 'ni', COLS[1]),
          C('Net margin', ratioArr('ni', 'rev'), v => pcs(v).replace('+', ''), 'ratio', COLS[2]), C('EPS (diluted)', A.rows.eps || [], v => sym + NFX(v, 2), 'eps', COLS[0]),
          C('Free cash flow', fcf, short, 'fcf', COLS[1]), C('Total debt', A.rows.debt || [], short, 'debt', COLS[3]),
          C('Cash', A.rows.cash || [], short, 'cash', COLS[2]), C('Return on equity', ratioArr('ni', 'eq').map(v => ok(v) && Math.abs(v) < 5 ? v : null), v => pcs(v).replace('+', ''), 'ratio', COLS[1])]).join('');
      // plain-English read of the last few years
      const said = []; const g = (k) => { const a = (A.rows[k] || []).map((v, i) => [i, v]).filter(x => ok(x[1])); return a; };
      const rv = g(A.rows.rev && A.rows.rev.some(ok) ? 'rev' : 'nii'), nn = g('ni');
      if (rv.length >= 3) { const a = rv[0], b = rv[rv.length - 1], yrs = (new Date(A.dates[b[0]]) - new Date(A.dates[a[0]])) / 3.156e10, cg = yrs > 0 && a[1] > 0 && b[1] > 0 ? Math.pow(b[1] / a[1], 1 / yrs) - 1 : null;
        if (ok(cg)) said.push(`Revenue grew from <b>${short(a[1])}</b> to <b>${short(b[1])}</b> — about <b>${pcs(cg).replace('+', '')} a year</b> over ${Math.round(yrs)} years.`); }
      if (nn.length >= 3) { const pos = nn.filter(x => x[1] > 0).length; said.push(pos === nn.length ? `Profitable in all <b>${nn.length}</b> years shown.` : `Profitable in <b>${pos} of ${nn.length}</b> years shown.`); }
      const iF = FINCO ? -1 : lastI('fcf'), iN = lastI('ni'); if (iF >= 0 && iN >= 0 && iF === iN && A.rows.ni[iN] > 0) { const cc = A.rows.fcf[iF] / A.rows.ni[iN]; said.push(cc >= 0.8 ? `Profits turn into real cash: free cash flow was <b>${NFX(cc * 100, 0)}%</b> of net income last year.` : cc <= 0 ? `Free cash flow was <b>negative (${short(A.rows.fcf[iF])})</b> last year even though the company made a profit — check capex and working capital.` : `Only <b>${NFX(cc * 100, 0)}%</b> of last year's profit came through as free cash — check capex and working capital.`); }
      const iD = FINCO ? -1 : lastI('debt'), iC = lastI('cash'); if (iD >= 0 && iC >= 0 && iD === iC) said.push(A.rows.cash[iC] >= A.rows.debt[iD] ? `More cash (<b>${short(A.rows.cash[iC])}</b>) than debt (<b>${short(A.rows.debt[iD])}</b>) — a strong balance sheet.` : `Net debt of <b>${short(A.rows.debt[iD] - A.rows.cash[iC])}</b> (debt ${short(A.rows.debt[iD])}, cash ${short(A.rows.cash[iC])}).`);
      const ovr = { rev: A.rows.rev && A.rows.rev.some(ok) ? A.rows.rev : A.rows.nii, ni: A.rows.ni, fcf: FINCO ? null : A.rows.fcf }, keep = A.dates.map((_, i) => i).filter(i => ['rev', 'ni'].some(k => ok((ovr[k] || [])[i])));
      const c = chart({ dates: keep.map(i => A.dates[i]), rows: Object.fromEntries(Object.entries(ovr).filter(([, v]) => v).map(([k, v]) => [k, keep.map(i => v[i])])) }, ['rev', 'ni', 'fcf'], ['Net margin', 'ni', 'rev']);
      return `<div class="fsx-kpis">${cards}</div>${said.length ? `<div class="fsx-read"><b>In plain English</b><ul>${said.map(s => `<li>${s}</li>`).join('')}</ul></div>` : ''}
        <div class="fsx-card"><div class="fsx-ch">${FINCO ? 'Revenue &amp; net income' : 'Revenue, net income &amp; free cash flow'} <small>yearly · ${esc(cur || '')}</small></div>${c}</div>`;
    };
    pick.ov = ['rev', 'ni', 'fcf'];

    const csv = () => { const data = DATA[per]; const rows = [['Line (' + cur + ')'].concat(data.dates)];
      ['is', 'bs', 'cf'].forEach(s => { rows.push([ST[s]]); TREE[s].forEach(([k]) => { if (data.rows[k] && data.rows[k].some(ok)) rows.push([NAME[k] || k].concat(data.rows[k].map(v => ok(v) ? v : ''))); }); });
      const b = new Blob([rows.map(r_ => r_.map(x => `"${String(x).replace(/"/g, '""')}"`).join(',')).join('\n')], { type: 'text/csv' });
      const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = `${r.t}_financial_statements_${per}.csv`; a.click(); };

    const draw = () => {
      const body = el.querySelector('.fsx-body');
      el.querySelectorAll('[data-st]').forEach(b => b.classList.toggle('on', b.dataset.st === st));
      el.querySelectorAll('[data-per]').forEach(b => { b.classList.toggle('on', b.dataset.per === per); b.disabled = st === 'ov'; });
      const yo = el.querySelector('.fsx-yoy'); if (yo) yo.style.visibility = st === 'ov' ? 'hidden' : '';
      if (st === 'ov') { body.innerHTML = overview(); return; }
      const data = DATA[per], all = data.dates.length;
      const tree = TREE[st].filter(([k]) => (data.rows[k] || []).some(ok));
      if (!tree.length) { body.innerHTML = `<p class="fsx-empty">${per !== 'annual' && fs.interim && st !== 'bs' ? 'JSE companies report every six months, and the data feed carries their interim balance sheet but not the interim income statement or cash flow. Choose <b>Annual</b>, or the <b>Balance sheet</b>.' : 'No figures on the data feed for this statement.'}</p>`; return; }
      // only columns that have figures for this statement
      const main = tree.filter(([k, , t]) => t && !/^eps/.test(k)), colOk = i => (main.length ? main : tree).some(([k]) => ok(data.rows[k][i]));
      const cols = data.dates.map((_, i) => i).filter(colOk).length ? data.dates.map((_, i) => i).filter(colOk) : data.dates.map((_, i) => i).filter(i => tree.some(([k]) => ok(data.rows[k][i])));
      const showT = per === 'annual' && st !== 'bs' ? tree.some(([k]) => ok(ttm(k))) && DATA.quarterly.dates.length && DATA.quarterly.dates[DATA.quarterly.dates.length - 1] > data.dates[cols[cols.length - 1]] : false;
      pick[st] = pick[st].filter(k => tree.some(([x]) => x === k)); if (!pick[st].length) pick[st] = tree.filter(([, , t]) => t).slice(0, 2).map(([k]) => k);
      const chartData = { dates: cols.map(i => data.dates[i]), rows: Object.fromEntries(Object.entries(data.rows).map(([k, a]) => [k, cols.map(i => a[i])])) };
      const s = step();
      const rowsHtml = tree.map(([k, depth, tot]) => {
        const a = data.rows[k], on = pick[st].indexOf(k), c = on >= 0 ? COLS[on % 4] : '';
        const cells = cols.map(i => { const v = a[i], j = data.dates.findIndex((d, q) => q < i && Math.abs((new Date(data.dates[i]) - new Date(d)) / 864e5 - (per === 'annual' ? 365 : s * 91)) < (per === 'annual' ? 60 : 25)), ch = j >= 0 ? chg(v, a[j]) : null;
          const flip = k === 'capex' || k === 'cogs' || k === 'tax' || k === 'intexp' || k === 'debt' || k === 'tl' || k === 'cl';
          return `<td class="n${ok(v) && v < 0 ? ' neg' : ''}">${val(v, k)}${derivedAt(k, data.dates[i]) ? '<sup title="Worked out by LRC">*</sup>' : ''}${yoyOn && ok(ch) && Math.abs(ch) < 50 ? `<small class="${(ch >= 0) !== flip ? 'up' : 'dn'}">${pcs(ch)}</small>` : yoyOn ? '<small>&nbsp;</small>' : ''}</td>`; }).join('');
        const tv = showT ? ttm(k) : null;
        return `<tr class="d${depth}${tot ? ' tot' : ''}${on >= 0 ? ' on' : ''}" data-k="${k}"><th scope="row"><button class="fsx-pick" style="${c ? `background:${c};border-color:${c}` : ''}" aria-pressed="${on >= 0}" title="${on >= 0 ? 'Remove from' : 'Add to'} the chart"></button><span title="${esc(HELP[k] || '')}">${esc(NAME[k] || (LBL[k] || {}).l || k)}${kindOf(k) === 'e' ? ` <small>${esc(sym)}</small>` : ''}</span></th>${cells}${showT ? `<td class="n ttm">${val(tv, k)}${yoyOn ? '<small>&nbsp;</small>' : ''}</td>` : ''}</tr>`; }).join('');
      const RAT = { is: [['Gross margin', 'gp', 'rev'], ['Operating margin', 'op', 'rev'], ['Net margin', 'ni', 'rev'], ['Effective tax rate', 'tax', 'pti']],
        bs: [['Current ratio', 'ca', 'cl', 'x'], ['Debt to equity', 'debt', 'eq', 'x'], ['Equity to assets', 'eq', 'ta'], ['Return on equity', 'ni', 'eq', 'p', 1]],
        cf: [['Free cash flow margin', 'fcf', 'rev'], ['Cash conversion (CFO ÷ net income)', 'cfo', 'ni', 'x'], ['Capex as % of revenue', 'capex', 'rev', 'neg']] }[st];
      const ratRows = RAT.map(([l, a, b, f, annualOnly]) => { if (annualOnly && per !== 'annual') return '';
        const vs = cols.map(i => { const x = (data.rows[a] || [])[i], y = (data.rows[b] || [])[i]; return ok(x) && ok(y) && y !== 0 && !(b === 'eq' && y < 0) ? (f === 'neg' ? -x / y : x / y) : null; });
        if (!vs.some(ok)) return ''; return `<tr class="rat"><th scope="row"><span>${l}</span></th>${vs.map(v => `<td class="n">${!ok(v) ? '—' : f === 'x' ? NFX(v, 2) + 'x' : NFX(v * 100, 1) + '%'}</td>`).join('')}${showT ? '<td></td>' : ''}</tr>`; }).join('');
      body.innerHTML = `<div class="fsx-card">${chart(chartData, pick[st], LINE[st])}</div>
        <div class="fsx-tw"><table class="fsx-tbl"><thead><tr><th scope="col">${esc(ST[st])}<small>${esc(cur || '')}${per === 'annual' ? ' · fiscal years' : fs.interim ? ' · six-month periods' : ' · quarters'}</small></th>${cols.map(i => `<th scope="col" class="n">${colLbl(data.dates[i], per)}</th>`).join('')}${showT ? `<th scope="col" class="n ttm">TTM<small>last 4 quarters</small></th>` : ''}</tr></thead>
        <tbody>${rowsHtml}${ratRows ? `<tr class="sep"><th colspan="${cols.length + 1 + (showT ? 1 : 0)}"><span>Key ratios</span></th></tr>${ratRows}` : ''}</tbody></table></div>`;
      const tw = body.querySelector('.fsx-tw'); if (tw) tw.scrollLeft = tw.scrollWidth;   // newest figures in view, like TradingView
      body.querySelectorAll('tr[data-k]').forEach(tr => tr.onclick = () => { const k = tr.dataset.k, i = pick[st].indexOf(k);
        if (i >= 0) pick[st].splice(i, 1); else { pick[st].push(k); if (pick[st].length > 4) pick[st].shift(); } draw(); });
    };
    const ya = DATA.annual.dates, yq = DATA.quarterly.dates;
    const subTxt = `${ya.length} financial years${ya.length ? ` (${ya[0].slice(0, 4)}–${ya[ya.length - 1].slice(0, 4)})` : ''} and the latest ${yq.length} ${fs.interim ? 'six-month periods (JSE companies report half-yearly)' : 'quarters'}. Figures in ${esc(cur || '')}, as reported. Tap any row to add it to the chart.`;
    el.innerHTML = (opts.head === false ? `<p class="fs-sub fsx-sub">${subTxt}</p>` : `<div class="th-head"><div><span class="eyebrow">Financial statements</span><h2>${esc(r.n)} <span class="gold">financial statements</span></h2>
        <p class="fs-sub">${subTxt}</p></div></div>`) + `
      <div class="fsx-bar"><div class="fsx-tabs" role="tablist">${Object.entries(ST).map(([k, l]) => `<button role="tab" data-st="${k}">${l}</button>`).join('')}</div>
        <div class="fsx-tools"><div class="seg"><button data-per="annual">Annual</button><button data-per="quarterly">${fs.interim ? 'Half-yearly' : 'Quarterly'}</button></div>
        <label class="fsx-yoy"><input type="checkbox" checked> YoY growth</label><button class="btn btn-ghost fsx-csv">CSV</button></div></div>
      <div class="fsx-body"></div>
      <p class="th-foot">Sources: ${esc((fs.src || []).join('; '))}. Updated ${esc(fs.updated || '')}; refreshed weekly and kept year by year, so the history grows. B = billions, M = millions. Small % under each figure = change against the same period a year earlier (green = better for the company). TTM = trailing twelve months. * = worked out by LRC from other lines${fs.derived_note ? ` (${esc(Object.values(fs.derived_note).join('; '))})` : ''}. Free cash flow = cash from operations minus capital expenditure.</p>`;
    el.querySelectorAll('[data-per]').forEach(b => b.onclick = () => { per = b.dataset.per; draw(); });
    el.querySelectorAll('[data-st]').forEach(b => b.onclick = () => { st = b.dataset.st; draw(); });
    el.querySelector('.fsx-yoy input').onchange = e => { yoyOn = e.target.checked; draw(); };
    el.querySelector('.fsx-csv').onclick = csv;
    draw();
  }
  const DATA_BASE = () => window.LRC_DATA || 'data/';
  function load(el, t, r, opts) {
    return fetch(DATA_BASE() + 'fs/' + String(t).replace('^', '_') + '.json?v=' + Math.floor(Date.now() / 6e5))
      .then(x => { if (!x.ok) throw new Error(x.status); return x.json(); })
      .then(fs => { draw(el, fs, r || { t, n: t }, opts); return fs; });
  }
  window.LRCFS = { draw, load };
})();
