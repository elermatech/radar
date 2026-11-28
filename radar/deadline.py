"""Finds a closing date only when the advert text states it explicitly. Never guesses."""
import datetime as dt, re

MONTHS = "jan feb mar apr may jun jul aug sep oct nov dec".split()
PHRASE = (r"\b(?:closing date(?: for applications)?|application deadline|deadline(?: for applications)?|"
          r"applications? (?:will )?clos(?:e|es|ing)(?: date)?|apply (?:by|before))\b")
LINK = r"\s*(?:is|will be|on|:|-|–)?\s*(?:(?:mon|tues|wednes|thurs|fri|satur|sun)day,?\s+)?(?:the\s+)?"
DATE = (r"(\d{1,2})(?:st|nd|rd|th)?\s+(?:of\s+)?"
        r"(january|february|march|april|may|june|july|august|september|october|november|december|"
        r"jan|feb|mar|apr|jun|jul|aug|sept|sep|oct|nov|dec)\b\.?(?:,?\s+(20\d\d))?")
PATTERN = re.compile(PHRASE + LINK + DATE, re.I)

def from_text(text, posted, today):
    """posted: YYYY-MM-DD or None. Returns YYYY-MM-DD or None."""
    m = PATTERN.search(text or "")
    if not m:
        return None
    start = dt.date.fromisoformat(posted) if posted else today
    day, month = int(m.group(1)), MONTHS.index(m.group(2)[:3].lower()) + 1
    try:
        found = dt.date(int(m.group(3) or start.year), month, day)
        if not m.group(3) and found < start:    # "apply by 10 January" in a December advert
            found = found.replace(year=start.year + 1)
    except ValueError:
        return None
    # a date before the advert, or far after it, is more likely a misreading
    return found.isoformat() if 0 <= (found - start).days <= 180 else None
