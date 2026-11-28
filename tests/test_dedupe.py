import unittest
from radar.dedupe import merge
from radar.model import Job

def job(uid, title, employer, location="London, UK", **kw):
    return Job("Adzuna", uid, title, employer, location, "https://example.org", **kw)

def shown(*jobs):
    return len(merge(list(jobs)))

class T(unittest.TestCase):
    def test_company_name_variants(self):
        self.assertEqual(shown(job("a", "Economist II", "Amazon EU SARL "), job("b", "Economist II", "Amazon")), 1)
        self.assertEqual(shown(job("a", "Data Engineer", "VIQU IT"),
                               job("b", "Data Engineer", "VIQU IT Recruitment", "The City, Central London")), 1)

    def test_london_areas_with_same_pay(self):
        pay = lambda low: {"salary_min": low, "salary_max": 109928}
        self.assertEqual(shown(
            job("a", "Econometrician- MMM", "Randstad Technologies Recruitment", "Farringdon, Central London", **pay(95940)),
            job("b", "Econometrician- MMM", "Randstad Technologies", **pay(95992)),
            job("c", "Econometrician- MMM", "Randstad Digital", "South East London, London", **pay(95992))), 1)

    def test_punctuation_and_filler_words(self):
        self.assertEqual(shown(job("a", "Economics Teacher | Secondary School in Newham", "X"),
                               job("b", "Economics Teacher | Secondary School | Newham", "X")), 1)

    def test_same_town_written_in_two_ways(self):
        self.assertEqual(shown(job("a", "Associate Economist 2", "Hackajob Ltd", "Edinburgh City Centre, Edinburgh"),
                               job("b", "Associate Economist 2", "Hackajob Ltd", "Edinburgh, Scotland")), 1)
        self.assertEqual(shown(job("a", "Economist", "VANRATH", "Belfast, Northern Ireland"),
                               job("b", "Economist (Belfast)", "VANRATH", "Belfast, Northern Ireland")), 1)
        self.assertEqual(shown(job("a", "Economists for AI Training", "Weekday AI", "UK"),
                               job("b", "Economists for AI Training", "Weekday", "UK")), 1)
        self.assertEqual(shown(job("a", "Economist", "X", "Leeds, England"),
                               job("b", "Economist", "X", "York, England")), 2)

    def test_different_roles_are_kept(self):
        self.assertEqual(shown(job("a", "Financial Economist", "Fideres"),
                               job("b", "Senior Financial Economist", "Fideres")), 2)
        self.assertEqual(shown(job("a", "Economist", "Schroders"),
                               job("b", "Economist", "International Coffee Organisation")), 2)
        self.assertEqual(shown(job("a", "Economist", "X", salary_min=30000),
                               job("b", "Economist", "X", "Camden, London", salary_min=60000)), 2)
        self.assertEqual(shown(job("a", "Economist", "X", "Camden, London"),
                               job("b", "Economist", "X", "Hackney, East London")), 2)
        self.assertEqual(shown(job("a", "Economist", "X", "Leeds, West Yorkshire"),
                               job("b", "Economist", "X", "Bristol, South West England")), 2)

    def test_same_advert_under_another_name(self):
        text = "monetary policy " * 20
        self.assertEqual(shown(job("a", "Economist", "Agency One", description=text),
                               job("b", "Economist", "Agency Two", description=text)), 1)

    def test_deadline_is_kept(self):
        groups = merge([job("a", "Economist", "X", score=50), job("b", "Economist", "X", score=40, deadline="2026-12-10")])
        self.assertEqual((groups[0][0].uid, groups[0][0].deadline), ("a", "2026-12-10"))

if __name__ == "__main__":
    unittest.main()
