#!/usr/bin/env python3
"""Company-in-context facts for the one-page summary's thesis (added to docs/data/scan/t/<TICKER>.json as "context").

  size      rank by market value in its sector and in its market (JSE or New York)
  peers     the 5 closest competitors for the Stock Analyzer's side-by-side comparison (30 Nov 2026):
            1 LRC competitor list (agents/config/peers.json) · 2 same industry · 3 related industry
            (same family, e.g. any "Banks - …", or JSE retail / mining groups) · 4 same sector;
            ties broken by closest market value. Same company's other share class never counts.
  rivals    the first 3 peers (used on the summary, snapshot and company pages)
  sector    the sector's LRC score and rating, share of its companies above the 50-day average, sector ETF 1-month move

The scanner calls enrich() on every run. Run on its own to add the context to today's files without a new scan:
  python agents/tools/peers.py
"""
import json, math, os, re

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
SCAN = os.path.join(ROOT, 'docs', 'data', 'scan')
N_PEERS = 5

# industries that compete even though their labels differ (feed labels are noisy, especially on the JSE)
FAMILIES = [
    {'Grocery Stores', 'Discount Stores', 'Department Stores', 'Food Distribution', 'Pharmaceutical Retailers'},
    {'Apparel Retail', 'Department Stores', 'Specialty Retail', 'Home Improvement Retail', 'Footwear & Accessories', 'Luxury Goods'},
    {'Gold', 'Other Precious Metals & Mining', 'Silver'},
    {'Other Industrial Metals & Mining', 'Copper', 'Steel', 'Aluminum', 'Coking Coal', 'Thermal Coal', 'Uranium'},
    {'Insurance - Life', 'Insurance - Diversified', 'Insurance - Property & Casualty', 'Insurance - Reinsurance', 'Insurance - Specialty'},
    {'Asset Management', 'Capital Markets', 'Financial Data & Stock Exchanges'},
    {'Telecom Services', 'Communication Equipment'},
    {'Internet Content & Information', 'Internet Retail', 'Electronic Gaming & Multimedia'},
    {'Semiconductors', 'Semiconductor Equipment & Materials'},
    {'Packaged Foods', 'Farm Products', 'Confectioners', 'Food Distribution'},
    {'Beverages - Non-Alcoholic', 'Beverages - Brewers', 'Beverages - Wineries & Distilleries'},
]


def family(ind):
    """Industry family key: 'Banks - Regional' -> 'Banks'; plus the hand groups above."""
    if not ind:
        return set()
    out = {ind.split(' - ')[0].strip()}
    for i, g in enumerate(FAMILIES):
        if ind in g:
            out.add(f'g{i}')
    return out


def _base_name(n):
    n = re.sub(r'\b(inc|corp|corporation|ltd|limited|plc|holdings?|group|co|company|class [a-z])\b\.?', '', (n or '').lower())
    return re.sub(r'[^a-z0-9]+', ' ', n).strip()


def load_curated():
    try:
        return json.load(open(os.path.join(ROOT, 'agents', 'config', 'peers.json')))
    except Exception:
        return {}


def pick_peers(r, rows_mkt, curated, by_t):
    """Up to N_PEERS competitors for scanner row r: [{'t','n','why'}]."""
    me, base, fam = r['t'], _base_name(r.get('n')), family(r.get('ind'))
    size = math.log(r['mcap']) if r.get('mcap') else None
    chosen, seen = [], {me}

    def add(x, why):
        if len(chosen) >= N_PEERS or x['t'] in seen or _base_name(x.get('n')) == base:
            return
        seen.add(x['t'])
        chosen.append({'t': x['t'], 'n': x.get('n'), 'why': why})

    mk = 'JSE' if r['m'] == 'JSE' else 'US'
    for code in (curated.get(mk) or {}).get(me.replace('.JO', ''), []):
        x = by_t.get(code + '.JO') if mk == 'JSE' and not code.endswith('.JO') else by_t.get(code)
        if x is None and mk == 'JSE':
            x = by_t.get(code)                      # allow a New York rival for a JSE company
        if x is not None:
            add(x, 'LRC competitor list')
    dist = lambda x: abs(math.log(x['mcap']) - size) if size and x.get('mcap') else 99
    tiers = [
        ('Same industry', lambda x: r.get('ind') and x.get('ind') == r.get('ind')),
        ('Related industry', lambda x: fam & family(x.get('ind'))),
        ('Same sector', lambda x: x.get('sec') == r.get('sec')),
    ]
    for why, test in tiers:
        for x in sorted((x for x in rows_mkt if x['t'] not in seen and test(x)), key=dist):
            add(x, why)
    return chosen


def context_for(rows, sectors):
    """rows: scanner rows (t, n, m, sec, mcap); sectors: sectors.json rows. Returns {ticker: context}."""
    out = {}
    secmap = {(s['m'], s['sec']): s for s in sectors}
    by_mkt, by_sec = {}, {}
    for r in rows:
        if not r.get('mcap'):
            continue
        by_mkt.setdefault(r['m'], []).append(r)
        by_sec.setdefault((r['m'], r['sec']), []).append(r)
    for lst in list(by_mkt.values()) + list(by_sec.values()):
        lst.sort(key=lambda r: -r['mcap'])
    curated, by_t = load_curated(), {r['t']: r for r in rows}
    for r in rows:
        m, sec = r['m'], r['sec']
        mk, sc = by_mkt.get(m, []), by_sec.get((m, sec), [])
        rank = lambda lst: next((i + 1 for i, x in enumerate(lst) if x['t'] == r['t']), None)
        s = secmap.get((m, sec)) or {}
        peers = pick_peers(r, mk, curated, by_t)
        out[r['t']] = {
            'mkt_rank': rank(mk), 'mkt_n': len(mk), 'sec_rank': rank(sc), 'sec_n': len(sc),
            'peers': peers,
            'rivals': [{'t': x['t'], 'n': x['n']} for x in peers][:3] or [{'t': x['t'], 'n': x['n']} for x in sc if x['t'] != r['t']][:3],
            'sector': {k: s.get(k) for k in ('score', 'v', 'n', 'above50', 'bull', 'bear', 'etf', 'etf_name', 'etf_p1m', 'top', 'bottom')} if s else None,
        }
    return out


def enrich(details, rows, sectors):
    ctx = context_for(rows, sectors)
    for t, d in details.items():
        if t in ctx:
            d['context'] = ctx[t]


if __name__ == '__main__':
    S = json.load(open(os.path.join(SCAN, 'stocks.json')))
    SE = json.load(open(os.path.join(SCAN, 'sectors.json')))
    ctx = context_for(S['rows'], SE['rows'])
    n = 0
    for t, c in ctx.items():
        fn = os.path.join(SCAN, 't', t.replace('^', '_') + '.json')
        if not os.path.exists(fn):
            continue
        d = json.load(open(fn))
        d['context'] = c
        json.dump(d, open(fn, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
        n += 1
    print(f'context added to {n} company files')
