"""Is a job really about economics? Radar only shows jobs that pass.
site/sites.js has the same patterns for imported jobs: change both together."""
import re

RULES = 2   # raise this number when the patterns change, so saved jobs are checked again

# Names that contain "Economics" but hire for every discipline
IGNORE = re.compile(r"(london|norwegian|stockholm) school of economics( and political science)?|university of economics( and business)?|(faculty|school) of economics\s*(and|&)\s*business|(school|faculty|college|department) of business\s*(and|&)\s*economics|home economics", re.I)
# Never shown: school teaching, tutoring, and other meanings of "economics"
NOT_WANTED = re.compile(r"\bteachers?\b|\btutors?\b|\ba[\s-]?level\b|\bsixth form\b|\bcover supervisor\b|^\W*(\w+\s*/\s*)?economics graduates?\W*$|\bcloud economics\b|\bfinops\b|\brecruitment consultant\b", re.I)
# 1) The job title itself is about economics
TITLE = re.compile(r"\b(economics|economists?|econometr\w*|(macro|micro)[\s-]?econom\w*|monetary|central bank\w*|econom[ií]a|heor|economic (research|analy\w*|policy|model\w*|consult\w*|theory|forecast\w*|advis\w*|scenarios?|affairs|studies|history)|macro[\s-]?financ\w*|macro (research\w*|strateg\w*|analyst|forecast\w*)|inflation (research\w*|analy\w*|forecast\w*|model\w*)|bvar|dsge)\b", re.I)
#    ...or about time series or nowcasting, unless it is clearly another science or a software job
METHOD = re.compile(r"\btime[\s-]series\b|\bnow[\s-]?cast\w*", re.I)
NOT_IN_TITLE = re.compile(r"\b(database|developer|software|engineer\w*|weather|solar|ocean\w*|clinical|ecolog\w*|hydro\w*)\b", re.I)
OTHER_SCIENCE = re.compile(r"\b(satellite|remote[\s-]sensing|insar|earth observation|hydrolog\w*|geophys\w*|geoscien\w*|astronom\w*|astrophys\w*|neuroscien\w*|neuroimag\w*|eeg|genom\w*|meteorolog\w*|precipitation|rainfall|seismi\w*|glaci\w*|biomedic\w*)\b", re.I)
# 2) Or it is a research or analysis role...
ROLE = re.compile(r"\b(research (assistant|associate|fellow|analyst|officer|intern)|researcher|pre-?doc\w*|post-?doc\w*|doctoral|phd|analyst|forecast\w*|modell?er|quantitative)\b", re.I)
#    ...whose advert clearly works on economics ("a degree in economics or similar" is not enough)
EVIDENCE = re.compile(r"\b(econometr\w*|(macro|micro)[\s-]?econom\w*|monetary (policy|economics|analysis|union|transmission)|central bank\w*|economists?|(department|school|faculty|institute|centre|center) (of|for) economics?|economic (research|analy\w*|consult\w*|policy|model\w*|theory|forecast\w*)|economics (research|team|department|consult\w*|project))\b", re.I)
#    ...or whose employer is an economics organisation
FIRM = re.compile(r"\beconomics\b|\beconomic (research|consult\w*)\b", re.I)

def is_econ(title, employer="", text=""):
    if NOT_WANTED.search(title or ""):
        return False
    name, employer, text = (IGNORE.sub(" ", s or "") for s in (title, employer, text))
    if "economist" in employer.lower():    # "The Economist" is a company, not the role
        name, employer, text = (re.sub("economist", " ", s, flags=re.I) for s in (name, employer, text))
    if TITLE.search(name):
        return True
    if METHOD.search(name) and not NOT_IN_TITLE.search(name) and not OTHER_SCIENCE.search(f"{name} . {employer} . {text}"):
        return True
    if not ROLE.search(name):
        return False
    return bool(EVIDENCE.search(f"{employer} . {text}") or FIRM.search(employer))
