# Radar: economics jobs

A small static job board. A daily script searches Adzuna for UK jobs, reads one job feed, scores them
by keyword (`profile.yaml`), removes repeated adverts and builds the site.
Only the job facts (title, employer, location, date, advertised salary) and a link to the advert are published.

## Sources
Jobs by [Adzuna](https://www.adzuna.co.uk), through its official API. It needs a free key.
Each update makes at most 20 API calls (`adzuna` in `profile.yaml`).
Advertised salaries are shown when the advert gives one; estimated salaries are not published.
It also reads the RSS job feed that [The Economic Misfit](https://theeconomicmisfit.com/econjobboard/) offers on its job board.

## Other websites (private import)
Drag "Send to Radar" to your bookmarks bar. On jobs.ac.uk, INOMICS, EconJobMarket, EURAXESS,
The Economic Misfit, FindAPhD, Academic Positions or Bank of England careers, click it on a list to import the jobs
shown, or on one job's page to import it with its deadline. It reads only the page you are viewing
and makes no requests of its own. Other websites get a general reader; add dedicated ones in
`site/sites.js`. Imported jobs are kept in your browser only: they are not uploaded, published or
shared, and they are not scored. Choose one or more areas with the buttons above the list.

## Only economics jobs
Radar shows a job when its title is about economics, or when it is a research or analysis role whose
advert clearly works on economics (or whose employer is an economics organisation). School teaching and
tutoring are left out; university posts stay. "A degree in economics or similar" is not enough, and
names such as "London School of Economics" do not count. The patterns are in `radar/econ.py` and
`site/sites.js`. The one exception: a job you import from its own page was picked by you, so it is added.

## Keys
Online: add `ADZUNA_APP_ID` and `ADZUNA_APP_KEY` as repository secrets
(Settings > Secrets and variables > Actions). On your computer: put them in `.env`.
Never commit `.env` or paste keys into a file in this repository.

## Run locally
    pip install -r requirements.txt
    python run.py update
    python run.py serve      # http://localhost:8000

On Windows you can double-click `1_Actualizar.bat` (update) and `2_Abrir_web.bat` (open).

## Limitations
- One main source and a capped number of searches, so this is not a complete view of the market.
- Keyword scoring does not understand requirements or negation.
- Always check the original advert.
