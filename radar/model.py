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
    posted: str | None = None      # AAAA-MM-DD
    deadline: str | None = None
    score: int = 0
    reasons: list = field(default_factory=list)
    sponsor: bool | None = None
    first_seen: str | None = None

    def to_dict(self):
        d = asdict(self)
        d["description"] = self.description[:400]
        return d

def clean(text):
    text = html.unescape(text or "")
    text = re.sub(r"<[^>]+>", " ", text)
    return re.sub(r"\s+", " ", html.unescape(text)).strip()
