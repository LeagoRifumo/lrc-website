#!/usr/bin/env python3
"""LRC financial statements (runs after every scanner run).
Income statement, balance sheet and cash flow, annual (5+ years) and quarterly, for every company in the LRC Stock Scanner.
  * Yahoo Finance fundamentals-timeseries: full statements, JSE and New York (annual ~4-5 years, quarterly ~5-8 quarters).
  * SEC EDGAR companyfacts (official 10-K filings): New York companies, adds older years for the headline lines so there are at least 5 years.
Writes docs/data/fs/<TICKER>.json. Refreshed in rotation (oldest first), so each company is refreshed about once a week.
--probe SYM,SYM prints what the sources return without writing."""
import os, sys, json, time, argparse, datetime as dt, urllib.parse
from concurrent.futures import ThreadPoolExecutor

sys.path.insert(0, os.path.dirname(__file__))
from yahoo import Yahoo
import sec_quarters as SECQ

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
P = lambda *a: os.path.join(ROOT, *a)
OUT = P('docs', 'data', 'fs')

# (key, label, statement, yahoo type, kind) kind: m = money, e = per share, s = share count
LINES = [
    ('rev', 'Revenue', 'is', ['TotalRevenue', 'OperatingRevenue'], 'm'),
    ('cogs', 'Cost of revenue', 'is', 'CostOfRevenue', 'm'),
    ('gp', 'Gross profit', 'is', 'GrossProfit', 'm'),
    ('sga', 'Selling, general & admin', 'is', 'SellingGeneralAndAdministration', 'm'),
    ('rnd', 'Research & development', 'is', 'ResearchAndDevelopment', 'm'),
    ('opex', 'Total operating expenses', 'is', 'OperatingExpense', 'm'),
    ('nii', 'Net interest income (banks)', 'is', 'NetInterestIncome', 'm'),
    ('op', 'Operating income', 'is', 'OperatingIncome', 'm'),
    ('intexp', 'Interest expense', 'is', 'InterestExpense', 'm'),
    ('pti', 'Profit before tax', 'is', 'PretaxIncome', 'm'),
    ('tax', 'Tax', 'is', 'TaxProvision', 'm'),
    ('ni', 'Net income (to shareholders)', 'is', 'NetIncomeCommonStockholders', 'm'),
    ('ebitda', 'EBITDA', 'is', ['EBITDA', 'NormalizedEBITDA'], 'm'),
    ('eps', 'EPS (diluted)', 'is', 'DilutedEPS', 'e'),
    ('eps_b', 'EPS (basic)', 'is', 'BasicEPS', 'e'),
    ('shares', 'Diluted shares', 'is', ['DilutedAverageShares', 'BasicAverageShares'], 's'),
    ('cash', 'Cash & short-term investments', 'bs', 'CashCashEquivalentsAndShortTermInvestments', 'm'),
    ('recv', 'Receivables', 'bs', 'AccountsReceivable', 'm'),
    ('inv', 'Inventory', 'bs', 'Inventory', 'm'),
    ('ca', 'Total current assets', 'bs', 'CurrentAssets', 'm'),
    ('ppe', 'Property, plant & equipment', 'bs', 'NetPPE', 'm'),
    ('gw', 'Goodwill & intangibles', 'bs', 'GoodwillAndOtherIntangibleAssets', 'm'),
    ('ta', 'Total assets', 'bs', 'TotalAssets', 'm'),
    ('ap', 'Payables', 'bs', 'AccountsPayable', 'm'),
    ('cl', 'Total current liabilities', 'bs', 'CurrentLiabilities', 'm'),
    ('std', 'Short-term debt', 'bs', 'CurrentDebt', 'm'),
    ('ltd', 'Long-term debt', 'bs', 'LongTermDebt', 'm'),
    ('debt', 'Total debt', 'bs', 'TotalDebt', 'm'),
    ('tl', 'Total liabilities', 'bs', 'TotalLiabilitiesNetMinorityInterest', 'm'),
    ('eq', "Shareholders' equity", 'bs', 'StockholdersEquity', 'm'),
    ('netdebt', 'Net debt', 'bs', 'NetDebt', 'm'),
    ('wc', 'Working capital', 'bs', 'WorkingCapital', 'm'),
    ('tbv', 'Tangible book value', 'bs', 'TangibleBookValue', 'm'),
    ('so', 'Shares in issue', 'bs', 'OrdinarySharesNumber', 's'),
    ('cfo', 'Cash from operations', 'cf', 'OperatingCashFlow', 'm'),
    ('capex', 'Capital expenditure', 'cf', 'CapitalExpenditure', 'm'),
    ('fcf', 'Free cash flow', 'cf', 'FreeCashFlow', 'm'),
    ('da', 'Depreciation & amortisation', 'cf', 'DepreciationAndAmortization', 'm'),
    ('sbc', 'Share-based pay', 'cf', 'StockBasedCompensation', 'm'),
    ('cfi', 'Cash from investing', 'cf', 'InvestingCashFlow', 'm'),
    ('cff', 'Cash from financing', 'cf', 'FinancingCashFlow', 'm'),
    ('div', 'Dividends paid', 'cf', 'CashDividendsPaid', 'm'),
    ('buyback', 'Share buybacks', 'cf', 'RepurchaseOfCapitalStock', 'm'),
    ('debt_in', 'Debt raised', 'cf', 'IssuanceOfDebt', 'm'),
    ('debt_out', 'Debt repaid', 'cf', 'RepaymentOfDebt', 'm'),
    ('chg_cash', 'Change in cash', 'cf', 'ChangesInCash', 'm'),
]
# SEC 10-K headline lines (older years for New York companies). flow = duration item, inst = balance-sheet item
SEC_TAGS = {
    'rev': (['RevenueFromContractWithCustomerExcludingAssessedTax', 'RevenueFromContractWithCustomerIncludingAssessedTax', 'Revenues', 'SalesRevenueNet', 'RevenuesNetOfInterestExpense'], 'flow', 1),
    'gp': (['GrossProfit'], 'flow', 1),
    'op': (['OperatingIncomeLoss'], 'flow', 1),
    'pti': (['IncomeLossFromContinuingOperationsBeforeIncomeTaxesExtraordinaryItemsNoncontrollingInterest', 'IncomeLossFromContinuingOperationsBeforeIncomeTaxesMinorityInterestAndIncomeLossFromEquityMethodInvestments'], 'flow', 1),
    'ni': (['NetIncomeLossAvailableToCommonStockholdersBasic', 'NetIncomeLoss'], 'flow', 1),
    # EPS is not taken from old filings: those figures are not adjusted for later share splits
    'ta': (['Assets'], 'inst', 1),
    'tl': (['Liabilities'], 'inst', 1),
    'eq': (['StockholdersEquity'], 'inst', 1),
    'ca': (['AssetsCurrent'], 'inst', 1),
    'cl': (['LiabilitiesCurrent'], 'inst', 1),
    'cash': (['CashAndCashEquivalentsAtCarryingValue'], 'inst', 1),
    'ltd': (['LongTermDebtNoncurrent'], 'inst', 1),
    'cfo': (['NetCashProvidedByUsedInOperatingActivities'], 'flow', 1),
    'capex': (['PaymentsToAcquirePropertyPlantAndEquipment', 'PaymentsToAcquireProductiveAssets', 'PaymentsToAcquirePropertyPlantAndEquipmentAndIntangibleAssets'], 'flow', -1),
    'div': (['PaymentsOfDividendsCommonStock', 'PaymentsOfDividends'], 'flow', -1),
    'buyback': (['PaymentsForRepurchaseOfCommonStock'], 'flow', -1),
}


def load(p, d=None):
    try: return json.load(open(p, encoding='utf-8'))
    except Exception: return d


# Yahoo type names per line: the first is preferred, later ones fill gaps. In Dec 2026 Yahoo stopped publishing
# TotalRevenue, EBITDA, DilutedEPS, BasicEPS and the average share counts; OperatingRevenue and NormalizedEBITDA still come through.
YT = lambda l: l[3] if isinstance(l[3], list) else [l[3]]
DERIVED_NOTE = {'rev': 'gross profit + cost of revenue (the feed no longer publishes total revenue for this company)', 'ebitda': 'operating income + depreciation & amortisation', 'eps': 'net income ÷ shares in issue (the feed no longer publishes EPS)'}


def yahoo_fs(y, sym):
    types = [pre + t for pre in ('annual', 'quarterly') for l in LINES for t in YT(l)]
    out = {}
    for i in range(0, len(types), 24):
        chunk = types[i:i + 24]
        u = (f'https://query2.finance.yahoo.com/ws/fundamentals-timeseries/v1/finance/timeseries/{urllib.parse.quote(sym)}?symbol={urllib.parse.quote(sym)}'
             f'&type={",".join(chunk)}&period1=1262304000&period2={int(time.time())}&crumb={urllib.parse.quote(y.ensure_crumb())}')
        for x in json.loads(y.get(u))['timeseries']['result']:
            k = x['meta']['type'][0]
            vals = [v for v in (x.get(k) or []) if v and (v.get('reportedValue') or {}).get('raw') is not None]
            if vals: out[k] = [(v['asOfDate'], v['reportedValue']['raw'], v.get('currencyCode')) for v in vals]
    return out


# extra lines taken from 10-Q filings for the newest quarters only (old per-share figures are not split-adjusted)
SEC_Q_EXTRA = {
    'eps': (['EarningsPerShareDiluted'], 'flow', 1),
    'eps_b': (['EarningsPerShareBasic'], 'flow', 1),
    'shares': (['WeightedAverageNumberOfDilutedSharesOutstanding'], 'flow', 1),
    'cogs': (['CostOfRevenue', 'CostOfGoodsAndServicesSold'], 'flow', 1),
    'rnd': (['ResearchAndDevelopmentExpense'], 'flow', 1),
    'sga': (['SellingGeneralAndAdministrativeExpense'], 'flow', 1),
    'tax': (['IncomeTaxExpenseBenefit'], 'flow', 1),
    'da': (['DepreciationDepletionAndAmortization', 'DepreciationAndAmortization'], 'flow', 1),
    'sbc': (['ShareBasedCompensation'], 'flow', 1),
    'inv': (['InventoryNet'], 'inst', 1),
    'recv': (['AccountsReceivableNetCurrent'], 'inst', 1),
}
PER_SHARE = {'eps', 'eps_b'}


def sec_quarterly(j):
    """Quarter figures from 10-Q / 10-K XBRL: three-month values where filed; otherwise year-to-date minus the previous
    year-to-date (cash flow is only reported year-to-date), and Q4 = full year minus nine months. Balance-sheet items
    at each quarter end."""
    g = (j.get('facts') or {}).get('us-gaap') or {}
    res = {}
    for key, (tags, kind, sign) in {**SEC_TAGS, **SEC_Q_EXTRA}.items():
        best = {}
        for tag in tags:
            units = (g.get(tag) or {}).get('units') or {}
            rows = units.get('USD') or units.get('USD/shares') or units.get('shares') or []
            rows = [r for r in rows if r.get('form') in ('10-Q', '10-Q/A', '10-K', '10-K/A')]
            if kind == 'inst':
                for r in sorted(rows, key=lambda r: r.get('filed', '')):
                    if 'start' in r: continue
                    if r['end'] in best and best[r['end']][0] != tag: continue
                    best[r['end']] = (tag, r['val'] * sign)
                continue
            dur = {}   # (start, end) -> value, latest filing wins
            for r in sorted(rows, key=lambda r: r.get('filed', '')):
                if 'start' in r: dur[(r['start'], r['end'])] = r['val']
            q = {}
            for (st, en), v in dur.items():
                if 80 <= SECQ._days(st, en) <= 100: q[en] = v
            if key not in PER_SHARE and key != 'shares':
                for (st, en), v in dur.items():   # year-to-date differences
                    d = SECQ._days(st, en)
                    if en in q or not 170 <= d <= 380: continue
                    prev = [(e, pv) for (s2, e), pv in dur.items() if s2 == st and 80 <= SECQ._days(e, en) <= 100 and SECQ._days(st, e) >= 80]
                    if prev: q[en] = v - prev[0][1]
            for en, v in q.items():
                if en in best and best[en][0] != tag: continue
                best[en] = (tag, v * sign)
        best = {e: v for e, (t_, v) in best.items()}
        if best: res[key] = best
    return res


def sec_facts(cik):
    return SECQ._get(f'https://data.sec.gov/api/xbrl/companyfacts/CIK{cik:010d}.json')


def sec_annual(cik, j=None):
    j = j or sec_facts(cik)
    g = (j.get('facts') or {}).get('us-gaap') or {}
    res = {}
    for key, (tags, kind, sign) in SEC_TAGS.items():
        best = {}
        for tag in tags:   # union across tags (companies switch tags over the years); the first tag wins a date
            units = (g.get(tag) or {}).get('units') or {}
            rows = units.get('USD') or units.get('USD/shares') or []
            for r in sorted(rows, key=lambda r: r.get('filed', '')):
                if r.get('form') not in ('10-K', '10-K/A') or r.get('fp') not in ('FY', None): continue
                if kind == 'flow':
                    if 'start' not in r: continue
                    d = (dt.date.fromisoformat(r['end']) - dt.date.fromisoformat(r['start'])).days
                    if not 350 <= d <= 380: continue
                if r['end'] in best and best[r['end']][0] != tag: continue
                best[r['end']] = (tag, r['val'] * sign)
        best = {e: v for e, (t_, v) in best.items()}
        if best: res[key] = best
    return res


def build(sym, ys, sec, prev=None, secq=None):
    """Merge into {cur, annual: {dates, rows}, quarterly: {dates, rows}}. Years in the previous file that the sources
    no longer return are kept, so the history grows over time (Yahoo only returns the latest 4-5 years)."""
    out = {'t': sym, 'updated': dt.date.today().isoformat(), 'cur': None, 'src': ['Yahoo Finance financial statements']}
    curs = {}
    for per in ('annual', 'quarterly'):
        table = {}
        for key, label, st, yt, kind in LINES:
            for t_ in (yt if isinstance(yt, list) else [yt]):
                for d, v, c in ys.get(per + t_, []):
                    if d in table.get(key, {}): continue   # an earlier (preferred) type already has this date
                    table.setdefault(key, {})[d] = v
                    if kind == 'm' and c: curs[c] = curs.get(c, 0) + 1
        if per == 'annual' and sec:
            yd = sorted({d for r in table.values() for d in r})
            added = False
            for key, vals in sec.items():
                for end, v in vals.items():
                    # only fill fiscal years Yahoo doesn't have (no Yahoo date within 20 days)
                    if any(abs((dt.date.fromisoformat(end) - dt.date.fromisoformat(x)).days) <= 20 for x in yd):
                        if key not in table or not any(abs((dt.date.fromisoformat(end) - dt.date.fromisoformat(x)).days) <= 20 for x in table[key]):
                            near = min(yd, key=lambda x: abs((dt.date.fromisoformat(end) - dt.date.fromisoformat(x)).days))
                            table.setdefault(key, {})[near] = v; added = True
                        continue
                    table.setdefault(key, {})[end] = v; added = True
            if added: out['src'].append('SEC EDGAR 10-K filings (older years)')
        if per == 'quarterly' and secq:
            # the data feed can lag weeks behind the filings: add quarters newer than its latest from the 10-Q / 10-K
            yd = sorted({d for r in table.values() for d in r})
            last = yd[-1] if yd else '1900-01-01'
            new = sorted({e for v in secq.values() for e in v if SECQ._days(last, e) > 20})
            new = [e for e in new if e in (secq.get('ni') or {})]   # only real quarter ends (with a profit figure)
            if new:
                for key, vals in secq.items():
                    for e in new:
                        if e in vals: table.setdefault(key, {})[e] = vals[e]
                out['src'].append('SEC EDGAR 10-Q filings (latest quarter)')
        if prev and (prev.get(per) or {}).get('dates'):
            # keep what the sources no longer return: older years, and any line the feed has dropped for a period we
            # still have (fresh figures always win; derived lines are worked out again below)
            pder = (prev.get('derived') or {}).get(per) or {}
            skip = {(k, d) for k, ds in (pder.items() if isinstance(pder, dict) else []) for d in ds}
            have = sorted({d for r in table.values() for d in r})
            for i, d in enumerate(prev[per]['dates']):
                near = [x for x in have if abs((dt.date.fromisoformat(d) - dt.date.fromisoformat(x)).days) <= 20]
                at = min(near, key=lambda x: abs((dt.date.fromisoformat(d) - dt.date.fromisoformat(x)).days)) if near else d
                for k, vals in prev[per]['rows'].items():
                    if (k, d) in skip or i >= len(vals) or vals[i] is None: continue
                    if at not in table.get(k, {}): table.setdefault(k, {})[at] = vals[i]
        # lines the feed no longer publishes, worked out from the statements (flagged in the file so the page can say so)
        der = {}
        for d in sorted({d for r in table.values() for d in r}):
            g = lambda k: table.get(k, {}).get(d)
            if g('rev') is None and g('gp') is not None and g('cogs') is not None:
                table.setdefault('rev', {})[d] = g('gp') + g('cogs'); der.setdefault('rev', []).append(d)
            if g('ebitda') is None and g('op') is not None and g('da') is not None:
                table.setdefault('ebitda', {})[d] = g('op') + abs(g('da')); der.setdefault('ebitda', []).append(d)
            if g('fcf') is None and g('cfo') is not None and g('capex') is not None:
                table.setdefault('fcf', {})[d] = g('cfo') - abs(g('capex'))
            sh = g('shares') or g('so')
            if g('eps') is None and g('ni') is not None and sh:
                table.setdefault('eps', {})[d] = round(g('ni') / sh, 4); der.setdefault('eps', []).append(d)
        # free cash flow is always cash from operations minus capex (the feed sometimes reports it as CFO alone)
        for d in sorted(table.get('cfo', {})):
            cx = table.get('capex', {}).get(d)
            if cx is not None: table.setdefault('fcf', {})[d] = table['cfo'][d] - abs(cx)
        if der: out.setdefault('derived', {})[per] = der
        dates = sorted({d for r in table.values() for d in r})
        keep = 10 if per == 'annual' else 8
        # drop date columns that only have one or two lines (stray restatements)
        dates = [d for d in dates if sum(1 for r in table.values() if d in r) >= (2 if per == 'annual' else 1)][-keep:]
        rows = {k: [table[k].get(d) for d in dates] for k in table if any(table[k].get(d) is not None for d in dates)}
        out[per] = {'dates': dates, 'rows': rows}
    out['cur'] = max(curs, key=curs.get) if curs else None
    out['lines'] = [[k, l, st, kind] for k, l, st, yt, kind in LINES]
    if out.get('derived'): out['derived_note'] = {k: DERIVED_NOTE[k] for k in sorted({k for v in out['derived'].values() for k in v})}
    return out


def main():
    ap = argparse.ArgumentParser(); ap.add_argument('--probe', default=''); ap.add_argument('--per-run', type=int, default=int(os.environ.get('FS_PER_RUN', '180')))
    a = ap.parse_args()
    y = Yahoo()
    if a.probe:
        ciks = SECQ.cik_map()
        for s in a.probe.split(','):
            ys = yahoo_fs(y, s)
            for k in sorted(ys): print(s, k, len(ys[k]), ys[k][0][0], '..', ys[k][-1][0], ys[k][-1][1], ys[k][-1][2])
            sec = sec_annual(ciks[s]) if s in ciks else None
            if sec:
                for k, v in sec.items(): print(s, 'SEC', k, len(v), min(v), max(v))
            secq = sec_quarterly(sec_facts(ciks[s])) if s in ciks else None
            if secq:
                for k, v in secq.items(): print(s, 'SECQ', k, len(v), max(v), v[max(v)])
            o = build(s, ys, sec, None, secq)
            print(s, 'cur', o['cur'], 'annual', o['annual']['dates'], 'quarterly', o['quarterly']['dates'], 'src', o['src'])
        return
    sc = load(P('docs', 'data', 'scan', 'stocks.json'), {}) or {}
    uni = [(r['t'], r['m']) for r in sc.get('rows', [])]
    os.makedirs(OUT, exist_ok=True)
    age = {}
    for t, m in uni:
        o = load(os.path.join(OUT, t + '.json'))
        R = ((o or {}).get('annual') or {}).get('rows') or {}
        holes = bool(R) and ((R.get('rev') or [None])[-1] is None or (R.get('ni') or [None])[-1] is None)
        # files without monthly prices, or missing the latest revenue / profit, are refreshed first
        age[t] = ((o or {}).get('updated') or '') if (o or {}).get('px_m') and not holes else ''
    # companies that reported in the last 45 days but whose file still lacks that period are refreshed every day, first
    today = dt.date.today(); rep = {}
    for f_ in ('earnings_us.json', 'earnings_jse.json'):
        for it in (load(P('docs', 'data', f_), {}) or {}).get('items') or []:
            try: d_ = dt.date.fromisoformat(it.get('date') or '')
            except Exception: continue
            if it.get('ticker') and 0 <= (today - d_).days <= 45: rep[it['ticker']] = max(rep.get(it['ticker'], d_), d_)
    for t, m in uni:
        if t not in rep: continue
        o = load(os.path.join(OUT, t + '.json')) or {}
        ds = ((o.get('quarterly') or {}).get('dates') or []) + ((o.get('annual') or {}).get('dates') or [])
        lag = 120 if m == 'JSE' else 70   # a quarter is reported within ~10 weeks of its end (JSE half-years: ~4 months)
        if not ds or max(ds) < (rep[t] - dt.timedelta(days=lag)).isoformat(): age[t] = ''
    week = (dt.date.today() - dt.timedelta(days=6)).isoformat()
    need = sorted([x for x in uni if age[x[0]] < week], key=lambda x: age[x[0]])[:a.per_run]
    try: ciks = SECQ.cik_map()
    except Exception as e: ciks = {}; print('SEC tickers failed', e)

    def job(x):
        t, m = x
        try:
            ys = yahoo_fs(y, t)
        except Exception as e:
            return t, 'yahoo ' + repr(e)[:80]
        sec = None
        prev = load(os.path.join(OUT, t + '.json'))
        # SEC older years only change once a year: fetch them when missing or older than 90 days (keeps the run light)
        pa = (prev or {}).get('annual') or {}
        gap = any(all(((pa.get('rows') or {}).get(k) or [None] * (i + 1))[i] is None for k in ('rev', 'ni')) for i in range(len(pa.get('dates') or [])))
        sec_due = not prev or (prev.get('sec_date') or '') < (dt.date.today() - dt.timedelta(days=7 if gap else 90)).isoformat()   # a year with no revenue or profit: retry SEC weekly
        secq = None
        if m == 'US' and t in ciks:
            try:
                fj = sec_facts(ciks[t]); secq = sec_quarterly(fj)
                if sec_due: sec = sec_annual(ciks[t], fj)
            except Exception as e: sec = None
        if not ys and not sec and not secq: return t, 'no data'
        o = build(t, ys, sec, prev, secq)
        if sec is not None: o['sec_date'] = dt.date.today().isoformat()
        elif prev and prev.get('sec_date'):
            o['sec_date'] = prev['sec_date']
            if 'SEC EDGAR 10-K filings (older years)' in (prev.get('src') or []) and 'SEC EDGAR 10-K filings (older years)' not in o['src']: o['src'].append('SEC EDGAR 10-K filings (older years)')
        if m == 'JSE': o['interim'] = True   # JSE companies report every six months
        try:   # 10 years of month-end prices for the intrinsic value vs price chart (trading currency, major units)
            j = json.loads(y.get(f'https://query1.finance.yahoo.com/v8/finance/chart/{urllib.parse.quote(t)}?range=10y&interval=1mo'))['chart']['result'][0]
            div = 100.0 if (j.get('meta') or {}).get('currency') in ('ZAc', 'ZAC', 'GBp', 'GBX') else 1.0
            cl = j['indicators']['quote'][0]['close']
            o['px_m'] = [[dt.datetime.utcfromtimestamp(ts).strftime('%Y-%m'), round(c / div, 4)] for ts, c in zip(j.get('timestamp') or [], cl) if c]
        except Exception: o['px_m'] = (prev or {}).get('px_m') or []
        json.dump(o, open(os.path.join(OUT, t + '.json'), 'w'), separators=(',', ':'))
        return t, None
    t0 = time.time()
    with ThreadPoolExecutor(6) as ex: res = list(ex.map(job, need))
    bad = [(t, e) for t, e in res if e]
    print(f'statements: {len(need) - len(bad)}/{len(need)} refreshed in {time.time() - t0:.0f}s; {len(uni)} companies; failed {bad[:10]}')


if __name__ == '__main__':
    main()
