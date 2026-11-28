"""Cruce con el registro oficial de empleadores con licencia de patrocinio."""
import csv, io, re
import requests

PAGE = "https://www.gov.uk/government/publications/register-of-licensed-sponsors-workers"
SUFFIX = r"\b(limited|ltd|plc|llp|llc|inc|uk|the)\b"

def normalise(name):
    n = re.sub(r"[^a-z0-9 ]", " ", name.lower().replace("&", " and "))
    return " ".join(re.sub(SUFFIX, " ", n).split())

def parse(text):
    out = set()
    for row in csv.DictReader(io.StringIO(text)):
        if "skilled worker" in (row.get("Route") or "").lower():
            out.add(normalise(row.get("Organisation Name") or ""))
    out.discard("")
    return out

def load():
    page = requests.get(PAGE, timeout=30); page.raise_for_status()
    m = re.search(r'https://assets\.publishing\.service\.gov\.uk/[^"\']+\.csv', page.text)
    if not m:
        raise RuntimeError("no encuentro el CSV en GOV.UK")
    r = requests.get(m.group(0), timeout=120); r.raise_for_status()
    result = parse(r.content.decode("utf-8-sig", "replace"))
    if not result:
        raise RuntimeError("el CSV no tiene el formato esperado")
    return result
