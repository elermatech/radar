import datetime as dt, pathlib, unittest, yaml
from unittest import mock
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
    def test_teamtailor_england_only(self):
        item = lambda g, city, pc: f"<item><title>Economist {g}</title><link>https://x/{g}</link><guid>{g}</guid><pubDate>Tue, 24 Nov 2026 14:43:42 +0000</pubDate><tt:locations><tt:location><tt:zip>{pc}</tt:zip><tt:city>{city}</tt:city><tt:country>United Kingdom</tt:country></tt:location></tt:locations></item>"
        xml = ('<rss version="2.0" xmlns:tt="https://teamtailor.com/locations"><channel>'
               + item(1, "London", "W1G 0JD") + item(2, "Edinburgh", "EH1 1AA") + item(3, "", "CF10 1AA")
               + item(4, "Gloucester", "GL1 1AA") + "</channel></rss>").encode()
        out = sources.parse_teamtailor({"name": "X"}, xml)
        self.assertEqual([j.location for j in out], ["London", "Gloucester"])
        self.assertEqual(out[0].posted, "2026-11-24")
        self.assertEqual(out[0].to_dict()["description"], "")

    def test_adzuna_whole_uk_and_no_estimates(self):
        row = lambda i, area: {"id": i, "title": "Economist", "location": {"area": area},
                               "salary_min": 40000, "salary_is_predicted": "1"}
        out = sources.parse_adzuna({"results": [row(1, ["UK", "London"]), row(2, ["UK", "Scotland"]), row(3, ["UK"])]})
        self.assertEqual([j.nation for j in out], ["London", "Scotland", None])
        self.assertIsNone(out[0].to_dict()["salary_min"])

    def test_adzuna_call_cap(self):
        reply = mock.Mock(**{"json.return_value": {"results": []}})
        with mock.patch.dict("os.environ", {"ADZUNA_APP_ID": "x", "ADZUNA_APP_KEY": "y"}), \
             mock.patch.object(sources, "_get", return_value=reply) as get, mock.patch.object(sources.time, "sleep"):
            list(sources.adzuna(CFG))
        self.assertEqual(get.call_count, CFG["adzuna"]["max_calls_per_run"])

    def test_employer_name_is_not_a_keyword(self):
        j = Job("t", "1", "Office Manager", "The Economist Group", "London", "https://x", "Join The Economist")
        self.assertEqual(score(j, CFG)[0], 0)

    def test_sponsors(self):
        reg = sponsors.parse("Organisation Name,Route\nExample (UK) Limited,Skilled Worker\n")
        self.assertIn(sponsors.normalise("Example Ltd"), reg)

if __name__ == "__main__":
    unittest.main()
