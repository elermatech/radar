# Radar: economics jobs in England

A small static job board. A daily script reads employers' public job feeds, keeps
jobs in England, scores them by keyword (`profile.yaml`) and builds the site.
Only the job facts (title, employer, location, date, advertised salary) and a link to the advert are published.

## Sources
Jobs by [Adzuna](https://www.adzuna.co.uk), through its official API. It needs a free key.
Each update makes at most 20 API calls (`adzuna` in `profile.yaml`).
Advertised salaries are shown when the advert gives one; estimated salaries are not published.

## jobs.ac.uk (private import)
Open "Import jobs.ac.uk jobs", copy job cards on jobs.ac.uk and paste them in the box,
or load a saved alert e-mail (.eml). Imported jobs are kept in your browser only: they are
not uploaded, published or shared, and they are not scored. This also works by opening
`site/index.html` directly. The online site and the local file keep separate lists.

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
