#!/usr/bin/env python3
"""LRC member emails for "my list" (30 Nov 2026).

Daily  — watchlist alerts for members who switched on "Email me alerts on my list" (profiles.watch_alerts):
         grade changes (today's vs the previous track-record snapshot), results within 5 days,
         ex-dividend within 7 days, JSE SENS results / trading statements / dividends from the last 2 days.
         Each alert is emailed once (alert_log keys "w:…").
Monday — "Your week ahead" for members with profiles.week_ahead on: results and ex-dividend dates this week on their
         list, grade changes over the last 7 days, and links to the News Desk and calendars.

Needs GitHub secrets SUPABASE_URL + SUPABASE_SERVICE_KEY and SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, SMTP_FROM.
Without them it prints a notice and does nothing. Run order: after the scanner data is fresh (portfolio.yml runs it).
  python agents/tools/member_mail.py            # daily alerts (+ the week ahead on Mondays before 12:00 SAST)
  python agents/tools/member_mail.py --week     # force the week-ahead email
  python agents/tools/member_mail.py --dry      # build emails, print them, send nothing
"""
import datetime as dt
import glob
import html
import json
import os
import smtplib
import ssl
import sys
import urllib.parse
import urllib.request
from email.mime.multipart import MIMEMultipart
from email.mime.text import MIMEText
from email.utils import formataddr

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
P = lambda *a: os.path.join(ROOT, *a)
SAST = dt.timezone(dt.timedelta(hours=2))
URL, KEY = os.environ.get('SUPABASE_URL', '').rstrip('/'), os.environ.get('SUPABASE_SERVICE_KEY', '')
SITE = 'https://www.leagorifumocapital.co.za/'
GR = {'STRONG BUY': 'Top scoring', 'BUY': 'Strong', 'HOLD': 'Average', 'SELL': 'Weak', 'STRONG SELL': 'Lowest scoring'}   # safe-mode wording


def api(method, path, body=None, prefer=None):
    h = {'apikey': KEY, 'Authorization': f'Bearer {KEY}', 'Content-Type': 'application/json'}
    if prefer:
        h['Prefer'] = prefer
    req = urllib.request.Request(f'{URL}/rest/v1/{path}', data=json.dumps(body).encode() if body is not None else None, headers=h, method=method)
    with urllib.request.urlopen(req, timeout=30) as r:
        t = r.read()
        return json.loads(t) if t else None


def load(p, d=None):
    try:
        return json.load(open(p, encoding='utf-8'))
    except Exception:
        return d


def snaps(n):
    """The last n track-record snapshots as {ticker: (rating, iv_rating)}, newest first."""
    out = []
    for f in sorted(glob.glob(P('docs', 'data', 'track', 'snap', '*.json')))[-n:][::-1]:
        s = load(f) or {}
        c = s.get('cols') or []
        i, j = (c.index('rating') if 'rating' in c else 3), (c.index('iv_rating') if 'iv_rating' in c else 12)
        out.append((s.get('date'), {r[0]: (r[i], r[j] if len(r) > j else None) for r in s.get('rows') or []}))
    return out


def company(t):
    return load(P('docs', 'data', 'scan', 't', t.replace('^', '_') + '.json')) or {}


def alerts_for(t, today, sn, sens, days_back=1):
    """List of {'k','t','text'} for one ticker."""
    d = company(t)
    r, f = d.get('row') or {}, d.get('f') or {}
    if not r:
        return []
    nm, out = r.get('n') or t, []
    add = lambda k, txt: out.append({'k': f'w:{t}:{k}', 't': t, 'n': nm, 'text': txt})
    if len(sn) > days_back:
        (d1, now), (d0, old) = sn[0], sn[days_back]
        a, b = old.get(t), now.get(t)
        if a and b:
            if a[1] and b[1] and a[1] != b[1]:
                add(f'iv:{d1}:{b[1]}', f'Long-term grade changed: {GR.get(a[1], a[1])} → {GR.get(b[1], b[1])}')
            if a[0] and b[0] and a[0] != b[0]:
                add(f'v:{d1}:{b[0]}', f'Trading grade changed: {GR.get(a[0], a[0])} → {GR.get(b[0], b[0])}')
    def days_to(s):
        try:
            return (dt.date.fromisoformat(str(s)[:10]) - today).days
        except Exception:
            return None
    ne = days_to(f.get('next_earnings'))
    if ne is not None and 0 <= ne <= 5:
        add(f'res:{str(f["next_earnings"])[:10]}', f'Results {"today" if ne == 0 else "tomorrow" if ne == 1 else f"in {ne} days"} ({str(f["next_earnings"])[:10]})')
    ex = days_to(f.get('ex_div'))
    if ex is not None and 0 <= ex <= 7:
        add(f'ex:{str(f["ex_div"])[:10]}', f'Goes ex-dividend {"today" if ex == 0 else f"in {ex} days"} ({str(f["ex_div"])[:10]}) — buy before then to receive it')
    for x in (sens or {}).get('results') or []:
        if x.get('t') == t and (days_to(x.get('date')) or -99) >= -2:
            add(f'sr:{x["date"]}', f'SENS results ({x["date"]}): HEPS {x.get("heps")}{x.get("unit", "")} vs {x.get("heps_prior")}{x.get("unit", "")} a year ago')
    for x in (sens or {}).get('trading_statements') or []:
        if x.get('t') == t and (days_to(x.get('date')) or -99) >= -2:
            lo, hi = x.get('heps_change_low'), x.get('heps_change_high')
            rng = f' {lo * 100:+.0f}% to {hi * 100:+.0f}%' if isinstance(lo, (int, float)) and isinstance(hi, (int, float)) else ''
            add(f'ts:{x["date"]}', f'SENS trading statement ({x["date"]}): HEPS expected{rng}')
    for x in (sens or {}).get('dividends') or []:
        if x.get('t') == t and (days_to(x.get('declared')) or -99) >= -2:
            add(f'sd:{x["declared"]}', f'Dividend declared: {x.get("amount_c")}c, last day to buy {x.get("ldt")}')
    return out


def email_html(title, intro, items, button, why):
    li = ''.join(f'<tr><td style="padding:8px 10px;border-bottom:1px solid #e5e1d6;font:700 12px Arial;color:#8a6d1e;white-space:nowrap;vertical-align:top">'
                 f'<a href="{SITE}analyzer.html?t={urllib.parse.quote(a["t"])}" style="color:#8a6d1e">{html.escape(a["t"].replace(".JO", ""))}</a></td>'
                 f'<td style="padding:8px 10px;border-bottom:1px solid #e5e1d6;font:14px/1.5 Arial;color:#141414">{html.escape(a["text"])}</td></tr>' for a in items)
    return (f'<div style="max-width:620px;margin:auto;font-family:Arial,sans-serif;color:#141414">'
            f'<div style="background:#07080c;padding:16px 20px;border-bottom:3px solid #c9a227"><span style="color:#c9a227;font:700 13px Arial;letter-spacing:3px">LEAGO RIFUMO CAPITAL</span>'
            f'<div style="color:#fff;font:700 20px Georgia;margin-top:4px">{html.escape(title)}</div></div>'
            f'<p style="font:14px/1.6 Arial;padding:0 4px">{intro}</p><table style="width:100%;border-collapse:collapse">{li}</table>'
            f'<p style="font:14px/1.6 Arial;padding:0 4px">{button}</p>'
            f'<p style="font:12px/1.5 Arial;color:#666;padding:0 4px">{why} Change this on your <a href="{SITE}account.html">account page</a> or in the 🔔 alerts panel. '
            f'Grades are LRC model scores for research and education, not financial advice. Leago Rifumo Capital, Ermelo, South Africa.</p></div>')


def main():
    dry, week = '--dry' in sys.argv, '--week' in sys.argv
    now = dt.datetime.now(SAST)
    week = week or (now.weekday() == 0 and now.hour < 12)
    if not (URL and KEY):
        print('::notice::member_mail: SUPABASE_* not set — skipped.'); return
    host, user, pw, frm = (os.environ.get(k, '') for k in ('SMTP_HOST', 'SMTP_USER', 'SMTP_PASS', 'SMTP_FROM'))
    if not dry and not (host and user and pw and frm):
        print('::notice::member_mail: SMTP_* secrets not set — no member emails sent (alerts still show on the website).'); return
    try:
        rows = api('GET', 'member_watchlist?select=user_id,t') or []
    except urllib.error.HTTPError as e:
        print(f'::notice::member_mail: member_watchlist table missing (run supabase/watchlist.sql) — {e.code}'); return
    lists = {}
    for r in rows:
        lists.setdefault(r['user_id'], set()).add(r['t'])
    if not lists:
        print('member_mail: no member watchlists yet.'); return
    profs = {p['id']: p for p in api('GET', 'profiles?select=id,email,full_name,watch_alerts,week_ahead&id=in.(' + ','.join(lists) + ')') or []}
    today, sens, sn1, sn7 = now.date(), load(P('docs', 'data', 'jse_sens.json'), {}), snaps(2), snaps(8)
    cache_d, cache_w = {}, {}
    out = []                                   # (user, subject, html, text, keys)
    for u, tks in lists.items():
        pr = profs.get(u) or {}
        if not pr.get('email'):
            continue
        first = (pr.get('full_name') or '').split(' ')[0]
        hi = f'Hi {html.escape(first)}, h' if first else 'H'
        if pr.get('watch_alerts'):
            items = [a for t in sorted(tks) for a in cache_d.setdefault(t, alerts_for(t, today, sn1, sens, 1))]
            if items:
                done = {x['k'] for x in api('GET', f'alert_log?select=k&user_id=eq.{u}&k=in.(' + ','.join(urllib.parse.quote(f'"{a["k"]}"') for a in items) + ')') or []}
                items = [a for a in items if a['k'] not in done]
            if items:
                names = sorted({a['t'].replace('.JO', '') for a in items})
                subj = f'LRC alert: {", ".join(names[:4])}{" +" + str(len(names) - 4) if len(names) > 4 else ""} · {items[0]["text"][:60]}'
                out.append((u, pr['email'], subj, email_html('News on companies you watch', f'{hi}ere is what changed on your LRC list:', items,
                            f'<a href="{SITE}analyzer.html?t={urllib.parse.quote(items[0]["t"])}" style="background:#c9a227;color:#07080c;padding:9px 16px;border-radius:6px;text-decoration:none;font-weight:700">Open in the Stock Analyzer</a>',
                            'You get this because these companies are on your LRC list and you switched on email alerts.'), items))
        wk_key = f'w:week:{today.isoformat()}'
        if week and pr.get('week_ahead') and not api('GET', f'alert_log?select=k&user_id=eq.{u}&k=eq.{urllib.parse.quote(wk_key)}'):
            wk = []
            for t in sorted(tks):
                for a in cache_w.setdefault(t, alerts_for(t, today, sn7, sens, min(7, max(1, len(sn7) - 1)))):
                    if a['k'].split(':')[2] in ('iv', 'v', 'res', 'ex') or 'grade' in a['text']:
                        wk.append(dict(a, k=a['k'] + ':wk' + today.isoformat()))
            body_intro = (f'{hi}ere is your week ahead for the {len(tks)} {"company" if len(tks) == 1 else "companies"} on your LRC list'
                          + ('' if wk else ' — no results, ex-dividend dates or grade changes this week. A quiet week') + '.')
            subj = f'Your LRC week ahead · {today.strftime("%d %b")}' + (f' · {len(wk)} things to watch' if wk else '')
            out.append((u, pr['email'], subj, email_html('Your week ahead', body_intro, wk,
                        f'<a href="{SITE}news.html" style="background:#c9a227;color:#07080c;padding:9px 16px;border-radius:6px;text-decoration:none;font-weight:700">Read the News Desk</a> &nbsp; '
                        f'<a href="{SITE}earnings.html" style="color:#0b1f4d">Earnings calendar</a> · <a href="{SITE}dividends.html" style="color:#0b1f4d">Dividend calendar</a>',
                        'You get this every Monday because you switched on the Week Ahead email.'), wk + [{'k': wk_key, 't': '', 'text': '', 'log_only': True}]))
    if dry:
        for _, to, subj, _, items in out:
            print(f'[dry] {to}: {subj} ({len([a for a in items if not a.get("log_only")])} items)')
        print(f'member_mail: {len(out)} emails built (dry run)'); return
    if not out:
        print('member_mail: nothing new to send.'); return
    ctx = ssl.create_default_context()
    port = int(os.environ.get('SMTP_PORT') or 587)
    srv = smtplib.SMTP_SSL(host, port, context=ctx, timeout=30) if port == 465 else smtplib.SMTP(host, port, timeout=30)
    if port != 465:
        srv.starttls(context=ctx)
    srv.login(user, pw)
    sent = 0
    try:
        for u, to, subj, body, items in out:
            m = MIMEMultipart('alternative'); m['Subject'] = subj; m['From'] = formataddr(('Leago Rifumo Capital', frm)); m['To'] = to
            m['List-Unsubscribe'] = f'<{SITE}account.html>'
            m.attach(MIMEText('\n'.join(f'{a["t"]}: {a["text"]}' for a in items if not a.get('log_only')) + f'\n\n{SITE}', 'plain', 'utf-8'))
            m.attach(MIMEText(body, 'html', 'utf-8'))
            try:
                srv.sendmail(frm, [to], m.as_string()); sent += 1
                if items:
                    api('POST', 'alert_log?on_conflict=user_id,k', [{'user_id': u, 'k': a['k']} for a in items], 'resolution=ignore-duplicates,return=minimal')
            except Exception as e:  # noqa: BLE001
                print('  email failed:', repr(e)[:120])
    finally:
        try:
            srv.quit()
        except Exception:
            pass
    print(f'::notice::member_mail: {sent} member emails sent')


if __name__ == '__main__':
    main()
