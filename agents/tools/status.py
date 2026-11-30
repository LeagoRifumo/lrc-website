#!/usr/bin/env python3
"""Tiny public freshness file for the website (30 Nov 2026): docs/data/status.json

Every page shows "Prices updated 12 min ago · Scanner …" from this file instead of loading
the big data files. publish.sh runs it AFTER rebasing on main, so it always describes the
newest version of every feed. Safe to run any time: python agents/tools/status.py
"""
import datetime as dt
import json
import os

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
D = os.path.join(ROOT, 'docs', 'data')
FEEDS = {                      # key: (file, field, label)
    'prices': ('scan/quotes.json', 'generated', 'Prices'),
    'scanner': ('scan/index.json', 'generated', 'Scanner'),
    'wire': ('wire.json', 'generated', 'News wire'),
    'news': ('news.json', 'generated', 'News Desk'),
    'dashboard': ('dashboards/live.json', 'generated', 'Market dashboard'),
    'results': ('results/index.json', 'updated', 'Results'),
}


def stamp(f, k):
    try:
        with open(os.path.join(D, f), encoding='utf-8') as fh:
            head = fh.read(4000)                    # the stamp is near the top; avoid parsing 300 KB files
        i = head.find('"' + k + '"')
        if i < 0:
            v = (json.load(open(os.path.join(D, f))) or {}).get(k)
        else:
            v = head[i:].split(':', 1)[1].strip().lstrip('"').split('"', 1)[0]
        return v if v and v[:2] == '20' else None
    except Exception:
        return None


def main():
    out = {'feeds': {k: {'label': lab, 'at': stamp(f, fld)} for k, (f, fld, lab) in FEEDS.items()}}
    p = os.path.join(D, 'status.json')
    try:
        old = json.load(open(p))
    except Exception:
        old = {}
    if old.get('feeds') == out['feeds']:
        return                                       # nothing new: leave the file (no empty commits)
    out['written'] = dt.datetime.now(dt.timezone(dt.timedelta(hours=2))).isoformat(timespec='minutes')
    json.dump(out, open(p, 'w'), indent=1)


if __name__ == '__main__':
    main()
