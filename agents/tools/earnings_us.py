#!/usr/bin/env python3
"""DAILY (GitHub Action): US earnings calendar for the next 3 weeks -> docs/data/earnings_us.json.
Source: Nasdaq earnings calendar. Keeps companies above $2bn market value plus every company LRC covers.
If the source is unavailable, keeps yesterday's file and refreshes our coverage dates from the snapshot.
Also reads the last 30 days from the same calendar, where Nasdaq lists the reported EPS and the surprise, and records them in
docs/data/earnings_log.json, so the website can show beat (green) / missed (red) after results."""
import sys, os, json, re, datetime as dt
sys.path.insert(0, os.path.dirname(__file__))
from lrcdata import P, load, http, save_if_changed, now_sast

MIN_CAP = 2e9
NQ = {'Accept': 'application/json, text/plain, */*', 'Origin': 'https://www.nasdaq.com', 'Referer': 'https://www.nasdaq.com/'}


def nasdaq(d, tries=1):
    # short timeout, one try: when Nasdaq blocks the runner every call hangs, and 40 hung calls used to time out the whole daily job
    return json.loads(http(f'https://api.nasdaq.com/api/calendar/earnings?date={d.isoformat()}', timeout=12, headers=NQ, tries=tries))


def reachable():
    try: nasdaq(now_sast().date(), tries=2); return True
    except Exception as e: print('Nasdaq calendar not reachable:', str(e)[:80]); return False


def cap(s):
    try: return float(re.sub(r'[^\d.]', '', s or ''))
    except Exception: return 0.0

def num(x):
    try:
        s = str(x).strip().replace('$', '').replace(',', '')
        neg = s.startswith('(') and s.endswith(')')
        v = float(s.strip('()'))
        return -v if neg else v
    except Exception:
        return None


def past_results(back=30):
    """Reported EPS vs forecast for the last `back` days → earnings_log.json (beat / miss / in line)."""
    path = P('docs', 'data', 'earnings_log.json')
    log = load(path, {}) or {}
    today = now_sast().date(); n = 0
    for k in range(1, back + 1):
        d = today - dt.timedelta(days=k)
        if d.weekday() >= 5: continue
        try:
            j = nasdaq(d)
        except Exception as e:
            print('  past FAIL', d, str(e)[:60]); continue
        for r in ((j.get('data') or {}).get('rows') or []):
            t = (r.get('symbol') or '').strip(); mc = cap(r.get('marketCap'))
            if not t or mc < MIN_CAP: continue
            act, est = num(r.get('eps')), num(r.get('epsForecast'))
            surp = num(r.get('surprise'))
            surp = surp / 100 if surp is not None else ((act - est) / abs(est) if act is not None and est not in (None, 0) else None)
            key = f'{t}|{d.isoformat()}'
            e = log.get(key) or {}
            e.update({'t': t, 'ticker': t, 'name': r.get('name', ''), 'm': 'US', 'date': d.isoformat(), 'eps_forecast': r.get('epsForecast') or e.get('eps_forecast', ''),
                      'quarter': r.get('fiscalQuarterEnding') or e.get('quarter', ''), 'market_cap_bn': round(mc / 1e9, 1) if mc else None})
            if act is not None:
                e.update({'eps_actual': act, 'eps_est': est, 'surprise': surp, 'result': None if surp is None else 'beat' if surp > 0.01 else 'miss' if surp < -0.01 else 'inline', 'result_done': surp is not None, 'source': 'Nasdaq'})
            log[key] = e; n += 1
    json.dump(dict(sorted(log.items())), open(path, 'w', encoding='utf-8'), ensure_ascii=False, indent=0)
    print('earnings results (last', back, 'days):', n, 'rows recorded')


def main(days=21, live=True):
    ratings = load(P('docs', 'data', 'ratings.json'), {'ratings': {}})['ratings']
    today = now_sast().date(); rows, ok = [], 0
    for k in range(days if live else 0):
        d = today + dt.timedelta(days=k)
        if d.weekday() >= 5: continue
        try:
            j = nasdaq(d)
            ok += 1
        except Exception as e:
            print('  FAIL', d, str(e)[:80]); continue
        for r in ((j.get('data') or {}).get('rows') or []):
            t = (r.get('symbol') or '').strip(); mc = cap(r.get('marketCap'))
            if mc < MIN_CAP and t not in ratings: continue
            tm = r.get('time', '')
            rows.append({'date': d.isoformat(), 'ticker': t, 'name': r.get('name', ''), 'when': 'Before open' if 'pre' in tm else 'After close' if 'after' in tm else 'Not stated',
                         'eps_forecast': r.get('epsForecast') or '', 'eps_last_year': r.get('lastYearEPS') or '', 'quarter': r.get('fiscalQuarterEnding') or '',
                         'market_cap_bn': round(mc / 1e9, 1) if mc else None, 'covered': t in ratings, 'lrc_rating': ratings.get(t, {}).get('rating')})
    if not ok:
        # fallback: the LRC Stock Scanner's own next-results dates (Yahoo), refreshed twice a day, for every US stock above $2bn
        end = (today + dt.timedelta(days=days)).isoformat()
        scan = (load(P('docs', 'data', 'scan', 'stocks.json'), {}) or {}).get('rows') or []
        seen = set()
        for x in scan:
            ne, t = x.get('ne'), x.get('t')
            if x.get('m') != 'US' or not ne or not (today.isoformat() <= ne <= end): continue
            if (x.get('mcap') or 0) < MIN_CAP and t not in ratings: continue
            seen.add(t)
            rows.append({'date': ne, 'ticker': t, 'name': x.get('n', ''), 'when': 'Not stated', 'eps_forecast': '', 'eps_last_year': '', 'quarter': '',
                         'market_cap_bn': round(x['mcap'] / 1e9, 1) if x.get('mcap') else None, 'covered': t in ratings, 'lrc_rating': ratings.get(t, {}).get('rating')})
        snap = {x['ticker']: x for x in load(P('agents', 'work', 'snapshot.json'), [])}
        for t, r in ratings.items():
            ne = snap.get(t, {}).get('next_earnings')
            if t not in seen and ne and today.isoformat() <= ne <= end:
                rows.append({'date': ne, 'ticker': t, 'name': r['name'], 'when': 'Not stated', 'eps_forecast': '', 'eps_last_year': '', 'quarter': '', 'market_cap_bn': None, 'covered': True, 'lrc_rating': r['rating']})
        src = 'LRC Stock Scanner results dates (Nasdaq calendar unavailable today; US companies above $2bn market value)'
    else:
        src = 'Nasdaq earnings calendar (US-listed companies above $2bn market value, plus every company LRC covers)'
    rows.sort(key=lambda x: (x['date'], not x['covered'], -(x['market_cap_bn'] or 0)))
    out = {'generated': now_sast().isoformat(timespec='minutes'), 'market': 'New York (NYSE & Nasdaq)', 'source': src, 'items': rows}
    print('earnings_us:', len(rows), 'rows; changed =', save_if_changed(P('docs', 'data', 'earnings_us.json'), out))

if __name__ == '__main__':
    live = reachable()
    main(live=live)
    try:
        if live: past_results()
    except Exception as e:
        print('past results failed:', e)
