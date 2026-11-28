import html, re
from dataclasses import dataclass, asdict, field

@dataclass
class Job:
    source: str
    uid: str
    title: str
    employer: str
    location: str
    url: str
    description: str = ""
    salary_min: float | None = None
    salary_max: float | None = None
    salary_estimated: bool = False
    posted: str | None = None      # YYYY-MM-DD
    deadline: str | None = None
    score: int = 0
    reasons: list = field(default_factory=list)
    sponsor: bool | None = None
    first_seen: str | None = None
    deadline_from_text: bool = False
    nation: str | None = None      # Adzuna: England, Scotland, Wales...
    econ: bool | None = None       # is it really about economics? see radar/econ.py
    rules: int = 0                 # version of those rules used for econ

    def to_dict(self):
        d = asdict(self)
        d["description"] = ""   # advert text is used for scoring only, never published
        if self.salary_estimated:   # do not publish predicted salaries
            d["salary_min"] = d["salary_max"] = None
        return d

def clean(text):
    text = html.unescape(text or "")
    text = re.sub(r"<[^>]+>", " ", text)
    return re.sub(r"\s+", " ", html.unescape(text)).strip()
