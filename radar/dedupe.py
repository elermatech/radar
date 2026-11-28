"""Spot the same vacancy advertised more than once (reposts, variants of a company name)."""
import re

# words that vary between reposts and do not tell two employers or two roles apart
EMPLOYER_NOISE = {"the", "ltd", "limited", "plc", "llp", "inc", "sarl", "eu", "uk",
                  "recruitment", "technologies", "technology", "digital", "ai"}
TITLE_NOISE = {"a", "an", "the", "at", "in"}
# too wide to say that two adverts are in the same town
REGIONS = {"uk", "united kingdom", "great britain", "england", "scotland", "wales", "northern ireland"}

def _words(text, drop):
    words = re.findall(r"[a-z0-9]+", (text or "").lower())
    return " ".join([w for w in words if w not in drop] or words)

def _first_place(job):
    return _words(job.location.split(",")[0], ())

def _title(job):
    """The title, without the town in brackets: "Economist (Belfast)" in Belfast is "Economist"."""
    place = _first_place(job)
    text = re.sub(r"\(([^()]*)\)", lambda m: " " if _words(m.group(1), ()) == place else m.group(0), job.title)
    return _words(text, TITLE_NOISE)

def _within(a, b):
    """Is the town of a named in the location of b? "Edinburgh" in "Edinburgh City Centre, Edinburgh"."""
    place = _first_place(a)
    return place not in REGIONS and place in [_words(p, ()) for p in b.location.split(",")]

def exact_key(job):
    """Also the key used to remember when a job was first seen."""
    return "|".join(re.sub(r"\W+", "", s.lower())
                    for s in (job.title, job.employer, job.location.split(",")[0]))

def _pay(a, b):
    """"same", "different" or "unknown". Predicted salaries are ignored."""
    pairs = [(x, y) for x, y in ((a.salary_min, b.salary_min), (a.salary_max, b.salary_max)) if x and y]
    if a.salary_estimated or b.salary_estimated or not pairs:
        return "unknown"
    return "same" if all(abs(x - y) <= 0.02 * max(x, y) for x, y in pairs) else "different"

def is_duplicate(a, b):
    if exact_key(a) == exact_key(b):
        return True
    if _title(a) != _title(b):
        return False
    pay = _pay(a, b)
    if pay == "different":
        return False
    same_text = len(a.description) >= 150 and a.description == b.description
    employer = _words(a.employer, EMPLOYER_NOISE)
    if not (same_text or (employer and employer == _words(b.employer, EMPLOYER_NOISE))):
        return False
    pa, pb = _first_place(a), _first_place(b)
    if pa == pb:
        return True
    if "london" in a.location.lower() and "london" in b.location.lower():
        # two different London areas need more proof than the title and the employer
        return "london" in (pa, pb) or pay == "same" or same_text
    return _within(a, b) or _within(b, a)

def merge(jobs):
    """Return [(job to show, [all its copies])]. The best copy is the one shown."""
    order = sorted(jobs, key=lambda j: j.uid)
    order.sort(key=lambda j: j.posted or "", reverse=True)
    order.sort(key=lambda j: (-j.score, j.deadline is None, -len(j.description)))
    groups = []
    for j in order:
        for shown, copies in groups:
            if any(is_duplicate(j, c) for c in copies):
                copies.append(j)
                if not shown.deadline and j.deadline:
                    shown.deadline, shown.deadline_from_text = j.deadline, j.deadline_from_text
                break
        else:
            groups.append((j, [j]))
    return groups
