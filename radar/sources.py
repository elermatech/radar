"""Un recolector por fuente. Todos devuelven listas de Job."""
import datetime as dt, os, sys, time
import xml.etree.ElementTree as ET
from email.utils import parsedate_to_datetime
import requests
from .model import Job, clean

HEADERS = {"User-Agent": "RadarEmpleo/0.1 (buscador personal)"}

def _get(url, **kw):
    r = requests.get(url, headers=HEADERS, timeout=30, **kw)
    r.raise_for_status()
    return r

def _uk_date(s):
    try:
        return dt.datetime.strptime(s, "%d/%m/%Y").date().isoformat()
    except (TypeError, ValueError):
        return None

def parse_adzuna(data):
    return [Job("Adzuna", f"adzuna:{x['id']}", clean(x.get("title")),
                (x.get("company") or {}).get("display_name", ""),
                (x.get("location") or {}).get("display_name", ""),
                x.get("redirect_url", ""), clean(x.get("description")),
                x.get("salary_min"), x.get("salary_max"),
                str(x.get("salary_is_predicted")) == "1",
                (x.get("created") or "")[:10] or None)
            for x in data.get("results", [])]

def adzuna(cfg):
    app_id, key = os.getenv("ADZUNA_APP_ID"), os.getenv("ADZUNA_APP_KEY")
    if not (app_id and key):
        raise RuntimeError("faltan ADZUNA_APP_ID / ADZUNA_APP_KEY")
    s = cfg["search"]
    for loc in s["locations"]:
        for q in s["queries"]:
            r = _get("https://api.adzuna.com/v1/api/jobs/gb/search/1", params={
                "app_id": app_id, "app_key": key, "what": q, "where": loc,
                "distance": round(s["radius_miles"] * 1.609),
                "max_days_old": s["max_age_days"], "results_per_page": 50})
            yield from parse_adzuna(r.json())
            time.sleep(2.5)   # margen frente a los límites de la cuenta gratuita

def parse_reed(data):
    return [Job("Reed", f"reed:{x['jobId']}", clean(x.get("jobTitle")),
                x.get("employerName", ""), x.get("locationName", ""),
                x.get("jobUrl", ""), clean(x.get("jobDescription")),
                x.get("minimumSalary"), x.get("maximumSalary"), False,
                _uk_date(x.get("date")), _uk_date(x.get("expirationDate")))
            for x in data.get("results", [])]

def reed(cfg):
    key = os.getenv("REED_API_KEY")
    if not key:
        raise RuntimeError("falta REED_API_KEY")
    s = cfg["search"]
    for loc in s["locations"]:
        for q in s["queries"]:
            r = _get("https://www.reed.co.uk/api/1.0/search", auth=(key, ""), params={
                "keywords": q, "locationName": loc,
                "distanceFromLocation": s["radius_miles"], "resultsToTake": 100})
            yield from parse_reed(r.json())
            time.sleep(1)

def parse_board(ats, token, name, data):
    out = []
    if ats == "greenhouse":
        for x in data.get("jobs", []):
            out.append(Job(name, f"gh:{token}:{x['id']}", x.get("title", ""), name,
                (x.get("location") or {}).get("name", ""), x.get("absolute_url", ""),
                clean(x.get("content"))))
    elif ats == "lever":
        for x in data:
            out.append(Job(name, f"lever:{token}:{x['id']}", x.get("text", ""), name,
                (x.get("categories") or {}).get("location", ""), x.get("hostedUrl", ""),
                clean(x.get("descriptionPlain"))))
    elif ats == "ashby":
        for x in data.get("jobs", []):
            out.append(Job(name, f"ashby:{token}:{x.get('id') or x.get('jobUrl')}", x.get("title", ""), name,
                x.get("location", ""), x.get("jobUrl", ""), clean(x.get("descriptionPlain")),
                posted=(x.get("publishedAt") or "")[:10] or None))
    return out

BOARD_URLS = {
    "greenhouse": "https://boards-api.greenhouse.io/v1/boards/{}/jobs?content=true",
    "lever": "https://api.lever.co/v0/postings/{}?mode=json",
    "ashby": "https://api.ashbyhq.com/posting-api/job-board/{}",
}
ENGLAND = ("london", "england", "cambridge", "oxford", "manchester", "birmingham", "leeds", "bristol")

def boards(cfg):
    for b in cfg.get("company_boards") or []:
        try:
            data = _get(BOARD_URLS[b["ats"]].format(b["token"])).json()
            for j in parse_board(b["ats"], b["token"], b["name"], data):
                if any(w in j.location.lower() for w in ENGLAND):
                    yield j
        except Exception as e:
            print(f"  aviso: {b.get('name')}: {type(e).__name__}", file=sys.stderr)

def parse_rss(feed, content):
    out = []
    for it in ET.fromstring(content).iter("item"):
        link = (it.findtext("link") or "").strip()
        posted = None
        try:
            posted = parsedate_to_datetime(it.findtext("pubDate")).date().isoformat()
        except (TypeError, ValueError):
            pass
        out.append(Job(feed["name"], f"rss:{it.findtext('guid') or link}",
            clean(it.findtext("title")), feed["name"].split(" (")[0],
            feed.get("location", ""), link, clean(it.findtext("description")), posted=posted))
    return out

def rss(cfg):
    ok = 0
    feeds = cfg.get("rss_feeds") or []
    for f in feeds:
        try:
            jobs = parse_rss(f, _get(f["url"]).content)
            ok += 1
            yield from jobs
        except Exception as e:
            print(f"  aviso: {f['name']}: {type(e).__name__}", file=sys.stderr)
    if feeds and not ok:
        raise RuntimeError("ningún feed respondió")

SOURCES = {"Adzuna": adzuna, "Reed": reed, "Portales de empresa": boards, "RSS": rss}
