import datetime as dt, pathlib, unittest, yaml
from radar.econ import is_econ
from radar.model import Job
from radar.sources import parse_rss
from run import process

CFG = yaml.safe_load((pathlib.Path(__file__).parent.parent / "profile.yaml").read_text(encoding="utf-8"))

class T(unittest.TestCase):
    def test_economics_jobs(self):
        for title in ["Economist", "Research Assistant in Economics", "Econometrician", "Macroeconomic Analyst",
                      "Analyst, Monetary Analysis", "Research Officer - Economic Policy", "Remote US Macroeconomist",
                      "HEOR Modeller", "Consultant, Economics", "Assistant Professor - Economics Subject Area",
                      "US Analyst - Firmwide Economic Scenarios", "Associate Economist 2",
                      "PhD Studentship in Economic Studies"]:
            self.assertTrue(is_econ(title), title)

    def test_econometrics_macro_and_time_series(self):
        for title in ["Applied Econometrics Analyst", "Econometria - ricercatore", "Econometr\u00eda: investigador",
                      "Macroeconomics Research Assistant", "Macroeconometrics Researcher", "Macro-financial Analyst",
                      "Macro Forecaster", "Inflation Analyst", "BVAR Modeller", "DSGE Modeller", "Time Series Analyst",
                      "PhD in Time-Series Analysis", "Quantitative Researcher - Time Series", "Nowcasting Analyst"]:
            self.assertTrue(is_econ(title), title)
        for title in ["InSAR Time Series Analyst", "Time Series Database Engineer", "Software Developer, time series",
                      "Precipitation Nowcasting Scientist", "Solar Nowcasting Researcher", "Forecasting Analyst",
                      "Excel Macro Developer"]:
            self.assertFalse(is_econ(title), title)
        self.assertFalse(is_econ("PhD: time series of ground motion", "Example", "satellite remote sensing"))

    def test_other_subjects(self):
        for title in ["Professor in Economic Geology", "Research Assistant, soil microbiomes", "Data Engineer",
                      "PhD in Behavioural Accounting", "Postdoc in socio-economic impacts of wildlife",
                      "Business Development Vice President", "Expression of Interest",
                      "Managing Consultant - Cloud Economics/FinOps", "Teacher - Home Economics"]:
            self.assertFalse(is_econ(title), title)

    def test_school_teaching_is_hidden_but_universities_stay(self):
        for title in ["Economics Teacher", "A-level Economics Teacher - Hammersmith", "Teacher of Economics",
                      "Business and Economics Teacher", "Sessional Tutor - Economics", "Economics Graduate",
                      "History / Economics Graduate"]:
            self.assertFalse(is_econ(title, "Example", "teach economics"), title)
        for title in ["Lecturer in Economics", "Teaching Fellow in Economics", "Graduate Teaching Assistant, Economics"]:
            self.assertTrue(is_econ(title), title)

    def test_other_titles_need_clear_evidence(self):
        self.assertFalse(is_econ("Energy Storage Modeling Analyst", "Example", "degree in economics or engineering"))
        self.assertFalse(is_econ("HR Assistant", "The Brattle Group", "an economic consulting firm"))
        self.assertTrue(is_econ("Research Analyst", "The Brattle Group", "an economic consulting firm"))
        self.assertTrue(is_econ("Research Assistant", "Example University", "Department of Economics project"))
        self.assertTrue(is_econ("Research Analyst", "Oxford Economics"))

    def test_names_do_not_count(self):
        self.assertFalse(is_econ("Marketing Manager", "London School of Economics and Political Science"))
        self.assertFalse(is_econ("Research Assistant", "London School of Economics and Political Science"))
        self.assertFalse(is_econ("Professor of Marketing", "School of Business and Economics"))
        self.assertFalse(is_econ("Office Manager", "The Economist Group", "Join The Economist"))
        self.assertFalse(is_econ("Research Analyst", "NHH Norwegian School of Economics", "accounting"))
        self.assertFalse(is_econ("Lecturer in Marketing", "Faculty of Economics and Business"))

    def test_only_economics_jobs_are_published(self):
        mk = lambda uid, title, desc: Job("t", uid, title, "Example", "London", "https://x/" + uid, desc)
        out = process([mk("1", "Research Assistant", "project for the Department of Economics"), mk("2", "Research Assistant", "chemistry lab")],
                      CFG, {}, dt.date(2026, 11, 28))
        self.assertEqual([(j.uid, j.econ) for j in out], [("1", True)])   # the chemistry job is not published

    def test_research_assistant_is_searched(self):
        self.assertIn("research assistant economics", CFG["search"]["queries"])
        for q in ("economics", "econometrics", "macroeconomics", "time series"):
            self.assertIn(q, CFG["search"]["queries"])
        a = CFG["adzuna"]
        self.assertLessEqual(len(CFG["search"]["queries"]) * len(a["areas"]), a["max_calls_per_run"])

    def test_job_board_feed(self):
        xml = """<rss xmlns:content="http://purl.org/rss/1.0/modules/content/" xmlns:job_listing="https://example.com"><channel><item>
          <title>Research Analyst</title><link>https://example.com/job/1</link><guid>1</guid>
          <pubDate>Sun, 02 Aug 2026 19:43:02 +0000</pubDate><description>short</description>
          <content:encoded>&lt;p&gt;Macroeconomic research&lt;/p&gt;</content:encoded>
          <job_listing:location>Washington, DC</job_listing:location><job_listing:company>IMF</job_listing:company>
          </item></channel></rss>"""
        j = parse_rss({"name": "Example Board", "url": ""}, xml)[0]
        self.assertEqual((j.source, j.employer, j.location, j.posted), ("Example Board", "IMF", "Washington, DC", "2026-08-02"))
        self.assertIn("Macroeconomic", j.description)

if __name__ == "__main__":
    unittest.main()
