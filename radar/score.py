"""Transparent keyword scoring: every point is explained."""
import re

def _has(term, text):
    # word boundary at the start; suffixes allowed (econometric -> econometrics)
    tail = r"\b" if term in ("intern", "lead", "msc") else ""
    return re.search(r"\b" + re.escape(term) + tail, text) is not None

def score(job, cfg):
    c = cfg["scoring"]
    title = job.title.lower().replace("’", "'")
    desc = job.description.lower()
    if "economist" in job.employer.lower():   # "The Economist" is a company, not the role
        desc = desc.replace("economist", " ")
    text = f"{title} {desc}".replace("’", "'")
    raw, reasons, matched = 0, [], 0
    for term, pts in c["keywords"].items():
        if _has(term, text):
            p = pts * 2 if _has(term, title) else pts
            raw += p; matched += 1; reasons.append([term, p])
    if not matched:                      # no topic match: drop
        return 0, []
    for group, where in (("title_penalties", title), ("text_penalties", text), ("boosts", text)):
        for term, pts in c[group].items():
            if _has(term, where):
                raw += pts; reasons.append([term, pts])
    if "london" in job.location.lower():
        raw += c["london_bonus"]; reasons.append(["London", c["london_bonus"]])
    value = max(0, min(100, round(100 * raw / c["full_score"])))
    return value, sorted(reasons, key=lambda r: -abs(r[1]))
