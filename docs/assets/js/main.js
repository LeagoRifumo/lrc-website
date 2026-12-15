// Leago Rifumo Capital — site script (no libraries; runs on any host)
const $ = id => document.getElementById(id);
const fmt = (x, d = 2) => (isFinite(x) ? x.toLocaleString('en-ZA', { minimumFractionDigits: d, maximumFractionDigits: d }) : '—');
const pct = (x, d = 1) => (isFinite(x) ? (x >= 0 ? '+' : '') + (x * 100).toFixed(d) + '%' : '—');
const num = id => parseFloat(($(id) || {}).value);

/* ---------- menu, year, contact form ---------- */
(() => {
  const b = $('burger'), m = $('menu');
  if (b && m) {
    b.addEventListener('click', () => b.setAttribute('aria-expanded', m.classList.toggle('open')));
    m.querySelectorAll('a').forEach(a => a.addEventListener('click', () => m.classList.remove('open')));
  }
  if ($('yr')) $('yr').textContent = new Date().getFullYear();
  const f = $('contactForm');
  if (f) f.addEventListener('submit', e => {
    e.preventDefault();
    const v = id => $(id).value.trim();
    location.href = 'mailto:info@leagorifumocapital.co.za?subject=' + encodeURIComponent(v('f-topic') + ' — ' + v('f-name')) +
      '&body=' + encodeURIComponent(v('f-msg') + '\n\n' + v('f-name') + '\n' + v('f-email'));
  });
})();

/* ---------- research library ---------- */
/* To SELL a report: add  price: 'R199', buy: 'https://paystack.shop/pay/your-link'  to its entry below. */
const LIBRARY = [
  { t: 'Market dashboard — week to 9 Oct 2026', type: 'Market brief', sector: 'Macro & markets', date: '9 Oct 2026', region: 'SA & US', link: 'dashboard.html#2026-10-09',
    s: 'JSE flat on the week, the rand firmer at about R16.51/$, US shares higher and Brent above $100 — what it means for portfolios.', tags: ['JSE', 'Rand', 'S&P 500', 'Commodities'] },
  { t: 'Market dashboard — week to 2 Oct 2026', type: 'Market brief', sector: 'Macro & markets', date: '2 Oct 2026', region: 'SA & US', link: 'dashboard.html#2026-10-02',
    s: 'A risk-off week for SA after the SARB raised the repo rate to 7.25%; US 10-year yields above 5% and the rand weaker.', tags: ['SARB', 'Yields', 'Rand'] },
  { t: 'Momentum vs valuation: why market leaders fail our test', type: 'Education', sector: 'Process', date: '14 Oct 2026', region: 'US',
    s: 'Our October screen found that the strongest-trending US shares were also the most expensive. Here is why a great chart is not a BUY.', tags: ['Screening', 'Discipline'] },
  { t: 'Stock analysis roadmap: investing and trading', type: 'Education', sector: 'Process', date: '7 Oct 2026', region: 'Global',
    s: 'The 13-page roadmap for students, interns and junior analysts — what to look at, and what it tells you, from first screen to exit.', tags: ['Academy', 'Roadmap', 'Beginner'] },
];
/* ---------- visitor region: rand inside South Africa, US dollars everywhere else ---------- */
window.LRCRegion = (() => {
  const K = 'lrc_cur';
  try { const q = new URLSearchParams(location.search).get('cur'); if (q && /^(ZAR|USD)$/i.test(q)) localStorage.setItem(K, q.toUpperCase()); } catch (e) { }
  const auto = () => { try { const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || ''; return tz === 'Africa/Johannesburg' ? 'ZAR' : tz ? 'USD' : ((navigator.languages || [navigator.language || '']).some(l => /-ZA$/i.test(l)) ? 'ZAR' : 'USD'); } catch (e) { return 'ZAR'; } };
  const cur = () => { try { return localStorage.getItem(K) || auto(); } catch (e) { return auto(); } };
  const set = c => { try { localStorage.setItem(K, c); } catch (e) { } location.reload(); };
  const isSA = () => cur() === 'ZAR';
  const localize = st => { if (!st) return st; const o = { ...st }; if (!isSA()) { o.report_price = st.report_price_usd || st.report_price; o.report_pay_link = st.report_pay_link_usd || st.report_pay_link; } return o; };
  const note = () => isSA() ? `Prices in rand (South Africa). <a href="#" data-cur="USD">Show US dollars</a>` : `Prices in US dollars (outside South Africa). <a href="#" data-cur="ZAR">Show rand</a>`;
  document.addEventListener('click', e => { const a = e.target.closest('a[data-cur]'); if (a) { e.preventDefault(); set(a.dataset.cur); } });
  return { cur, isSA, localize, note, set };
})();
const STORE_LINK = d => (window.LRC_STORE && window.LRC_STORE.report_pay_link) || `mailto:${(window.LRC_STORE && window.LRC_STORE.order_email) || 'info@leagorifumocapital.co.za'}?subject=${encodeURIComponent('Order: ' + d.t + ' — ' + ((window.LRC_STORE && window.LRC_STORE.report_price) || 'R100'))}`;
(() => {
  const lib = $('lib'); if (!lib) return;
  fetch((window.LRC_DATA || 'data/') + 'store.json?v=' + Date.now()).then(r => r.json()).then(j => { window.LRC_STORE = window.LRCRegion.localize(j); if (typeof window.__libDraw === 'function') window.__libDraw(); }).catch(() => {});
  let type = 'all', ITEMS = LIBRARY.slice();
  const gj = f => fetch((window.LRC_DATA || 'data/') + f + '?v=' + Date.now()).then(r => { if (!r.ok) throw new Error(r.status); return r.json(); });
  const esc_ = x => String(x ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const when_ = d => Date.parse(d.iso || d.date) || 0;
  const addItems = arr => { const seen = new Set(ITEMS.map(x => x.link || x.t)); arr.forEach(x => { if (!seen.has(x.link || x.t)) { seen.add(x.link || x.t); ITEMS.push(x); } }); ITEMS.sort((a, b) => when_(b) - when_(a));
    const sel = $('libSector'), v = sel.value, secs = [...new Set(ITEMS.map(x => x.sector))].sort(); sel.innerHTML = '<option value="all">All sectors</option>' + secs.map(x => `<option>${esc_(x)}</option>`).join(''); if (secs.includes(v)) sel.value = v; draw(); };
  gj('articles.json').then(d => addItems((d.articles || []).map(a => ({ t: a.title, type: 'Article', sector: a.category || 'Markets', date: a.date_long || a.date, iso: a.date, region: (a.tickers || []).some(x => /\.JO$/.test(x)) ? 'SA' : 'SA & US', link: a.url, s: a.summary || '', tags: (a.tickers || []).slice(0, 4).map(x => x.replace('.JO', '')).concat(a.read_min ? [a.read_min + ' min read'] : []) })))).catch(() => {});
  gj('dashboards/index.json').then(d => addItems((d.weeks || []).map(w => ({ t: w.title, type: 'Market brief', sector: 'Macro & markets', date: new Date(w.week_ending + 'T12:00:00').toLocaleDateString('en-ZA', { day: 'numeric', month: 'short', year: 'numeric' }), iso: w.week_ending, region: 'SA & US', link: 'dashboard.html#' + w.week_ending, s: 'The week in markets on one screen: JSE, rand, US shares, bonds and commodities, with the biggest movers from the LRC Stock Scanner.', tags: ['JSE', 'Rand', 'S&P 500', 'Commodities'] })))).catch(() => {});
  const draw = () => {
    const q = ($('libSearch').value || '').toLowerCase(), sec = $('libSector').value;
    const items = ITEMS.filter(d => (type === 'all' || d.type === type) && (sec === 'all' || d.sector === sec) &&
      (!q || (d.t + ' ' + d.s + ' ' + d.tags.join(' ') + ' ' + d.sector).toLowerCase().includes(q)));
    lib.innerHTML = items.map(d => `<article class="doc"><div class="meta"><span>${d.type.toUpperCase()}</span><span>${d.date}</span></div>
      <h3>${d.t}</h3><p>${d.s}</p><div class="tags"><span>${d.sector}</span><span>${d.region}</span>${d.tags.map(x => `<span>${x}</span>`).join('')}</div>
      ${d.type === 'Company report' ? `<div style="display:flex;flex-wrap:wrap;gap:8px">${d.tk ? `<a class="btn btn-ghost" href="stock.html?t=${d.tk}">Free 1-page summary</a>` : ''}<a class="btn btn-gold" href="${STORE_LINK(d)}"${window.LRC_STORE && window.LRC_STORE.report_pay_link ? ' target="_blank" rel="noopener"' : ''}>Buy full report · ${(window.LRC_STORE && window.LRC_STORE.report_price) || 'R100'}</a></div>` : d.link ? `<a class="btn btn-gold" href="${d.link}">${d.type === 'Article' ? 'Read the article →' : 'Open the dashboard →'}</a>` : d.buy ? `<a class="btn btn-gold" href="${d.buy}" target="_blank" rel="noopener">Buy the full report${d.price ? ' · ' + d.price : ''} →</a>` : `<a class="btn btn-ghost" href="mailto:info@leagorifumocapital.co.za?subject=${encodeURIComponent('Research request: ' + d.t)}">Request this ${d.type === 'Market brief' ? 'brief' : 'report'} →</a>`}</article>`).join('');
    $('libEmpty').style.display = items.length ? 'none' : 'block';
  };
  document.querySelectorAll('#libFilters .chip-btn').forEach(b => b.addEventListener('click', () => {
    document.querySelectorAll('#libFilters .chip-btn').forEach(x => x.classList.remove('on')); b.classList.add('on'); type = b.dataset.f; draw();
  }));
  window.__libDraw = draw;
  $('libSearch').addEventListener('input', draw); $('libSector').addEventListener('change', draw); draw();
})();

/* ---------- tool 1: rating checker (LRC 6-month rules) ---------- */
(() => {
  if (!$('r-price')) return;
  const run = () => {
    const p = num('r-price'), t = num('r-target'), s = num('r-score'), crit = $('r-crit').checked;
    $('r-score-v').textContent = s.toFixed(2);
    const up = t / p - 1;
    let r = 'HOLD', why;
    if (!(p > 0) || !(t > 0)) { r = '—'; why = 'Enter a share price and a target price.'; }
    else if (up <= -0.05 || s < 2.5) { r = 'SELL'; why = up <= -0.05 ? `The target is ${pct(up)} from today's price — at or below our −5% SELL line.` : `A checklist score of ${s.toFixed(2)} is below 2.5: quality is too weak, whatever the price.`; }
    else if (up >= 0.075 && s >= 3.5 && !crit) { r = 'BUY'; why = `Upside of ${pct(up)} clears the 7.5% hurdle, the score of ${s.toFixed(2)} clears 3.5, and there is no critical red flag.`; }
    else {
      const miss = [];
      if (up < 0.075) miss.push(`upside of ${pct(up)} is below the 7.5% BUY hurdle`);
      if (s < 3.5) miss.push(`the score of ${s.toFixed(2)} is below 3.5`);
      if (crit) miss.push('a critical item is flagged — that blocks a BUY until it is resolved');
      why = 'HOLD because ' + miss.join('; ') + '.';
    }
    const b = $('r-badge'); b.textContent = r; b.style.background = r === 'BUY' ? 'var(--green)' : r === 'SELL' ? '#B03A2E' : r === 'HOLD' ? '#B8862B' : '#444';
    $('r-up').textContent = pct(up); $('r-sc').textContent = s.toFixed(2);
    $('r-buy').textContent = t > 0 ? fmt(t / 1.075) : '—'; $('r-sell').textContent = t > 0 ? fmt(t / 0.95) : '—';
    $('r-why').textContent = why;
  };
  ['r-price', 'r-target', 'r-score', 'r-crit'].forEach(id => $(id).addEventListener('input', run)); run();
})();

/* ---------- tool 2: three-way valuation ---------- */
(() => {
  if (!$('v-price')) return;
  const ids = ['v-price', 'v-shares', 'v-eps', 'v-pe', 'v-fcf', 'v-g', 'v-wacc', 'v-tg', 'v-ebitda', 'v-mult', 'v-nd', 'v-w1', 'v-w2', 'v-w3'];
  const run = () => {
    const P = num('v-price'), sh = num('v-shares'), nd = num('v-nd') || 0;
    const m1 = num('v-eps') * num('v-pe');
    const g = num('v-g') / 100, w = num('v-wacc') / 100, tg = num('v-tg') / 100;
    let pv = 0, f = num('v-fcf');
    for (let y = 1; y <= 5; y++) { f *= 1 + g; pv += f / Math.pow(1 + w, y); }
    const warn = $('v-warn'); warn.style.display = 'none';
    let m2 = NaN, tvShare = NaN;
    if (w > tg) {
      const tv = f * (1 + tg) / (w - tg), pvtv = tv / Math.pow(1 + w, 5);
      m2 = (pv + pvtv - nd) / sh; tvShare = pvtv / (pv + pvtv);
    } else { warn.style.display = 'block'; warn.textContent = 'The discount rate must be higher than terminal growth — otherwise the DCF has no answer.'; }
    const m3 = (num('v-ebitda') * num('v-mult') - nd) / sh;
    const ws = [num('v-w1'), num('v-w2'), num('v-w3')].map(x => (isFinite(x) && x > 0 ? x : 0));
    const vals = [m1, m2, m3];
    let tw = 0, acc = 0; vals.forEach((v, i) => { if (isFinite(v) && ws[i] > 0) { tw += ws[i]; acc += v * ws[i]; } });
    const tgt = tw ? acc / tw : NaN, up = tgt / P - 1;
    $('v-target').textContent = fmt(tgt); $('v-up').textContent = isFinite(up) ? pct(up) + ' vs today\'s price' : '—';
    $('v-up').style.color = up >= 0 ? '#5ED39A' : '#F08A7E';
    $('v-m1').textContent = fmt(m1); $('v-m2').textContent = fmt(m2); $('v-m3').textContent = fmt(m3);
    $('v-tv').textContent = isFinite(tvShare) ? (tvShare * 100).toFixed(0) + '%' : '—';
    const cols = ['#F2CE72', '#9C7426', '#D9A93E'];
    $('v-bar').innerHTML = vals.map((v, i) => (isFinite(v) && ws[i] > 0 ? `<i style="width:${(ws[i] / tw * 100).toFixed(1)}%;background:${cols[i]}" title="weight"></i>` : '')).join('');
    if (isFinite(tvShare) && tvShare > 0.75 && warn.style.display === 'none') { warn.style.display = 'block'; warn.textContent = `Terminal value is ${(tvShare * 100).toFixed(0)}% of the DCF — keep the DCF weight low.`; }
  };
  ids.forEach(id => $(id).addEventListener('input', run)); run();
})();

/* ---------- tool 3: position size & risk ---------- */
(() => {
  if (!$('p-acct')) return;
  let dir = 'long';
  document.querySelectorAll('#p-dir button').forEach(b => b.addEventListener('click', () => {
    document.querySelectorAll('#p-dir button').forEach(x => x.classList.remove('on')); b.classList.add('on'); dir = b.dataset.d; run();
  }));
  const run = () => {
    const A = num('p-acct'), rk = num('p-risk') / 100, E = num('p-entry'), atr = num('p-atr'), k = num('p-k'), R = num('p-rr');
    const dist = k * atr, s = dir === 'long' ? -1 : 1;
    const stop = E + s * dist, tgt = E - s * R * dist;
    const riskMoney = A * rk, units = dist > 0 ? Math.floor((riskMoney / dist) * 100) / 100 : NaN;
    const val = units * E;
    $('p-size').textContent = isFinite(units) ? fmt(units, units < 10 ? 2 : 0) + ' units' : '—';
    $('p-stop').textContent = fmt(stop); $('p-tgt').textContent = fmt(tgt);
    $('p-riskv').textContent = fmt(units * dist); $('p-gain').textContent = fmt(units * dist * R);
    $('p-val').textContent = fmt(val); $('p-lev').textContent = isFinite(val / A) ? (val / A).toFixed(2) + 'x' : '—';
    const lev = Math.max(1, num('p-levmax') || 1), gap = (num('p-gap') || 0) / 100, margin = val / lev, gapLoss = units * E * gap;
    $('p-margin').textContent = fmt(margin); $('p-marginp').textContent = isFinite(margin / A) ? (margin / A * 100).toFixed(1) + '%' : '—';
    $('p-gapl').textContent = isFinite(gapLoss) ? `${fmt(gapLoss)} (${(gapLoss / A * 100).toFixed(1)}% of the account)` : '—';
    const w = $('p-warn'), msgs = [];
    if (R < 2) msgs.push('Reward is under 2R — LRC skips trades like this.');
    if (margin > A) msgs.push(`The margin needed (${fmt(margin)}) is more than the account — this trade is too big for 1:${lev} leverage.`);
    else if (margin > A * 0.5) msgs.push(`This one trade ties up ${(margin / A * 100).toFixed(0)}% of the account as margin — little room left for other trades or a bad day.`);
    if (gapLoss > A * 0.05) msgs.push(`A ${(gap * 100).toFixed(0)}% gap past your stop would cost ${(gapLoss / A * 100).toFixed(0)}% of the account. Avoid holding through results or cut the size.`);
    if (val > A) msgs.push(`Position value is ${(val / A).toFixed(1)}x the account — that needs leverage. Check your margin before you trade.`);
    if (dir === 'long' && stop <= 0) msgs.push('The stop is at or below zero — the ATR is too large for this price.');
    w.style.display = msgs.length ? 'block' : 'none'; w.innerHTML = msgs.join('<br>');
  };
  ['p-acct', 'p-risk', 'p-entry', 'p-atr', 'p-k', 'p-rr', 'p-levmax', 'p-gap'].forEach(id => $(id).addEventListener('input', run)); run();
})();

/* ---------- academy: interactive roadmap ---------- */
const SHARED_START = [
  { tag: 'START · STEP 1', title: 'Set your goal and time horizon', rows: [
    ['How long you will hold the share', 'Which track to follow: investing (years) or trading (days to months)'],
    ['How much you can afford to lose', 'Your position size and how tight your stop-loss must be'],
    ['Your mandate or rules (fund rules, account type, leverage allowed)', 'Which shares and strategies you are allowed to use']] },
  { tag: 'START · STEP 2', title: 'Check the market first', rows: [
    ['Index trend (S&P 500, Nasdaq, JSE All Share) vs its 200-day moving average', 'Whether the overall market is helping or fighting you'],
    ['Interest rates and bond yields (US and SA 10-year, Fed and SARB)', 'Higher yields usually push valuations down, especially for growth stocks'],
    ['Inflation, jobs and GDP data', 'Whether the economy is speeding up or slowing — which sectors benefit'],
    ['The rand vs the dollar, and commodity prices', 'Who wins or loses: exporters, miners, importers, retailers'],
    ['Sector performance', 'Where money is flowing in or out']] },
  { tag: 'START · STEP 3', title: 'Find ideas and screen them', rows: [
    ['Market value and average daily traded value', 'Whether the share is big and liquid enough to trade easily'],
    ['Price vs 52-week high and low', 'Whether it is a leader (near highs) or out of favour (near lows)'],
    ['P/E and EV/EBITDA vs peers', 'Whether it looks cheap or expensive at first glance'],
    ['Revenue growth, profit margin, debt vs earnings', 'Whether it is growing, profitable and safe in a downturn'],
    ['Next results date', 'When a big price move is likely']],
    tip: 'Keep a short note for each idea: why it is interesting and what could go wrong. Then choose your track.' }];
const TRACK_A = [
  { tag: 'TRACK A · A1', title: 'Understand the business', rows: [
    ['Products, services and customers', 'What the company actually sells and to whom'],
    ['Revenue by segment and region', 'Where the money comes from, and how concentrated it is'],
    ['Recurring vs one-off revenue', 'How predictable future sales are'],
    ['Key operating measures (customers, retention, backlog)', 'Whether the business engine is getting stronger'],
    ['How revenue grows: customers, prices, products, acquisitions', 'Which growth levers are working']],
    tip: 'Test: can you explain how it makes money in two sentences? If not, read the annual report again.' },
  { tag: 'TRACK A · A2', title: 'Industry and competition', rows: [
    ['Market size and growth', 'How much room the company has to grow'], ['The 4–6 main competitors and market share', 'Who it is fighting and whether it is winning'],
    ['Its moat: switching costs, brand, scale, network effects, licences', 'Whether profits can last or will be competed away'], ['Industry trends', 'Tailwinds and threats over the next few years']] },
  { tag: 'TRACK A · A3', title: 'Read the three financial statements', rows: [
    ['Income statement: growth, margins, EPS', 'Whether it grows and makes more profit on each sale'], ['Balance sheet: cash, debt, equity, goodwill', 'Whether it is financially strong or stretched'],
    ['Cash flow: operating cash, capex, free cash flow', 'Whether profit turns into real cash, and how it is used'], ['Do the three agree?', 'Rising profit with falling cash flow is a warning sign']] },
  { tag: 'TRACK A · A4', title: 'Ratios and quality', rows: [
    ['ROE and ROIC vs cost of capital (~8–10%)', 'Whether growth creates or destroys value'], ['FCF margin and cash conversion', 'How much real cash each rand of sales produces'],
    ['Net debt ÷ EBITDA, interest cover', 'How safe the balance sheet is (under 2x is comfortable)'], ['Adjusted vs reported profit, share-based pay', 'How much “adjusted” earnings flatter the picture']] },
  { tag: 'TRACK A · A5', title: 'Management and governance', rows: [
    ['Track record vs past guidance', 'Whether management does what it says'], ['Insider buying and selling', 'Whether insiders believe in the shares'],
    ['Board independence, share classes, auditor', 'Whether shareholders are protected'], ['Red flags: restatements, CFO changes, related-party deals', 'Whether you can trust the numbers']] },
  { tag: 'TRACK A · A6', title: 'Forecast', rows: [
    ['Guidance and analyst consensus', 'What the market already expects'], ['Your own drivers (customers × price, stores × sales)', 'Your independent view of revenue'],
    ['Margins and costs', 'Your view of profit and free cash flow for 1–5 years'], ['Where you differ from consensus, and why', 'Whether you have an edge']] },
  { tag: 'TRACK A · A7', title: 'Valuation', rows: [
    ['Forward P/E vs peers and history', "What investors pay for next year's earnings"], ['EV/EBITDA vs peers', 'What the whole business is worth, regardless of debt'],
    ['DCF with a sensible WACC and terminal growth', 'What all future cash is worth today'], ['Blend of methods vs today\'s price', 'Upside or downside, and your target price']],
    tip: 'Try it now: the valuation calculator on the Analyst Tools page uses exactly these three methods.' },
  { tag: 'TRACK A · A8', title: 'Risks and scenarios', rows: [
    ['Bear, base and bull cases with prices', 'The range of outcomes, not just one number'], ['Stress test on the key driver', 'How fragile the investment case is'],
    ['Margin of safety', 'How much room you have to be wrong'], ['What would change your mind, with a date', 'When to re-check the thesis']] }];
const TRACK_B = [
  { tag: 'TRACK B · B1', title: 'Trend', rows: [
    ['Price vs 200-day moving average', 'Above a rising 200-day = uptrend'], ['Price vs 50-day and 20-day', 'The medium and short-term trend'],
    ['50-day crossing the 200-day', 'The trend may be turning'], ['Higher highs and higher lows', 'Trend direction in its simplest form'], ['Weekly chart before daily', 'Trade with the bigger picture, not against it']] },
  { tag: 'TRACK B · B2', title: 'Momentum', rows: [
    ['RSI (14)', 'Above 70 overbought, below 30 oversold, 50–70 healthy uptrend'], ['MACD vs signal line', 'Momentum speeding up or slowing down'],
    ['Relative strength vs the index', 'Whether the share leads or lags the market'], ['Divergence (new price high, no new RSI high)', 'The move may be running out of steam']] },
  { tag: 'TRACK B · B3', title: 'Volume and liquidity', rows: [
    ['Volume on up days vs down days', 'Whether buyers or sellers are in control'], ['Relative volume (today ÷ average)', '1.5x+ on a breakout confirms it'],
    ['Average daily traded value', 'How big a position you can trade without moving the price'], ['Bid–ask spread', 'Your hidden cost of getting in and out']] },
  { tag: 'TRACK B · B4', title: 'Support, resistance and patterns', rows: [
    ['Support and resistance', 'Where price may bounce or stall — and where stops go'], ['52-week high and low', 'Key levels many traders watch'],
    ['Breakouts and pullbacks', 'Common entry points in a trend'], ['Patterns: flags, bases, double tops and bottoms', 'A possible next move, if volume confirms']] },
  { tag: 'TRACK B · B5', title: 'Volatility and events', rows: [
    ['ATR (14), the average daily range', 'Sets your stop distance — often 2 × ATR'], ['Results and economic data dates', 'When price can jump past your stop (avoid ~2 weeks before results)'],
    ['News and rating changes', 'Why the price is moving, and whether it can last'], ['Short interest', 'How crowded the bet against the share is']],
    tip: 'Try it now: the position-size planner turns your ATR into a stop, a target and a size.' },
  { tag: 'TRACK B · B6', title: 'A quick fundamental check', rows: [
    ['Valuation and earnings trend from Track A', 'A long on a strong business, or a short on an overvalued one, has better odds']] }];
const finish = track => [
  { tag: 'FINISH · STEP 4', title: 'Make the decision', rows: track === 'A' ? [
    ['Upside or downside to your target', 'BUY, HOLD or SELL (LRC: +7.5% / −5% over six months)'], ['Quality score and red flags', 'Whether a cheap share is cheap for a good reason'],
    ['Your 3-sentence thesis', 'What it is, why the price is wrong, what will prove it'], ['What would change your mind', 'The exit condition, agreed before you start']] : [
    ['Trend, momentum and key levels', 'Go long, go short, or wait'], ['Reward vs risk', 'Only trades with reward of at least 2× risk'],
    ['Your trigger level', 'No trigger, no trade'], ['What would change your mind', 'The exit condition, agreed before you start']] },
  { tag: 'FINISH · STEP 5', title: 'Plan the position', rows: track === 'A' ? [
    ['Entry', 'Buy in stages — a third now, the rest on dips or after results'], ['Exit', 'The thesis breaking, not the daily price'],
    ['Position size', 'A % of the portfolio (often 2–5% per share) and a sector limit'], ['Target', 'Your valuation target, reviewed every results release']] : [
    ['Entry', 'A trigger: break above resistance (long) or below support (short)'], ['Stop-loss', 'Entry − 2 × ATR, or just beyond support'],
    ['Position size', 'Account × 1% ÷ (entry − stop)'], ['Target', 'About 2–3 × your risk; skip trades under 2R']],
    tip: track === 'B' ? 'Worked example: entry 149.00, ATR 4.15 → stop 140.70, risk 8.30. On a 10,000 account, 1% = 100 → 12 shares. Target at 3R = 173.90.' : '' },
  { tag: 'FINISH · STEP 6', title: 'Monitor', rows: track === 'A' ? [
    ['Results vs your forecast', 'Is the thesis on track? Update the model within days'], ['Price vs target', 'If it passes the target, is there still upside?'],
    ['News, management changes, insider trades', 'Early signs the story is changing'], ['Market and sector trend', 'Whether the backdrop has changed']] : [
    ['Price vs stop and target', 'Trail the stop up as the trade works — never further away'], ['Results and gaps', 'A gap can hit your stop or target'],
    ['News', 'Reasons the move may stop or speed up'], ['Market and sector trend', 'Whether to tighten stops or reduce size']] },
  { tag: 'FINISH · STEP 7', title: 'Exit and review', rows: track === 'A' ? [
    ['The plan worked', 'Price reaches fair value with no new upside'], ['The plan failed', 'The thesis breaks: growth, margins, management, debt'], ['Something better appears', 'A clearly better use of the money']] : [
    ['The plan worked', 'The target is hit'], ['The plan failed', 'The stop is hit — no exceptions'], ['Something better appears', 'The trade stalls longer than planned']],
    tip: 'After every exit, write two lines: what went right, what went wrong, and what you will do differently.' }];
(() => {
  if (!$('stops')) return;
  let track = 'A', i = 0, list = [];
  const build = () => { list = [...SHARED_START, ...(track === 'A' ? TRACK_A : TRACK_B), ...finish(track)]; };
  const draw = () => {
    $('stops').innerHTML = list.map((s, k) => `<li class="${k === i ? 'on' : k < i ? 'done' : ''}" data-k="${k}"><small>${s.tag}</small>${s.title}</li>`).join('');
    $('stops').querySelectorAll('li').forEach(li => li.addEventListener('click', () => { i = +li.dataset.k; draw(); }));
    const s = list[i];
    $('stopTag').textContent = s.tag + `  ·  ${i + 1} of ${list.length}`; $('stopTitle').textContent = s.title;
    $('stopRows').innerHTML = s.rows.map(r => `<tr><td>${r[0]}</td><td>${r[1]}</td></tr>`).join('');
    $('stopTip').style.display = s.tip ? 'block' : 'none'; $('stopTip').textContent = s.tip || '';
    $('stopProg').style.width = ((i + 1) / list.length * 100) + '%';
    $('prevStop').disabled = i === 0; $('nextStop').textContent = i === list.length - 1 ? 'Start again ↺' : 'Next stop →';
  };
  $('prevStop').addEventListener('click', () => { if (i > 0) { i--; draw(); } });
  $('nextStop').addEventListener('click', () => { i = i < list.length - 1 ? i + 1 : 0; draw(); });
  document.querySelectorAll('#trackTabs button').forEach(b => b.addEventListener('click', () => {
    document.querySelectorAll('#trackTabs button').forEach(x => x.classList.remove('on')); b.classList.add('on'); track = b.dataset.t; i = 0; build(); draw();
  }));
  build(); draw();
})();

/* ---------- academy: Work-sheet explorer ---------- */
const WS = [
  ['Company Info', 'Basic details, share price and market data. The sheet checks your market cap against a published figure.', ['Name, ticker, exchange, sector', 'Price, 52-week range, beta', 'Consensus target and rating', 'Next results date'], 'A checked company profile', '15 minutes'],
  ['Financials', 'Copy three years plus the latest year from the annual reports into the yellow cells; about 20 ratios calculate themselves.', ['Revenue, gross and operating profit, net income, EPS', 'Cash, debt, equity, working capital', 'Operating cash flow, capex, buybacks, dividends', 'Sanity checks on EPS, gross profit and capex'], 'Growth, margin, cash-flow and balance-sheet ratios', '1–2 hours'],
  ['Checklist', '50 questions in 10 sections. For each: read why it matters and where to find it, find the evidence, write a note and score it 1–5.', ['Business, industry, growth, profitability', 'Cash flow, balance sheet, management', 'Valuation, catalysts, risks', 'Critical items: disruption, debt, leadership, accounting'], 'A quality score out of 5, by section', 'About a day'],
  ['Valuation', 'Pick peers, set your assumptions and get three valuations and a blended target price. Clear every FLAG in the sanity checks.', ['Forward P/E vs the peer median', 'DCF with WACC and terminal growth', 'EV/EBITDA vs peers', 'Bear and bull cases'], 'A 6-month target price', '2–3 hours'],
  ['Rating Summary', 'Your BUY / HOLD / SELL appears once 80% or more of the items are scored and a target is set. Write your thesis.', ['Upside vs the 7.5% / −5% lines', 'Checklist score vs 3.5 / 2.5', 'Critical-item check', 'Thesis, risks, what changes your mind'], 'The rating and conviction', '1 hour'],
  ['Fundamentals Scorecard', 'One printable page: about 30 key ratios, each flagged GREAT / OK / WEAK against editable limits, with an overall health score.', ['Growth and margins', 'Returns on capital', 'Cash conversion', 'Debt and liquidity'], 'A one-page health check', 'Automatic'],
  ['Technical Review', 'Chart data becomes green, amber and red timing signals, an automatic timing call and a tranche plan.', ['Trend vs 50- and 200-day averages', 'RSI and relative strength', 'Support, resistance and review level', 'Results inside 2 weeks'], 'Execution clearance: full, staged or wait', '30 minutes'],
  ['Investor Summary', 'One printable page that explains the thesis to an everyday investor in plain English. Numbers fill in automatically.', ['What the company does', 'Three reasons to like it, three risks', 'Bear, base and bull in plain words', 'Upcoming events'], 'A plain-English one-pager', '30 minutes'],
  ['Analyst Summary', 'The one-page tear sheet for your reviewer or investment committee: snapshot, thesis, valuation, financials, scores, risks and bottom line.', ['Rating, target, upside, conviction', 'Valuation by method and weight', 'Four years of key financials', 'Checklist scores by section'], 'The committee tear sheet', 'Automatic']];
(() => {
  if (!$('wsx')) return;
  let k = 0;
  $('wsx').innerHTML = WS.map((w, i) => `<button data-i="${i}"><b>${i + 1}</b><span>${w[0]}</span></button>`).join('');
  const draw = () => {
    $('wsx').querySelectorAll('button').forEach((b, i) => b.classList.toggle('on', i === k));
    const w = WS[k]; $('wsxTitle').textContent = `Step ${k + 1} · ${w[0]}`; $('wsxText').textContent = w[1];
    $('wsxList').innerHTML = w[2].map(x => `<li>${x}</li>`).join(''); $('wsxOut').textContent = w[3]; $('wsxTime').textContent = w[4];
  };
  $('wsx').querySelectorAll('button').forEach(b => b.addEventListener('click', () => { k = +b.dataset.i; draw(); }));
  draw();
})();

/* =================== News Desk + Watchlist (read JSON data) =================== */
const DATA = window.LRC_DATA || 'data/';
const getJSON = f => fetch(DATA + f + '?v=' + Date.now()).then(r => { if (!r.ok) throw new Error(r.status); return r.json(); });
/* light company index (search, heatmap, movers) with live prices laid over it (quotes.json refreshes every 15 minutes) */
window.LRCIndex = (() => { let p = null; return () => p || (p = Promise.all([fetch(DATA + 'scan/index.json?v=' + Math.floor(Date.now() / 3e5)).then(r => r.json()), fetch(DATA + 'scan/quotes.json?v=' + Math.floor(Date.now() / 3e5)).then(r => r.ok ? r.json() : null).catch(() => null)])
  .then(([ix, qq]) => { const C = ix.cols, rows = ix.rows.map(a => Object.fromEntries(C.map((k, i) => [k, a[i]]))); let live = null;
    if (qq && qq.q && qq.generated > ix.generated) { rows.forEach(r => { const x = qq.q[r.t]; if (x && x[0]) { r.px = x[0]; if (x[1] !== null && x[1] !== undefined) r.chg = x[1]; } }); live = qq.generated; }
    return { rows, as_of: ix.as_of, generated: ix.generated, live }; })); })();
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const when = iso => { try { return new Date(iso).toLocaleString('en-ZA', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) + ' SAST'; } catch (e) { return iso; } };
const brandName = s => String(s ?? '').replace(/\s*\([^)]*(GitHub|Claude|Action|automation|workbook)[^)]*\)/gi, '').replace(/\b(GitHub Actions?|Claude|Anthropic)\b/gi, 'LRC').replace(/\s+Agent\b/g, '');
window.LRCBrand = brandName;
/* =================== SAFE MODE (pre-licence) ===================
   true  = public site shows scores and grades only: no BUY/SELL wording, no entry prices, stop-losses or targets.
   false = bring back BUY/HOLD/SELL ratings, entry plans and LRC Analyst Targets (only once LRC is FSCA-authorised). */
window.LRC_SAFE = true;
(() => {
  const page = (location.pathname.split('/').pop() || 'index.html');
  if (!window.LRC_SAFE || page === 'stock.html') return;   // the one-page summary keeps ratings and the LRC Analyst Target
  document.documentElement.classList.add('safe');
  if (!/^(index|scanner|watchlist|stock|track|earnings|dividends|research|dashboard)\.html$/.test(page) && page !== '') return;
  const SKIP = 'script,style,textarea,input,.wire,.wi,.breaking,#wlNews,#lib,.tradingview-widget-container,[data-nosweep]';
  const PHRASES = [[/\bTrading BUY\b/g, 'Trading: top scoring'], [/\bTrading SELL\b/g, 'Trading: lowest scoring'], [/\bInvestment BUY\b/g, 'Investment: top scoring'], [/\bInvestment SELL\b/g, 'Investment: lowest scoring'],
    [/\btrading BUY\b/g, 'trading: top scoring'], [/\btrading SELL\b/g, 'trading: lowest scoring'], [/\binvestment BUY\b/g, 'investment: top scoring'], [/\binvestment SELL\b/g, 'investment: lowest scoring'],
    [/\bTRADING RATING\b/g, 'TRADING GRADE'], [/\bINVESTMENT RATING\b/g, 'INVESTMENT GRADE'], [/\bTrading rating\b/g, 'Trading grade'], [/\bInvestment rating\b/g, 'Investment grade'], [/\bAll ratings\b/g, 'All grades'],
    [/\bTop 5 BUY\b/g, 'Top scoring'], [/\bTop 5 SELL\b/g, 'Lowest scoring'],
    [/\bSTRONG BUY\b/g, 'TOP SCORING'], [/\bSTRONG SELL\b/g, 'LOWEST SCORING'], [/\bBUY\b/g, 'STRONG'], [/\bSELL\b/g, 'WEAK'], [/\bHOLD\b/g, 'AVERAGE']];
  const fix = n => {
    let v = n.nodeValue, o = v;
    if (!/[A-Z]{3}/.test(v)) return;
    PHRASES.forEach(([re, to]) => { v = v.replace(re, to); });
    const el = n.parentElement;
    if (el && el.classList.contains('sig') && /^(UNDERVALUED|OVERVALUED|FAIR VALUE)$/.test(v.trim())) v = v.trim() + ' · MODEL EST.';
    if (v !== o) n.nodeValue = v;
  };
  const hideCols = root => (root.querySelectorAll ? root : document).querySelectorAll('table').forEach(t => {
    const hs = [...t.querySelectorAll('thead th')]; if (!hs.length) return;
    hs.forEach((th, i) => {
      if (!/TARGET|ENTRY|\bSTOP\b/i.test(th.textContent)) return;
      th.style.display = 'none';
      t.querySelectorAll('tbody tr').forEach(tr => { const td = tr.children[i]; if (td && !td.hasAttribute('colspan')) td.style.display = 'none'; });
    });
  });
  const sweep = root => {
    if (!root) return;
    if (root.nodeType === 3) { if (!(root.parentElement && root.parentElement.closest(SKIP))) fix(root); return; }
    if (root.nodeType !== 1 || root.closest(SKIP)) return;
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, { acceptNode: x => x.parentElement && x.parentElement.closest(SKIP) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT });
    let n; while ((n = w.nextNode())) fix(n);
  };
  const run = () => { sweep(document.body); hideCols(document); };
  let busy = false;
  const mo = new MutationObserver(ms => { if (busy) return; busy = true; ms.forEach(m => { if (m.type === 'characterData') sweep(m.target); else m.addedNodes.forEach(sweep); }); hideCols(document); busy = false; });
  run(); mo.observe(document.body, { childList: true, subtree: true, characterData: true });
  document.title = document.title.replace(/\bBUY\b|\bSELL\b/g, m => m === 'BUY' ? 'top scoring' : 'lowest scoring');
})();

const pillR = r => `<span class="pill p-${String(r).toLowerCase()}">${esc(r)}</span>`;
const failMsg = (el, what) => { el.innerHTML = `<p class="muted-load">The ${what} could not be loaded right now. If you opened this page as a file on your computer, the browser blocks data files — it works once the site is online.</p>`; };

(() => { // full brief
  const el = $('brief'); if (!el) return;
  getJSON('news.json').then(n => {
    $('newsMeta').innerHTML = `<span class="ai">● AI-written by <b>${esc(brandName(n.agent))}</b></span><span>Edition: <b>${esc(n.edition)}</b></span><span>Updated: <b>${when(n.generated)}</b></span><span>Covers: <b>${esc(n.covers)}</b></span>`;
    el.innerHTML = `<div class="bh">${esc(n.headline)}</div><p class="bs">${esc(n.summary)}</p>` +
      n.sections.map(s => `<h3>${esc(s.name)}</h3>` + s.items.map(i => `<div class="item"><b>${(i.tickers || []).map(t => `<span class="tk">${esc(t)}</span>`).join('')}${esc(i.title)}</b><p>${esc(i.summary)}</p><a href="${esc(i.url)}" target="_blank" rel="noopener">Source: ${esc(i.source)} ↗</a></div>`).join('')).join('') +
      (n.watch_today ? `<h3>What to watch today</h3><ul class="watch">${n.watch_today.map(w => `<li>${esc(w)}</li>`).join('')}</ul>` : '') +
      `<p class="edu-note" style="margin-top:40px"><b>HOW THIS IS MADE</b>The LRC news desk reads the sources linked above and writes this summary automatically. It can make mistakes — always check the original source before acting. Educational only, not financial advice.</p>`;
  }).catch(() => failMsg(el, 'news brief'));
})();

(() => { // home teasers
  const n = $('hNews'), w = $('hWl');
  if (n) getJSON('news.json').then(d => {
    $('hNewsDate').textContent = when(d.generated);
    n.innerHTML = `<b style="font-family:var(--serif);font-size:26px;color:#fff;line-height:1.15;display:block">${esc(d.headline)}</b><p style="color:var(--muted);margin-top:10px;font-size:15.5px">${esc(d.summary)}</p><a class="btn btn-ghost" style="margin-top:16px" href="news.html">Read the full brief →</a>`;
  }).catch(() => failMsg(n, 'news brief'));
  if (w) getJSON('scan/lists.json').then(d => {
    const draw = () => {
      let m; try { m = JSON.parse(localStorage.getItem('lrc_mkt')) || 'JSE'; } catch (e) { m = 'JSE'; }
      const l = (d.lists || {})[m] || {};
      $('hWlDate').textContent = (m === 'JSE' ? 'JSE' : 'New York') + ' · prices ' + ((d.as_of || {})[m] || '');
      const row = (x, k) => `<li><a href="stock.html?t=${encodeURIComponent(x.t)}" style="color:#fff"><b>${esc(x.t.replace('.JO', ''))}</b> <span style="font-weight:400;color:var(--muted)">${esc(x.n)}</span></a><span>${pillR(k === 'b' ? 'BUY' : 'SELL')}</span></li>`;
      const tb = (l.trading_buy || []).slice(0, 3), ts = (l.trading_sell || []).slice(0, 2);
      w.innerHTML = `<small style="color:var(--muted);letter-spacing:.1em">TRADING · 3–12 MONTHS</small><ul class="mini">${tb.map(x => row(x, 'b')).join('')}${ts.map(x => row(x, 's')).join('')}</ul><a class="btn btn-ghost" style="margin-top:16px" href="watchlist.html">See the full watchlist →</a>`;
    };
    draw(); window.addEventListener('lrcmarket', draw);
  }).catch(() => failMsg(w, 'watchlist'));
})();

(() => { // watchlist page
  const T = $('wlSwing'); if (!T) return;
  getJSON('watchlist.json').then(d => {
    $('wlMeta').innerHTML = `<span class="ai">● Built by <b>${esc(brandName(d.agent))}</b></span><span>Prices as of <b>${esc(d.prices_as_of)}</b></span><span>Updated <b>${when(d.generated)}</b></span>`;
    let f = 'all';
    const draw = () => {
      const rows = d.swing.filter(x => f === 'all' || x.direction === f || x.grade === f);
      T.innerHTML = `<thead><tr><th>COMPANY</th><th>DIRECTION</th><th>SETUP</th><th>ENTRY</th><th>STOP · DOWNSIDE</th><th>TARGET · UPSIDE</th><th>SCORE</th><th>LRC RATING</th><th>STATUS</th></tr></thead><tbody>` +
        rows.map(x => `<tr><td><span class="tic">${esc(x.ticker)}</span><small>${esc(x.name)}</small></td><td>${pillR(x.direction === 'Long' ? 'LONG' : 'SHORT')}</td><td>${esc(x.setup)}${x.note ? `<small>${esc(x.note)}</small>` : ''}</td>
          <td class="n">${fmt(x.entry)}</td><td class="n">${fmt(x.stop)}<small style="color:#F08A7E">${pct(x.stop / x.entry - 1)}</small></td><td class="n">${fmt(x.target)}<small style="color:#5ED39A">${pct(x.target / x.entry - 1)}</small></td><td class="n">${x.score}/18 ${pillR(x.grade)}</td>
          <td>${pillR(x.rating)}<small>6-m value ${fmt(x.rating_target)}</small></td><td>${esc(x.status)}<small>${esc(x.tech_clearance)}</small></td></tr>`).join('') + '</tbody>';
    };
    document.querySelectorAll('#wlFilters .chip-btn').forEach(b => b.addEventListener('click', () => { document.querySelectorAll('#wlFilters .chip-btn').forEach(x => x.classList.remove('on')); b.classList.add('on'); f = b.dataset.f; draw(); }));
    draw();
    $('wlInv').innerHTML = `<thead><tr><th>COMPANY</th><th>STATUS</th><th>SCORE /24</th><th>LRC RATING</th><th>6-M VALUE</th><th>MARGIN OF SAFETY</th></tr></thead><tbody>` +
      d.investment.map(x => `<tr><td><span class="tic">${esc(x.ticker)}</span><small>${esc(x.name)}</small></td><td>${esc(x.status)}</td><td class="n">${x.score} ${pillR(x.grade)}</td><td>${pillR(x.rating)}</td><td class="n">${fmt(x.fair_value)}</td><td class="n" style="color:${x.margin_of_safety >= 0 ? '#5ED39A' : '#F08A7E'}">${pct(x.margin_of_safety)}</td></tr>`).join('') + '</tbody>';
    const r = d.rules;
    $('wlRules').innerHTML = [['Qualify', r.qualify], ['Stop', 'Below support (longs) / above resistance (shorts), shown as % from the entry'], ['Target', 'Shown as % upside (longs) or downside (shorts) from the entry'], ['Risk', r.risk + '; max ' + r.max_shorts + ' shorts open; ' + r.event_risk + ' = event risk']]
      .map(([h, t]) => `<div class="card"><h3>${h}</h3><p>${esc(t)}</p></div>`).join('');
  }).catch(() => failMsg(T, 'watchlist'));
})();

/* =================== v4: live wire, breaking bar, articles, writer =================== */
const ago = iso => { const m = Math.round((Date.now() - new Date(iso)) / 60000); if (!isFinite(m)) return ''; if (m < 1) return 'just now'; if (m < 60) return m + ' min ago'; const h = Math.round(m / 60); return h < 24 ? h + ' h ago' : Math.round(h / 24) + ' d ago'; };
const REG = { SA: 'South Africa', US: 'US markets', FX: 'Forex & commodities', GL: 'Global' };
const wireItem = i => `<a class="wi${i.breaking ? ' brk' : ''}" href="${esc(i.url)}" target="_blank" rel="noopener">
  <span class="wt">${i.breaking ? '<b class="tagb">BREAKING</b>' : ''}${(i.tickers || []).map(t => `<span class="tk">${esc(t)}</span>`).join('')}${esc(i.title)}</span>
  <span class="wm"><b>${esc(i.source)}</b> · ${esc(REG[i.region] || i.region)} · ${ago(i.published)}</span></a>`;

(() => { // breaking bar on every page
  const bar = $('breaking'); if (!bar) return;
  let shut = false; try { shut = sessionStorage.getItem('lrcBrk') === '1'; } catch (e) {}
  if (shut) return;
  const load = () => getJSON('wire.json').then(w => {
    const hot = (w.items || []).filter(i => i.breaking && Date.now() - new Date(i.published) < 3 * 3600e3).slice(0, 4);
    if (!hot.length) { bar.hidden = true; return; }
    let k = 0;
    const show = () => { const i = hot[k % hot.length]; bar.innerHTML = `<div class="wrap"><b class="tagb">BREAKING</b><a href="${esc(i.url)}" target="_blank" rel="noopener">${esc(i.title)}</a><span class="bs">${esc(i.source)} · ${ago(i.published)}</span><a class="more" href="${location.pathname.includes('/articles/') ? '../' : ''}news.html">All news →</a><button aria-label="Close" id="brkX">×</button></div>`;
      $('brkX').onclick = () => { bar.hidden = true; try { sessionStorage.setItem('lrcBrk', '1'); } catch (e) {} }; k++; };
    bar.hidden = false; show(); clearInterval(bar._t); if (hot.length > 1) bar._t = setInterval(show, 7000);
  }).catch(() => {});
  load(); setInterval(load, 5 * 60e3);
})();

(() => { // news page: tabs + live wire
  const tabs = $('newsTabs'); if (!tabs) return;
  const set = t => { tabs.querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.t === t)); $('wirePane').style.display = t === 'wire' ? '' : 'none'; $('briefPane').style.display = t === 'brief' ? '' : 'none'; };
  tabs.querySelectorAll('button').forEach(b => b.addEventListener('click', () => { set(b.dataset.t); history.replaceState(null, '', '#' + b.dataset.t); }));
  if (location.hash === '#brief') set('brief');
  const W = $('wire'); let data = { items: [] }, f = 'all';
  const draw = () => {
    const q = ($('wireSearch').value || '').toLowerCase();
    const rows = data.items.filter(i => (f === 'all' || (f === 'breaking' ? i.breaking : f === 'cover' ? (i.tickers || []).length : i.region === f)) && (!q || (i.title + ' ' + i.source).toLowerCase().includes(q)));
    W.innerHTML = rows.length ? rows.map(wireItem).join('') : `<p class="muted-load">${esc(data.items.length ? 'Nothing in this filter right now.' : (data.note || 'The wire is quiet right now.'))}</p>`;
  };
  const load = () => getJSON('wire.json').then(w => { data = w;
    $('wireMeta').innerHTML = `<span class="ai">● Live wire · refreshed every 15 minutes</span><span>Last update <b>${when(w.generated)}</b> (${ago(w.generated)})</span><span><b>${w.items.length}</b> headlines from <b>${w.sources_ok}</b> newsrooms</span><span><b>${w.items.filter(i => i.breaking).length}</b> breaking</span>`;
    draw(); }).catch(() => failMsg(W, 'news wire'));
  document.querySelectorAll('#wireFilters .chip-btn').forEach(b => b.addEventListener('click', () => { document.querySelectorAll('#wireFilters .chip-btn').forEach(x => x.classList.remove('on')); b.classList.add('on'); f = b.dataset.f; draw(); }));
  $('wireSearch').addEventListener('input', draw);
  load(); setInterval(load, 5 * 60e3);
})();

(() => { // home: wire + articles teasers
  const hw = $('hWire'); if (hw) getJSON('wire.json').then(w => { $('hWireDate').textContent = ago(w.generated);
    const top = w.items.filter(i => i.breaking).concat(w.items.filter(i => !i.breaking)).slice(0, 6);
    hw.innerHTML = `<div class="wire mini">${top.length ? top.map(wireItem).join('') : `<p class="muted-load">${esc(w.note || '')}</p>`}</div><a class="btn btn-ghost" style="margin-top:16px" href="news.html">Open the news desk →</a>`; }).catch(() => failMsg(hw, 'news wire'));
})();

const artCard = (a, pre = '') => `<a class="art" href="${pre}${esc(a.url)}">${a.image ? `<div class="ai"><img src="${pre}${esc(a.image)}" alt="" loading="lazy"></div>` : `<div class="ai ph"><span>${esc(a.category)}</span></div>`}
  <div class="ab"><span class="ac">${esc(a.category)}${a.premium ? ' · <b class="prem">PREMIUM</b>' : ''}</span><h3>${esc(a.title)}</h3><p>${esc(a.summary)}</p><small>${esc(a.date_long)} · ${a.read_min} min read</small></div></a>`;

(() => { // articles list + home teaser + "more" on article pages
  const A = $('arts'), H = $('hArt'), M = $('moreArts');
  if (!A && !H && !M) return;
  getJSON('articles.json').then(d => {
    const list = d.articles || [];
    if (H) H.innerHTML = list.length ? `<ul class="alist">${list.slice(0, 4).map(a => `<li><a href="${esc(a.url)}"><span class="ac">${esc(a.category)} · ${esc(a.date_long)}</span><b>${esc(a.title)}</b></a></li>`).join('')}</ul>` : '<p class="muted-load">The first article is on its way.</p>';
    if (M) { const pre = '../'; M.innerHTML = list.filter(a => a.slug !== M.dataset.skip).slice(0, 3).map(a => artCard(a, pre)).join(''); }
    if (!A) return;
    let f = 'all';
    const feat = list[0];
    if (feat) $('artFeature').innerHTML = `<a class="feat" href="${esc(feat.url)}"><div><span class="ac">LATEST · ${esc(feat.category)}</span><h2>${esc(feat.title)}</h2><p class="lead">${esc(feat.summary)}</p><small>${esc(feat.author)} · ${esc(feat.date_long)} · ${feat.read_min} min read</small></div>${feat.image ? `<img src="${esc(feat.image)}" alt="">` : ''}</a>`;
    const draw = () => { const q = ($('artSearch').value || '').toLowerCase();
      const rows = list.slice(1).filter(a => (f === 'all' || a.category === f) && (!q || (a.title + ' ' + a.summary + ' ' + (a.tickers || []).join(' ')).toLowerCase().includes(q)));
      A.innerHTML = rows.map(a => artCard(a)).join(''); $('artEmpty').style.display = rows.length || list.length <= 1 ? 'none' : 'block'; };
    document.querySelectorAll('#artFilters .chip-btn').forEach(b => b.addEventListener('click', () => { document.querySelectorAll('#artFilters .chip-btn').forEach(x => x.classList.remove('on')); b.classList.add('on'); f = b.dataset.f; draw(); }));
    $('artSearch').addEventListener('input', draw); draw();
  }).catch(() => { [A, H, M].forEach(e => e && failMsg(e, 'articles list')); });
})();

(() => { // share buttons on article pages
  const s = $('share'); if (!s) return;
  const u = encodeURIComponent(location.href), t = encodeURIComponent(document.title);
  s.innerHTML = `<span>Share this article</span><a href="https://wa.me/?text=${t}%20${u}" target="_blank" rel="noopener">WhatsApp</a><a href="https://www.facebook.com/sharer/sharer.php?u=${u}" target="_blank" rel="noopener">Facebook</a><a href="https://x.com/intent/post?url=${u}&text=${t}" target="_blank" rel="noopener">X</a><a href="https://www.linkedin.com/sharing/share-offsite/?url=${u}" target="_blank" rel="noopener">LinkedIn</a><button id="shareCopy">Copy link</button>`;
  $('shareCopy').onclick = () => navigator.clipboard.writeText(location.href).then(() => { $('shareCopy').textContent = 'Copied ✓'; });
})();

(() => { // article composer (write.html)
  const B = $('w-body'); if (!B) return;
  const F = ['w-title', 'w-cat', 'w-date', 'w-sum', 'w-tk', 'w-img', 'w-buy', 'w-body'];
  const today = new Date(Date.now() + 2 * 3600e3).toISOString().slice(0, 10);
  try { const d = JSON.parse(localStorage.getItem('lrcDraft') || '{}'); F.forEach(k => { if (d[k] != null) $(k).value = d[k]; }); $('w-prem').checked = !!d.prem; } catch (e) {}
  if (!$('w-date').value) $('w-date').value = today;
  const slug = () => ($('w-title').value || 'untitled').toLowerCase().normalize('NFKD').replace(/[^\w\s-]/g, '').trim().replace(/[\s_]+/g, '-').replace(/-+/g, '-').slice(0, 70);
  const q = v => '"' + String(v).replace(/"/g, "'") + '"';
  const md = () => `---\ntitle: ${q($('w-title').value)}\ndate: ${$('w-date').value}\ncategory: ${$('w-cat').value}\nauthor: "Prayer Nkuna, Analyst"\nsummary: ${q($('w-sum').value)}\ntickers: ${q($('w-tk').value)}\nimage: ${q($('w-img').value)}\npremium: ${$('w-prem').checked}\nbuy: ${q($('w-buy').value)}\n---\n\n${B.value.trim()}\n`;
  const fname = () => `${$('w-date').value}-${slug()}.md`;
  const prev = () => {
    const words = B.value.trim().split(/\s+/).filter(Boolean).length;
    $('w-count').textContent = `${words} words · about ${Math.max(1, Math.round(words / 220))} min read · file: ${fname()}`;
    const body = window.marked ? marked.parse(B.value) : '<pre>' + esc(B.value) + '</pre>';
    $('w-prev').innerHTML = `<span class="ac">${esc($('w-cat').value)}</span><h2 style="margin-top:8px">${esc($('w-title').value || 'Your headline')}</h2><p class="lead" style="font-size:17px">${esc($('w-sum').value)}</p><div class="prose">${body}</div>`;
    const d = { prem: $('w-prem').checked }; F.forEach(k => d[k] = $(k).value); try { localStorage.setItem('lrcDraft', JSON.stringify(d)); } catch (e) {}
  };
  F.concat('w-prem').forEach(k => $(k).addEventListener('input', prev)); prev();
  const wrap = (a, b = a, ph = 'text') => { const s0 = B.selectionStart, s1 = B.selectionEnd, sel = B.value.slice(s0, s1) || ph; B.setRangeText(a + sel + b, s0, s1, 'end'); B.focus(); prev(); };
  const line = t => { B.setRangeText((B.selectionStart && B.value[B.selectionStart - 1] !== '\n' ? '\n' : '') + t, B.selectionStart, B.selectionEnd, 'end'); B.focus(); prev(); };
  const TPL = `## The market in one line\n\n\n## South Africa\n- **JSE Top 40:** \n- **Rand:** \n\n## United States\n- **S&P 500 / Nasdaq:** \n\n## Commodities\n- **Gold / Brent:** \n\n## What I'm watching\n1. \n2. \n\n## The analyst's view\n\n\n> Educational only — not financial advice.\n`;
  const M = { h2: () => line('## Heading\n'), b: () => wrap('**'), i: () => wrap('*'), ul: () => line('- point one\n- point two\n'), q: () => line('> quote\n'),
    a: () => wrap('[', '](https://)', 'link text'), img: () => line('![Chart description](articles/img/your-image.png)\n'),
    tbl: () => line('| Item | Level | Change |\n|---|---|---|\n| JSE Top 40 |  |  |\n| USD/ZAR |  |  |\n'), tpl: () => { if (!B.value.trim() || confirm('Replace the text with the daily template?')) { B.value = TPL; prev(); } } };
  $('wTools').querySelectorAll('button').forEach(b => b.addEventListener('click', e => { e.preventDefault(); M[b.dataset.m](); }));
  const msg = t => { $('w-msg').textContent = t; };
  const ok = () => { if (!$('w-title').value.trim() || !B.value.trim()) { msg('Add a headline and the article text first.'); return false; } return true; };
  $('w-pub').onclick = () => { if (!ok()) return;
    const url = `https://github.com/${window.LRC_REPO}/new/main/docs/articles?filename=${encodeURIComponent(fname())}&value=${encodeURIComponent(md())}`;
    if (url.length > 7500) { navigator.clipboard.writeText(md()); window.open(`https://github.com/${window.LRC_REPO}/new/main/docs/articles?filename=${encodeURIComponent(fname())}`, '_blank'); msg('Long article: the text is copied — paste it into the GitHub box (Ctrl+V), then Commit changes.'); }
    else { window.open(url, '_blank'); msg('GitHub opened in a new tab — check the text and press the green "Commit changes" button. The article is live in about 2 minutes.'); } };
  $('w-copy').onclick = () => { if (ok()) navigator.clipboard.writeText(md()).then(() => msg('Copied. File name to use: ' + fname())); };
  $('w-dl').onclick = () => { if (!ok()) return; const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([md()], { type: 'text/markdown' })); a.download = fname(); a.click(); };
  $('w-clear').onclick = () => { if (confirm('Start a new article? The current draft will be cleared.')) { F.forEach(k => $(k).value = ''); $('w-prem').checked = false; $('w-date').value = today; prev(); } };
})();

(() => { // market dashboard: one table, colour-coded changes, plus top gainers / losers from the LRC Stock Scanner
  const T = $('dashTbl'); if (!T) return;
  const sel = $('dashWeek');
  const INV = /USD \/ ZAR|EUR \/ ZAR|GBP \/ ZAR|CPI|10-year|repo|Fed funds/i;   // a rise is bad for investors
  const num = (v, u) => v === '' || v == null ? '—' : (u === 'index' ? Number(v).toLocaleString('en-ZA', { maximumFractionDigits: 0 }) : Number(v).toLocaleString('en-ZA', { minimumFractionDigits: 2, maximumFractionDigits: 2 }));
  const move = (a, b, u, name, big) => {
    if (a === '' || a == null || b === '' || b == null) return { txt: '—', cls: 'g0' };
    let v, txt, mag;
    if (u === '%') { v = (a - b) * 100; txt = (v > 0 ? '+' : '') + v.toFixed(0) + 'bp'; mag = Math.abs(v) >= (big ? 75 : 25) ? 2 : Math.abs(v) >= (big ? 20 : 5) ? 1 : 0; }
    else { v = a / b - 1; txt = pct(v); mag = Math.abs(v) >= (big ? 0.10 : 0.03) ? 2 : Math.abs(v) >= (big ? 0.02 : 0.005) ? 1 : 0; }
    const good = INV.test(name) ? v < 0 : v > 0;
    return { txt, cls: mag === 0 ? 'g0' : (good ? 'g' : 'r') + mag };
  };
  const show = f => getJSON('dashboards/' + f + '.json').then(d => {
    $('dashMeta').innerHTML = `<span class="ai">● ${esc(d.live ? 'Live — updates every 15 minutes' : 'Saved end-of-week snapshot')}</span><span>${esc(d.title)}</span><span>Updated <b>${when(d.generated)}</b></span>`;
    const view = d.market_view || d.auto_view;
    $('dashView').innerHTML = view ? `<div class="lbl">${d.market_view ? "THE ANALYST'S VIEW" : 'AUTOMATIC SUMMARY'}</div><p>${esc(view)}</p>` : '';
    T.innerHTML = '<thead><tr><th>INDICATOR</th><th>LATEST</th><th>A WEEK AGO</th><th>WEEK</th><th>A YEAR AGO</th><th>1 YEAR</th><th>AS OF</th><th>WHAT IT TELLS US</th></tr></thead><tbody>' +
      d.groups.map(g => `<tr class="grp"><td colspan="8">${esc(g.name)}</td></tr>` + g.rows.map(r => { const w = move(r.latest, r.week_ago, r.unit, r.name), y = move(r.latest, r.year_ago, r.unit, r.name, true);
        return `<tr title="Source: ${esc(r.source)}"><td><b>${esc(r.name)}</b><small>${esc(r.unit)}</small></td><td class="n lv">${num(r.latest, r.unit)}${r.unit === '%' ? '%' : ''}</td><td class="n">${num(r.week_ago, r.unit)}</td><td class="n"><span class="ch ${w.cls}">${w.txt}</span></td><td class="n">${num(r.year_ago, r.unit)}</td><td class="n"><span class="ch ${y.cls}">${y.txt}</span></td><td class="n dt">${esc(r.as_of)}</td><td><span class="note">${esc(r.note || '')}</span></td></tr>`; }).join('')).join('') + '</tbody>';
    $('dashSrc').textContent = d.updated_by || '';
  }).catch(() => failMsg(T, 'dashboard'));
  Promise.all([getJSON('dashboards/index.json'), getJSON('dashboards/live.json').catch(() => null)]).then(([idx, live]) => {
    const opts = (live ? [`<option value="live">● Live now (updates every 15 minutes)</option>`] : []).concat(idx.weeks.map(w => `<option value="${esc(w.week_ending)}">${esc(w.title.replace(/^(Weekly )?market dashboard — /i, 'Saved: '))}</option>`));
    sel.innerHTML = opts.join('');
    const want = location.hash.slice(1); sel.value = [...sel.options].some(o => o.value === want) ? want : (live ? 'live' : (idx.latest || sel.options[0].value));
    sel.onchange = () => { history.replaceState(null, '', '#' + sel.value); show(sel.value); };
    show(sel.value);
  }).catch(() => failMsg(T, 'dashboard'));

  // ---- top movers (automatic: every LRC Stock Scanner run, twice a day on weekdays)
  const M = $('movers'); let rows = null;
  let mkt = (() => { try { return JSON.parse(localStorage.getItem('lrc_mkt')) || 'JSE'; } catch (e) { return 'JSE'; } })(), per = 'chg';
  const PER = { chg: 'today', p1w: 'this week (5 trading days)', p1m: 'this month (21 trading days)' };
  const seg = (id, v) => $(id).querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.v === v));
  const cls = x => x >= 0 ? (x >= 0.05 ? 'g2' : 'g1') : (x <= -0.05 ? 'r2' : 'r1');
  const px = r => (r.m === 'JSE' ? 'R' : '$') + Number(r.px).toLocaleString('en-ZA', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const list = (title, sub, xs) => `<div class="mvc"><h3>${title}</h3><p class="mvs">${sub}</p>` + (xs.length ? xs.map((r, i) => `<a class="mvr" href="stock.html?t=${encodeURIComponent(r.t)}" title="${esc(r.n)} · ${esc(r.sec || '')}"><span class="rk">${i + 1}</span><span class="tk">${esc(r.t.replace('.JO', ''))}</span><span class="mn">${esc(r.n)}<small>${esc(r.sec || '')} · ${px(r)}</small></span><span class="rt rt-${(r.v || 'HOLD').replace(' ', '-').toLowerCase()}">${esc(r.v || '')}</span><span class="ch ${cls(r[per])}">${pct(r[per])}</span></a>`).join('') : '<p class="mvs">No data yet.</p>') + '</div>';
  // ---- market heatmap: sectors → companies, size = market value, colour = price move
  const H = $('heatmap');
  const squarify = (items, x, y, w, h) => {   // items: [{v}] sorted desc; returns [{...item, x, y, w, h}]
    const out = [], tot = items.reduce((a, b) => a + b.v, 0); if (!tot || w <= 0 || h <= 0) return out;
    const sc = w * h / tot; let rest = items.map(i => ({ ...i, _ar: i.v * sc }));
    while (rest.length) {
      const side = Math.min(w, h); let row = [], best = Infinity;
      for (const it of rest) {
        const r2 = row.concat(it), s = r2.reduce((a, b) => a + b._ar, 0), mx = Math.max(...r2.map(z => z._ar)), mn = Math.min(...r2.map(z => z._ar));
        const worst = Math.max(side * side * mx / (s * s), (s * s) / (side * side * mn));
        if (worst > best) break; best = worst; row = r2;
      }
      const s = row.reduce((a, b) => a + b._ar, 0), thick = s / side; let off = 0;
      row.forEach(it => { const len = it._ar / thick; if (w >= h) out.push({ ...it, x, y: y + off, w: thick, h: len }); else out.push({ ...it, x: x + off, y, w: len, h: thick }); off += len; });
      if (w >= h) { x += thick; w -= thick; } else { y += thick; h -= thick; }
      rest = rest.slice(row.length);
    }
    return out;
  };
  const SAT = { chg: 0.03, p1w: 0.06, p1m: 0.12 };
  const mix = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));
  const hcol = x => { if (!isFinite(x)) return 'rgb(42,47,58)'; const t = Math.max(-1, Math.min(1, x / SAT[per])); const g0 = [42, 47, 58];
    return `rgb(${(t >= 0 ? mix(g0, [16, 140, 66], t) : mix(g0, [190, 38, 30], -t)).join(',')})`; };
  const heat = (xs, nm) => {
    if (!H) return;
    const W = H.clientWidth || 1000, HT = W < 700 ? 620 : Math.min(640, Math.max(460, W * 0.5));
    let pool = xs.filter(r => r.mcap > 0);
    if (mkt === 'US') pool = pool.sort((a, b) => b.mcap - a.mcap).slice(0, 200);   // the 200 biggest New York companies
    const bySec = {}; pool.forEach(r => (bySec[r.sec || 'Other'] = bySec[r.sec || 'Other'] || []).push(r));
    const secs = Object.entries(bySec).map(([s, a]) => ({ s, a: a.sort((p, q) => q.mcap - p.mcap), v: a.reduce((t, r) => t + Math.sqrt(r.mcap), 0) })).sort((a, b) => b.v - a.v);
    let html = '';
    squarify(secs, 0, 0, W, HT).forEach(S => {
      const hdr = S.h > 40 && S.w > 60 ? 16 : 0;
      const avg = S.a.reduce((t, r) => t + r[per] * r.mcap, 0) / S.a.reduce((t, r) => t + r.mcap, 0);
      html += `<div class="hm-sec" style="left:${S.x}px;top:${S.y}px;width:${S.w}px;height:${S.h}px">${hdr ? `<span class="hm-sh" title="${esc(S.s)}: ${pct(avg)} (weighted by size)">${esc(S.s)} <b>${pct(avg)}</b></span>` : ''}</div>`;
      squarify(S.a.map(r => ({ r, v: Math.sqrt(r.mcap) })), S.x + 1, S.y + 1 + hdr, S.w - 2, S.h - 2 - hdr).forEach(b => {
        const r = b.r, big = b.w > 46 && b.h > 30, tk = esc(r.t.replace('.JO', ''));
        html += `<a class="hm-b" href="stock.html?t=${encodeURIComponent(r.t)}" style="left:${b.x}px;top:${b.y}px;width:${Math.max(0, b.w - 1)}px;height:${Math.max(0, b.h - 1)}px;background:${hcol(r[per])}" title="${esc(r.n)} (${tk}) · ${esc(r.sec || '')}\n${pct(r[per])} ${PER[per]}">${big ? `<b style="font-size:${Math.max(10, Math.min(20, Math.min(b.w / 4.2, b.h / 2.6)))}px">${tk}</b><span>${pct(r[per])}</span>` : ''}</a>`;
      });
    });
    H.style.height = HT + 'px'; H.innerHTML = html;
    const s = SAT[per];
    $('hmKey').innerHTML = [-s, -s / 2, 0, s / 2, s].map(v => `<span style="background:${hcol(v)}">${v > 0 ? '+' : ''}${(v * 100).toFixed(1).replace('.0', '')}%</span>`).join('') + `<em>${nm} · ${PER[per]}${mkt === 'US' ? ' · 200 biggest companies' : ''}</em>`;
  };
  let rz; window.addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(draw, 200); });
  const draw = () => {
    seg('mvMkt', mkt); seg('mvPer', per);
    if (!rows) return;
    // New York: companies worth $2bn+ so tiny stocks don't crowd the list
    const xs = rows.filter(r => r.m === mkt && isFinite(r[per]) && r[per] != null && (mkt === 'JSE' || (r.mcap || 0) >= 2e9));
    const up = xs.filter(r => r[per] > 0).sort((a, b) => b[per] - a[per]).slice(0, 10);
    const dn = xs.filter(r => r[per] < 0).sort((a, b) => a[per] - b[per]).slice(0, 10);
    const big = [...xs].sort((a, b) => Math.abs(b[per]) - Math.abs(a[per])).slice(0, 10);
    const adv = xs.filter(r => r[per] > 0).length, dec = xs.filter(r => r[per] < 0).length;
    const nm = mkt === 'JSE' ? 'JSE' : 'New York';
    heat(xs, nm);
    // market breadth: advancers vs decliners, average move, best and worst sector
    const B = $('breadth');
    if (B && xs.length) {
      const avg = xs.reduce((a, r) => a + r[per], 0) / xs.length, secs = {};
      xs.forEach(r => { (secs[r.sec || 'Other'] = secs[r.sec || 'Other'] || []).push(r[per]); });
      const sa = Object.entries(secs).filter(([, v]) => v.length >= 3).map(([k, v]) => [k, v.reduce((a, b) => a + b, 0) / v.length]).sort((a, b) => b[1] - a[1]);
      const upP = adv / xs.length * 100, dnP = dec / xs.length * 100;
      B.innerHTML = `<div class="brd-bar"><i class="g" style="width:${upP}%"></i><i class="r" style="width:${dnP}%"></i></div>
        <div class="brd-tiles"><div><span>Rising</span><b class="up">${adv}</b><small>${upP.toFixed(0)}% of ${xs.length}</small></div><div><span>Falling</span><b class="dn">${dec}</b><small>${dnP.toFixed(0)}%</small></div>
        <div><span>Average move</span><b class="${avg >= 0 ? 'up' : 'dn'}">${pct(avg)}</b><small>${PER[per]}</small></div>
        ${sa.length ? `<div><span>Best sector</span><b class="up">${esc(sa[0][0])}</b><small>${pct(sa[0][1])}</small></div><div><span>Worst sector</span><b class="dn">${esc(sa[sa.length - 1][0])}</b><small>${pct(sa[sa.length - 1][1])}</small></div>` : ''}</div>`;
    }
    M.innerHTML = list('▲ Top gainers', `${nm} · ${PER[per]}`, up) + list('▼ Top losers', `${nm} · ${PER[per]}`, dn) + list('◆ Biggest moves', `${nm} · up or down, ${PER[per]}`, big);
    $('movMeta').innerHTML = `<b class="up">${adv} up</b> · <b class="dn">${dec} down</b> of ${xs.length} ${nm} shares in the LRC Stock Scanner · ${rows.live && per === 'chg' ? `live prices ${esc(when(rows.live))}` : `prices as of ${esc((rows.as_of && rows.as_of[mkt]) || '')}`} · click a name for its one-page summary`;
  };
  $('mvMkt').onclick = e => { const b = e.target.closest('button'); if (!b) return; mkt = b.dataset.v; try { localStorage.setItem('lrc_mkt', JSON.stringify(mkt)); } catch (er) { } window.dispatchEvent(new CustomEvent('lrcmarket', { detail: mkt })); draw(); };
  $('mvPer').onclick = e => { const b = e.target.closest('button'); if (!b) return; per = b.dataset.v; draw(); };
  window.addEventListener('lrcmarket', e => { if (e.detail !== mkt) { mkt = e.detail; draw(); } });
  draw();
  window.LRCIndex().then(s => { rows = s.rows; rows.as_of = s.as_of; rows.live = s.live; draw(); }).catch(() => failMsg(M, 'top movers'));
})();

/* shared by the earnings and dividend calendars: countdown chip and calendar (.ics) download */
window.LRCCal = {
  until: iso => { const t = new Date(Date.now() + 2 * 3600e3).toISOString().slice(0, 10); const n = Math.round((Date.parse(iso) - Date.parse(t)) / 864e5); return n === 0 ? 'Today' : n === 1 ? 'Tomorrow' : n > 1 ? `In ${n} days` : n === -1 ? 'Yesterday' : `${-n} days ago`; },
  soon: iso => { const t = new Date(Date.now() + 2 * 3600e3).toISOString().slice(0, 10); const n = Math.round((Date.parse(iso) - Date.parse(t)) / 864e5); return n >= 0 && n <= 3; },
  ics: (events, name) => {
    const z = d => d.replace(/-/g, ''), nx = d => new Date(Date.parse(d) + 864e5).toISOString().slice(0, 10).replace(/-/g, '');
    const esc_ = x => String(x || '').replace(/[,;\\]/g, m => '\\' + m).replace(/\n/g, '\\n');
    const body = events.map((e, i) => ['BEGIN:VEVENT', `UID:${z(e.date)}-${i}-${(e.id || '').replace(/\W/g, '')}@leagorifumocapital.co.za`, `DTSTAMP:${new Date().toISOString().replace(/[-:]/g, '').slice(0, 15)}Z`, `DTSTART;VALUE=DATE:${z(e.date)}`, `DTEND;VALUE=DATE:${nx(e.date)}`, `SUMMARY:${esc_(e.title)}`, `DESCRIPTION:${esc_(e.desc)}`, e.url ? `URL:${e.url}` : '', 'END:VEVENT'].filter(Boolean).join('\r\n')).join('\r\n');
    const ics = `BEGIN:VCALENDAR\r\nVERSION:2.0\r\nPRODID:-//Leago Rifumo Capital//Calendar//EN\r\nCALSCALE:GREGORIAN\r\n${body}\r\nEND:VCALENDAR\r\n`;
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([ics], { type: 'text/calendar' })); a.download = name; document.body.appendChild(a); a.click(); a.remove();
  }
};

(() => { // earnings calendar: upcoming + reported (beat / missed), rebuilt after every scanner run
  const L = $('erList'); if (!L) return;
  const cache = {}; let view = 'up', lastRows = [], lastMkt = 'us';
  const icsOf = list => list.map(x => ({ date: x.date, id: x.ticker, title: `${x.ticker} results${x.when && x.when !== 'Not stated' ? ' (' + x.when.toLowerCase() + ')' : ''}`, desc: `${x.name} reports${x.eps_forecast ? ' · EPS estimate ' + x.eps_forecast : ''}. Leago Rifumo Capital earnings calendar.`, url: 'https://www.leagorifumocapital.co.za/earnings.html' }));
  $('erIcs').addEventListener('click', () => { const up = lastRows.filter(x => !x.reported); if (up.length) window.LRCCal.ics(icsOf(up), `LRC_earnings_${lastMkt}.ics`); });
  L.addEventListener('click', e => { const a = e.target.closest('a[data-ics]'); if (!a) return; e.preventDefault(); const [t, dte] = a.dataset.ics.split('|'); const x = lastRows.find(r => r.ticker === t && r.date === dte); if (x) window.LRCCal.ics(icsOf([x]), `${t}_results.ics`); });
  const GR = { 'STRONG BUY': 'Top scoring', 'BUY': 'Strong', 'HOLD': 'Average', 'SELL': 'Weak', 'STRONG SELL': 'Lowest scoring' };
  const gr = v => !v ? '—' : window.LRC_SAFE ? (GR[v] || v) : v;
  const sp = v => v === null || v === undefined ? '' : (v >= 0 ? '+' : '−') + Math.abs(v * 100).toFixed(1) + '%';
  const eps = (v, m) => v === null || v === undefined ? '—' : (m === 'us' ? '$' : '') + Number(v).toFixed(2) + (m === 'jse' ? 'c' : '');
  const RES = { beat: 'Beat', miss: 'Missed', inline: 'In line', up: 'HEPS up', down: 'HEPS down', flat: 'HEPS flat' };
  const RCLS = { beat: 'beat', up: 'beat', miss: 'miss', down: 'miss', inline: 'inline', flat: 'inline' };
  const hps = (v, u) => v === null || v === undefined ? '—' : u === 'R' ? 'R' + Number(v).toFixed(2) : Number(v).toLocaleString('en-ZA', { maximumFractionDigits: 1 }) + 'c';
  const ok_ = v => v !== null && v !== undefined && v !== '' && isFinite(v);
  const bigm = (v, c, m) => { const sy = c && c !== (m === 'jse' ? 'ZAR' : 'USD') ? c + ' ' : (m === 'jse' ? 'R' : '$'), a = Math.abs(v); return (v < 0 ? '−' : '') + sy + (a >= 1e9 ? (a / 1e9).toFixed(a >= 1e11 ? 1 : 2) + 'bn' : (a / 1e6).toFixed(0) + 'm'); };
  const revLine = (x, m) => !ok_(x.rev_actual) ? '' : `<small class="res-eps">Revenue ${bigm(x.rev_actual, x.rcur, m)}${ok_(x.rev_est) ? ` vs ${bigm(x.rev_est, x.rcur, m)} est. <b class="${x.rev_result === 'beat' ? 'up' : x.rev_result === 'miss' ? 'dn' : ''}">${sp(x.rev_surprise)}</b>` : ok_(x.rev_yoy) ? ` · ${sp(x.rev_yoy)} y/y` : ''}</small>`;
  const extra = x => `<small class="res-eps res-more">${x.g && window.LRCResultsChip ? window.LRCResultsChip(x.g) : ''}${x.px_move ? `<span class="pxm ${x.px_move.move >= 0 ? 'up' : 'dn'}" title="Share price ${x.px_move.from} close to ${x.px_move.to} close">Shares ${sp(x.px_move.move)}</span>` : ''}<span class="rs-open">Results ›</span></small>`;
  const openRow = el => { const x = lastRows[+el.dataset.i]; if (x && window.LRCResults) window.LRCResults.open(x, lastMkt); };
  L.addEventListener('click', e => {
    if (e.target.closest('a[data-ics], a.wtag')) return;
    const el = e.target.closest('.erow.clk'); if (!el) return;
    const a = e.target.closest('a[href]');
    if (a && (e.ctrlKey || e.metaKey || e.shiftKey || e.button === 1)) return;   // ctrl/cmd-click still opens the one-page summary
    e.preventDefault(); openRow(el);
  });
  L.addEventListener('keydown', e => { const el = e.target.closest && e.target.closest('.erow.clk'); if (el && e.target === el && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); openRow(el); } });
  const vb = $('erView');
  vb.addEventListener('click', e => { const b = e.target.closest('button[data-v]'); if (!b) return; view = b.dataset.v; vb.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); draw(); });
  const draw = () => {
    const m = $('erMkt').value, days = +$('erRange').value, cov = $('erCov').value, q = ($('erSearch').value || '').toLowerCase();
    const go = d => {
      const now = Date.now() + 2 * 3600e3, today = new Date(now).toISOString().slice(0, 10);
      const end = new Date(now + days * 864e5).toISOString().slice(0, 10), start = new Date(now - Math.min(days, 45) * 864e5).toISOString().slice(0, 10);
      const rep = view === 'rep';
      const rows = (d.items || []).filter(x => (rep ? x.reported && x.date >= start && x.date < today : !x.reported && x.date >= today && x.date <= end) && (cov === 'all' || (cov === 'cov' ? x.covered : !!x.v)) && (!q || (x.ticker + ' ' + x.name).toLowerCase().includes(q)));
      lastRows = rows; lastMkt = m;
      const n = r => rows.filter(x => x.result === r || RCLS[x.result] === r).length, done = rows.filter(x => x.result).length;
      const wk = new Date(now + 7 * 864e5).toISOString().slice(0, 10), thisWeek = rows.filter(x => x.date <= wk), big = rows.slice().sort((a, b) => (b.market_cap_bn || 0) - (a.market_cap_bn || 0))[0];
      $('erMeta').innerHTML = `<span class="ai">● ${esc(d.market)}</span><span>Updated <b>${when(d.synced || d.generated)}</b></span><span><b>${rows.length}</b> ${rep ? 'companies reported' : 'companies in range'}</span><span><b>${rows.filter(x => x.covered).length}</b> ✓ on the LRC watchlist</span>`;
      $('erScore').innerHTML = !rep ? `<div class="score-strip"><div><b>${rows.length}</b><span>reporting in range</span></div><div><b>${thisWeek.length}</b><span>in the next 7 days</span></div><div class="g"><b>${rows.filter(x => x.covered).length}</b><span>on the LRC watchlist</span></div><div><b>${rows.filter(x => /before/i.test(x.when || '')).length} / ${rows.filter(x => /after/i.test(x.when || '')).length}</b><span>before open / after close</span></div><div class="q"><b>${big ? esc(big.ticker) : '—'}</b><span>${big ? 'largest: ' + (m === 'jse' ? 'R' : '$') + (big.market_cap_bn || '—') + 'bn' : 'largest company'}</span></div></div>` : `<div class="score-strip"><div><b>${rows.length}</b><span>reported</span></div><div class="g"><b>${n('beat')}</b><span>${m === 'jse' ? 'HEPS up' : 'beat'}${done ? ' · ' + Math.round(n('beat') / done * 100) + '%' : ''}</span></div><div class="r"><b>${n('miss')}</b><span>${m === 'jse' ? 'HEPS down' : 'missed'}${done ? ' · ' + Math.round(n('miss') / done * 100) + '%' : ''}</span></div><div><b>${n('inline')}</b><span>${m === 'jse' ? 'flat' : 'in line'}</span></div><div class="q"><b>${rows.length - done}</b><span>awaiting numbers</span></div></div>`;
      $('erIcs').style.display = rep ? 'none' : ''; document.querySelector('#erScore + .cal-tools .cal-key').style.display = rep ? 'none' : '';
      $('erSrc').textContent = (rep ? (m === 'jse' ? 'JSE results are measured as headline earnings per share (HEPS) against the same period last year: up = more than 1% higher, down = more than 1% lower, from the company\'s SENS results announcement. ' : 'Beat = reported EPS more than 1% above the analysts\' estimate; missed = more than 1% below; in line otherwise. ') : '') + (d.coverage_note ? d.coverage_note + ' ' : '') + 'Source: ' + d.source + ' Dates can move — confirm on the company announcement (SENS for JSE companies).';
      if (!rows.length) { L.innerHTML = `<p class="muted-load">${rep ? 'No results recorded in this period yet. Results appear here automatically after each company reports.' : esc(d.note || 'No results dates in this range yet.')}</p>`; return; }
      const by = {}; rows.forEach(x => (by[x.date] = by[x.date] || []).push(x));
      const keys = Object.keys(by).sort(); if (rep) keys.reverse();
      L.innerHTML = keys.map(k => { const dd = new Date(k + 'T12:00:00');
        return `<div class="eday"><div class="edate"><b>${dd.toLocaleDateString('en-ZA', { weekday: 'long' })}</b><span>${dd.toLocaleDateString('en-ZA', { day: 'numeric', month: 'long' })}</span>${rep ? '<small class="edl">results day</small>' : ''}</div><div class="erows">` +
          by[k].map(x => { const link = x.v ? `stock.html?t=${encodeURIComponent(x.t || x.ticker)}` : '';
            const right = rep ? '<span class="resbox">' + (x.result && x.measure ? `<span class="res ${RCLS[x.result]}">${RES[x.result] || x.result} ${x.result !== 'flat' ? sp(x.change) : ''}</span><small class="res-eps">${esc(x.measure === 'HEPS' ? 'HEPS' : 'EPS')} ${hps(x.heps, x.unit)} vs ${hps(x.heps_prior, x.unit)} a year ago${x.measure !== 'HEPS' ? ' · provisional' : ''}</small>${x.source ? `<small class="res-eps"><a href="${esc((String(x.source).match(/https?:\S+/) || [''])[0])}" target="_blank" rel="noopener">SENS announcement</a></small>` : ''}` : x.result ? `<span class="res ${RCLS[x.result]}">${RES[x.result]} ${x.result !== 'inline' ? sp(x.surprise) : ''}</span><small class="res-eps">EPS ${eps(x.eps_actual, m)} vs ${eps(x.eps_est, m)} est.</small>${revLine(x, m)}` : `<span class="res wait">${x.eps_actual != null ? 'Reported' : 'Awaiting numbers'}</span>${x.eps_actual != null ? `<small class="res-eps">EPS ${eps(x.eps_actual, m)} · no estimate on the feed</small>` : ''}${revLine(x, m)}`) + extra(x) + '</span>'
              : `<span class="ew"><span class="cd${window.LRCCal.soon(x.date) ? ' soon' : ''}">${window.LRCCal.until(x.date)}</span>${esc(x.when && x.when !== 'Not stated' ? x.when : '')}${(x.track || []).length ? `<span class="trk" title="Last ${x.track.length} quarters: beat ${x.track.filter(t => t === 'beat').length}, missed ${x.track.filter(t => t === 'miss').length}">${x.track.map(t => `<i class="dot-${t === 'beat' ? 'b' : t === 'miss' ? 'm' : 'i'}"></i>`).join('')}</span>` : ''}</span><span class="n">${x.eps_forecast ? 'EPS est. ' + esc(x.eps_forecast) : ok_(x.eps_est_q) ? 'EPS est. ' + eps(x.eps_est_q, m) : ''}${ok_(x.rev_est) ? `<small class="rev-est">Rev. est. ${bigm(x.rev_est, x.rcur, m)}</small>` : ''}${x.market_cap_bn ? `<small>${m === 'jse' ? 'R' : '$'}${x.market_cap_bn}bn</small>` : ''}<a class="ics1" href="#" data-ics="${esc(x.ticker)}|${x.date}" title="Add to my calendar">＋ Calendar</a><span class="rs-open">${x.has_res ? 'Preview + last guidance ›' : 'Preview ›'}</span></span>`;
            return `<div class="erow clk${x.covered ? ' cov' : ''}${rep ? ' rep res-' + (x.result || 'wait') : ''}" data-i="${rows.indexOf(x)}" tabindex="0" title="Open the results${rep ? ', guidance and call summary' : ' preview'}"><span class="tic">${x.covered ? '<b class="tick">✓</b>' : ''}${link ? `<a href="${link}">${esc(x.ticker)}</a>` : esc(x.ticker)}</span><span class="mn">${link ? `<a href="${link}" style="color:inherit">${esc(x.name)}</a>` : esc(x.name)}${(x.lists || []).map(l => ` <span class="wtag ${/SELL/.test(l) ? 's' : 'b'}">${esc(l)}</span>`).join('')}${x.idea ? ` <a class="wtag i" href="research.html" title="${esc(x.idea)}">Research idea</a>` : ''}${x.v ? `<small>LRC Stock Scanner: trading ${esc(gr(x.v))} · investment ${esc(gr(x.iv))}</small>` : ''}${x.period ? `<small>${esc(x.period)}</small>` : x.quarter ? `<small>Quarter ending ${esc(x.quarter)}</small>` : ''}${x.ts && !rep ? `<small class="ts-note ${(x.ts.low ?? 0) >= 0 ? 'up' : 'down'}">Trading statement ${esc(new Date(x.ts.date + 'T12:00:00').toLocaleDateString('en-ZA', { day: 'numeric', month: 'short' }))}: HEPS expected ${sp(x.ts.low)} to ${sp(x.ts.high)}</small>` : ''}</span>${right}</div>`; }).join('') + '</div></div>'; }).join('');
    };
    const deep = () => { const r = new URLSearchParams(location.search).get('r'); if (!r || deep.done) return; deep.done = 1; const [t, dte] = r.split('|'); const x = (cache[m].items || []).find(i => (i.t === t || i.ticker === t) && i.date === dte); if (x && window.LRCResults) window.LRCResults.open(x, m); };
    if (cache[m]) go(cache[m]); else getJSON('earnings_' + m + '.json').then(d => { cache[m] = d; go(d); deep(); }).catch(() => failMsg(L, 'earnings calendar'));
  };
  if (location.hash === '#jse') $('erMkt').value = 'jse';
  if (/reported/.test(location.hash)) { view = 'rep'; vb.querySelectorAll('button').forEach(x => x.classList.toggle('on', x.dataset.v === 'rep')); }
  ['erMkt', 'erRange', 'erCov'].forEach(i => $(i).addEventListener('change', () => { if (i === 'erMkt') history.replaceState(null, '', '#' + $('erMkt').value); draw(); }));
  $('erSearch').addEventListener('input', draw);
  draw();
})();

/* ---------- v5: site-wide market switch (JSE / New York) ---------- */
(() => {
  const K = 'lrc_mkt';
  const getM = () => { try { return JSON.parse(localStorage.getItem(K)) || 'JSE'; } catch (e) { return 'JSE'; } };
  const setM = m => { try { localStorage.setItem(K, JSON.stringify(m)); } catch (e) { } window.dispatchEvent(new CustomEvent('lrcmarket', { detail: m })); };
  const cta = document.querySelector('.nav-cta');
  if (cta && !document.getElementById('hdrMkt')) {
    const w = document.createElement('span'); w.className = 'mkt-switch';
    w.innerHTML = '<select id="hdrMkt" aria-label="Market"><option value="JSE">JSE</option><option value="US">New York</option></select>';
    cta.insertBefore(w, cta.firstChild);
    const s = w.querySelector('select'); s.value = getM();
    s.addEventListener('change', () => setM(s.value));
    window.addEventListener('lrcmarket', e => { if (s.value !== e.detail) s.value = e.detail; });
  }
  const er = document.getElementById('erMkt'); // earnings calendar follows the switch
  if (er) {
    const sync = m => { const v = m === 'JSE' ? 'jse' : 'us'; if (er.value !== v) { er.value = v; er.dispatchEvent(new Event('change')); } };
    if (!location.hash) sync(getM());
    window.addEventListener('lrcmarket', e => sync(e.detail));
    er.addEventListener('change', () => { const m = er.value === 'jse' ? 'JSE' : 'US'; if (getM() !== m) setM(m); });
  }
})();

/* ---------- v10: site-wide company search (header 🔍 or press "/") ---------- */
(() => {
  const cta = document.querySelector('.nav-cta'); if (!cta || document.getElementById('hdrFind')) return;
  const DATA_ = window.LRC_DATA || 'data/', PRE = DATA_.replace(/data\/$/, '');
  const b = document.createElement('button'); b.id = 'hdrFind'; b.className = 'find-btn'; b.type = 'button'; b.setAttribute('aria-label', 'Search companies'); b.title = 'Search companies (press /)';
  b.innerHTML = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.6-3.6"/></svg>';
  cta.insertBefore(b, cta.firstChild);
  const box = document.createElement('div'); box.className = 'find-box'; box.hidden = true;
  box.innerHTML = '<div class="wrap"><input type="search" id="findQ" placeholder="Search 2,500+ JSE and New York companies — name or ticker (e.g. Sasol, NPN, Apple)" autocomplete="off"><div class="find-res" id="findRes"></div></div>';
  (document.querySelector('.site-header') || document.body).appendChild(box);
  let rows = null;
  const q = box.querySelector('#findQ'), res = box.querySelector('#findRes');
  const load = () => rows ? Promise.resolve(rows) : window.LRCIndex().then(s => rows = s.rows.map(r => ({ t: r.t, n: r.n, m: r.m, sec: r.sec, px: r.px, chg: r.chg, cur: r.cur, mc: r.mcap || 0 })));
  const slug = t => t.toLowerCase().replace('.jo', '-jse').replace(/[^a-z0-9-]+/g, '-').replace(/^-+|-+$/g, '');
  const find = s => { s = s.trim().toLowerCase(); if (!s || !rows) return [];
    return rows.map(r => { const t = r.t.toLowerCase().replace('.jo', ''), n = r.n.toLowerCase(); const sc = t === s ? 100 : t.startsWith(s) ? 80 : n.startsWith(s) ? 70 : n.includes(' ' + s) ? 55 : n.includes(s) || t.includes(s) ? 40 : 0; return [sc + Math.log10(r.mc + 10) / 10, r]; })
      .filter(x => x[0] >= 40).sort((a, b) => b[0] - a[0]).slice(0, 8).map(x => x[1]); };
  const draw = () => { const f = find(q.value);
    res.innerHTML = f.map((r, i) => `<div class="find-row${i ? '' : ' on'}"><a class="fr-main" href="${PRE}stock.html?t=${encodeURIComponent(r.t)}"><b>${r.t.replace('.JO', '')}</b><span>${r.n.replace(/[<>&]/g, '')}<small>${r.m === 'JSE' ? 'JSE' : 'New York'} · ${(r.sec || '').replace(/[<>&]/g, '')}</small></span><em class="${(r.chg || 0) >= 0 ? 'up' : 'dn'}">${r.chg != null ? ((r.chg >= 0 ? '+' : '') + (r.chg * 100).toFixed(1) + '%') : ''}</em></a><a class="fr-alt" href="${PRE}analyzer.html?t=${encodeURIComponent(r.t)}">Analyse</a><a class="fr-alt" href="${PRE}shares/${slug(r.t)}.html">Profile</a></div>`).join('')
      || (q.value.trim() ? '<p class="find-none">No company found. Try the ticker, e.g. SOL or AAPL.</p>' : '<p class="find-none">Type a company name or ticker. Opens the one-page summary with the LRC Thesis and financial statements.</p>'); };
  const open = () => { box.hidden = false; load().then(draw).catch(() => { res.innerHTML = '<p class="find-none">Search is loading — try again in a moment.</p>'; }); setTimeout(() => q.focus(), 30); };
  const close = () => { box.hidden = true; };
  b.addEventListener('click', () => box.hidden ? open() : close());
  q.addEventListener('input', draw);
  q.addEventListener('keydown', e => { if (e.key === 'Enter') { const a = res.querySelector('.fr-main'); if (a) location.href = a.href; } if (e.key === 'Escape') close(); });
  document.addEventListener('keydown', e => { if (e.key === '/' && !/INPUT|TEXTAREA|SELECT/.test((document.activeElement || {}).tagName || '')) { e.preventDefault(); open(); } if (e.key === 'Escape' && !box.hidden) close(); });
  document.addEventListener('click', e => { if (!box.hidden && !box.contains(e.target) && !b.contains(e.target)) close(); });
})();

/* ---------- v8: phone layout helpers ---------- */
(() => {
  // label every cell of a .mcard table with its column heading, so phones can show each row as a card
  const label = t => {
    const hs = [...t.querySelectorAll('thead th')].map(th => (th.childNodes[0] && th.childNodes[0].textContent || th.textContent).replace(/[⇅▾▴]/g, '').trim());
    t.querySelectorAll('tbody tr').forEach(tr => [...tr.children].forEach((td, i) => { if (hs[i] && hs[i] !== '#' && !td.hasAttribute('data-label')) td.setAttribute('data-label', hs[i]); }));
  };
  const all = () => document.querySelectorAll('table.mcard').forEach(label);
  all();
  new MutationObserver(all).observe(document.body, { childList: true, subtree: true });
  // short market names in the header on phones
  const fit = () => { const s = document.getElementById('hdrMkt'); if (!s) return; const o = s.querySelector('option[value="US"]'); if (o) o.textContent = window.innerWidth <= 700 ? 'NY' : 'New York'; };
  fit(); window.addEventListener('resize', fit);
})();

/* ---------- dividend calendar (data/dividends.json, rebuilt after every scanner run) ---------- */
(() => {
  const L = document.getElementById('dvList'); if (!L) return;
  const $$ = id => document.getElementById(id);
  const e_ = x => String(x ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const day = iso => new Date(iso + 'T12:00:00');
  const fmtD = iso => iso ? day(iso).toLocaleDateString('en-ZA', { weekday: 'short', day: 'numeric', month: 'short' }) : '—';
  const money = (v, c) => v === null || v === undefined ? '—' : (c === 'ZAR' ? 'R' : '$') + Number(v).toLocaleString('en-ZA', { minimumFractionDigits: 2, maximumFractionDigits: c === 'ZAR' ? 2 : (v < 1 ? 3 : 2) });
  const pct = v => v === null || v === undefined ? '—' : (v * 100).toFixed(1) + '%';
  const esc_t = t => String(t || '').replace('.JO', '').replace(/[&<>"]/g, '');
  const GR = { 'STRONG BUY': 'Top scoring', 'BUY': 'Strong', 'HOLD': 'Average', 'SELL': 'Weak', 'STRONG SELL': 'Lowest scoring' };
  const gr = v => !v ? '—' : window.LRC_SAFE ? (GR[v] || v) : v;
  const PAST = new Set(['went_ex', 'paid', 'paid_est', 'recent']);
  const ST = { confirmed: 'Confirmed', expected: 'Expected', went_ex: 'Went ex', paid: 'Paid', paid_est: 'Paid (estimated)', recent: 'Went ex' };
  let D = null, view = 'up', lastRows = [];
  const icsOf = list => list.map(x => ({ date: x.ldt, id: x.t + x.ex, title: `Last day to buy ${x.t.replace('.JO', '')} for its dividend`, desc: `${x.n}: ex-dividend ${x.ex}${x.pay ? ', pays ' + x.pay : ''}${x.amount != null ? ', ' + money(x.amount, x.cur) + ' per share' : ''}${x.status === 'expected' ? ' (expected date, based on last year)' : ''}. Leago Rifumo Capital dividend calendar.`, url: 'https://www.leagorifumocapital.co.za/dividends.html' }));
  $$('dvIcs').addEventListener('click', () => { const up = lastRows.filter(x => !PAST.has(x.status)); if (up.length) window.LRCCal.ics(icsOf(up), `LRC_dividends_${$$('dvMkt').value}.ics`); });
  $$('dvList').addEventListener('click', e => { const a = e.target.closest('a[data-ics]'); if (!a) return; e.preventDefault(); const x = lastRows.find(r => r.t + '|' + r.ex === a.dataset.ics); if (x) window.LRCCal.ics(icsOf([x]), `${x.t.replace('.JO', '')}_dividend.ics`); });
  $$('dvAmt').addEventListener('input', () => draw());
  const vb = $$('dvView');
  vb.addEventListener('click', e => { const b = e.target.closest('button[data-v]'); if (!b) return; view = b.dataset.v; vb.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); draw(); });
  let mkt; try { mkt = JSON.parse(localStorage.getItem('lrc_mkt')) || 'JSE'; } catch (e) { mkt = 'JSE'; }
  $$('dvMkt').value = mkt;
  const draw = () => {
    if (!D) return;
    const m = $$('dvMkt').value, rg = view === 'past' ? 'past' : $$('dvRange').value, kind = $$('dvKind').value, minY = +$$('dvYield').value, q = ($$('dvSearch').value || '').toLowerCase();
    const today = new Date(Date.now() + 2 * 3600e3).toISOString().slice(0, 10);
    const end = rg === 'past' ? today : new Date(Date.now() + 2 * 3600e3 + (+rg) * 864e5).toISOString().slice(0, 10);
    const start = rg === 'past' ? new Date(Date.now() + 2 * 3600e3 - 60 * 864e5).toISOString().slice(0, 10) : today;
    const rows = D.items.filter(x => x.m === m && (rg === 'past' ? PAST.has(x.status) : !PAST.has(x.status)) && x.ex >= start && x.ex <= end && (kind === 'all' || x.status !== 'expected') && (x.yield || 0) >= minY && (!q || (x.t + ' ' + x.n).toLowerCase().includes(q)));
    if (rg === 'past') rows.reverse();
    lastRows = rows;
    const amt = Math.max(0, +$$('dvAmt').value || 0), cs = m === 'JSE' ? 'R' : '$';
    $$('dvCur').textContent = cs;
    const income = x => { const per = x.amount != null ? x.amount : x.last_amount; return amt && per && x.px ? cs + (amt / x.px * per).toLocaleString('en-ZA', { maximumFractionDigits: 0 }) : null; };
    $$('dvMeta').innerHTML = `<span class="ai">● ${m === 'JSE' ? 'JSE' : 'New York (NYSE &amp; Nasdaq)'}</span><span>Updated <b>${e_(new Date(D.generated).toLocaleString('en-ZA', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }))} SAST</b></span><span><b>${rows.length}</b> dividends in range</span><span>${rg === 'past' ? `<b>${rows.filter(x => x.status === 'paid' || x.status === 'paid_est').length}</b> paid · <b>${rows.filter(x => x.status === 'went_ex').length}</b> waiting for payment` : `<b>${rows.filter(x => x.status === 'confirmed').length}</b> confirmed · <b>${rows.filter(x => x.status === 'expected').length}</b> expected`}</span>`;
    const tn = t => rows.filter(x => x.trend === t).length;
    const wk = new Date(Date.now() + 2 * 3600e3 + 7 * 864e5).toISOString().slice(0, 10), topY = rows.filter(x => x.yield).slice().sort((a, b) => b.yield - a.yield)[0];
    $$('dvIcs').style.display = rg === 'past' ? 'none' : '';
    ['dvRange', 'dvKind'].forEach(id => { const on = rg !== 'past'; $$(id).style.display = on ? '' : 'none'; const lb = document.querySelector(`label[for="${id}"]`); if (lb) lb.style.display = on ? '' : 'none'; });
    $$('dvScore').innerHTML = rg !== 'past' ? `<div class="score-strip"><div><b>${rows.length}</b><span>dividends in range</span></div><div><b>${rows.filter(x => x.ex <= wk).length}</b><span>go ex in the next 7 days</span></div><div class="g"><b>${rows.filter(x => (x.lists || []).length).length}</b><span>on the LRC watchlist</span></div><div><b>${rows.filter(x => x.status === 'confirmed').length}</b><span>confirmed by the company</span></div><div class="q"><b>${topY ? esc_t(topY.t) + ' ' + pct(topY.yield) : '—'}</b><span>highest yield in range</span></div></div>` : rg === 'past' ? `<div class="score-strip"><div><b>${rows.filter(x => x.status === 'paid' || x.status === 'paid_est').length}</b><span>paid</span></div><div class="g"><b>${tn('raised')}</b><span>raised</span></div><div class="r"><b>${tn('cut')}</b><span>cut</span></div><div><b>${tn('unchanged')}</b><span>unchanged</span></div><div class="q"><b>${rows.filter(x => x.status === 'went_ex').length}</b><span>awaiting payment</span></div></div>` : '';
    $$('dvRule').textContent = (D.rules || {})[m] || '';
    $$('dvSrc').textContent = 'Source: ' + (D.source || '');
    if (!rows.length) { L.innerHTML = '<p class="muted-load">No dividends match these filters. Try a longer period or "Any yield".</p>'; return; }
    const by = {}; rows.forEach(x => (by[x.ex] = by[x.ex] || []).push(x));
    L.innerHTML = Object.keys(by).sort((a, b) => rg === 'past' ? b.localeCompare(a) : a.localeCompare(b)).map(k => `<div class="eday"><div class="edate"><b>${day(k).toLocaleDateString('en-ZA', { weekday: 'long' })}</b><span>${day(k).toLocaleDateString('en-ZA', { day: 'numeric', month: 'long' })}</span><small style="display:block;color:var(--muted);font-size:11.5px;margin-top:4px">ex-dividend date</small></div><div class="erows">` +
      by[k].map(x => { const cov = (x.lists || []).length > 0;
        const amtTxt = x.amount != null ? `${money(x.amount, x.cur)}${x.amount_basis ? ' <small>last year</small>' : ''}` : (x.last_amount != null ? `<small>last paid</small> ${money(x.last_amount, x.cur)}` : '—');
        const tr = x.trend ? `<span class="res ${x.trend === 'raised' ? 'beat' : x.trend === 'cut' ? 'miss' : 'inline'}">${x.trend === 'raised' ? 'Raised' : x.trend === 'cut' ? 'Cut' : 'Unchanged'}${x.trend !== 'unchanged' ? ' ' + (x.chg >= 0 ? '+' : '−') + Math.abs(x.chg * 100).toFixed(1) + '%' : ''}</span><small class="res-eps">vs ${money(x.prev_amount, x.cur)} a year earlier</small>` : '';
        return `<div class="erow dvrow${cov ? ' cov' : ''}${PAST.has(x.status) ? ' rep res-' + (x.trend === 'raised' ? 'beat' : x.trend === 'cut' ? 'miss' : 'wait') : ''}"><span class="tic">${cov ? '<b class="tick">✓</b>' : ''}<a href="stock.html?t=${encodeURIComponent(x.t)}">${e_(x.t.replace('.JO', ''))}</a></span>
        <span class="mn"><a href="stock.html?t=${encodeURIComponent(x.t)}" style="color:inherit">${e_(x.n)}</a> <span class="dvst ${x.status}">${ST[x.status] || x.status}</span>${x.sens ? ` <a class="dvst sens" href="${e_((String(x.source || '').match(/https?:\S+/) || ['#'])[0])}" target="_blank" rel="noopener" title="Declared on SENS">SENS</a>` : ''}${(x.lists || []).map(l => ` <span class="wtag ${/SELL/.test(l) ? 's' : 'b'}">${e_(l)}</span>`).join('')}${x.idea ? ' <a class="wtag i" href="research.html">Research idea</a>' : ''}
          ${!PAST.has(x.status) ? `<span class="cd${window.LRCCal.soon(x.ldt) ? ' soon' : ''}">Buy by ${fmtD(x.ldt)} · ${window.LRCCal.until(x.ldt).toLowerCase()}</span>` : ''}<small>${PAST.has(x.status) ? `Last day to buy was ${fmtD(x.ldt)} · ${x.status === 'paid' ? 'paid <b>' + fmtD(x.pay) + '</b>' : x.status === 'paid_est' ? 'payment date not on the feed (usual window passed)' : x.pay ? 'pays <b>' + fmtD(x.pay) + '</b>' : 'payment date not announced'}` : `Last day to buy <b>${fmtD(x.ldt)}</b>${x.record ? ` · record ${fmtD(x.record)}` : ''} · pays ${x.pay ? '<b>' + fmtD(x.pay) + '</b>' : 'date not announced'}`}${x.per_year ? ` · ${x.per_year}× a year` : ''}${x.payout != null ? ` · payout ${pct(x.payout)}` : ''}</small>
          <small>LRC Stock Scanner: trading ${e_(gr(x.v))} · investment ${e_(gr(x.iv_v))}</small></span>
        <span class="n dvamt">${amtTxt}${tr ? '<br>' + tr : ''}${income(x) ? `<small class="inc-v">≈ ${income(x)} on ${cs}${amt.toLocaleString('en-ZA')}</small>` : ''}</span><span class="n">yield <b>${pct(x.yield)}</b>${!PAST.has(x.status) ? `<a class="ics1" href="#" data-ics="${e_(x.t)}|${x.ex}" title="Add the last day to buy to my calendar">＋ Calendar</a>` : ''}</span></div>`; }).join('') + '</div></div>').join('');
  };
  ['dvMkt', 'dvRange', 'dvKind', 'dvYield'].forEach(i => $$(i).addEventListener('change', () => { if (i === 'dvMkt') { try { localStorage.setItem('lrc_mkt', JSON.stringify($$('dvMkt').value)); } catch (e) { } window.dispatchEvent(new CustomEvent('lrcmarket', { detail: $$('dvMkt').value })); } draw(); }));
  $$('dvSearch').addEventListener('input', draw);
  window.addEventListener('lrcmarket', e => { if ($$('dvMkt').value !== e.detail) { $$('dvMkt').value = e.detail; draw(); } });
  fetch((window.LRC_DATA || 'data/') + 'dividends.json?v=' + Math.floor(Date.now() / 6e5)).then(r => r.json()).then(d => { D = d; draw(); }).catch(() => { L.innerHTML = '<p class="muted-load">The dividend calendar is built by the daily scanner run and will appear shortly.</p>'; });
})();

/* =================== Members (free accounts, Top Picks) — loads members.js on every page =================== */
(() => {
  const m = document.querySelector('script[src*="assets/js/main.js"]'); if (!m || document.querySelector('script[src*="members.js"]')) return;
  const s = document.createElement('script'); s.src = m.src.replace(/main\.js(\?.*)?$/, 'members.js?v=13.2'); document.body.appendChild(s);
  if (!document.querySelector('script[src*="fsview.js"]')) { const k = document.createElement('script'); k.src = m.src.replace(/main\.js(\?.*)?$/, 'fsview.js?v=1.0'); document.body.appendChild(k); }   // shared statements view
  if (!document.querySelector('script[src*="snapshot.js"]')) { const k = document.createElement('script'); k.src = m.src.replace(/main\.js(\?.*)?$/, 'snapshot.js?v=15.1'); document.body.appendChild(k); }
})();

/* ---------- 30 Nov 2026: LRC badge — the 7 score areas as one small shape ----------
   window.LRCBadge(grp, size, label?) -> SVG string. grp = { valuation, growth, profitability, health, income, sentiment, technical } (0-100).
   The further a point reaches out, the better that area scores; the dashed ring is 50 (average). */
window.LRCBadge = (grp, size = 64, label) => {
  const K = [['valuation', 'Value'], ['growth', 'Growth'], ['profitability', 'Profit'], ['health', 'Health'], ['income', 'Income'], ['sentiment', 'Sentiment'], ['technical', 'Trend']];
  if (!grp) return '';
  const c = size / 2, R = size / 2 - 3, n = K.length;
  const pt = (i, f) => { const a = -Math.PI / 2 + i * 2 * Math.PI / n; return [c + Math.cos(a) * R * f, c + Math.sin(a) * R * f]; };
  const poly = f => K.map((_, i) => pt(i, f).map(v => v.toFixed(1)).join(',')).join(' ');
  const vals = K.map(([k]) => { const v = grp[k]; return typeof v === 'number' && isFinite(v) ? Math.max(0.06, Math.min(1, v / 100)) : 0.06; });
  const avg = K.map(([k]) => grp[k]).filter(v => typeof v === 'number').reduce((a, b, _, A) => a + b / A.length, 0);
  const col = avg >= 60 ? '#2FA36B' : avg >= 45 ? '#D9A93E' : '#E3262B';
  const tip = (label ? label + ' — ' : '') + 'LRC score areas: ' + K.map(([k, l]) => `${l} ${grp[k] ?? '—'}`).join(' · ');
  return `<svg class="lrc-badge" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" role="img" aria-label="${tip}"><title>${tip}</title>
    <polygon points="${poly(1)}" fill="rgba(255,255,255,.03)" stroke="rgba(255,255,255,.14)"/>
    <polygon points="${poly(.5)}" fill="none" stroke="rgba(255,255,255,.18)" stroke-dasharray="2 2"/>
    ${K.map((_, i) => { const [x, y] = pt(i, 1); return `<line x1="${c}" y1="${c}" x2="${x.toFixed(1)}" y2="${y.toFixed(1)}" stroke="rgba(255,255,255,.07)"/>`; }).join('')}
    <polygon points="${K.map((_, i) => pt(i, vals[i]).map(v => v.toFixed(1)).join(',')).join(' ')}" fill="${col}" fill-opacity=".35" stroke="${col}" stroke-width="1.6" stroke-linejoin="round"/></svg>`;
};
window.LRCGradeLegend = () => `<p class="lrc-legend"><b>How to read LRC grades:</b> <span class="sig sig-strong-buy">${window.LRC_SAFE ? 'Top scoring' : 'STRONG BUY'}</span> 75+ · <span class="sig sig-buy">${window.LRC_SAFE ? 'Strong' : 'BUY'}</span> 60–74 · <span class="sig sig-hold">${window.LRC_SAFE ? 'Average' : 'HOLD'}</span> 40–59 · <span class="sig sig-sell">${window.LRC_SAFE ? 'Weak' : 'SELL'}</span> 25–39 · <span class="sig sig-strong-sell">${window.LRC_SAFE ? 'Lowest scoring' : 'STRONG SELL'}</span> under 25 — out of 100, scored against companies in the same sector. Model scores for research and education, not advice.</p>`;

/* ---------- 30 Nov 2026: load the client-experience extras (freshness, track record, onboarding, alerts, company tabs) ---------- */
(() => {
  const m = document.querySelector('script[src*="assets/js/main.js"]'); if (!m || document.querySelector('script[src*="lrc-plus.js"]')) return;
  const s = document.createElement('script'); s.src = m.src.replace(/main\.js(\?.*)?$/, 'lrc-plus.js?v=1.0'); s.defer = true; document.body.appendChild(s);
})();
