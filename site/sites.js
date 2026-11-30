/* Turns what the "Send to Radar" bookmark collects into jobs, and works out geographic areas.
   To support a new website, add it to SITES. The bookmark does not need to change. */
(function (root) {
  const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
  const DEADLINE_WORDS = /(application deadline|deadline|closing date|apply before|applications? close|closes)/i;
  const NOT_A_JOB = /^(read more|apply( now)?|save|share|view( job| more| details)?|more( info)?|details|see all.*|next|previous|log ?in|sign (in|up)|register)$/i;

  function iso(y, m, d) {
    const t = new Date(Date.UTC(y, m, d));
    return m >= 0 && t.getUTCMonth() === m && t.getUTCDate() === d ? t.toISOString().slice(0, 10) : null;
  }

  /* Only dates that include a year. usOrder is for sites that write month/day/year. */
  function parseDate(text, usOrder) {
    const s = String(text || '');
    let m;
    if ((m = /\b(20\d\d)-(\d\d)-(\d\d)/.exec(s))) return iso(+m[1], m[2] - 1, +m[3]);
    if ((m = /\b(\d{1,2})(?:st|nd|rd|th)?[\s-]+(?:of\s+)?([A-Za-z]{3,9})\.?,?[\s-]+(20\d\d)\b/.exec(s)))
      return iso(+m[3], MONTHS.indexOf(m[2].slice(0, 3).toLowerCase()), +m[1]);
    if ((m = /\b([A-Za-z]{3,9})\.?\s+(\d{1,2})(?:st|nd|rd|th)?,?\s+(20\d\d)\b/.exec(s)))
      return iso(+m[3], MONTHS.indexOf(m[1].slice(0, 3).toLowerCase()), +m[2]);
    if ((m = /\b(\d{1,2})[\/.-](\d{1,2})[\/.-](20\d\d)\b/.exec(s)))
      return usOrder ? iso(+m[3], m[1] - 1, +m[2]) : iso(+m[3], m[2] - 1, +m[1]);
    return null;
  }

  /* ---------- geographic areas ---------- */
  const AREAS = [['london', 'London'], ['england', 'Rest of England / UK'], ['uk-other', 'Scotland, Wales & N. Ireland'],
    ['europe', 'Europe'], ['northam', 'US & Canada'], ['apac', 'Asia-Pacific'], ['latam', 'Latin America'],
    ['mea', 'Middle East & Africa'], ['remote', 'Remote'], ['unknown', 'Area not identified']];
  const words = list => new RegExp('(^|[^a-zà-ÿ])(' + list + ')(?![a-zà-ÿ])', 'i');
  const FOREIGN = [
    ['europe', words('albania|andorra|austria|belarus|belgium|bosnia|bulgaria|croatia|cyprus|czech republic|czechia|denmark|estonia|finland|france|germany|deutschland|greece|hungary|iceland|ireland|italy|kosovo|latvia|liechtenstein|lithuania|luxembourg|malta|moldova|monaco|montenegro|netherlands|north macedonia|norway|poland|portugal|romania|russia|serbia|slovakia|slovenia|spain|sweden|switzerland|turkey|türkiye|ukraine|europe')],
    ['northam', words('usa|u\\.s\\.a?\\.?|united states|canada|alabama|alaska|arizona|arkansas|california|colorado|connecticut|delaware|florida|hawaii|idaho|illinois|indiana|iowa|kansas|kentucky|louisiana|maryland|massachusetts|michigan|minnesota|mississippi|missouri|montana|nebraska|nevada|new hampshire|new jersey|new york|north carolina|north dakota|ohio|oklahoma|oregon|pennsylvania|rhode island|south carolina|south dakota|tennessee|texas|utah|vermont|virginia|washington|wisconsin|wyoming|north america')],
    ['apac', words('australia|bangladesh|china|hong kong|india|indonesia|japan|kazakhstan|korea|macao|macau|malaysia|nepal|new zealand|pakistan|philippines|singapore|sri lanka|taiwan|thailand|uzbekistan|vietnam|viet nam|armenia|azerbaijan|asia|australasia')],
    ['latam', words('argentina|bolivia|brazil|chile|colombia|costa rica|dominican republic|ecuador|guatemala|jamaica|mexico|panama|paraguay|peru|uruguay|venezuela|south america|central america|latin america')],
    ['mea', words('algeria|bahrain|egypt|ethiopia|ghana|iran|iraq|israel|jordan|kenya|kuwait|lebanon|morocco|nigeria|oman|qatar|rwanda|saudi arabia|senegal|south africa|tanzania|tunisia|uganda|united arab emirates|uae|africa|middle east')]];
  const NATIONS = words('scotland|wales|edinburgh|glasgow|aberdeen|dundee|stirling|st andrews|inverness|cardiff|swansea|aberystwyth|belfast');
  const ENGLAND = words('england|manchester|birmingham|leeds|bristol|liverpool|sheffield|newcastle upon tyne|nottingham|southampton|oxford|cambridge|coventry|leicester|york|bath|exeter|norwich|reading|durham|lancaster|brighton|guildford|loughborough|canterbury|colchester');
  const UK = words('united kingdom|great britain|uk');

  function areasOf(job) {
    const where = job.location || '', found = new Set();
    if (job.source === 'Adzuna') {            // Adzuna only searches the UK here
      if (/london/i.test(where)) return ['london'];
      return [/^(Scotland|Wales|Northern Ireland)$/.test(job.nation || '') ? 'uk-other' : 'england'];
    }
    if (/\bremote\b/i.test(where)) found.add('remote');
    const northern = /northern ireland/i.test(where);
    let text = where.replace(/northern ireland/ig, ' ').replace(/new south wales/ig, 'australia')
      .replace(/new england/ig, ' ').replace(/new mexico/ig, 'usa');
    const abroad = FOREIGN.filter(([, re]) => re.test(text)).map(a => a[0]);
    abroad.forEach(a => found.add(a));
    const saysUK = northern || UK.test(text) || /\b(england|scotland)\b/i.test(text);
    if (!abroad.length || saysUK) {
      const london = /\blondon\b/i.test(text), nation = northern || NATIONS.test(text);
      if (london) found.add('london');
      if (nation) found.add('uk-other');
      else if (/\byork\b/i.test(text.replace(/new york/ig, '')) || ENGLAND.test(text.replace(/new york|\byork\b/ig, '')) ||
               (saysUK && !london)) found.add('england');
      if (/\band \d+ more\b/i.test(text) && saysUK) { found.add('london'); found.add('england'); }  // other places are not shown
    }
    return found.size ? [...found] : ['unknown'];
  }

  /* ---------- is it about economics? Same patterns as radar/econ.py ---------- */
  const IGNORE = /(london|norwegian|stockholm) school of economics( and political science)?|university of economics( and business)?|(faculty|school) of economics\s*(and|&)\s*business|(school|faculty|college|department) of business\s*(and|&)\s*economics|home economics/ig;
  const NOT_WANTED = /\bteachers?\b|\btutors?\b|\ba[\s-]?level\b|\bsixth form\b|\bcover supervisor\b|^\W*(\w+\s*\/\s*)?economics graduates?\W*$|\bcloud economics\b|\bfinops\b|\brecruitment consultant\b/i;
  const TITLE = /\b(economics|economists?|econometr\w*|(macro|micro)[\s-]?econom\w*|monetary|central bank\w*|econom[ií]a|heor|economic (research|analy\w*|policy|model\w*|consult\w*|theory|forecast\w*|advis\w*|scenarios?|affairs|studies|history)|macro[\s-]?financ\w*|macro (research\w*|strateg\w*|analyst|forecast\w*)|inflation (research\w*|analy\w*|forecast\w*|model\w*)|bvar|dsge)\b/i;
  const METHOD = /\btime[\s-]series\b|\bnow[\s-]?cast\w*/i;          // time series, nowcasting
  const NOT_IN_TITLE = /\b(database|developer|software|engineer\w*|weather|solar|ocean\w*|clinical|ecolog\w*|hydro\w*)\b/i;
  const OTHER_SCIENCE = /\b(satellite|remote[\s-]sensing|insar|earth observation|hydrolog\w*|geophys\w*|geoscien\w*|astronom\w*|astrophys\w*|neuroscien\w*|neuroimag\w*|eeg|genom\w*|meteorolog\w*|precipitation|rainfall|seismi\w*|glaci\w*|biomedic\w*)\b/i;
  const ROLE = /\b(research (assistant|associate|fellow|analyst|officer|intern)|researcher|pre-?doc\w*|post-?doc\w*|doctoral|phd|analyst|forecast\w*|modell?er|quantitative)\b/i;
  const EVIDENCE = /\b(econometr\w*|(macro|micro)[\s-]?econom\w*|monetary (policy|economics|analysis|union|transmission)|central bank\w*|economists?|(department|school|faculty|institute|centre|center) (of|for) economics?|economic (research|analy\w*|consult\w*|policy|model\w*|theory|forecast\w*)|economics (research|team|department|consult\w*|project))\b/i;
  const FIRM = /\beconomics\b|\beconomic (research|consult\w*)\b/i;
  function isEcon(title, employer, text) {
    if (NOT_WANTED.test(title || '')) return false;
    let parts = [title, employer, text].map(s => String(s || '').replace(IGNORE, ' '));
    if (/economist/i.test(parts[1])) parts = parts.map(s => s.replace(/economist/ig, ' '));   // the company
    if (TITLE.test(parts[0])) return true;
    if (METHOD.test(parts[0]) && !NOT_IN_TITLE.test(parts[0]) && !OTHER_SCIENCE.test(parts.join(' . '))) return true;
    return ROLE.test(parts[0]) && (EVIDENCE.test(parts[1] + ' . ' + parts[2]) || FIRM.test(parts[1]));
  }

  /* EURAXESS: Italian economics groups (ECON-01 to ECON-05) and ads tagged only with core economics fields.
     Its "Economics" tag alone also covers management, finance, marketing and more, so it is not enough. */
  const ECON_GROUP = /\bECON-0[1-5](?!\d)/i, BUSINESS_GROUP = /\bECON-(0[6-9]|1\d)(?!\d)/i;
  const ECON_WORDS = /\b(politica economica|economia politica|econom[ií]a pol[ií]tica|econom[ií]a aplicada|economia applicata|scienza delle finanze|econometri[ac]\w*)\b/i;
  const CORE_FIELD = /^Economics » (Econometrics|Macroeconomics|Microeconomics|Economic theory|Economic policy)$/;
  const BUSINESS_FIELD = /^Economics » (Management studies|Marketing|Business economics|Financial science|Administrative sciences|Tourism studies)$/;
  const OTHER_SUBJECT = /\b(accounting|marketing|management|organi[sz]ation studies|sociology)\b/i;
  function euraxessEcon(card, title, general) {
    if (BUSINESS_GROUP.test(title) && !ECON_GROUP.test(title)) return false;      // accounting, management, ...
    if (OTHER_SUBJECT.test(title) && !TITLE.test(title.replace(IGNORE, ' '))) return false;
    if (general || ECON_GROUP.test(title) || ECON_WORDS.test(title)) return true;
    const a = card.l.findIndex(r => /^Research Field\s*:/i.test(r));
    const b = card.l.findIndex((r, i) => i > a && /^(Researcher Profile|Funding Programme|Application Deadline)\s*:/i.test(r));
    const fields = a < 0 || b < 0 ? [] : card.l.slice(a + 1, b);
    return fields.some(f => CORE_FIELD.test(f)) &&
      fields.every(f => /^Economics\b/.test(f) && !BUSINESS_FIELD.test(f));
  }

  /* ---------- websites ---------- */
  const lines = text => String(text || '').split('\n').map(s => s.trim()).filter(Boolean);
  const mark = (card, re) => { const m = (card.m || []).find(x => re.test(x[0])); return m ? m[1] : ''; };
  const after = (card, label) => {          // "Label: value" on one line or on the next one
    const i = card.l.findIndex(r => new RegExp('^' + label + '\\s*:?', 'i').test(r));
    if (i < 0) return '';
    return card.l[i].replace(new RegExp('^' + label + '\\s*:?\\s*', 'i'), '') || card.l[i + 1] || '';
  };

  function generic(card) {
    const title = card.h || card.a;
    const rest = card.l.filter(r => r !== title);
    const dated = rest.findIndex(r => DEADLINE_WORDS.test(r));
    const deadline = dated < 0 ? null : parseDate(rest[dated]) || parseDate(rest[dated + 1]);
    return {
      title, deadline, deadline_from_text: !!deadline,
      employer: rest.find(r => r.length < 110 && /\b(universit|institut|school|college|bank|centre|center)/i.test(r)) || '',
      location: mark(card, /location/i) || rest.find(r => r.length < 80 && areasOf({ location: r })[0] !== 'unknown') || ''
    };
  }

  const SITES = [
    { host: /(^|\.)jobs\.ac\.uk$/, name: 'jobs.ac.uk', id: /^\/job\/([A-Za-z0-9]+)/, prefix: 'jobsac:', upper: true,
      read: card => root.JobsAcImport.describeCard(card.l, card.h, card.a) },
    { host: /(^|\.)euraxess\.ec\.europa\.eu$/, name: 'EURAXESS', id: /^\/jobs\/(\d+)\/?$/, prefix: 'euraxess:', econ: euraxessEcon,
      read: card => {
        const i = card.l.findIndex(r => /Posted on:/i.test(r));
        const p = i < 0 ? null : /^(.*?)\s*Posted on:\s*(.*)$/i.exec(card.l[i]);
        const country = mark(card, /highlight/) || card.l[1] || '';
        const place = after(card, 'Work Locations').replace(/^Number of offers:\s*\d+,\s*/i, '');
        return {
          title: card.h || card.a, employer: p ? p[1] || card.l[i - 1] || '' : '',
          location: place.toLowerCase().startsWith(country.toLowerCase()) ? place : [country, place].filter(Boolean).join(', '),
          posted: p && parseDate(p[2] || card.l[i + 1]),
          deadline: parseDate(after(card, 'Application Deadline')) || parseDate(mark(card, /^time$/))  // long cards are cut
        };
      } },
    { host: /(^|\.)econjobmarket\.org$/, name: 'EconJobMarket', id: /(?:^\/positions\/|#ad-)(\d+)$/, prefix: 'ejm:',
      url: id => 'https://econjobmarket.org/positions/' + id,
      read: card => {
        const columns = (card.m || []).filter(x => /\bcol-md-[2-6]\b/.test(x[0]));
        const place = card.l.find(r => /^[^:]{2,90}\.$/.test(r) && !/start|duration|position/i.test(r)) || '';
        const target = parseDate(mark(card, /\bpositive\b/));
        return {
          title: card.a || card.h, employer: columns[1] ? lines(columns[1][1]).reverse().join(', ') : '',
          location: place.replace(/\.$/, ''), posted: parseDate(mark(card, /\bbg-info\b/)),
          deadline: parseDate(mark(card, /\bnegative\b/)), note: target ? 'target date ' + target : ''
        };
      } },
    { host: /(^|\.)inomics\.com$/, name: 'INOMICS', id: /^\/job\/[^\/?#]*-(\d+)\/?$/, prefix: 'inomics:',
      read: card => {
        const i = card.l.findIndex(r => /^(At|in) \S/.test(r)), at = i < 0 ? '' : card.l[i];
        const shown = lines(mark(card, /\blocation\b/))[0] || '';
        if (!at && !shown) return { title: '' };   // side-column links, not job cards
        const p = /^At (.+) in (.+)$/.exec(at);
        const place = shown || (p ? p[2] : /^in /.test(at) ? at.slice(3) : '');
        const remote = card.l.some(r => /\(remote\)/i.test(r) && r !== card.h);
        return {
          title: card.h || card.l[i - 1] || card.a,
          employer: p ? p[1] : /^At /.test(at) ? at.slice(3) : '',
          location: [place, remote && !/remote/i.test(place) ? 'Remote' : ''].filter(Boolean).join(' · ')
        };
      } },
    { host: /(^|\.)theeconomicmisfit\.com$/, name: 'The Economic Misfit', expiryOnly: true,   // its "valid through" is when the listing expires
      id: /^\/(job\/[^\/?#]+|20\d\d\/\d\d\/\d\d\/[^\/?#]+)/, prefix: 'misfit:',
      read: card => ({
        title: card.h || card.a, employer: lines(mark(card, /\bcompany\b/))[0] || '',
        location: mark(card, /\blocation\b/), posted: parseDate(mark(card, /^time$/))
      }) },
    { host: /(^|\.)findaphd\.com$/, name: 'FindAPhD', id: /^(\/phds\/(?:project|program)\/.+)$/, prefix: 'findaphd:', keepQuery: true,
      read: card => {
        const job = generic(card);
        if (!job.deadline) job.deadline = parseDate(card.l.find(r => /^\d{1,2} [A-Za-z]+ 20\d\d$/.test(r)));
        return job;
      } },
    { host: /^eoff\.fa\.em1\.ukg\.oraclecloud\.com$/, name: 'Bank of England', id: /\/sites\/CX_1001\/(?:jobs\/preview|job)\/(\d+)/, prefix: 'boe:',
      read: card => {
        const i = card.l.findIndex(r => /Posting Date/i.test(r));
        const p = i < 0 ? null : /^(.*?)\s*Posting Date\s*(.*)$/i.exec(card.l[i]);
        return {
          title: card.h || card.a, employer: 'Bank of England',
          location: p ? p[1] || card.l[i - 1] || '' : '', posted: p && parseDate(p[2] || card.l[i + 1], true)
        };
      } }
    ,
    { host: /(^|\.)academicpositions\.com$/, name: 'Academic Positions', blocked: true,   // its terms do not allow saving its content
      id: /^\/ad\/[^?#]*\/(\d+)\/?$/, prefix: 'ap:',
      read: (card, today) => {
        const i = card.l.indexOf(card.h);
        const closing = card.l.find(r => /^Closing (on|in)\b/i.test(r)) || '';
        let deadline = /^Closing on/i.test(closing) ? parseDate(closing) : null, note = '', estimated = false;
        const soon = /^Closing in:?\s*(\d+)\s*(hour|day)/i.exec(closing);
        if (soon) {   // only a countdown: take the earlier of the possible dates, and say so
          const t = new Date(today + 'T12:00:00Z');
          if (/day/i.test(soon[2])) t.setUTCDate(t.getUTCDate() + Math.max(+soon[1] - 1, 0));
          deadline = t.toISOString().slice(0, 10);
          estimated = true;
        }
        if (closing && (estimated || !deadline)) note = 'list said "' + closing + '"';
        return {
          title: card.h || card.a, employer: i > 1 ? card.l[i - 2] : '',
          location: lines(mark(card, /location/))[0] || (i > 0 ? card.l[i - 1] : ''), deadline, deadline_from_text: estimated, note
        };
      } }
  ];

  function siteFor(host) {
    const name = host.replace(/^www\./, '');
    return SITES.find(s => s.host.test(host)) ||
      { name, id: /^(.+)$/, prefix: name + ':', keepQuery: true, read: generic, unknown: true };
  }

  /* A link is accepted only if it points to the website the jobs were collected from. */
  function address(href, host, site) {
    let u;
    try { u = new URL(href); } catch (e) { return null; }
    if (!/^https?:$/.test(u.protocol) || u.hostname !== host) return null;
    [...u.searchParams.keys()].filter(k => /^utm_/i.test(k)).forEach(k => u.searchParams.delete(k));
    const path = u.pathname + (site.keepQuery ? u.search : '');
    const m = site.id.exec(path) || site.id.exec(u.pathname + u.hash);
    if (!m) return null;
    const id = site.upper ? m[1].toUpperCase() : m[1];
    if (!site.keepQuery) u.search = '';
    u.hash = '';
    return { uid: site.prefix + id, url: site.url ? site.url(id) : u.href };
  }

  const clip = (s, n) => String(s || '').replace(/\s+/g, ' ').trim().slice(0, n);

  function finish(job, where, site, today, econ) {
    return {
      econ, rules: 2,
      source: site.name, uid: where.uid, url: where.url, title: clip(job.title, 200), employer: clip(job.employer, 120),
      location: clip(job.location, 120), salary_text: clip(job.salary_text, 160), note: clip(job.note, 80),
      posted: job.posted || null, deadline: job.deadline || null, deadline_from_text: !!job.deadline_from_text,
      first_seen: today, score: null, reasons: [], description: '', imported: true
    };
  }

  function countryName(code) {
    try { return /^[A-Z]{2}$/.test(code) ? new Intl.DisplayNames(['en'], { type: 'region' }).of(code) : code; }
    catch (e) { return code; }
  }

  /* One job page: its structured data when the site provides it, otherwise the lines that mention a deadline. */
  function onePage(page, site) {
    const ld = page.ld || {}, us = site.name === 'Bank of England';
    let deadline = site.expiryOnly ? null : parseDate(ld.closes), fromText = false;
    const facts = page.f || [];
    for (let i = 0; !deadline && i < facts.length; i++) {
      const at = String(facts[i]).search(DEADLINE_WORDS);
      if (at < 0) continue;
      deadline = parseDate(facts[i].slice(at), us) || parseDate(facts[i + 1], us);
      fromText = !!deadline;
    }
    const places = (ld.places || []).map(p => [...new Set([p.city || p.region, countryName(p.country || '') || p.region]
      .filter(Boolean).join(', ').split(/\s*,\s*/))].join(', ')).filter(Boolean);
    return {
      title: ld.title || page.t, employer: ld.employer || (us ? site.name : ''),
      location: [...new Set(places)].join(' · '), posted: parseDate(ld.posted), deadline, deadline_from_text: fromText
    };
  }

  /* payload = { host, cards: [...] } for a list, or { host, job: {...} } for one job page */
  function fromBookmark(payload, today) {
    today = today || new Date().toISOString().slice(0, 10);
    const host = String(payload && payload.host || ''), site = siteFor(host), out = new Map();
    if (site.blocked) return { jobs: [], expired: 0, site: site.name, blocked: true };
    let expired = 0;
    const add = (job, where, econ) => {
      if (!job.title || NOT_A_JOB.test(job.title.trim())) return;
      if (job.deadline && job.deadline < today) { expired++; return; }
      if (!out.has(where.uid)) out.set(where.uid, finish(job, where, site, today, econ));
    };
    if (payload && payload.job) {
      const where = address(payload.job.u, host, site);
      if (where) add(onePage(payload.job, site), where, true);   // you picked this job yourself: always shown
    }
    for (const card of (payload && Array.isArray(payload.cards) ? payload.cards : []).slice(0, 300)) {
      const where = address(card.u, host, site);
      if (!where || !Array.isArray(card.l)) continue;
      if (site.unknown && card.l.length < 2) continue;
      const job = site.read(card, today);
      const general = isEcon(job.title, job.employer, [card.h, ...card.l].join(' . '));
      add(job, where, site.econ ? site.econ(card, job.title || '', general) : general);
    }
    return { jobs: [...out.values()], expired, site: site.name, single: !!(payload && payload.job), unknown: !!site.unknown };
  }

  root.RadarSites = { fromBookmark, areasOf, parseDate, isEcon, AREAS };
})(window);
