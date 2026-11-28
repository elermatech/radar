import datetime as dt, unittest
from radar.deadline import from_text

TODAY = dt.date(2026, 11, 28)

class DeadlineTest(unittest.TestCase):
    def check(self, text, expected, posted="2026-11-20"):
        self.assertEqual(from_text(text, posted, TODAY), expected, text)

    def test_explicit_phrases(self):
        self.check("Closing date: 12 December 2026.", "2026-12-12")
        self.check("Applications close on Friday 4th December", "2026-12-04")
        self.check("Please apply by 7 Dec.", "2026-12-07")
        self.check("The application deadline is the 15th of December 2026", "2026-12-15")

    def test_year_rolls_over(self):
        self.check("Apply before 10 January", "2027-01-10")

    def test_never_guesses(self):
        self.check("Start date: 5 January 2027", None)
        self.check("You will work to tight deadlines. We were founded on 3 May.", None)
        self.check("We encourage you to apply early.", None)
        self.check("Closing date: 31 February 2027", None)
        self.check("Closing date: 1 November 2026", None)
        self.check("", None)

if __name__ == "__main__":
    unittest.main()
