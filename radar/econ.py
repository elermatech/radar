"""Is a job about economics? Used by the "Economics only" filter.
site/sites.js has the same two patterns for imported jobs: change both together."""
import re

# Names that contain "Economics" but hire for every discipline
IGNORE = re.compile(r"(london|norwegian|stockholm) school of economics( and political science)?|university of economics( and business)?|(faculty|school) of economics\s*(and|&)\s*business|(school|faculty|college|department) of business\s*(and|&)\s*economics|home economics", re.I)
ECON = re.compile(r"\b(economics|economists?|econometric\w*|(macro|micro)[\s-]?econom\w*|monetary|central bank\w*|econom[ií]a|"
                  r"(health|financial|applied|labou?r) economic\w*|economic (research|analy\w+|policy|model\w*|consult\w+|impact|theory|forecast\w*)|"
                  r"macro (research|strateg\w+))\b", re.I)

def is_econ(title, employer="", text=""):
    words = IGNORE.sub(" ", f"{title} . {employer} . {text}")
    if "economist" in (employer or "").lower():    # "The Economist" is a company, not the role
        words = re.sub("economist", " ", words, flags=re.I)
    return ECON.search(words) is not None
