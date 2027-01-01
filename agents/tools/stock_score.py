#!/usr/bin/env python3
"""LRC Stock Scorecard: every scanned stock scored on 21 readings, each -2..+2 against its own sector.

Reads docs/data/scan/stocks.json (the scanner's readings, already scored per sector) and writes
docs/data/scan/stock_scorecard.json for the Workplace (Top picks -> JSE / US screen) and the public Top Picks page.
Scores only: no entries, stops, targets or setups. Research and education, not financial advice.

Week-on-week change: daily scores are kept in agents/work/stock_score_hist.json; "dw" = change vs the run about 7 days ago.
    python agents/tools/stock_score.py                 # normal run (after the scanner)
    python agents/tools/stock_score.py --seed OLD.json # one-off: use an older stocks.json as last week's snapshot
"""
import os, sys, json, argparse, datetime as dt

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
SRC = os.path.join(ROOT, 'docs', 'data', 'scan', 'stocks.json')
OUT = os.path.join(ROOT, 'docs', 'data', 'scan', 'stock_scorecard.json')
HIST = os.path.join(ROOT, 'agents', 'work', 'stock_score_hist.json')

# group, reading key in the scanner, column label, what the score means
COLS = [
    ('tech', 'trend', 'Trend', 'LRC chart trend (price vs its 50- and 200-day averages)'),
    ('tech', 'momentum', 'Momentum', '3- to 6-month price momentum vs the sector'),
    ('tech', 'stretch', 'Over-ext.', 'How far price is stretched from its average; stretched = -1, washed out = +1'),
    ('tech', 'volume', 'Volume', 'Trading volume vs its 20-day average on up / down days'),
    ('sent', 'rec_mean', 'Analyst rating', "Analysts' average rating (strong buy to sell)"),
    ('sent', 'tgt_up', 'Target upside', "Upside to the analysts' median price target"),
    ('sent', 'inst', 'Inst. owner', 'Share of the company held by institutions'),
    ('sent', 'short_float', 'Short interest', 'Share of the free float sold short (high = bearish)'),
    ('val', 'tpe', 'TTM P/E', 'Price / last 12 months earnings vs the sector (cheaper = higher score)'),
    ('val', 'fpe', 'Forward P/E', "Price / next 12 months' expected earnings vs the sector"),
    ('val', 'ps', 'P/S', 'Market value / revenue vs the sector'),
    ('val', 'pfcf', 'P/FCF', 'Market value / free cash flow vs the sector'),
    ('val', 'ev_ebitda', 'EV / EBITDA', 'Enterprise value / EBITDA vs the sector'),
    ('grow', 'rev_growth', 'Rev. growth', 'Latest revenue growth vs the sector'),
    ('grow', 'eps_growth', 'EPS growth', 'Latest earnings-per-share growth vs the sector'),
    ('grow', 'eps_cagr3', '3-yr EPS', 'Average yearly EPS growth over 3 years'),
    ('qual', 'roe', 'ROE', 'Return on equity vs the sector'),
    ('qual', 'profit_margin', 'Profit margin', 'Net margin vs the sector'),
    ('qual', 'de', 'Debt / equity', 'Debt / equity vs the sector (less debt = higher score)'),
    ('qual', 'current_ratio', 'Current ratio', 'Current assets / current liabilities'),
    ('inc', 'div_yield', 'Div. yield', 'Dividend yield vs the sector'),
]
GROUPS = [('tech', 'Technical'), ('sent', 'Sentiment'), ('val', 'Valuation'), ('grow', 'Growth'), ('qual', 'Quality'), ('inc', 'Income')]
BUSINESS = {'val', 'grow', 'qual', 'inc'}   # the company; the rest ('tech', 'sent') is how the market treats the share
LIQUID = {'US': 500, 'JSE': 100}           # optional filter: the most traded names per market
SP500_URL = 'https://raw.githubusercontent.com/datasets/s-and-p-500-companies/main/data/constituents.csv'
SP500_CACHE = os.path.join(ROOT, 'agents', 'work', 'sp500.json')
JSE_TOP = 100                               # "JSE Top 100" = the 100 largest JSE shares by market value


def sp500():
    """S&P 500 members (GitHub datasets list, refreshed from the S&P / Wikipedia list). Falls back to the last saved copy."""
    import csv, io, urllib.request
    try:
        raw = urllib.request.urlopen(urllib.request.Request(SP500_URL, headers={'User-Agent': 'LRC'}), timeout=30).read().decode('utf-8')
        syms = sorted({r['Symbol'].strip().replace('.', '-') for r in csv.DictReader(io.StringIO(raw)) if r.get('Symbol')})
        if len(syms) >= 480:
            json.dump({'updated': str(dt.date.today()), 'symbols': syms}, open(SP500_CACHE, 'w'))
            return set(syms)
    except Exception as e:
        print('S&P 500 list not fetched, using the saved copy:', str(e)[:80])
    try: return set(json.load(open(SP500_CACHE))['symbols'])
    except Exception: return set()


def bias(s):
    return 'Very Bullish' if s >= 12 else 'Bullish' if s >= 6 else 'Very Bearish' if s <= -12 else 'Bearish' if s <= -6 else 'Neutral'


def rnd(v):
    if v is None or isinstance(v, str): return v
    a = abs(v)
    return round(v, 4 if a < 1 else 2 if a < 100 else 0)


def score_rows(rows):
    out = {}
    for r in rows:
        rd = r.get('rd') or {}
        cells, raw = [], []
        for g, k, _, _ in COLS:
            v = rd.get(k)
            ok = isinstance(v, list) and len(v) >= 3 and v[0] is not None and v[2] is not None
            cells.append(int(v[2]) if ok else None); raw.append(rnd(v[0]) if ok else None)
        s = sum(c for c in cells if c is not None)
        bus = sum(c for c, col in zip(cells, COLS) if c is not None and col[0] in BUSINESS)
        out[r['t']] = dict(r=r, cells=cells, raw=raw, score=s, bus=bus, mkt=s - bus, n=sum(c is not None for c in cells))
    return out


def main():
    ap = argparse.ArgumentParser(); ap.add_argument('--seed'); a = ap.parse_args()
    src = json.load(open(SRC))
    now = score_rows(src.get('rows') or [])
    # daily score history (kept in a side file the page never loads) -> change vs about a week ago
    hist = json.load(open(HIST)) if os.path.exists(HIST) else {}
    if a.seed:
        old = json.load(open(a.seed))
        hist[str(old.get('generated') or '')[:10]] = {t: v['score'] for t, v in score_rows(old.get('rows') or []).items()}
    today = str(src.get('generated') or dt.date.today())[:10]
    hist[today] = {t: v['score'] for t, v in now.items()}
    hist = {d: hist[d] for d in sorted(hist)[-12:]}
    cut = str(dt.date.fromisoformat(today) - dt.timedelta(days=6))
    older = [d for d in sorted(hist) if d <= cut] or [d for d in sorted(hist) if d < today]
    base_date = older[-1] if older else None
    week_for_delta = {'date': base_date, 'scores': hist.get(base_date) or {}}
    prev = json.load(open(OUT)) if os.path.exists(OUT) else {}
    liquid = set()
    for m, n in LIQUID.items():
        ms = sorted((v['r'] for v in now.values() if v['r'].get('m') == m), key=lambda r: -(r.get('vt') or 0))
        liquid |= {r['t'] for r in ms[:n]}
    spx = sp500()
    js = sorted((v['r'] for v in now.values() if v['r'].get('m') == 'JSE'), key=lambda r: -(r.get('mcap') or 0))
    jtop = {r['t'] for r in js[:JSE_TOP]}
    rows = []
    for t, v in now.items():
        r = v['r']; ws = (week_for_delta.get('scores') or {}).get(t)
        rows.append({'t': t, 'n': r.get('n'), 'm': r.get('m'), 'sec': r.get('sec') or '', 'cur': r.get('cur'), 'px': r.get('px'), 'chg': rnd(r.get('chg')),
                     'score': v['score'], 'bias': bias(v['score']), 'bus': v['bus'], 'mkt': v['mkt'], 'dw': None if ws is None else v['score'] - ws,
                     'liq': t in liquid, 'ix': 'sp500' if t in spx else 'jse100' if t in jtop else '', 'c': v['cells'], 'x': v['raw'], 'k': v['n']})
    rows.sort(key=lambda x: (-x['score'], x['t']))
    # sector averages (every stock) for the sector view
    secs = {}
    for x in rows:
        if not x['sec']: continue
        s = secs.setdefault((x['m'], x['sec']), {'m': x['m'], 'sec': x['sec'], 'n': 0, 'score': 0, 'bus': 0, 'mkt': 0, 'c': [0] * len(COLS), 'cn': [0] * len(COLS)})
        s['n'] += 1; s['score'] += x['score']; s['bus'] += x['bus']; s['mkt'] += x['mkt']
        for i, c in enumerate(x['c']):
            if c is not None: s['c'][i] += c; s['cn'][i] += 1
    sectors = []
    for s in secs.values():
        sectors.append({'m': s['m'], 'sec': s['sec'], 'n': s['n'], 'score': round(s['score'] / s['n'], 1), 'bus': round(s['bus'] / s['n'], 1), 'mkt': round(s['mkt'] / s['n'], 1),
                        'c': [round(c / n, 1) if n else None for c, n in zip(s['c'], s['cn'])]})
    sectors.sort(key=lambda s: -s['score'])
    out = {'generated': src.get('generated'), 'scan': src.get('generated'), 'weekOf': week_for_delta.get('date'),
           'cols': [[k, lab, g, note] for g, k, lab, note in COLS], 'groups': GROUPS, 'business': sorted(BUSINESS),
           'bias': '12+ Very Bullish · 6 to 11 Bullish · -5 to 5 Neutral · -6 to -11 Bearish · -12 or less Very Bearish',
           'liquid': LIQUID, 'index': {'sp500': len(spx), 'jse100': len(jtop)}, 'rows': rows, 'sectors': sectors}
    old = json.dumps({k: v for k, v in prev.items() if k not in ('generated', 'scan')}, sort_keys=True)
    if old == json.dumps({k: v for k, v in out.items() if k not in ('generated', 'scan')}, sort_keys=True):
        print('unchanged: stock_scorecard.json'); return
    os.makedirs(os.path.dirname(HIST), exist_ok=True)
    json.dump(hist, open(HIST, 'w'), separators=(',', ':'))
    json.dump(out, open(OUT, 'w'), separators=(',', ':'), ensure_ascii=False)
    n_liq = sum(r['liq'] for r in rows)
    print(f'stock_scorecard.json: {len(rows)} stocks ({n_liq} liquid), {len(sectors)} sectors, week of {out["weekOf"]}')


if __name__ == '__main__':
    main()
