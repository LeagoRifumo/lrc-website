#!/usr/bin/env python3
"""LRC ETF & Commodities Scorecards: same heatmap as the Stock and Forex Scorecards.

Writes docs/data/scan/asset_scorecard.json with one board per asset class. Every reading is -2..+2.

ETFs (21 readings)
  Technical    trend, momentum, over-extension (RSI), volume                          <- LRC Scanner (etfs.json)
  Performance  vs the market (6 months), 1 / 3 / 6 / 12-month returns ranked against the other ETFs, 52-week range
  Fundamentals valuation (forward P/E), revenue growth, quality (ROE), analyst target upside, dividend yield:
               the median of the companies the ETF holds (its sector, industry or index in the LRC Stock Scanner),
               compared with the median for its whole market, then ranked against the other ETFs
  Macro        economy, interest rates, inflation, currency, commodity link, COT positioning
               <- macro_global.json (same readings as the Forex Scorecard), fx_edge.json, cot.json, this file's commodity board
Commodities (16 readings): Technical, Performance, Macro (rates, inflation, US dollar, COT).
Scores only: no entries, stops, targets or setups. Research and education, not financial advice.
"""
import os, sys, json, statistics, datetime as dt

sys.path.insert(0, os.path.dirname(__file__))
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
DATA = os.path.join(ROOT, 'docs', 'data')
SCAN = os.path.join(DATA, 'scan')
OUT = os.path.join(SCAN, 'asset_scorecard.json')
HIST = os.path.join(ROOT, 'agents', 'work', 'asset_score_hist.json')

TECH = [('tech', 'trend', 'Trend', 'LRC chart trend (price vs its 50- and 200-day averages)'),
        ('tech', 'momentum', 'Momentum', 'Price momentum (LRC technical reading)'),
        ('tech', 'stretch', 'Over-ext.', 'RSI: above 70 = stretched (-1), below 30 = washed out (+1)'),
        ('tech', 'volume', 'Volume', 'Volume on up days vs down days')]
PERF = [('perf', 'rs', 'vs market', "6-month return minus the market's (SPY for New York, JSE All Share for the JSE)"),
        ('perf', 'p1m', '1 month', '1-month return, ranked against the board'),
        ('perf', 'p3m', '3 months', '3-month return, ranked against the board'),
        ('perf', 'p6m', '6 months', '6-month return, ranked against the board'),
        ('perf', 'p1y', '1 year', '1-year return (year to date where a year is not available), ranked against the board'),
        ('perf', 'range', '52-wk range', 'Where price sits between its 52-week low (0%) and high (100%)')]
FUND = [('fund', 'f_val', 'Valuation', 'Median forward P/E of the holdings vs the market median (cheaper = higher score)'),
        ('fund', 'f_grow', 'Rev. growth', 'Median revenue growth of the holdings vs the market'),
        ('fund', 'f_qual', 'ROE', 'Median return on equity of the holdings vs the market'),
        ('fund', 'f_ana', 'Analyst upside', "Median upside to analysts' targets for the holdings vs the market"),
        ('fund', 'f_div', 'Div. yield', 'Median dividend yield of the holdings vs the market')]
MACRO_E = [('macro', 'm_econ', 'Eco- nomy', 'Latest growth data (GDP, PMIs, retail, confidence, jobs) vs forecast for the economy the ETF invests in'),
           ('macro', 'm_rates', 'Rates', 'Central bank direction: hiking = negative, cutting = positive'),
           ('macro', 'm_infl', 'Inflation', 'Hot inflation: negative for shares and bonds, positive for gold, commodities and miners'),
           ('macro', 'm_fx', 'Curr- ency', 'Rand (JSE ETFs) or US dollar (New York ETFs) move that helps or hurts this ETF, from the Forex Scorecard'),
           ('macro', 'm_cm', 'Commo- dity', 'Commodities Scorecard score of the commodity behind it (oil for airlines counts against)'),
           ('macro', 'm_cot', 'COT', 'Large speculators in the matching US futures: adding and net long = positive (CFTC)')]
MACRO_C = [('macro', 'm_rates', 'Rates', 'Fed direction: hiking = negative for commodities, cutting = positive'),
           ('macro', 'm_infl', 'Inflation', 'Hot US inflation = positive for commodities'),
           ('macro', 'm_fx', 'US dollar', 'A stronger dollar (Forex Scorecard) is negative for commodities'),
           ('macro', 'm_cot', 'COT', 'Large speculators in the futures: adding and net long = positive (CFTC)')]

# ---------------------------------------------------------------- what each ETF holds / tracks (proxy from the Stock Scanner)
UNI = {
    'XLK': ('US', 'sec', ['Technology']), 'XLF': ('US', 'sec', ['Financial Services']), 'XLV': ('US', 'sec', ['Healthcare']),
    'XLE': ('US', 'sec', ['Energy']), 'XLY': ('US', 'sec', ['Consumer Cyclical']), 'XLP': ('US', 'sec', ['Consumer Defensive']),
    'XLI': ('US', 'sec', ['Industrials']), 'XLB': ('US', 'sec', ['Basic Materials']), 'XLU': ('US', 'sec', ['Utilities']),
    'XLRE': ('US', 'sec', ['Real Estate']), 'VNQ': ('US', 'sec', ['Real Estate']), 'XLC': ('US', 'sec', ['Communication Services']),
    'IGV': ('US', 'ind', ['Software']), 'CIBR': ('US', 'ind', ['Software - Infrastructure']), 'SKYY': ('US', 'ind', ['Software', 'Information Technology Services']),
    'SMH': ('US', 'ind', ['Semiconductor']), 'IBB': ('US', 'ind', ['Biotechnology']), 'XBI': ('US', 'ind', ['Biotechnology']),
    'IHI': ('US', 'ind', ['Medical Devices', 'Medical Instruments']), 'FDN': ('US', 'ind', ['Internet']),
    'XOP': ('US', 'ind', ['Oil & Gas E&P']), 'OIH': ('US', 'ind', ['Oil & Gas Equipment', 'Oil & Gas Drilling']),
    'KIE': ('US', 'ind', ['Insurance']), 'KBE': ('US', 'ind', ['Banks']), 'KRE': ('US', 'ind', ['Banks - Regional']),
    'IAI': ('US', 'ind', ['Capital Markets', 'Financial Data']), 'ITA': ('US', 'ind', ['Aerospace & Defense']),
    'XRT': ('US', 'ind', ['Apparel Retail', 'Specialty Retail', 'Department Stores', 'Discount Stores', 'Internet Retail', 'Home Improvement Retail', 'Grocery Stores']),
    'ITB': ('US', 'ind', ['Residential Construction', 'Building Products']), 'IYT': ('US', 'ind', ['Railroads', 'Trucking', 'Integrated Freight', 'Airlines', 'Marine Shipping']),
    'JETS': ('US', 'ind', ['Airlines', 'Airports']), 'XME': ('US', 'ind', ['Steel', 'Copper', 'Aluminum', 'Gold', 'Silver', 'Other Industrial Metals', 'Other Precious Metals', 'Coking Coal']),
    'GDX': ('US', 'ind', ['Gold']), 'GDXJ': ('US', 'ind', ['Gold']), 'SIL': ('US', 'ind', ['Silver', 'Other Precious Metals']), 'COPX': ('US', 'ind', ['Copper']),
    'URA': ('US', 'ind', ['Uranium']), 'TAN': ('US', 'ind', ['Solar']), 'ICLN': ('US', 'ind', ['Solar', 'Utilities - Renewable']),
    'PAVE': ('US', 'ind', ['Engineering & Construction', 'Building Materials', 'Specialty Industrial Machinery']),
    'BOTZ': ('US', 'ind', ['Specialty Industrial Machinery', 'Semiconductor']),
    'SPY': ('US', 'sp500', None), 'RSP': ('US', 'sp500', None), 'DIA': ('US', 'sp500', None), 'STX500.JO': ('US', 'sp500', None),
    'QQQ': ('US', 'sp500', ['Technology', 'Communication Services', 'Consumer Cyclical']), 'STXNDQ.JO': ('US', 'sp500', ['Technology', 'Communication Services', 'Consumer Cyclical']),
    'ETF5IT.JO': ('US', 'sp500', ['Technology']), 'SYG4IR.JO': ('US', 'sp500', ['Technology']), 'SYGH.JO': ('US', 'sp500', ['Healthcare']),
    'SYFANG.JO': ('US', 'top', ['Technology', 'Communication Services'], 10), 'SYGP.JO': ('US', 'sec', ['Real Estate']), 'ETFGRE.JO': ('US', 'sec', ['Real Estate']),
    'STXIFR.JO': ('US', 'ind', ['Utilities', 'Oil & Gas Midstream', 'Engineering & Construction']),
    'IWM': ('US', 'small', None),
    'STX40.JO': ('JSE', 'jtop', 40), 'EZA': ('JSE', 'jtop', 40), 'STXCAP.JO': ('JSE', 'jtop', 999),
    'STXRES.JO': ('JSE', 'sec', ['Basic Materials', 'Energy']), 'STXFIN.JO': ('JSE', 'sec', ['Financial Services']),
    'STXIND.JO': ('JSE', 'sec', ['Consumer Cyclical', 'Consumer Defensive', 'Industrials', 'Communication Services', 'Technology', 'Healthcare']),
    'STXPRO.JO': ('JSE', 'sec', ['Real Estate']), 'ETFSAP.JO': ('JSE', 'sec', ['Real Estate']),
    'STXDIV.JO': ('JSE', 'jfac', 'div_yield'), 'STXQUA.JO': ('JSE', 'jfac', 'roe'), 'STXMMT.JO': ('JSE', 'jfac', 'momentum'),
}
# economy each ETF invests in (currency code of the macro readings); None = no macro data for that economy
ECON_OVERRIDE = {'EWJ': ['JPY'], 'EFA': ['EUR', 'GBP', 'JPY'], 'STXWDM.JO': ['USD', 'EUR', 'GBP', 'JPY'], 'EZA': ['ZAR'],
                 'INDA': None, 'FXI': None, 'STXCHN.JO': None, 'EWZ': None, 'EEM': None, 'STXEMG.JO': None}
US_EXPOSED_JSE = {'STX500.JO', 'STXNDQ.JO', 'ETF5IT.JO', 'SYFANG.JO', 'SYG4IR.JO', 'SYGH.JO', 'SYGP.JO', 'ETFGRE.JO', 'STXIFR.JO', 'STXWDM.JO'}
CMLINK = {}
for k in ('USO', 'XLE', 'XOP', 'OIH'): CMLINK[k] = [('WTI', 1), ('BRENT', 1)]
for k in ('GLD', 'GLD.JO', 'ETFGLD.JO', 'GDX', 'GDXJ'): CMLINK[k] = [('XAU/USD', 1)]
for k in ('SLV', 'SIL'): CMLINK[k] = [('XAG/USD', 1)]
for k in ('NGPLT.JO', 'ETFPLT.JO'): CMLINK[k] = [('XPT/USD', 1)]
for k in ('CPER', 'COPX'): CMLINK[k] = [('COPPER', 1)]
for k in ('XME', 'STXRES.JO', 'XLB'): CMLINK[k] = [('XAU/USD', 1), ('XPT/USD', 1), ('COPPER', 1)]
CMLINK['JETS'] = [('WTI', -1), ('BRENT', -1)]
COTMAP = {'SPY': 'SP500', 'RSP': 'SP500', 'STX500.JO': 'SP500', 'QQQ': 'NAS100', 'STXNDQ.JO': 'NAS100', 'DIA': 'DOW', 'IWM': 'RUSSELL',
          'GLD': 'GOLD', 'GLD.JO': 'GOLD', 'ETFGLD.JO': 'GOLD', 'GDX': 'GOLD', 'GDXJ': 'GOLD', 'SLV': 'SILVER', 'SIL': 'SILVER',
          'NGPLT.JO': 'PLATINUM', 'ETFPLT.JO': 'PLATINUM', 'CPER': 'COPPER', 'COPX': 'COPPER', 'USO': 'WTI', 'IEF': 'UST10Y', 'TLT': 'UST30Y',
          'XAU/USD': 'GOLD', 'XAG/USD': 'SILVER', 'XPT/USD': 'PLATINUM', 'COPPER': 'COPPER', 'WTI': 'WTI', 'BRENT': 'WTI'}
GROWTH_KEYS = ('gdp', 'mpmi', 'spmi', 'retail', 'conf', 'nfp', 'unemp', 'claims', 'adp', 'jolts')


def load(p, d=None):
    try: return json.load(open(p))
    except Exception: return d


def clip(v):
    return None if v is None else max(-2, min(2, int(round(v))))


def bias(s, n):
    k = n / 21   # same bands as the Stock Scorecard (21 readings), scaled for smaller boards
    return 'Very Bullish' if s >= round(12 * k) else 'Bullish' if s >= round(6 * k) else 'Very Bearish' if s <= -round(12 * k) else 'Bearish' if s <= -round(6 * k) else 'Neutral'


def ranker(vals):
    vals = sorted(v for v in vals if isinstance(v, (int, float)))
    n = len(vals)
    def sc(v):
        if v is None or n < 5: return None
        p = sum(1 for x in vals if x < v) / (n - 1)
        return 2 if p >= .8 else 1 if p >= .6 else 0 if p >= .4 else -1 if p >= .2 else -2
    return sc


def band(v, a=.75, b=.25):
    return None if v is None else 2 if v >= a else 1 if v >= b else 0 if v > -b else -1 if v > -a else -2


def fundamentals(etfs, SC):
    cols = [c[0] for c in SC['cols']]
    ix = {k: cols.index(k) for k in ('fpe', 'tpe', 'rev_growth', 'roe', 'tgt_up', 'div_yield', 'momentum')}
    stocks = json.load(open(os.path.join(SCAN, 'stocks.json')))['rows']
    ind = {r['t']: r.get('ind') or '' for r in stocks}
    mcap = {r['t']: r.get('mcap') or 0 for r in stocks}
    rows = SC['rows']
    val = lambda r, k: r['x'][ix[k]]
    def pe(r):
        v = val(r, 'fpe') if val(r, 'fpe') is not None else val(r, 'tpe')
        return v if v is not None and 0 < v < 200 else None
    METRIC = {'f_val': pe, 'f_grow': lambda r: val(r, 'rev_growth'), 'f_qual': lambda r: val(r, 'roe'),
              'f_ana': lambda r: val(r, 'tgt_up'), 'f_div': lambda r: val(r, 'div_yield') or 0}
    def med(rs, fn):
        v = [x for x in (fn(r) for r in rs) if isinstance(x, (int, float))]
        return statistics.median(v) if len(v) >= 5 else None
    market = {m: {k: med([r for r in rows if r['m'] == m], fn) for k, fn in METRIC.items()} for m in ('US', 'JSE')}
    def members(t):
        u = UNI.get(t)
        if not u: return None, None
        m, kind = u[0], u[1]; arg = u[2] if len(u) > 2 else None
        rs = [r for r in rows if r['m'] == m]
        if kind == 'sec': rs = [r for r in rs if r['sec'] in arg]
        elif kind == 'ind': rs = [r for r in rs if any(ind.get(r['t'], '').startswith(p) for p in arg)]
        elif kind == 'sp500': rs = [r for r in rs if r.get('ix') == 'sp500' and (not arg or r['sec'] in arg)]
        elif kind == 'top': rs = sorted([r for r in rs if r['sec'] in arg], key=lambda r: -mcap.get(r['t'], 0))[:u[3]]
        elif kind == 'small': rs = [r for r in rs if r.get('ix') != 'sp500' and 3e8 <= mcap.get(r['t'], 0) <= 1e10]
        elif kind == 'jtop': rs = sorted(rs, key=lambda r: -mcap.get(r['t'], 0))[:arg]
        elif kind == 'jfac':
            big = sorted(rs, key=lambda r: -mcap.get(r['t'], 0))[:100]
            rs = sorted([r for r in big if val(r, arg) is not None], key=lambda r: -val(r, arg))[:30]
        return m, rs
    rel, info = {}, {}
    for e in etfs:
        m, rs = members(e['t'])
        if not rs: continue
        mk = market[m]; d = {}
        for k, fn in METRIC.items():
            v, b = med(rs, fn), mk[k]
            if v is None or b is None: continue
            d[k] = (b / v - 1) if k == 'f_val' else (v - b)      # P/E: a lower multiple than the market = positive
            d[k + '_raw'] = v
        rel[e['t']] = d; info[e['t']] = len(rs)
    rk = {k: ranker([d.get(k) for d in rel.values()]) for k in METRIC}
    return {t: {k: rk[k](d.get(k)) for k in METRIC} for t, d in rel.items()}, rel, info


def econ(M, ccys):
    if not ccys: return None
    vals = []
    for c in ccys:
        m = M.get(c) or {}
        g = [m[k] for k in GROWTH_KEYS if m.get(k) is not None]
        if g: vals.append(sum(g) / len(g))
    return band(sum(vals) / len(vals), .6, .2) if vals else None


def fxband(s):
    # Forex Scorecard score (about -17..+17; Neutral is -3..3) -> -2..+2
    return None if s is None else 2 if s >= 7 else 1 if s >= 3 else -2 if s <= -7 else -1 if s <= -3 else 0


def cot_cell(cot, key):
    r = cot.get(key)
    if not r: return None
    ch = r.get('chg') or 0
    v = 1 if ch > 0 else -1 if ch < 0 else 0
    ci = r.get('cotIndex')
    if ci is not None: v += 1 if ci >= 70 else -1 if ci <= 30 else 0
    return clip(v)


def cot_note(cot, key):
    r = cot.get(key)
    if not r: return None
    ch = r.get('chg') or 0
    return f"{r['name']}: COT index {r.get('cotIndex')} of 100, speculators {'added' if ch > 0 else 'cut'} {abs(ch):,.0f} contracts last week"


def base_cells(rows):
    for r in rows: r['_p1y'] = r.get('p1y') if r.get('p1y') is not None else r.get('ytd')
    rk = {k: ranker([r.get(k) for r in rows]) for k in ('p1m', 'p3m', 'p6m')}
    rk['p1y'] = ranker([r['_p1y'] for r in rows])
    out = []
    for r in rows:
        tp = r.get('tp') or {}; rsi = r.get('rsi'); hi, lo, px = r.get('hi52'), r.get('lo52'), r.get('px')
        rng = (px - lo) / (hi - lo) if None not in (hi, lo, px) and hi > lo else None
        rs = r.get('rs')
        c = {'trend': clip(tp.get('trend')), 'momentum': clip(tp.get('momentum')), 'stretch': None if rsi is None else -1 if rsi > 70 else 1 if rsi < 30 else 0,
             'volume': clip(tp.get('volume')), 'rs': None if rs is None else 2 if rs > .10 else 1 if rs > .03 else 0 if rs > -.03 else -1 if rs > -.10 else -2,
             'p1m': rk['p1m'](r.get('p1m')), 'p3m': rk['p3m'](r.get('p3m')), 'p6m': rk['p6m'](r.get('p6m')), 'p1y': rk['p1y'](r['_p1y']),
             'range': None if rng is None else 2 if rng >= .85 else 1 if rng >= .65 else 0 if rng >= .35 else -1 if rng >= .15 else -2}
        x = {'trend': tp.get('trend'), 'momentum': tp.get('momentum'), 'stretch': rsi, 'volume': tp.get('volume'), 'rs': rs,
             'p1m': r.get('p1m'), 'p3m': r.get('p3m'), 'p6m': r.get('p6m'), 'p1y': r['_p1y'], 'range': rng}
        out.append((r, c, x))
    return out


def pack(r, code, name, grp, mkt, cols, c, x):
    cells = [c.get(k) for _, k, _, _ in cols]
    raw = [x.get(k) for _, k, _, _ in cols]
    raw = [round(v, 4) if isinstance(v, float) else v for v in raw]
    s = sum(v for v in cells if v is not None)
    sub = {}
    for (gk, _, _, _), v in zip(cols, cells): sub[gk] = sub.get(gk, 0) + (v or 0)
    return {'t': code, 'n': name, 'm': mkt, 'g': grp or '', 'px': r.get('px'), 'chg': r.get('chg'), 'score': s, 'bias': bias(s, len(cols)),
            'sub': sub, 'c': cells, 'x': raw, 'k': sum(v is not None for v in cells)}


def main():
    import fx_edge as F
    etf = load(os.path.join(SCAN, 'etfs.json'), {}) or {}
    ma = load(os.path.join(SCAN, 'macro_assets.json'), {}) or {}
    SC = load(os.path.join(SCAN, 'stock_scorecard.json'), {}) or {}
    G = load(os.path.join(DATA, 'macro_global.json'), {}) or {}
    M = F.ccy_macro(G) if G.get('economies') else {}
    fx = {r['code']: r for r in (load(os.path.join(SCAN, 'fx_edge.json'), {}) or {}).get('rows', [])}
    cot = {r['key']: r for r in (load(os.path.join(DATA, 'cot.json'), {}) or {}).get('rows', [])}
    usd, zar = M.get('USD') or {}, M.get('ZAR') or {}
    dxy = (fx.get('DXY') or {}).get('score'); uzar = (fx.get('USD/ZAR') or {}).get('score')
    stance = lambda b: 'hiking' if b.get('_stance', 0) >= 2 else 'leaning to hikes' if b.get('_stance', 0) == 1 else 'cutting' if b.get('_stance', 0) <= -2 else 'leaning to cuts' if b.get('_stance', 0) == -1 else 'on hold'

    # ---- commodities (ETFs link to these scores)
    ccols = TECH + PERF + MACRO_C
    crow = []
    for r, c, x in base_cells([r for r in ma.get('rows') or [] if r.get('cls') == 'cm']):
        c['rs'] = x['rs'] = None
        if usd:
            c['m_rates'] = clip(-usd.get('_stance', 0)); x['m_rates'] = f"Fed {stance(usd)} ({usd.get('_rate')}%)"
            if usd.get('cpi') is not None: c['m_infl'] = clip(usd['cpi']); x['m_infl'] = 'US CPI vs forecast: ' + ('hot' if usd['cpi'] > 0 else 'cool' if usd['cpi'] < 0 else 'as expected')
        if dxy is not None: c['m_fx'] = clip(-fxband(dxy)); x['m_fx'] = f'US dollar index scores {dxy:+d} on the Forex Scorecard'
        k = COTMAP.get(r['code']); c['m_cot'] = cot_cell(cot, k) if k else None; x['m_cot'] = cot_note(cot, k) if k else None
        crow.append(pack(r, r['code'], r.get('n'), r.get('g'), '', ccols, c, x))
    cm_score = {x['t']: x['score'] for x in crow}

    # ---- ETFs
    er = etf.get('rows') or []
    fund, rel, nhold = fundamentals(er, SC) if SC.get('rows') else ({}, {}, {})
    ecols = TECH + PERF + FUND + MACRO_E
    erow = []
    for r, c, x in base_cells(er):
        t, kind = r['t'], r.get('kind')
        f, fr = fund.get(t) or {}, rel.get(t) or {}
        for k in ('f_val', 'f_grow', 'f_qual', 'f_ana', 'f_div'):
            c[k] = f.get(k); v = fr.get(k + '_raw')
            x[k] = None if v is None else (f'median {v:.1f}× P/E' if k == 'f_val' else f'median {v * 100:.1f}%') + f" across {nhold[t]} holdings (proxy from the LRC Stock Scanner)"
        resource = t in CMLINK
        local_jse = r['m'] == 'JSE' and t not in US_EXPOSED_JSE and kind in ('equity', 'bond') and not resource and t not in ECON_OVERRIDE
        # economy
        if kind in ('commodity', 'bond'): ccys = None
        elif t in ECON_OVERRIDE: ccys = ECON_OVERRIDE[t]
        elif r['m'] == 'US' or t in US_EXPOSED_JSE: ccys = ['USD']
        else: ccys = ['ZAR']
        c['m_econ'] = econ(M, ccys); x['m_econ'] = f"growth data for {', '.join(ccys)}" if c['m_econ'] is not None else None
        # rates & inflation of the economy that matters (commodities: the Fed)
        cb = zar if (t == 'STXGOV.JO' or (ccys or [None])[0] == 'ZAR') else (M.get((ccys or ['USD'])[0]) or {}) if ccys else usd
        if cb:
            c['m_rates'] = clip(-cb.get('_stance', 0)); x['m_rates'] = f"central bank {stance(cb)} ({cb.get('_rate')}%)"
            hot = cb.get('cpi')
            if hot is not None:
                real = kind == 'commodity' or (resource and CMLINK[t][0][1] > 0)
                c['m_infl'] = clip(hot if real else -hot); x['m_infl'] = 'CPI vs forecast: ' + ('hot' if hot > 0 else 'cool' if hot < 0 else 'as expected')
        # currency
        if r['m'] == 'JSE' and uzar is not None:
            w = fxband(uzar)
            c['m_fx'] = clip(-w if local_jse else w)
            x['m_fx'] = f"USD/ZAR scores {uzar:+d} on the Forex Scorecard; a weaker rand {'hurts' if local_jse else 'helps'} this ETF"
        elif r['m'] == 'US' and dxy is not None and (kind == 'commodity' or resource or r.get('g') == 'International'):
            c['m_fx'] = clip(-fxband(dxy)); x['m_fx'] = f'US dollar index scores {dxy:+d}; a stronger dollar hurts this ETF'
        # commodity link
        lk = CMLINK.get(t)
        vs = [cm_score[code] * s for code, s in (lk or []) if code in cm_score]
        if vs:
            c['m_cm'] = band(sum(vs) / len(vs) / 8, .75, .3)
            x['m_cm'] = ', '.join(f"{code} {cm_score[code]:+d}" for code, _ in lk if code in cm_score) + ' on the Commodities Scorecard' + (' (higher oil hurts airlines)' if t == 'JETS' else '')
        k = COTMAP.get(t); c['m_cot'] = cot_cell(cot, k) if k else None; x['m_cot'] = cot_note(cot, k) if k else None
        erow.append(pack(r, t, r.get('n'), r.get('g'), r.get('m'), ecols, c, x))

    boards = {
        'etf': {'title': 'ETFs', 'generated': etf.get('generated'), 'markets': True, 'rows': erow, 'cols': [[k, l, g, n] for g, k, l, n in ecols],
                'groups': [['tech', 'Technical'], ['perf', 'Performance'], ['fund', 'Fundamentals'], ['macro', 'Macro']]},
        'cm': {'title': 'Commodities', 'generated': ma.get('generated'), 'markets': False, 'rows': crow, 'cols': [[k, l, g, n] for g, k, l, n in ccols],
               'groups': [['tech', 'Technical'], ['perf', 'Performance'], ['macro', 'Macro']]},
    }
    hist = load(HIST, {}) or {}
    today = str(dt.date.today())
    hist[today] = {b: {r['t']: r['score'] for r in v['rows']} for b, v in boards.items()}
    hist = {d: hist[d] for d in sorted(hist)[-12:]}
    cut = str(dt.date.today() - dt.timedelta(days=6))
    older = [d for d in sorted(hist) if d <= cut] or [d for d in sorted(hist) if d < today]
    base = older[-1] if older else None
    for b, v in boards.items():
        v['rows'].sort(key=lambda x: (-x['score'], str(x['t'])))
        prev = (hist.get(base) or {}).get(b) or {}
        for r in v['rows']: r['dw'] = None if r['t'] not in prev else r['score'] - prev[r['t']]
        v['weekOf'] = base
        k = len(v['cols']) / 21; hi, lo = round(12 * k), round(6 * k)
        v['bias'] = f"{hi}+ Very Bullish · {lo} to {hi - 1} Bullish · {-lo + 1} to {lo - 1} Neutral · {-lo} to {-hi + 1} Bearish · {-hi} or less Very Bearish"
    out = {'generated': max(str(v.get('generated') or '') for v in boards.values()), 'boards': boards}
    json.dump(hist, open(HIST, 'w'), separators=(',', ':'))
    json.dump(out, open(OUT, 'w'), separators=(',', ':'), ensure_ascii=False)
    print('asset_scorecard.json:', ', '.join(f"{k} {len(v['rows'])} ({len(v['cols'])} readings)" for k, v in boards.items()), '· ETFs with fundamentals:', len(fund))


if __name__ == '__main__':
    main()
