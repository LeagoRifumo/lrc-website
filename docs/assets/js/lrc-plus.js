/* =====================================================================
   LRC client-experience extras (30 Nov 2026) — loaded on every page by main.js
   1. Data freshness line in every footer          (data/status.json, written by publish.sh)
   2. Track record strip on the home page           (data/track/performance.json) — honest, "too early" until 6 months
   3. Start-here onboarding on first visit          (sets market, Analyzer reading level and lens; tailored next steps)
   4. Watchlist alerts bell in the header           (companies on "my list": grade changes, results soon, ex-dividend,
                                                     big moves, JSE SENS) — on the site now; email once SMTP is set up
   5. One set of company tabs on every company page (summary · analyse · compare · statements · profile · ☆ watch)
   Nothing here changes scores or data. Safe mode wording follows window.LRC_SAFE.
   ===================================================================== */
(() => {
  const me = document.querySelector('script[src*="lrc-plus.js"]');
  const BASE = me ? me.src.replace(/assets\/js\/lrc-plus\.js.*$/, '') : '';
  const DATA = window.LRC_DATA || (BASE + 'data/');
  const SAFE = window.LRC_SAFE === true;
  const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const ok = v => typeof v === 'number' && isFinite(v);
  const get = (f, mins = 5) => fetch(DATA + f + '?v=' + Math.floor(Date.now() / (mins * 6e4))).then(r => { if (!r.ok) throw new Error(r.status); return r.json(); });
  const LS = { get: (k, d) => { try { const v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } }, set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} } };
  const short = t => String(t || '').replace('.JO', '');
  const slug = t => String(t).toLowerCase().replace(/\.jo$/, '-jse').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const GR = { 'STRONG BUY': 'Top scoring', 'BUY': 'Strong', 'HOLD': 'Average', 'SELL': 'Weak', 'STRONG SELL': 'Lowest scoring' };
  const grade = v => !v ? '—' : SAFE ? (GR[v] || v) : v;
  const page = (location.pathname.split('/').pop() || 'index.html').replace(/\?.*$/, '') || 'index.html';
  const ago = iso => {
    const t = Date.parse(iso); if (!t) return '—';
    const m = Math.round((Date.now() - t) / 6e4);
    if (m < 2) return 'just now'; if (m < 60) return m + ' min ago';
    const h = Math.round(m / 60); if (h < 24) return h + (h === 1 ? ' hour ago' : ' hours ago');
    return new Date(t).toLocaleDateString('en-ZA', { day: 'numeric', month: 'short' });
  };
  const pct = (v, d = 1) => ok(v) ? (v > 0 ? '+' : '') + (v * 100).toFixed(d).replace('.', ',') + '%' : '—';

  /* ================= 1. freshness line ================= */
  function freshness() {
    const foot = document.querySelector('footer .wrap') || document.querySelector('footer'); if (!foot) return;
    const el = document.createElement('div'); el.className = 'lrc-fresh'; el.innerHTML = '<span class="fd"></span> Checking data…';
    foot.insertBefore(el, foot.firstChild);
    get('status.json', 2).then(s => {
      const F = s.feeds || {}, p = F.prices && F.prices.at, age = p ? (Date.now() - Date.parse(p)) / 6e4 : 1e9;
      const day = new Date().getDay(), weekend = day === 0 || day === 6;
      const cls = age <= 60 ? 'ok' : age <= 360 || weekend ? 'mid' : 'old';
      const bits = ['prices', 'scanner', 'news', 'results'].filter(k => F[k] && F[k].at).map(k => `${esc(F[k].label)} <b>${ago(F[k].at)}</b>`);
      el.innerHTML = `<span class="fd ${cls}" title="${cls === 'ok' ? 'Data is up to date' : cls === 'mid' ? 'Markets quiet or closed — data from the last update' : 'Some data is late — we are on it'}"></span> Data updated: ${bits.join(' · ')}${weekend ? ' · <i>markets closed for the weekend</i>' : ''} <span class="fdn">Prices are about 15 minutes delayed.</span>`;
    }).catch(() => el.remove());
  }

  /* ================= 2. track record strip (home) ================= */
  function trackStrip() {
    const box = document.getElementById('lrcTrack'); if (!box) return;
    get('track/performance.json', 30).then(d => {
      const M = d.markets || {}, days = d.days || 0, mk = [['JSE', 'JSE'], ['US', 'New York']].filter(([k]) => M[k] && M[k].curves);
      if (!mk.length) return;
      const top = SAFE ? 'Shares graded Strong or Top scoring' : 'BUY-rated shares';
      const spark = (a, b) => {
        const W = 220, H = 54, all = a.concat(b), lo = Math.min(...all), hi = Math.max(...all) || 1, n = a.length;
        const P = arr => arr.map((v, i) => `${(i / (n - 1) * W).toFixed(1)},${(H - 4 - (v - lo) / ((hi - lo) || 1) * (H - 8)).toFixed(1)}`).join(' ');
        return `<svg viewBox="0 0 ${W} ${H}" class="trk-sp" preserveAspectRatio="none"><polyline points="${P(b)}" fill="none" stroke="#9AA1B2" stroke-width="1.5" stroke-dasharray="3 3"/><polyline points="${P(a)}" fill="none" stroke="#F2CE72" stroke-width="2.2"/></svg>`;
      };
      const cards = mk.map(([k, l]) => {
        const c = M[k].curves, buy = c.BUY || [], all = c.ALL || [];
        if (buy.length < 2 || all.length < 2) return '';
        const rb = buy[buy.length - 1] / 100 - 1, ra = all[all.length - 1] / 100 - 1, edge = rb - ra;
        return `<div class="trk-c"><div class="trk-h"><b>${l}</b><span class="${edge >= 0 ? 'up' : 'dn'}">${edge >= 0 ? 'Ahead' : 'Behind'} by ${pct(Math.abs(edge))}</span></div>
          <div class="trk-n"><div><em>${pct(rb)}</em><small>${top}</small></div><div><em class="mut">${pct(ra)}</em><small>All ${l} shares we grade</small></div></div>
          ${spark(buy, all)}<div class="trk-k"><span><i class="g"></i>${SAFE ? 'Top graded' : 'BUY'}</span><span><i class="a"></i>All graded</span></div></div>`;
      }).join('');
      box.innerHTML = `<div class="wrap"><div class="trk-top"><div><span class="eyebrow">Our track record</span>
        <h2>Every grade we give is <span class="gold">measured in public</span></h2>
        <p class="lead" style="font-size:16px">Since ${new Date(d.since + 'T12:00:00').toLocaleDateString('en-ZA', { day: 'numeric', month: 'long', year: 'numeric' })} we have saved every grade, every day, and compared how the top-graded shares did against all the shares we grade. Good results and bad ones — nothing is back-filled or deleted.</p></div>
        <div class="trk-early"><b>Too early to judge</b><span>${days} days of results. Treat anything under 6 months as noise — we will say clearly when there is enough history.</span></div></div>
        <div class="trk-g">${cards}</div>
        <p class="trk-f">Price returns, equal-weighted, no dividends. Past results do not predict future ones. <a href="${BASE}track.html">See the full track record →</a></p></div>`;
      box.hidden = false;
    }).catch(() => {});
  }

  /* ================= 3. start-here onboarding ================= */
  const WHO = {
    new: { l: 'I\'m new to investing', s: 'Explain things simply and show me where to start', lens: 'investor', mode: 'plain',
      next: [['How to use LRC in 5 minutes', 'index.html#start'], ['Start with the Academy', 'academy.html'], ['Look at a company you know, explained simply', 'analyzer.html?t={EX}']] },
    long: { l: 'I invest for the long term', s: '5–10 years: quality businesses at a fair price', lens: 'investor', mode: 'plain',
      next: [['Find quality at a fair price (Stock Analyzer screener)', 'analyzer.html'], ['The LRC Focus List', 'research.html'], ['Dividend calendar', 'dividends.html']] },
    trade: { l: 'I trade', s: '3–12 months: trends, setups and the dates that move prices', lens: 'trader', mode: 'analyst',
      next: [['How to find trades (one-page guide)', 'how-to-find-trades.html'], ['Stock Scanner', 'scanner.html'], ['Earnings calendar', 'earnings.html']] }
  };
  function applySetup(who, mkt) {
    const w = WHO[who]; if (!w) return;
    LS.set('lrc_setup', { who, mkt, at: new Date().toISOString().slice(0, 10) });
    try { localStorage.setItem('lrc_az_lens', w.lens); localStorage.setItem('lrc_az_mode', w.mode); } catch (e) {}
    LS.set('lrc_mkt', mkt);
    const sel = document.getElementById('hdrMkt'); if (sel) sel.value = mkt;
    window.dispatchEvent(new CustomEvent('lrcmarket', { detail: mkt }));
  }
  function onboarding(force) {
    const st = LS.get('lrc_setup', null);
    if (!force && (st || !['index.html', 'scanner.html', 'analyzer.html', 'top-picks.html', 'research.html'].includes(page))) return;
    if (document.getElementById('lrcOnb')) return;
    let who = st && st.who, mkt = (st && st.mkt) || LS.get('lrc_mkt', null) || (/Johannesburg/.test(Intl.DateTimeFormat().resolvedOptions().timeZone || '') ? 'JSE' : 'US');
    const el = document.createElement('div'); el.id = 'lrcOnb'; el.className = 'onb'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'Set up LRC for you');
    const draw = done => {
      if (done) {
        const w = WHO[who], ex = mkt === 'JSE' ? 'SHP.JO' : 'AAPL';
        el.innerHTML = `<button class="onb-x" aria-label="Close">×</button><h3>You're set up</h3><p>${esc(w.l)} · ${mkt === 'JSE' ? 'JSE' : 'New York'}. Here's where to start:</p>
          <ol class="onb-next">${w.next.map(([l, u]) => `<li><a href="${BASE}${u.replace('{EX}', ex)}">${esc(l)} →</a></li>`).join('')}</ol>
          <p class="onb-f">Change this any time with “Your setup” at the bottom of every page.</p>`;
      } else {
        el.innerHTML = `<button class="onb-x" aria-label="Close">×</button><span class="eyebrow">Welcome to LRC</span><h3>What brings you here?</h3>
          <div class="onb-w">${Object.entries(WHO).map(([k, w]) => `<button type="button" data-who="${k}" class="${k === who ? 'on' : ''}"><b>${esc(w.l)}</b><small>${esc(w.s)}</small></button>`).join('')}</div>
          <p class="onb-q">Which market first?</p><div class="onb-m">${[['JSE', 'JSE (South Africa)'], ['US', 'New York']].map(([k, l]) => `<button type="button" data-mkt="${k}" class="${k === mkt ? 'on' : ''}">${l}</button>`).join('')}</div>
          <div class="onb-a"><button type="button" class="btn btn-gold" id="onbGo" ${who ? '' : 'disabled'}>Show me where to start</button><button type="button" class="onb-skip">Skip</button></div>`;
      }
      el.querySelector('.onb-x').onclick = () => { if (!LS.get('lrc_setup', null)) LS.set('lrc_setup', { who: null, skipped: true }); el.remove(); };
      el.querySelectorAll('[data-who]').forEach(b => b.onclick = () => { who = b.dataset.who; draw(false); });
      el.querySelectorAll('[data-mkt]').forEach(b => b.onclick = () => { mkt = b.dataset.mkt; draw(false); });
      const go = el.querySelector('#onbGo'); if (go) go.onclick = () => { applySetup(who, mkt); draw(true); setupLine(); };
      const sk = el.querySelector('.onb-skip'); if (sk) sk.onclick = () => { LS.set('lrc_setup', { who: null, skipped: true }); el.remove(); };
    };
    draw(false);
    document.body.appendChild(el);
  }
  function setupLine() {
    const foot = document.querySelector('footer .wrap') || document.querySelector('footer'); if (!foot) return;
    let el = foot.querySelector('.lrc-setup'); if (!el) { el = document.createElement('div'); el.className = 'lrc-setup'; foot.insertBefore(el, foot.firstChild.nextSibling); }
    const st = LS.get('lrc_setup', null), w = st && WHO[st.who];
    el.innerHTML = w ? `Your setup: <b>${esc(w.l)}</b> · <b>${st.mkt === 'JSE' ? 'JSE' : 'New York'}</b> — <button type="button">change</button>` : `<button type="button">Set up LRC for how you invest →</button>`;
    el.querySelector('button').onclick = () => onboarding(true);
  }

  /* ================= 4a. members: keep "my list" in the members database (for email alerts) ================= */
  const CFG = window.LRC_AUTH, REF = CFG && CFG.url ? (CFG.url.match(/https?:\/\/([^.]+)\./) || [])[1] : '';
  const signedIn = () => { try { return !!(REF && localStorage.getItem(`sb-${REF}-auth-token`)); } catch (e) { return false; } };
  let SBP = null, SERVER = null, UID = null, PROF = null;
  const sb = () => SBP || (SBP = new Promise((res, rej) => {
    if (!CFG || !CFG.url) return rej(new Error('no auth'));
    if (window.supabase) return res(window.supabase.createClient(CFG.url, CFG.anon));
    const sc = document.createElement('script'); sc.src = BASE + 'assets/vendor/supabase.js';
    sc.onload = () => res(window.supabase.createClient(CFG.url, CFG.anon)); sc.onerror = rej; document.head.appendChild(sc);
  }));
  function memberSync() {
    if (!signedIn()) return Promise.resolve(false);
    return sb().then(async c => {
      const { data: u } = await c.auth.getUser(); if (!u || !u.user) return false; UID = u.user.id;
      const { data, error } = await c.from('member_watchlist').select('t'); if (error) return false;        // table not set up yet
      SERVER = new Set((data || []).map(r => r.t));
      const local = new Set(MINE()), add = [...local].filter(t => !SERVER.has(t));
      if (add.length) { await c.from('member_watchlist').insert(add.map(t => ({ user_id: UID, t }))); add.forEach(t => SERVER.add(t)); }
      const merged = [...new Set([...local, ...SERVER])]; if (merged.length !== local.size) { LS.set('lrc_mine', merged); window.dispatchEvent(new Event('lrcmine')); }
      const pr = await c.from('profiles').select('watch_alerts,week_ahead').eq('id', UID).maybeSingle(); PROF = pr.error ? null : (pr.data || {});
      return true;
    }).catch(() => false);
  }
  function memberPush() {               // after ☆ Watch changes: mirror the local list to the database
    if (!SERVER || !UID) return;
    const local = new Set(MINE()), add = [...local].filter(t => !SERVER.has(t)), del = [...SERVER].filter(t => !local.has(t));
    sb().then(async c => {
      if (add.length) await c.from('member_watchlist').insert(add.map(t => ({ user_id: UID, t })));
      if (del.length) await c.from('member_watchlist').delete().eq('user_id', UID).in('t', del);
      add.forEach(t => SERVER.add(t)); del.forEach(t => SERVER.delete(t));
    }).catch(() => {});
  }
  function memberPref(k, v) { if (!UID) return; PROF = Object.assign(PROF || {}, { [k]: v }); sb().then(c => c.from('profiles').update({ [k]: v }).eq('id', UID)).catch(() => {}); }

  /* ================= 4. watchlist alerts bell ================= */
  const MINE = () => LS.get('lrc_mine', []);
  function alertsCompute(force) {
    const list = MINE().slice(0, 25), cache = LS.get('lrc_alerts_cache', null);
    if (!list.length) return Promise.resolve([]);
    if (!force && cache && Date.now() - cache.at < 30 * 6e4 && cache.key === list.join(',')) return Promise.resolve(cache.alerts);
    const seen = LS.get('lrc_seen', {}), today = new Date(); today.setHours(0, 0, 0, 0);
    const daysTo = s => { const t = Date.parse(String(s).slice(0, 10) + 'T00:00:00'); return t ? Math.round((t - today) / 864e5) : null; };
    const hasJse = list.some(t => /\.JO$/.test(t));
    return Promise.all([Promise.all(list.map(t => get('scan/t/' + t.replace('^', '_') + '.json', 30).catch(() => null))), hasJse ? get('jse_sens.json', 30).catch(() => null) : Promise.resolve(null)]).then(([docs, sens]) => {
      const out = [], nextSeen = {};
      docs.forEach((d, i) => {
        if (!d || !d.row) return;
        const r = d.row, f = d.f || {}, t = r.t, nm = r.n || short(t), prev = seen[t];
        nextSeen[t] = { v: r.v, iv: r.iv_v, val: r.val };
        const A = (id, kind, txt, when) => out.push({ id: t + '|' + id, t, nm, kind, txt, when });
        if (prev) {
          if (prev.iv && r.iv_v && prev.iv !== r.iv_v) A('iv:' + r.iv_v, 'grade', `Long-term grade changed: ${grade(prev.iv)} → <b>${grade(r.iv_v)}</b>`);
          if (prev.v && r.v && prev.v !== r.v) A('v:' + r.v, 'grade', `Trading grade changed: ${grade(prev.v)} → <b>${grade(r.v)}</b>`);
          if (prev.val && r.val && prev.val !== r.val) A('val:' + r.val, 'value', `Valuation now <b>${({ UNDERVALUED: 'looks cheap', 'FAIR VALUE': 'fairly priced', OVERVALUED: 'looks expensive' })[r.val] || r.val}</b> (model est.)`);
        }
        const ne = daysTo(f.next_earnings); if (ne !== null && ne >= 0 && ne <= 5) A('res:' + f.next_earnings, 'results', `Results ${ne === 0 ? '<b>today</b>' : ne === 1 ? '<b>tomorrow</b>' : `in <b>${ne} days</b>`} (${String(f.next_earnings).slice(0, 10)})`);
        const ex = daysTo(f.ex_div); if (ex !== null && ex >= 0 && ex <= 7) A('ex:' + f.ex_div, 'dividend', `Goes ex-dividend ${ex === 0 ? '<b>today</b>' : `in <b>${ex} days</b>`} — buy before then to get it`);
        if (ok(r.chg) && Math.abs(r.chg) >= 0.05) A('mv:' + (d.as_of || '') + ':' + Math.sign(r.chg), 'move', `Moved <b>${pct(r.chg)}</b> today`);
        if (sens) {
          (sens.results || []).filter(x => x.t === t && daysTo(x.date) >= -3).forEach(x => A('sr:' + x.date, 'sens', `SENS results: HEPS ${x.heps}${x.unit || ''} vs ${x.heps_prior}${x.unit || ''} a year ago (${x.date})`));
          (sens.trading_statements || []).filter(x => x.t === t && daysTo(x.date) >= -3).forEach(x => A('ts:' + x.date, 'sens', `SENS trading statement: HEPS expected ${pct(x.heps_change_low, 0)} to ${pct(x.heps_change_high, 0)} (${x.date})`));
          (sens.dividends || []).filter(x => x.t === t && daysTo(x.declared) >= -3).forEach(x => A('sd:' + x.declared, 'dividend', `Dividend declared: ${x.amount_c}c, last day to buy ${x.ldt}`));
        }
      });
      Object.keys(nextSeen).forEach(t => { if (!seen[t]) seen[t] = nextSeen[t]; });   // first sighting: remember, no alert
      LS.set('lrc_seen', seen); LS.set('lrc_seen_next', nextSeen);
      LS.set('lrc_alerts_cache', { at: Date.now(), key: list.join(','), alerts: out });
      return out;
    });
  }
  function bell() {
    const cta = document.querySelector('.nav-cta'); if (!cta || document.getElementById('lrcBell')) return;
    const b = document.createElement('button'); b.id = 'lrcBell'; b.type = 'button'; b.className = 'find-btn lrc-bell'; b.setAttribute('aria-label', 'My alerts'); b.title = 'Alerts for companies on my list';
    b.innerHTML = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 8a6 6 0 1 1 12 0c0 7 3 8 3 8H3s3-1 3-8"/><path d="M10 20a2 2 0 0 0 4 0"/></svg><i class="lrc-bn" hidden></i>';
    const find = document.getElementById('hdrFind'); cta.insertBefore(b, find || cta.firstChild);
    const panel = document.createElement('div'); panel.className = 'lrc-bp'; panel.hidden = true; document.body.appendChild(panel);
    const read = () => new Set(LS.get('lrc_alerts_read', []));
    const count = al => { const r = read(), n = al.filter(a => !r.has(a.id)).length, i = b.querySelector('.lrc-bn'); i.hidden = !n; i.textContent = n > 9 ? '9+' : n; };
    const ICON = { grade: '◆', value: '⚖', results: '📅', dividend: '💰', move: '⚡', sens: '📰' };
    const render = al => {
      const list = MINE();
      panel.innerHTML = `<div class="bp-h"><b>My alerts</b><button type="button" class="bp-x" aria-label="Close">×</button></div>
        ${!list.length ? `<p class="bp-e">Add companies to <b>your list</b> with <b>☆ Watch</b> on any company page (or ☆ in a company snapshot) and you'll get an alert here when their grade changes, results are coming, they go ex-dividend, they move 5%+ in a day, or (JSE) they publish results on SENS.</p>`
        : al.length ? `<ul class="bp-l">${al.map(a => `<li class="${read().has(a.id) ? '' : 'new'}"><span class="bp-i">${ICON[a.kind] || '•'}</span><div><a href="${BASE}analyzer.html?t=${encodeURIComponent(a.t)}"><b>${esc(short(a.t))}</b> ${esc(a.nm)}</a><p>${a.txt}</p></div></li>`).join('')}</ul>`
        : `<p class="bp-e">Nothing new for the ${list.length} ${list.length === 1 ? 'company' : 'companies'} on your list. We check grades, results dates, dividends, big moves${list.some(t => /\.JO$/.test(t)) ? ' and SENS' : ''}.</p>`}
        <div class="bp-f">${list.length ? `On your list: ${list.slice(0, 12).map(t => `<a href="${BASE}analyzer.html?t=${encodeURIComponent(t)}">${esc(short(t))}</a>`).join(' · ')}${list.length > 12 ? ' …' : ''}` : ''}${PROF ? `<label class="bp-o"><input type="checkbox" data-pref="watch_alerts" ${PROF.watch_alerts ? 'checked' : ''}> Email me these alerts</label><label class="bp-o"><input type="checkbox" data-pref="week_ahead" ${PROF.week_ahead ? 'checked' : ''}> Monday “Week Ahead” email for my list</label>`
          : signedIn() ? '<p>Email alerts for your list are switching on soon.</p>' : `<p><a href="${BASE}top-picks.html#join">Create a free account</a> to keep your list on every device and get these alerts by email.</p>`}</div>`;
      panel.querySelector('.bp-x').onclick = () => { panel.hidden = true; };
      panel.querySelectorAll('[data-pref]').forEach(i => i.onchange = () => memberPref(i.dataset.pref, i.checked));
    };
    let AL = [];
    const refresh = force => alertsCompute(force).then(al => { AL = al; count(al); if (!panel.hidden) render(al); }).catch(() => {});
    b.onclick = e => {
      e.stopPropagation();
      if (!panel.hidden) { panel.hidden = true; return; }
      render(AL); panel.hidden = false;
      const r = b.getBoundingClientRect(), W = window.innerWidth, pw = Math.min(380, W - 16);
      panel.style.top = (r.bottom + 8) + 'px'; panel.style.left = Math.max(8, Math.min(r.right + 8 - pw, W - pw - 8)) + 'px'; panel.style.right = 'auto';
      // opening = read: mark these alerts read and accept the latest grades as the new baseline
      LS.set('lrc_alerts_read', [...new Set([...read(), ...AL.map(a => a.id)])].slice(-300));
      const nx = LS.get('lrc_seen_next', null); if (nx) LS.set('lrc_seen', Object.assign(LS.get('lrc_seen', {}), nx));
      setTimeout(() => count(AL), 1500);
    };
    document.addEventListener('click', e => { if (!panel.hidden && !panel.contains(e.target) && e.target !== b) panel.hidden = true; });
    window.addEventListener('lrcmine', () => { memberPush(); refresh(true); });
    memberSync().then(() => refresh(false));
  }

  /* ================= 5. company tabs on every company page ================= */
  function companyT() {
    const q = new URLSearchParams(location.search).get('t');
    if ((page === 'stock.html' || page === 'analyzer.html') && q) return q;
    const co = document.getElementById('coLive'); if (co && co.dataset.t) return co.dataset.t.replace('_', '^');
    return null;
  }
  function tabs(tk) {
    const T = tk || companyT(); let bar = document.getElementById('lrcCoTabs');
    if (!T) { if (bar) bar.remove(); return; }
    const main = document.querySelector('main'); if (!main) return;
    if (!bar) { bar = document.createElement('nav'); bar.id = 'lrcCoTabs'; bar.className = 'co-tabs'; bar.setAttribute('aria-label', 'Company pages'); main.insertBefore(bar, main.firstChild); }
    const e = encodeURIComponent(T), az = page === 'analyzer.html';
    const items = [
      ['stock.html?t=' + e, 'One-page summary', page === 'stock.html'],
      ['analyzer.html?t=' + e, 'Analyse every number', az && !location.hash],
      ['analyzer.html?t=' + e + '#az-compare', 'Compare with competitors', az && location.hash === '#az-compare'],
      ['analyzer.html?t=' + e + '#az-fs', 'Financial statements', az && location.hash === '#az-fs'],
      ['shares/' + slug(T) + '.html', 'Company profile', /\/shares\//.test(location.pathname)]
    ];
    const on = MINE().includes(T);
    bar.innerHTML = `<div class="wrap"><b class="co-t">${esc(short(T))}</b>${items.map(([u, l, a]) => `<a href="${BASE}${u}" class="${a ? 'on' : ''}">${l}</a>`).join('')}<button type="button" class="co-w ${on ? 'on' : ''}">${on ? '★ On my list' : '☆ Watch'}</button></div>`;
    bar.querySelector('.co-w').onclick = () => {
      const s = new Set(MINE()); s.has(T) ? s.delete(T) : s.add(T); LS.set('lrc_mine', [...s]);
      window.dispatchEvent(new Event('lrcmine')); tabs(T);
    };
  }

  /* phones: Sign in and the market switch live inside the ☰ menu (header keeps search, 🔔 and ☰) */
  function phoneMenu() {
    const menu = document.getElementById('menu'); if (!menu || menu.querySelector('.menu-extra')) return;
    const li = document.createElement('li'); li.className = 'menu-extra';
    const draw = () => {
      const acct = document.querySelector('.nav-cta .btn-acct'), mk = LS.get('lrc_mkt', 'JSE') === 'US' ? 'US' : 'JSE';
      li.innerHTML = `<div class="mx-row"><span>Market</span><button type="button" data-m="JSE" class="${mk === 'JSE' ? 'on' : ''}">JSE</button><button type="button" data-m="US" class="${mk === 'US' ? 'on' : ''}">New York</button></div>
        <a class="mx-acct" href="${acct ? acct.getAttribute('href') : BASE + 'top-picks.html#join'}">${acct ? esc(acct.textContent.trim()) : 'Sign in'} →</a>`;
      li.querySelectorAll('[data-m]').forEach(b => b.onclick = () => {
        const sel = document.getElementById('hdrMkt');
        if (sel) { sel.value = b.dataset.m; sel.dispatchEvent(new Event('change', { bubbles: true })); }
        else { LS.set('lrc_mkt', b.dataset.m); window.dispatchEvent(new CustomEvent('lrcmarket', { detail: b.dataset.m })); }
        setTimeout(draw, 50);
      });
    };
    draw(); menu.insertBefore(li, menu.firstChild);
    window.addEventListener('lrcmarket', () => setTimeout(draw, 50));
    setTimeout(draw, 1500);                       // the account button is added by members.js after load
  }

  /* grade legend on the scanner (where most grades appear) */
  function legend() {
    if (page !== 'scanner.html' || !window.LRCGradeLegend) return;
    const k = document.getElementById('scKpis'); if (!k || document.querySelector('#scWrap .lrc-legend')) return;
    k.insertAdjacentHTML('afterend', window.LRCGradeLegend());
  }

  /* ================= boot ================= */
  const boot = () => {
    freshness(); legend(); phoneMenu(); setupLine(); trackStrip(); bell(); tabs();
    window.addEventListener('lrcticker', e => tabs(e.detail));
    window.addEventListener('hashchange', () => tabs());
    if (!LS.get('lrc_setup', null)) setTimeout(() => onboarding(false), 4000);
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
