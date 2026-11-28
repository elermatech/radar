import datetime as dt, pathlib, unittest, yaml
from radar.econ import is_econ
from radar.model import Job
from run import process

CFG = yaml.safe_load((pathlib.Path(__file__).parent.parent / "profile.yaml").read_text(encoding="utf-8"))

class T(unittest.TestCase):
    def test_economics_jobs(self):
        for title in ["Economist", "Research Assistant in Economics", "Econometrician", "Macroeconomic Analyst",
                      "Analyst, Monetary Analysis", "Research Officer - Economic Policy", "Business and Economics Teacher"]:
            self.assertTrue(is_econ(title), title)

    def test_other_subjects(self):
        for title in ["Professor in Economic Geology", "Research Assistant, soil microbiomes",
                      "PhD in Behavioural Accounting", "Postdoc in socio-economic impacts of wildlife"]:
            self.assertFalse(is_econ(title), title)

    def test_names_do_not_count(self):
        self.assertFalse(is_econ("Marketing Manager", "London School of Economics and Political Science"))
        self.assertFalse(is_econ("Professor of Marketing", "School of Business and Economics"))
        self.assertFalse(is_econ("Office Manager", "The Economist Group", "Join The Economist"))
        self.assertFalse(is_econ("PhD in Accounting and Law", "NHH Norwegian School of Economics"))
        self.assertFalse(is_econ("Lecturer in Marketing", "Faculty of Economics and Business"))
        self.assertTrue(is_econ("Research Assistant", "London School of Economics", "Department of Economics project"))

    def test_process_marks_each_job(self):
        mk = lambda uid, title, desc: Job("t", uid, title, "Example", "London", "https://x/" + uid, desc)
        out = process([mk("1", "Research Assistant", "economics project"), mk("2", "Research Assistant", "chemistry lab")],
                      CFG, {}, dt.date(2026, 11, 28))
        self.assertEqual({j.uid: j.econ for j in out}.get("1"), True)
        self.assertNotIn(True, [j.econ for j in out if j.uid == "2"])

    def test_research_assistant_is_searched(self):
        self.assertIn("research assistant economics", CFG["search"]["queries"])
        self.assertIn("economics", CFG["search"]["queries"])
        a = CFG["adzuna"]
        self.assertLessEqual(len(CFG["search"]["queries"]) * len(a["areas"]), a["max_calls_per_run"])

if __name__ == "__main__":
    unittest.main()
