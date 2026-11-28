import datetime as dt, pathlib, unittest, yaml
from radar import sources, sponsors
from radar.model import Job
from radar.score import score
from run import process

CFG = yaml.safe_load((pathlib.Path(__file__).parent.parent / "profile.yaml").read_text(encoding="utf-8"))
def job(title, desc="", uid="1", **kw):
    return Job("t", uid, title, "Example Ltd", "London", "https://example.org", desc, **kw)

class T(unittest.TestCase):
    def test_ranking(self):
        good = score(job("Economist - Monetary Policy", "time series, econometrics, forecasting"), CFG)[0]
        senior = score(job("Head of Economics", "macroeconomics. PhD required"), CFG)[0]
        self.assertGreater(good, 80); self.assertLess(senior, 20)
    def test_unrelated_is_zero(self):
        self.assertEqual(score(job("Junior Chef", "graduate welcome"), CFG)[0], 0)
    def test_word_boundaries(self):
        r = dict(score(job("Economist", "international leadership"), CFG)[1])
        self.assertNotIn("intern", r); self.assertNotIn("lead", r)
    def test_process_dedup_and_expiry(self):
        d = "monetary policy time series"
        out = process([job("Economist", d, "a"), job("Economist", d + " more", "b"),
                       job("Macro Economist", d, "c", deadline="2000-01-01")], CFG, {}, dt.date(2026, 11, 28))
        self.assertEqual([j.uid for j in out], ["b"])
    def test_parsers(self):
        a = sources.parse_adzuna({"results": [{"id": 1, "title": "<strong>Economist</strong>", "salary_is_predicted": "1"}]})
        self.assertEqual((a[0].title, a[0].salary_estimated), ("Economist", True))
        r = sources.parse_reed({"results": [{"jobId": 2, "jobTitle": "Analyst", "date": "27/11/2026"}]})
        self.assertEqual(r[0].posted, "2026-11-27")
        x = sources.parse_rss({"name": "Uni"}, b"<rss><channel><item><title>T</title><link>https://x</link></item></channel></rss>")
        self.assertEqual(x[0].title, "T")
        g = sources.parse_board("greenhouse", "x", "X", {"jobs": [{"id": 3, "title": "E", "content": "&lt;p&gt;hi&lt;/p&gt;"}]})
        self.assertEqual(g[0].description, "hi")
    def test_sponsors(self):
        reg = sponsors.parse("Organisation Name,Route\nExample (UK) Limited,Skilled Worker\n")
        self.assertIn(sponsors.normalise("Example Ltd"), reg)

if __name__ == "__main__":
    unittest.main()
