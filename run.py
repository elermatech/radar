#!/usr/bin/env python3
"""Usage:  python run.py update   (download and score)
          python run.py dedupe   (remove repeated adverts from the saved jobs; no downloads)
          python run.py serve    (open http://localhost:8000)"""
import datetime as dt, functools, http.server, json, os, pathlib, sys
import yaml
from radar import sources, sponsors
from radar.score import score
from radar.deadline import from_text
from radar.dedupe import exact_key, merge
from radar.econ import is_econ, RULES
from radar.model import Job

ROOT = pathlib.Path(__file__).parent
OUT = ROOT / "site" / "offers.json"
SEEN = ROOT / "data" / "seen.json"

def load_env():
    f = ROOT / ".env"
    if f.exists():
        for line in f.read_text(encoding="utf-8-sig").splitlines():
            if "=" in line and not line.startswith("#"):
                k, v = line.split("=", 1)
                os.environ.setdefault(k.strip(), v.strip())

def process(jobs, cfg, seen, today):
    """Score, filter, de-duplicate and record when each job was first seen."""
    relevant, ids = [], set()
    limit = (today - dt.timedelta(days=cfg["search"]["max_age_days"])).isoformat()
    for j in jobs:
        if j.uid in ids or not j.url.startswith(("https://", "http://")):
            continue
        ids.add(j.uid)
        if not j.deadline:
            j.deadline = from_text(f"{j.title}. {j.description}", j.posted, today)
            j.deadline_from_text = j.deadline is not None
        if (j.deadline and j.deadline < today.isoformat()) or (j.posted and j.posted < limit):
            continue
        j.score, j.reasons = score(j, cfg)
        j.econ, j.rules = is_econ(j.title, j.employer, j.description), RULES
        if not j.econ or j.score < cfg["scoring"]["min_score"]:
            continue
        relevant.append(j)
    result = []
    for j, copies in merge(relevant):
        keys = [exact_key(c) for c in copies]
        first = min((seen[k] for k in keys if k in seen), default=today.isoformat())
        seen.update(dict.fromkeys(keys, first))
        j.first_seen = first
        result.append(j)
    return sorted(result, key=lambda j: (-j.score, j.title))

def dedupe():
    """Apply the repeated-advert filter to the saved jobs, without downloading anything."""
    data = json.loads(OUT.read_text(encoding="utf-8"))
    before, result = len(data["jobs"]), []
    for j, copies in merge([Job(**x) for x in data["jobs"]]):
        j.first_seen = min((c.first_seen for c in copies if c.first_seen), default=j.first_seen)
        if j.rules != RULES:     # saved under older rules: only the matched words are left to judge
            j.econ, j.rules = is_econ(j.title, j.employer, " . ".join(r[0] for r in j.reasons)), RULES
        if j.econ:
            result.append(j)
    data["jobs"] = [j.to_dict() for j in sorted(result, key=lambda j: (-j.score, j.title))]
    OUT.write_text(json.dumps(data, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"{before - len(result)} repeated or non-economics adverts removed; {len(result)} jobs left")

def update():
    load_env()
    cfg = yaml.safe_load((ROOT / "profile.yaml").read_text(encoding="utf-8"))
    jobs, status = [], {}
    for name, fn in sources.SOURCES.items():
        setting = {"Employer feeds": "teamtailor_feeds", "Company boards": "company_boards", "RSS": "rss_feeds"}.get(name)
        if setting and not cfg.get(setting):
            continue                    # nothing configured
        needs = {"Adzuna": "ADZUNA_APP_ID", "Reed": "REED_API_KEY"}.get(name)
        if needs and not os.getenv(needs):
            continue                    # optional source: skipped without a key
        found = []
        try:
            for j in fn(cfg):
                found.append(j)
            status[name] = f"ok ({len(found)})"
        except Exception as e:          # never print the URL: it contains the key
            msg = str(e) if isinstance(e, RuntimeError) else f"{type(e).__name__} {getattr(getattr(e, 'response', None), 'status_code', '')}".strip()
            status[name] = f"error: {msg} ({len(found)} fetched)"
        print(f"{name}: {status[name]}")
        jobs += found
    if not jobs:
        sys.exit("No source returned any jobs; keeping the previous site.")
    seen = json.loads(SEEN.read_text(encoding="utf-8")) if SEEN.exists() else {}
    result = process(jobs, cfg, seen, dt.date.today())
    if cfg.get("sponsor_check"):
        try:
            reg = sponsors.load()
            for j in result:
                # None = unknown; we never claim an employer cannot sponsor
                j.sponsor = True if sponsors.normalise(j.employer) in reg else None
        except Exception as e:
            print(f"Sponsor register unavailable: {type(e).__name__}")
    OUT.write_text(json.dumps({"updated": dt.datetime.now(dt.timezone.utc).isoformat(timespec="minutes"),
        "demo": False, "sources": status, "jobs": [j.to_dict() for j in result]}, ensure_ascii=False, indent=1), encoding="utf-8")
    SEEN.parent.mkdir(exist_ok=True)
    SEEN.write_text(json.dumps(seen, indent=0), encoding="utf-8")
    print(f"{len(result)} relevant jobs -> {OUT}")

def serve():
    handler = functools.partial(http.server.SimpleHTTPRequestHandler, directory=str(ROOT / "site"))
    print("Open http://localhost:8000  (Ctrl+C to quit)")
    http.server.ThreadingHTTPServer(("127.0.0.1", 8000), handler).serve_forever()

if __name__ == "__main__":
    {"update": update, "dedupe": dedupe, "serve": serve}.get(sys.argv[1] if len(sys.argv) > 1 else "", lambda: print(__doc__))()
