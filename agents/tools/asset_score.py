#!/usr/bin/env python3
"""LRC ETF & Commodities Scorecards: same heatmap as the Stock and Forex Scorecards.

Reads docs/data/scan/etfs.json (LRC Scanner) and docs/data/scan/macro_assets.json (Forex & Commodities scan) and writes
docs/data/scan/asset_scorecard.json with one board per asset class. Each instrument gets up to 11 readings, each -2..+2:
  Technical   trend, momentum, over-extension (RSI), volume                    (from the scanner's technical readings)
  Performance relative strength vs the market (ETFs), 1 week, 1 month, 3 months, 6 months, 1 year / year to date
              (each scored by rank against the rest of the board: top fifth +2 ... bottom fifth -2)
              and where price sits in its 52-week range.
Scores only: no entries, stops, targets or setups. Research and education, not financial advice.
"""
import os, json, datetime as dt

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
SCAN = os.path.join(ROOT, 'docs', 'data', 'scan')
OUT = os.path.join(SCAN, 'asset_scorecard.json')
HIST = os.path.join(ROOT, 'agents', 'work', 'asset_score_hist.json')

COLS = [
    ('tech', 'trend', 'Trend', 'LRC chart trend (price vs its 50- and 200-day averages)'),
    ('tech', 'momentum', 'Momentum', 'Price momentum (LRC technical reading)'),
    ('tech', 'stretch', 'Over-ext.', 'RSI: above 70 = stretched (-1), below 30 = washed out (+1)'),
    ('tech', 'volume', 'Volume', 'Volume on up days vs down days'),
    ('perf', 'rs', 'vs market', "6-month return minus the market's (SPY for New York, JSE All Share for the JSE)"),
    ('perf', 'p1w', '1 week', '1-week return, ranked against the board'),
    ('perf', 'p1m', '1 month', '1-month return, ranked against the board'),
    ('perf', 'p3m', '3 months', '3-month return, ranked against the board'),
    ('perf', 'p6m', '6 months', '6-month return, ranked against the board'),
    ('perf', 'p1y', '1 year', '1-year return (year to date where a year is not available), ranked against the board'),
    ('perf', 'range', '52-wk range', 'Where price sits between its 52-week low (0%) and high (100%)'),
]
GROUPS = [('tech', 'Technical'), ('perf', 'Performance')]


def bias(s):
    return 'Very Bullish' if s >= 10 else 'Bullish' if s >= 5 else 'Very Bearish' if s <= -10 else 'Bearish' if s <= -5 else 'Neutral'


def clip(v):
    return None if v is None else max(-2, min(2, int(v)))


def rank_scores(rows, key):
    vals = sorted(r[key] for r in rows if isinstance(r.get(key), (int, float)))
    n = len(vals)
    def sc(v):
        if v is None or n < 5: return None
        below = sum(1 for x in vals if x < v); p = below / (n - 1) if n > 1 else .5
        return 2 if p >= .8 else 1 if p >= .6 else 0 if p >= .4 else -1 if p >= .2 else -2
    return sc


def board(rows, name_key, code_key, group_key, market_key=None):
    for r in rows:
        r['_p1y'] = r.get('p1y') if r.get('p1y') is not None else r.get('ytd')
    rk = {k: rank_scores(rows, k) for k in ('p1w', 'p1m', 'p3m', 'p6m')}
    rk['p1y'] = rank_scores([{'v': r['_p1y']} for r in rows], 'v')
    out = []
    for r in rows:
        tp = r.get('tp') or {}
        rsi = r.get('rsi'); hi, lo, px = r.get('hi52'), r.get('lo52'), r.get('px')
        rng = (px - lo) / (hi - lo) if None not in (hi, lo, px) and hi > lo else None
        rs = r.get('rs')
        cells = [clip(tp.get('trend')), clip(tp.get('momentum')),
                 None if rsi is None else -1 if rsi > 70 else 1 if rsi < 30 else 0, clip(tp.get('volume')),
                 None if rs is None else 2 if rs > .10 else 1 if rs > .03 else 0 if rs > -.03 else -1 if rs > -.10 else -2,
                 rk['p1w'](r.get('p1w')), rk['p1m'](r.get('p1m')), rk['p3m'](r.get('p3m')), rk['p6m'](r.get('p6m')), rk['p1y'](r['_p1y']),
                 None if rng is None else 2 if rng >= .85 else 1 if rng >= .65 else 0 if rng >= .35 else -1 if rng >= .15 else -2]
        raw = [tp.get('trend'), tp.get('momentum'), rsi, tp.get('volume'), rs, r.get('p1w'), r.get('p1m'), r.get('p3m'), r.get('p6m'), r['_p1y'], rng]
        s = sum(c for c in cells if c is not None)
        out.append({'t': r.get(code_key), 'n': r.get(name_key), 'm': r.get(market_key) if market_key else '', 'g': r.get(group_key) or '',
                    'px': r.get('px'), 'cur': r.get('cur') or r.get('unit') or '', 'chg': r.get('chg'), 'score': s, 'bias': bias(s),
                    'tech': sum(c for c in cells[:4] if c is not None), 'perf': sum(c for c in cells[4:] if c is not None),
                    'c': cells, 'x': [None if v is None else round(v, 4) if isinstance(v, float) else v for v in raw], 'k': sum(c is not None for c in cells)})
    out.sort(key=lambda x: (-x['score'], str(x['t'])))
    return out


def main():
    def load(p, d=None):
        try: return json.load(open(p))
        except Exception: return d
    etf = load(os.path.join(SCAN, 'etfs.json'), {}) or {}
    ma = load(os.path.join(SCAN, 'macro_assets.json'), {}) or {}
    boards = {
        'etf': {'title': 'ETFs', 'generated': etf.get('generated'), 'markets': True,
                'rows': board(etf.get('rows') or [], 'n', 't', 'g', 'm')},
        'cm': {'title': 'Commodities', 'generated': ma.get('generated'), 'markets': False,
               'rows': board([r for r in ma.get('rows') or [] if r.get('cls') == 'cm'], 'n', 'code', 'g')},
    }
    # week-on-week change, from a small daily history kept outside docs/
    hist = load(HIST, {}) or {}
    today = str(dt.date.today())
    hist[today] = {b: {r['t']: r['score'] for r in v['rows']} for b, v in boards.items()}
    hist = {d: hist[d] for d in sorted(hist)[-12:]}
    cut = str(dt.date.today() - dt.timedelta(days=6))
    older = [d for d in sorted(hist) if d <= cut] or [d for d in sorted(hist) if d < today]
    base = older[-1] if older else None
    for b, v in boards.items():
        prev = (hist.get(base) or {}).get(b) or {}
        for r in v['rows']:
            r['dw'] = None if r['t'] not in prev else r['score'] - prev[r['t']]
        v['weekOf'] = base
    out = {'generated': max(str(v.get('generated') or '') for v in boards.values()), 'cols': [[k, l, g, n] for g, k, l, n in COLS], 'groups': GROUPS,
           'bias': '10+ Very Bullish · 5 to 9 Bullish · -4 to 4 Neutral · -5 to -9 Bearish · -10 or less Very Bearish', 'boards': boards}
    json.dump(hist, open(HIST, 'w'), separators=(',', ':'))
    json.dump(out, open(OUT, 'w'), separators=(',', ':'), ensure_ascii=False)
    print('asset_scorecard.json:', ', '.join(f"{k} {len(v['rows'])}" for k, v in boards.items()))


if __name__ == '__main__':
    main()
