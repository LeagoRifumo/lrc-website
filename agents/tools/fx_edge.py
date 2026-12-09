"""LRC Forex Scorecard + COT tracker (stdlib only, runs in GitHub Actions).

Scores every currency pair (both currencies in our 8 economies), the dollar index, gold and silver
column by column, -2..+2 each, and adds them up:

  Trend         LRC scan trend points (-2..+2) from docs/data/scan/macro_assets.json
  Seasonality   last 10 years, same calendar window (next ~21 trading days): +1 if >=70% of years rose
                and the average was up, -1 if <=30% rose and the average was down
  COT           CFTC Commitments of Traders, non-commercial (speculators) per currency:
                +1 net long / -1 net short, +1 / -1 if the net position grew / shrank last week.
                Pair = base - quote, capped at +-2
  Macro columns GDP, manufacturing PMI, services PMI, retail sales, consumer confidence, CPI, PPI,
                PCE / core inflation, interest rates, payrolls / employment, unemployment, jobless
                claims, ADP, JOLTS. Each currency: actual vs forecast from docs/data/macro_global.json
                (+1 above / -1 below forecast; in line = 0). Strong growth and hot
                inflation (more hikes) are bullish for the currency; higher unemployment / claims bearish.
                Pair = base - quote, capped at +-2. Gold and silver use the USD reading inverted.
  Interest rates central-bank stance (hiking / hawkish hold / hold / cutting) plus the rate gap.

Bias from the total: 7+ Very Bullish, 4..6 Bullish, -3..3 Neutral, -6..-4 Bearish, -7 or less Very Bearish.
Crowd sentiment is left out: there is no free, reliable retail-positioning feed.

Writes docs/data/scan/fx_edge.json and docs/data/cot.json.
"""
import json, os, sys, time, datetime as dt, urllib.request, urllib.parse, statistics

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
sys.path.insert(0, os.path.dirname(__file__))
D = lambda *p: os.path.join(ROOT, 'docs', 'data', *p)
CCY = {'US': 'USD', 'JP': 'JPY', 'ZA': 'ZAR', 'CA': 'CAD', 'AU': 'AUD', 'CH': 'CHF', 'GB': 'GBP', 'EU': 'EUR'}
UA = 'Mozilla/5.0 (LRC research; +https://www.leagorifumocapital.co.za)'

# ---------------------------------------------------------------- COT (CFTC legacy, futures only)
# cftc_contract_market_code -> (key, label, group, currency the long side represents)
COT_MKTS = [
    ('098662', 'DXY', 'US dollar index', 'Currencies', 'USD'),
    ('099741', 'EUR', 'Euro', 'Currencies', 'EUR'),
    ('096742', 'GBP', 'British pound', 'Currencies', 'GBP'),
    ('097741', 'JPY', 'Japanese yen', 'Currencies', 'JPY'),
    ('092741', 'CHF', 'Swiss franc', 'Currencies', 'CHF'),
    ('090741', 'CAD', 'Canadian dollar', 'Currencies', 'CAD'),
    ('232741', 'AUD', 'Australian dollar', 'Currencies', 'AUD'),
    ('112741', 'NZD', 'New Zealand dollar', 'Currencies', 'NZD'),
    ('122741', 'ZAR', 'South African rand', 'Currencies', 'ZAR'),
    ('088691', 'GOLD', 'Gold', 'Metals & energy', None),
    ('084691', 'SILVER', 'Silver', 'Metals & energy', None),
    ('076651', 'PLATINUM', 'Platinum', 'Metals & energy', None),
    ('085692', 'COPPER', 'Copper', 'Metals & energy', None),
    ('067651', 'WTI', 'WTI crude oil', 'Metals & energy', None),
    ('13874A', 'SP500', 'S&P 500 (E-mini)', 'US indices', None),
    ('209742', 'NAS100', 'Nasdaq-100 (E-mini)', 'US indices', None),
    ('124603', 'DOW', 'Dow Jones (E-mini $5)', 'US indices', None),
    ('239742', 'RUSSELL', 'Russell 2000 (E-mini)', 'US indices', None),
    ('042601', 'UST2Y', 'US 2-year T-note', 'US Treasuries', None),
    ('043602', 'UST10Y', 'US 10-year T-note', 'US Treasuries', None),
    ('020601', 'UST30Y', 'US 30-year T-bond', 'US Treasuries', None),
]
COT_URL = 'https://publicreporting.cftc.gov/resource/6dca-aqww.json'


def save_if_changed(path, obj, ignore=('generated',)):
    """Write the file only when something other than the timestamps changed (no empty commits)."""
    try:
        old = json.load(open(path))
        strip = lambda o: {k: v for k, v in o.items() if k not in ignore}
        if strip(old) == strip(json.loads(json.dumps(obj))):
            print('  unchanged:', os.path.basename(path)); return False
    except Exception:
        pass
    json.dump(obj, open(path, 'w'), indent=1); return True


def http_json(url, tries=3):
    err = None
    for k in range(tries):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': UA}), timeout=40) as r:
                return json.loads(r.read())
        except Exception as e:
            err = e; time.sleep(2 + 3 * k)
    raise err


def f(x):
    try: return float(x)
    except Exception: return None


def fetch_cot(weeks=60):
    out, miss = [], []
    since = (dt.date.today() - dt.timedelta(weeks=weeks)).isoformat()
    for code, key, label, grp, ccy in COT_MKTS:
        q = {'$where': f"cftc_contract_market_code='{code}' AND report_date_as_yyyy_mm_dd >= '{since}T00:00:00'",
             '$order': 'report_date_as_yyyy_mm_dd ASC', '$limit': '200'}
        try:
            rows = http_json(COT_URL + '?' + urllib.parse.urlencode(q))
        except Exception as e:
            print('  COT fetch failed', key, repr(e)[:120]); miss.append(key); continue
        hist = []
        for r in rows:
            L, S = f(r.get('noncomm_positions_long_all')), f(r.get('noncomm_positions_short_all'))
            cl, cs = f(r.get('comm_positions_long_all')), f(r.get('comm_positions_short_all'))
            oi = f(r.get('open_interest_all'))
            if L is None or S is None: continue
            hist.append({'d': r['report_date_as_yyyy_mm_dd'][:10], 'L': L, 'S': S, 'net': L - S,
                         'cnet': (cl - cs) if cl is not None and cs is not None else None, 'oi': oi})
        if not hist:
            miss.append(key); continue
        last = hist[-1]; prev = hist[-2] if len(hist) > 1 else None
        nets = [h['net'] for h in hist[-52:]]
        lo, hi = min(nets), max(nets)
        idx = round(100 * (last['net'] - lo) / (hi - lo)) if hi > lo else 50
        chg = last['net'] - prev['net'] if prev else None
        out.append({'key': key, 'name': label, 'group': grp, 'ccy': ccy, 'code': code, 'name_cftc': rows[-1].get('market_and_exchange_names'),
                    'date': last['d'], 'long': last['L'], 'short': last['S'], 'net': last['net'], 'chg': chg,
                    'longPct': round(100 * last['L'] / (last['L'] + last['S']), 1) if last['L'] + last['S'] else None,
                    'netOI': round(100 * last['net'] / last['oi'], 1) if last['oi'] else None,
                    'commNet': last['cnet'], 'oi': last['oi'], 'cotIndex': idx,
                    'dLong': (last['L'] - prev['L']) if prev else None, 'dShort': (last['S'] - prev['S']) if prev else None,
                    'dOI': (last['oi'] - prev['oi']) if prev and last['oi'] is not None and prev['oi'] is not None else None,
                    'dLongPct': round(100 * last['L'] / (last['L'] + last['S']) - 100 * prev['L'] / (prev['L'] + prev['S']), 2) if prev and (prev['L'] + prev['S']) and (last['L'] + last['S']) else None,
                    'hist': [{'d': h['d'], 'net': h['net']} for h in hist[-26:]]})
        print(f'  COT {key:9s} {last["d"]} net {last["net"]:+,.0f} chg {chg if chg is not None else 0:+,.0f} index {idx}')
    return out, miss


def cot_ccy_score(cot):
    s = {}
    for r in cot:
        if not r['ccy']: continue
        v = (1 if r['net'] > 0 else -1 if r['net'] < 0 else 0)
        if r['chg']: v += 1 if r['chg'] > 0 else -1
        s[r['ccy']] = v
    return s

# ---------------------------------------------------------------- macro surprises per currency
COLS = [('gdp', 'GDP'), ('mpmi', 'mPMI'), ('spmi', 'sPMI'), ('retail', 'Retail Sales'), ('conf', 'Cnsmr Conf'),
        ('cpi', 'CPI'), ('ppi', 'PPI'), ('pce', 'PCE / Core'), ('nfp', 'NFP / Jobs'), ('unemp', 'Unemploy. Rate'),
        ('claims', 'Claims'), ('adp', 'ADP'), ('jolts', 'JOLTS')]


def classify(h):
    k, n = (h.get('k') or ''), (h.get('name') or '').lower()
    if k == 'gdp' or 'gdp' in n: return 'gdp'
    if k == 'ism_m' or ('manufacturing pmi' in n): return 'mpmi'
    if k == 'ism_s' or 'services pmi' in n or 'whole economy' in n or 'composite pmi' in n: return 'spmi'
    if k == 'retail' or 'retail sales' in n: return 'retail'
    if k == 'conf' or 'consumer confidence' in n or 'consumer sentiment' in n: return 'conf'
    if k in ('pce', 'core', 'coremm') or 'core' in n or 'pce' in n: return 'pce'
    if k in ('cpi', 'cpimm') or 'cpi' in n or n.startswith('inflation'): return 'cpi'
    if k == 'ppi' or 'ppi' in n or 'producer price' in n: return 'ppi'
    if k == 'nfp' or 'payroll' in n and 'adp' not in n or 'employment change' in n: return 'nfp'
    if k == 'unemp' or 'unemployment' in n: return 'unemp'
    if k == 'claims' or 'claims' in n: return 'claims'
    if k == 'adp' or 'adp' in n: return 'adp'
    if k == 'jolts' or 'jolts' in n or 'job openings' in n: return 'jolts'
    return None


def ind_score(h):
    a, fc, p, thr = f(h.get('a')), f(h.get('f')), f(h.get('p')), f(h.get('thr')) or 0
    if a is None or fc is None: return None
    sur = a - fc
    if abs(sur) < max(thr, 1e-9) * 0.999: return 0
    good = 1 if sur > 0 else -1
    if h.get('dir') == 'slack': good = -good           # higher unemployment / claims = bad
    return good


def ccy_macro(G):
    out = {}
    for c, e in G['economies'].items():
        ccy = CCY.get(c)
        if not ccy: continue
        m = {}
        for h in e.get('heat') or []:
            col = classify(h)
            if not col or (col in m and not (col == 'pce' and h.get('k') == 'pce')): continue
            v = ind_score(h)
            if v is not None: m[col] = v
        st = (e.get('stance') or '').lower()
        m['_stance'] = 2 if 'hiking' in st else -2 if 'cutting' in st else 1 if ('hawkish' in st or 'restrictive' in st) else -1 if 'dovish' in st else 0
        m['_rate'] = f(e.get('rateNow'))
        out[ccy] = m
    return out


def clamp(x, lo=-2, hi=2): return max(lo, min(hi, x))


def pair_cell(M, base, quote, col):
    b = (M.get(base) or {}).get(col) if base else 0
    q = (M.get(quote) or {}).get(col) if quote else 0
    if (base and b is None) and (quote and q is None): return None
    return clamp((b or 0) - (q or 0))


def rate_cell(M, base, quote):
    b, q = M.get(base) or {}, M.get(quote) or {}
    v = (b.get('_stance', 0) if base else 0) - (q.get('_stance', 0) if quote else 0)
    v = (1 if v > 0 else -1 if v < 0 else 0)
    rb, rq = (b.get('_rate') if base else None), (q.get('_rate') if quote else None)
    if rb is not None and rq is not None:
        gap = rb - rq
        v += 1 if gap >= 1 else -1 if gap <= -1 else 0
    return clamp(v)

# ---------------------------------------------------------------- seasonality
def seasonality(Y, sym, today, years=10, fwd=21):
    try:
        bars, _ = Y.bars(sym, rng='15y')
    except Exception as e:
        print('  seasonality failed', sym, repr(e)[:100]); return None, None
    by = {b['date']: b['close'] for b in bars}
    dates = sorted(by)
    rets = []
    for y in range(today.year - years, today.year):
        try: start = today.replace(year=y)
        except ValueError: start = today.replace(year=y, day=28)
        i = next((k for k, d in enumerate(dates) if d >= start.isoformat()), None)
        if i is None or i + fwd >= len(dates): continue
        p0, p1 = by[dates[i]], by[dates[i + fwd]]
        if p0: rets.append(p1 / p0 - 1)
    if len(rets) < 6: return None, None
    up = sum(1 for r in rets if r > 0) / len(rets); avg = statistics.mean(rets)
    v = 1 if up >= 0.7 and avg > 0 else -1 if up <= 0.3 and avg < 0 else 0
    return v, {'years': len(rets), 'up': round(up, 2), 'avg': round(avg, 5)}

# ---------------------------------------------------------------- main
def bias(score):
    return 'Very Bullish' if score >= 7 else 'Bullish' if score >= 4 else 'Very Bearish' if score <= -7 else 'Bearish' if score <= -4 else 'Neutral'


def main():
    G = json.load(open(D('macro_global.json')))
    A = json.load(open(D('scan', 'macro_assets.json')))
    M = ccy_macro(G)
    print('macro columns per currency:', {k: len([c for c in v if not c.startswith('_')]) for k, v in M.items()})

    OFF = os.environ.get('FX_OFFLINE')
    cot, miss = ([], []) if OFF else fetch_cot()
    if cot:
        save_if_changed(D('cot.json'), {'generated': dt.datetime.now(dt.timezone.utc).isoformat(timespec='seconds'), 'source': 'CFTC Commitments of Traders, legacy futures-only report (publicreporting.cftc.gov). Non-commercial = large speculators; commercial = hedgers. Positions as of Tuesday, published Friday.',
                   'rows': cot, 'missing': miss})
    else:
        try: cot = json.load(open(D('cot.json')))['rows']; print('  COT: using last saved file')
        except Exception: cot = []
    C = cot_ccy_score(cot)

    try:
        from yahoo import Yahoo
        Y = None if OFF else Yahoo()
    except Exception:
        Y = None
    today = dt.date.today()
    ok = set(CCY.values())
    rows = []
    for r in A['rows']:
        code = r['code']
        if r['cls'] == 'fx':
            if code == 'DXY': base, quote, label = 'USD', None, 'US-DOLLAR'
            else:
                parts = code.split('/')
                if len(parts) != 2 or not set(parts) <= ok: continue
                base, quote, label = parts[0], parts[1], code
            inv = False
        elif code in ('XAU/USD', 'XAG/USD'):
            base, quote, label, inv = None, 'USD', code, True
        else:
            continue
        cells = {'trend': clamp(int((r.get('tp') or {}).get('trend') or 0))}
        sv, sinfo = seasonality(Y, r['sym'], today) if Y else (None, None)
        cells['season'] = sv
        if C:
            cb = C.get(base, 0) if base else 0
            cq = C.get(quote, 0) if quote else 0
            cells['cot'] = clamp(cb - cq) if (base in C or quote in C) else None
        else:
            cells['cot'] = None
        for col, _ in COLS:
            cells[col] = pair_cell(M, base, quote, col)
        cells['rates'] = rate_cell(M, base, quote)
        score = sum(v for v in cells.values() if v is not None)
        rows.append({'code': code, 'label': label, 'n': r.get('n'), 'sym': r['sym'], 'g': r.get('g'), 'kind': 'fx' if r['cls'] == 'fx' else 'metal',
                     'px': r.get('px'), 'chg': r.get('chg'), 'cells': cells, 'score': score, 'bias': bias(score), 'season': sinfo})

    # 1-day change vs the last file from an earlier day
    prev = {}
    try:
        old = json.load(open(D('scan', 'fx_edge.json')))
        if old.get('date') != today.isoformat():
            prev = {x['code']: x['score'] for x in old.get('rows', [])}
        else:
            prev = old.get('prevScores') or {}
    except Exception:
        pass
    for x in rows:
        x['d1'] = (x['score'] - prev[x['code']]) if x['code'] in prev else None
    rows.sort(key=lambda x: (-x['score'], x['label']))
    out = {'generated': dt.datetime.now(dt.timezone.utc).isoformat(timespec='seconds'), 'date': today.isoformat(),
           'agent': 'LRC Forex Scorecard', 'asOf': {'macro': G.get('generated'), 'scan': A.get('generated'), 'cot': cot[0]['date'] if cot else None},
           'cols': [['trend', 'Trend'], ['season', 'Seasonality'], ['cot', 'COT']] + [list(c) for c in COLS[:7]] + [['rates', 'Interest Rates']] + [list(c) for c in COLS[7:]],
           'method': __doc__.strip(), 'prevScores': prev, 'rows': rows}
    save_if_changed(D('scan', 'fx_edge.json'), out, ignore=('generated', 'asOf'))
    print(f'fx_edge: {len(rows)} instruments, COT {len(cot)} markets')
    for x in rows[:5] + rows[-3:]: print(f"  {x['label']:10s} {x['score']:+3d} {x['bias']}")


if __name__ == '__main__':
    main()
