"""LRC Scheduler — starts every scheduled workflow on time.

Why: GitHub runs `schedule:` triggers best-effort. Since 22 Nov 2026 it has been
firing this repository's schedules only a few times a day (the 15-minute live
wire ran ~3 times a day, the scanner 8-10 hours late or not at all), so the site
went stale while every run that did start succeeded.

How: this script runs inside .github/workflows/scheduler.yml for ~5h40m, then
that workflow starts itself again. Every 2 minutes it:
  1. reads the `cron:` lines of every workflow in .github/workflows (the schedule
     stays written in each workflow file — one source of truth; GitHub's own
     schedule still fires too, as a backup),
  2. finds each workflow's most recent due time,
  3. starts the workflow (workflow_dispatch) if no successful/running run was
     created since that due time — at most ONE waiting run per concurrency group,
     because GitHub cancels a waiting run when another joins the same group.

Needs: GITHUB_TOKEN with actions: write, GITHUB_REPOSITORY, pip croniter.
"""
import datetime as dt
import glob
import json
import os
import re
import sys
import time
import urllib.request
import urllib.error

from croniter import croniter

REPO = os.environ.get("GITHUB_REPOSITORY", "LeagoRifumo/lrc-website")
TOKEN = os.environ.get("GITHUB_TOKEN", "")
API = "https://api.github.com/repos/" + REPO
SELF = ".github/workflows/scheduler.yml"
GRACE = dt.timedelta(minutes=4)        # give GitHub's own schedule a moment first
POLL = 120                             # seconds between checks
WAITING = {"queued", "pending", "waiting", "requested"}
# when several are due and the shared queue is free, start the most important first
PRIORITY = ["scanner.yml", "results.yml", "daily.yml", "statements.yml",
            "macro-scan.yml", "live-wire.yml", "health.yml"]


def log(*a):
    print(dt.datetime.now(dt.timezone.utc).strftime("%H:%M:%S"), *a, flush=True)


def gh(method, path, body=None):
    req = urllib.request.Request(API + path, method=method,
                                 data=json.dumps(body).encode() if body is not None else None)
    req.add_header("Authorization", "Bearer " + TOKEN)
    req.add_header("Accept", "application/vnd.github+json")
    req.add_header("X-GitHub-Api-Version", "2022-11-28")
    with urllib.request.urlopen(req, timeout=30) as r:
        raw = r.read()
        return json.loads(raw) if raw else {}


def parse_ts(s):
    return dt.datetime.fromisoformat(s.replace("Z", "+00:00"))


def load_workflows(root="."):
    """{path: {"crons": [...], "group": str|None, "dispatch": bool}}"""
    wfs = {}
    for f in sorted(glob.glob(os.path.join(root, ".github/workflows/*.yml"))):
        rel = os.path.relpath(f, root).replace(os.sep, "/")
        if rel == SELF:
            continue
        s = open(f, encoding="utf-8").read()
        crons = re.findall(r"^\s*-\s*cron:\s*['\"]([^'\"]+)['\"]", s, re.M)
        if not crons:
            continue
        g = re.search(r"concurrency:\s*\n\s*group:\s*([\w.-]+)", s)
        wfs[rel] = {"crons": crons, "group": g.group(1) if g else None,
                    "dispatch": "workflow_dispatch" in s}
    return wfs


def last_due(crons, now):
    """Most recent scheduled time (UTC) at or before now."""
    base = now.replace(tzinfo=None)
    return max(croniter(c, base).get_prev(dt.datetime) for c in crons).replace(tzinfo=dt.timezone.utc)


class State:
    def __init__(self, wfs):
        self.wfs = wfs
        self.runs = {}           # run id -> run (recent runs of watched workflows)

    def absorb(self, runs):
        for r in runs:
            if r.get("path") in self.wfs:
                self.runs[r["id"]] = r

    def prime(self):
        for path in self.wfs:
            name = path.rsplit("/", 1)[1]
            try:
                self.absorb(gh("GET", f"/actions/workflows/{name}/runs?per_page=20")["workflow_runs"])
            except Exception as e:  # noqa: BLE001
                log("prime failed", name, e)

    def refresh(self):
        self.absorb(gh("GET", "/actions/runs?per_page=100")["workflow_runs"])
        cutoff = dt.datetime.now(dt.timezone.utc) - dt.timedelta(days=3)
        self.runs = {k: r for k, r in self.runs.items() if parse_ts(r["created_at"]) > cutoff}

    def of(self, path):
        return [r for r in self.runs.values() if r["path"] == path]

    def satisfied(self, path, since):
        """A run created since `since` that was not cancelled."""
        return any(parse_ts(r["created_at"]) >= since and r.get("conclusion") != "cancelled"
                   for r in self.of(path))

    def active(self, path):
        return any(r["status"] != "completed" for r in self.of(path))

    def group_waiting(self, group):
        return any(r["status"] in WAITING and self.wfs[r["path"]]["group"] == group
                   for r in self.runs.values())


def dispatch(path):
    name = path.rsplit("/", 1)[1]
    gh("POST", f"/actions/workflows/{name}/dispatches", {"ref": "main"})
    log("started", name)


def other_scheduler_running():
    me = int(os.environ.get("GITHUB_RUN_ID", "0") or 0)
    runs = gh("GET", "/actions/workflows/scheduler.yml/runs?per_page=10")["workflow_runs"]
    return [r["id"] for r in runs if r["status"] == "in_progress" and r["id"] != me and r["id"] < me]


def tick(st, now):
    due = []
    for path, w in st.wfs.items():
        if not w["dispatch"]:
            continue
        slot = last_due(w["crons"], now)
        if now - slot < GRACE or st.satisfied(path, slot) or st.active(path):
            continue
        due.append(path)
    due.sort(key=lambda p: PRIORITY.index(p.rsplit("/", 1)[1]) if p.rsplit("/", 1)[1] in PRIORITY else 99)
    busy_groups = set()
    for path in due:
        g = st.wfs[path]["group"]
        if g and (g in busy_groups or st.group_waiting(g)):
            continue          # one waiting run per group, or GitHub cancels it
        try:
            dispatch(path)
        except urllib.error.HTTPError as e:
            log("dispatch failed", path, e.code, e.read()[:200])
            continue
        if g:
            busy_groups.add(g)
        # count it now so the next tick doesn't start it again before the API shows it
        fake = {"id": -int(time.time() * 1000) - len(st.runs), "path": path, "status": "queued",
                "conclusion": None, "created_at": now.isoformat()}
        st.runs[fake["id"]] = fake


def main():
    minutes = float(sys.argv[1]) if len(sys.argv) > 1 else 340
    dry = "--dry" in sys.argv
    if not dry and other_scheduler_running():
        log("another scheduler is already running — exiting")
        return False
    wfs = load_workflows()
    log("watching:", ", ".join(f"{p.rsplit('/',1)[1]}={w['crons']}" for p, w in wfs.items()))
    st = State(wfs)
    st.prime()
    end = time.time() + minutes * 60
    while True:
        now = dt.datetime.now(dt.timezone.utc)
        try:
            st.refresh()
            # drop placeholders once real runs are visible
            for k in [k for k, r in st.runs.items() if k < 0 and now - parse_ts(r["created_at"]) > dt.timedelta(minutes=6)]:
                st.runs.pop(k, None)
            if dry:
                for path, w in wfs.items():
                    slot = last_due(w["crons"], now)
                    print(f"{path:38s} due {slot:%d %b %H:%M}Z  ok={st.satisfied(path, slot)}  active={st.active(path)}")
                return False
            tick(st, now)
        except Exception as e:  # noqa: BLE001 — keep the loop alive
            log("tick error", repr(e)[:300])
        if time.time() + POLL > end:
            break
        time.sleep(POLL)
    log("done — the workflow restarts the scheduler")
    return True


if __name__ == "__main__":
    full = main()
    out = os.environ.get("GITHUB_OUTPUT")
    if out:   # only a scheduler that ran its full loop starts the next one
        with open(out, "a") as f:
            f.write(f"restart={'true' if full else 'false'}\n")
