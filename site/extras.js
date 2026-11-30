/* Deadlines, areas, and the one-click "Send to Radar" bookmark for job websites. */
const SITE = 'https://elermatech.github.io/radar/';
let myDates = {};
try { myDates = JSON.parse(localStorage.getItem('radar-deadlines')) || {}; } catch (e) {}

const due = j => j.deadline || myDates[j.uid] || null;
const niceDate = d => new Date(d + 'T12:00:00Z').toLocaleDateString('en-GB',
  { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });

/* One advert, one card. The same advert is often on several websites: it is shown once, with the others listed. */
const KEEP_FIRST = ['jobs.ac.uk', 'EconJobMarket', 'EURAXESS', 'Bank of England', 'INOMICS', 'FindAPhD', 'The Economic Misfit'];
const rank = j => { const i = KEEP_FIRST.indexOf(j.source); return i < 0 ? KEEP_FIRST.length : i; };   // Adzuna last
const plain = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const wordsOf = (text, noise) => [...new Set(plain(text).match(/[a-z0-9]+/g) || [])].filter(w => !noise.includes(w));
const BOARD = /times higher education|academic positions|jrec-in/i;   // names a job board instead of the employer

function sameParts(j) {
  const title = plain(j.title)
    .replace(/\b20\d\d(\s*[\/-]\s*\d{2,4})?\b/g, ' ')                     // years
    .replace(/\(\s*[\d.]+\s*(fte|months?)\s*\)/g, ' ')                   // (1.0 fte), (24 months)
    .replace(/\b(?=[a-z]*\d)(?=\d*[a-z])[a-z0-9]{5,}\b/g, ' ');          // reference codes
  const employer = String(j.employer || '').split(' · ')[0].replace(/\s+via academictransfer|\s+-\s+member of .*$/ig, '');
  return {
    title: wordsOf(title, ['a', 'an', 'the', 'of', 'in', 'at', 'for', 'and', 'position', 'positions', 'grade']),
    employer: wordsOf(employer, ['the', 'of', 'for', 'and', 'ltd', 'limited', 'plc', 'llp', 'inc', 'uk', 'asbl',
      'recruitment', 'university', 'stipendier']),
    board: BOARD.test(j.employer || ''), place: wordsOf(j.location, []), london: /london/i.test(j.location || '')
  };
}

function sameAdvert(a, b, x, y) {
  const shared = x.title.filter(w => y.title.includes(w)).length;
  const equal = shared === x.title.length && shared === y.title.length;
  if (!x.title.length || !x.employer.length || !y.employer.length) return false;
  const within = (p, q) => p.every(w => q.includes(w));
  const sameEmployer = within(x.employer, y.employer) || within(y.employer, x.employer);
  if (a.source === b.source) {                      // one website: only identical adverts
    return equal && sameEmployer && x.employer.length === y.employer.length &&
      plain(a.location) === plain(b.location) && a.deadline === b.deadline;
  }
  if (x.board || y.board) return equal && !!a.deadline && a.deadline === b.deadline &&
    x.place.filter(w => y.place.includes(w)).length >= 2;
  if (!sameEmployer) return false;
  if (a.deadline && a.deadline === b.deadline) {
    const likeness = shared / (x.title.length + y.title.length - shared);
    return likeness >= 0.75 || (shared >= 3 && shared === Math.min(x.title.length, y.title.length));
  }
  if (!equal) return false;
  if (!a.deadline || !b.deadline) return x.london === y.london;
  return Math.abs(Date.parse(a.deadline) - Date.parse(b.deadline)) <= 45 * 864e5;
}

function oneCopyEach(list) {
  const groups = [];
  [...list].sort((a, b) => rank(a) - rank(b)).forEach(j => {
    const parts = sameParts(j);
    const group = groups.find(g => g.some(m => sameAdvert(m.job, j, m.parts, parts)));
    if (group) group.push({ job: j, parts });
    else groups.push([{ job: j, parts }]);
  });
  const shown = new Map(groups.map(g => {
    const head = g[0].job, others = g.slice(1).map(m => m.job);
    if (!others.length) return [head.uid, head];
    const marked = others.find(o => marks[o.uid]);
    if (marked && !marks[head.uid]) marks[head.uid] = marks[marked.uid];      // keep Saved / Applied / Dismissed
    const dates = [head, ...others].map(m => m.deadline).filter(Boolean).sort();
    return [head.uid, Object.assign({}, head, {
      deadline: dates[0] || null,                                             // the earliest one, to be safe
      also: others.map(o => ({ source: o.source, url: o.url, deadline: o.deadline || null }))
    })];
  }));
  return list.filter(j => shown.has(j.uid)).map(j => shown.get(j.uid));
}

const isFrom = (j, name) => j.source === name || (j.also || []).some(a => a.source === name);

function alsoRow(j) {
  const row = el('div', 'Same advert also on: ', 'mute');
  j.also.forEach((a, i) => {
    const link = el('a', a.source);
    if (/^https?:\/\//.test(a.url)) { link.href = a.url; link.target = '_blank'; link.rel = 'noopener noreferrer'; }
    row.append(...(i ? [', '] : []), link, a.deadline && a.deadline !== j.deadline ? ' (says ' + niceDate(a.deadline) + ')' : '');
  });
  return row;
}

function deadlineRow(j) {
  const row = el('div', '', 'due'), date = due(j);
  if (date) {
    const left = Math.round((Date.parse(date) - Date.parse(today)) / 864e5);
    let note = left < 0 ? 'passed' : left === 0 ? 'closes today' : left === 1 ? '1 day left' : left + ' days left';
    if (!j.deadline) note += ' · added by you';
    else if (j.deadline_from_text) note += ' · read from the advert text, please check';
    row.append(el('strong', 'Deadline: ' + niceDate(date)), el('span', note, 'mute'));
  } else {
    row.append(el('strong', 'Deadline: not available'),
      el('span', j.source === 'Adzuna' ? 'not supplied by Adzuna: check the advert'
        : 'open the advert and click Send to Radar there, or add it yourself', 'mute'));
  }
  if (!j.deadline) {
    const open = el('button', date ? 'Change date' : 'Add date');
    open.type = 'button';
    open.onclick = () => {
      const pick = el('input'), ok = el('button', 'Save date');
      pick.type = 'date';
      pick.value = date || '';
      pick.setAttribute('aria-label', 'Deadline for ' + j.title);
      ok.type = 'button';
      ok.onclick = () => {
        if (pick.value) myDates[j.uid] = pick.value; else delete myDates[j.uid];
        try { localStorage.setItem('radar-deadlines', JSON.stringify(myDates)); } catch (e) {}
        render();
      };
      open.replaceWith(pick, ok);
    };
    row.append(open);
  }
  return row;
}

/* Runs on a job website when you click the bookmark. It reads only the page you are viewing:
   the job cards of a list, or the details of one job. It makes no requests of its own. */
function sendToRadar(site) {
  const JOB = /\/job\/[^\/?#]+|\/jobs\/\d+\/?($|[?#])|\/(positions?|vacancy|vacancies)\/[^\/?#]*\d|\/jobs\/preview\/\d+|\/phds\/(project|program)\/|\/ad\/[^?#]+\/\d+\/?($|[?#])|\/20\d\d\/\d\d\/\d\d\/[^\/?#]+|#ad-\d+$/i;
  const clean = s => String(s || '').replace(/[ \t]+/g, ' ').trim();
  const rows = (text, max) => String(text || '').split('\n').map(r => clean(r).slice(0, 250)).filter(Boolean).slice(0, max);
  const send = data => {
    const packed = encodeURIComponent(JSON.stringify(data));
    if (packed.length > 1900000) { alert('This page is too large to send. Show fewer jobs per page and try again.'); return; }
    window.open(site + '#radar=' + packed, 'radar');
  };

  if (JOB.test(location.pathname)) {
    let ld = null;
    const visit = x => {
      if (Array.isArray(x)) return x.forEach(visit);
      if (!x || typeof x !== 'object') return;
      if (x['@graph']) visit(x['@graph']);
      if (![].concat(x['@type']).includes('JobPosting')) return;
      const places = [].concat(x.jobLocation || []).map(l => {
        const a = l && l.address || {};
        return { city: a.addressLocality, region: a.addressRegion, country: a.addressCountry && a.addressCountry.name || a.addressCountry };
      });
      ld = ld || {};
      ld.title = ld.title || x.title;
      ld.employer = ld.employer || x.hiringOrganization && x.hiringOrganization.name;
      ld.posted = ld.posted || x.datePosted;
      ld.closes = ld.closes || x.validThrough;
      if (!ld.places || places.some(p => p.country)) ld.places = places;
    };
    document.querySelectorAll('script[type="application/ld+json"]').forEach(n => {
      try { visit(JSON.parse(n.textContent)); } catch (e) {}
    });
    const all = rows(document.body.innerText, 2000), facts = [];
    all.forEach((r, i) => {
      if (facts.length < 12 && /(deadline|closing date|apply before|applications? close|closes)/i.test(r)) facts.push(r, all[i + 1] || '');
    });
    const heading = document.querySelector('h1') || document.querySelector('h2');
    send({ host: location.hostname, job: { u: location.href, t: clean(heading ? heading.innerText : document.title), f: facts, ld } });
    return;
  }

  const keyOf = a => {
    if (a.hostname !== location.hostname || !JOB.test(a.href) || a.closest('nav,footer')) return null;
    return /#ad-\d+$/.test(a.href) ? a.href : a.href.split('#')[0];
  };
  const groups = new Map();
  document.querySelectorAll('a[href]').forEach(a => {
    const key = keyOf(a);
    if (!key) return;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(a);
  });
  if (!groups.size) {
    alert('No job links found here. Open a page that lists jobs, or the page of one job, then click this bookmark.');
    return;
  }
  const cards = [...groups].slice(0, 300).map(([key, anchors]) => {
    let box = null, text = '', link = '';
    anchors.forEach(a => {
      let node = a;
      while (node.parentElement && node.parentElement !== document.body && node.parentElement.innerText.length <= 3000 &&
             [...node.parentElement.querySelectorAll('a[href]')].every(x => [null, key].includes(keyOf(x)))) node = node.parentElement;
      if (!box || node.innerText.length > text.length) { box = node; text = node.innerText; }
      if (!link) link = clean(a.innerText);
    });
    const head = box.querySelector('h1,h2,h3,h4,h5');
    const marks = [...box.querySelectorAll('.negative,.positive,.bg-info,[class*="company"],[class*="location"],[class*="label--highlight"],[class*="col-md-"],time[datetime]')]
      .slice(0, 12).map(n => n.tagName === 'TIME' ? ['time', n.getAttribute('datetime')]
        : [String(n.getAttribute('class')), rows(n.innerText, 6).join('\n')]);
    return { u: key, a: link.slice(0, 250), h: head ? clean(head.innerText).slice(0, 250) : '', l: rows(text, 30), m: marks };
  });
  send({ host: location.hostname, cards });
}

/* The jobs arrive after the # sign, which browsers do not send to any server. */
function receiveFromBookmark() {
  const m = /^#(radar|jobsac)=/.exec(location.hash);
  if (!m) return;
  let data = '';
  try { data = decodeURIComponent(location.hash.slice(m[0].length)); } catch (e) {}
  history.replaceState(null, '', location.pathname + location.search);
  if (data.length >= 2e6) data = '';
  $('importer').open = true;
  if (m[1] === 'jobsac') importHtml(data, true);          // bookmarks saved before other websites were added
  else {
    let payload = null;
    try { payload = JSON.parse(data); } catch (e) {}
    if (payload && payload.backup) loadSaved(payload.backup);
    else importFromSite(payload);
  }
  $('result').scrollIntoView({ block: 'center' });
}

function importFromSite(payload) {
  const r = RadarSites.fromBookmark(payload, today);
  if (r.blocked) { $('result').textContent = r.site + ': not imported. ' + NOT_LOADED[r.site]; return; }
  if (!r.jobs.length) {
    $('result').textContent = r.expired ? 'Nothing imported: the deadline of ' + r.expired + ' job(s) has passed.'
      : 'No jobs could be read from that page.';
    return;
  }
  const wanted = r.jobs.filter(j => j.econ), skipped = r.jobs.length - wanted.length;
  if (!wanted.length) {
    $('result').textContent = r.site + ': nothing added. None of the ' + skipped + ' job(s) read on this page is clearly about economics.';
    return;
  }
  const count = addImported(wanted, r.single);
  $('result').textContent = r.site + ': ' + count.added + ' new job(s), ' + count.known + ' already there' +
    (r.single && count.known ? ' (details updated)' : '') + '.' +
    (r.expired ? ' ' + r.expired + ' with a passed deadline skipped.' : '') +
    (r.single && !r.jobs[0].deadline ? ' No deadline was found on that page.' : '') +
    (r.unknown ? ' This website has no dedicated reader yet: please check the details.' : '') +
    (skipped ? ' ' + skipped + ' left out: not clearly about economics.' : '') +
    (count.saved ? '' : ' This browser could not save them: they will disappear when you close the page.');
}

/* New jobs go first. For jobs already there, empty details are filled in; a job's own page can correct the deadline.
   The list is read again from storage so that other open Radar tabs are not overwritten. */
function addImported(found, single) {
  try {
    const stored = JSON.parse(localStorage.getItem('radar-imported'));
    if (stored) imported = stored.filter(j => !j.deadline || j.deadline >= today);
  } catch (e) {}
  const known = new Map(imported.map(j => [j.uid, j])), fresh = [];
  found.forEach(j => {
    const old = known.get(j.uid);
    if (!old) { fresh.push(j); return; }
    if (j.rules) { old.econ = (old.rules === j.rules && old.econ) || j.econ; old.rules = j.rules; }
    ['title', 'employer', 'location', 'salary_text', 'note', 'posted'].forEach(k => { if (j[k] && !old[k]) old[k] = j[k]; });
    if (j.deadline && (single || !old.deadline)) {
      old.deadline = j.deadline;
      old.deadline_from_text = j.deadline_from_text;
    }
  });
  imported = [...fresh, ...imported];
  const saved = store();
  $('view').value = 'open';
  refresh();
  return { added: fresh.length, known: found.length - fresh.length, saved };
}

/* ---------- optional match score against your own profile ----------
   The profile (words and points) is read from this browser only. None is included in this site. */
function readProfile() {
  try {
    const p = JSON.parse(localStorage.getItem('radar-cv-profile'));
    return p && Array.isArray(p.topics) ? p : null;
  } catch (e) { return null; }
}

function profileScore(job, p) {
  const has = (pattern, text) => new RegExp(pattern, 'i').test(text);
  const clean = text => p.ignore ? String(text || '').replace(new RegExp(p.ignore, 'ig'), ' ') : String(text || '');
  const title = String(job.title || ''), role = title + ' . ' + (job.note || '');
  const rest = [job.employer, job.note, job.description].map(clean).join(' . ');
  const reasons = [], hits = [];
  for (const [label, pattern, points] of p.topics) {          // full points in the title, half elsewhere
    const got = has(pattern, title) ? points : has(pattern, rest) ? Math.round(points / 2) : 0;
    if (got) hits.push([label, got]);
  }
  let topic = 0;
  hits.sort((a, b) => b[1] - a[1]).forEach(([label, got]) => {
    const add = Math.min(got, (p.topicCap || 100) - topic);
    if (add > 0) { topic += add; reasons.push([label, add]); }
  });
  const level = (p.levels || []).find(rule => has(rule[1], role));      // the first level that fits
  if (level) reasons.push([level[0], level[2]]);
  (p.textPenalties || []).forEach(([label, pattern, points]) => {
    if (has(pattern, title + ' . ' + (job.description || ''))) reasons.push([label, points]);
  });
  const employer = (p.employers || []).find(rule => has(rule[1], job.employer || ''));
  if (employer) reasons.push([employer[0], employer[2]]);
  const area = RadarSites.areasOf(job).map(a => (p.areas || {})[a]).filter(Boolean).sort((a, b) => b[1] - a[1])[0];
  if (area) reasons.push(area);
  const raw = reasons.reduce((sum, r) => sum + r[1], p.base || 0);
  return { score: Math.max(0, Math.min(100, Math.round(raw))), reasons };
}

const myProfile = readProfile(), fits = new WeakMap();
/* What the page shows. Nothing is written back into the saved jobs. */
function matchOf(job) {
  if (!myProfile) return { score: job.score == null ? null : job.score, reasons: job.reasons || [] };
  if (!fits.has(job)) fits.set(job, profileScore(job, myProfile));
  return fits.get(job);
}

/* ---------- only economics jobs are shown ---------- */
const isEconJob = j => j.rules === 2 ? !!j.econ    // jobs saved under older rules: judge by what is left
  : RadarSites.isEcon(j.title, j.employer, (j.reasons || []).map(r => r[0]).join(' . '));

/* ---------- the Sources and Area buttons ---------- */
const SOURCES = [
  ['Adzuna', ''],
  ['The Economic Misfit', 'https://theeconomicmisfit.com/econjobboard/'],
  ['jobs.ac.uk', 'https://www.jobs.ac.uk/search/?keywords=economics&location=London'],
  ['INOMICS', 'https://inomics.com/top/jobs'],
  ['EconJobMarket', 'https://econjobmarket.org/positions'],
  ['EURAXESS', 'https://euraxess.ec.europa.eu/jobs/search?f%5B0%5D=job_research_field%3A117'],
  ['FindAPhD', 'https://www.findaphd.com/phds/?Keywords=economics'],
  ['Bank of England', 'https://eoff.fa.em1.ukg.oraclecloud.com/hcmUI/CandidateExperience/en/sites/CX_1001/jobs'],
  ['Academic Positions', 'https://academicpositions.com/jobs/field/economics']
];
const AUTOMATIC = ['Adzuna', 'The Economic Misfit'];
const AREA_CHOICES = [['', 'All'], ['london', 'London'], ['uk', 'Rest of England / UK'], ['europe', 'Europe']];
const AREA_GROUPS = { london: ['london'], uk: ['england', 'uk-other'], europe: ['europe'] };
/* Open jobs are only shown for the UK and the rest of Europe. A job whose place cannot be identified stays visible. */
const IN_EUROPE = Object.values(AREA_GROUPS).flat(), OUTSIDE_EUROPE = ['northam', 'apac', 'latam', 'mea'];
const inEurope = job => {
  const areas = RadarSites.areasOf(job);
  return areas.some(a => IN_EUROPE.includes(a)) || !areas.some(a => OUTSIDE_EUROPE.includes(a));
};
let chosenSource = '', chosenArea = '';
try { chosenArea = localStorage.getItem('radar-area') || ''; } catch (e) {}
if (!AREA_GROUPS[chosenArea]) chosenArea = '';

const inArea = (j, key) => !key || RadarSites.areasOf(j).some(a => AREA_GROUPS[key].includes(a));
const inChosenArea = j => inArea(j, chosenArea);

function keepArea(key) {
  chosenArea = key;
  try { localStorage.setItem('radar-area', key); } catch (e) {}
}

/* One button that opens a list. Every choice is listed with its number of jobs, also when it has none. */
function drawMenu(id, label, choices, chosen, pick) {
  const menu = $(id + 'menu'), current = choices.find(c => c[0] === chosen) || choices[0];
  menu.querySelector('summary').textContent = label + ': ' + current[1] + ' (' + current[2] + ') ▾';
  $(id + 's').replaceChildren(...choices.map(([value, name, n]) => {
    const b = el('button', name + ' (' + n + ')');
    b.type = 'button';
    b.setAttribute('aria-pressed', chosen === value);
    b.onclick = () => { menu.open = false; pick(value); render(); };
    return b;
  }));
}

function drawSources(list) {
  const names = [...new Set([...SOURCES.map(s => s[0]), ...list.map(j => j.source)])];
  drawMenu('source', 'Sources', [['', 'All', list.length], ...names.map(n => [n, n, list.filter(j => isFrom(j, n)).length])],
    chosenSource, value => { chosenSource = value; });
}

function drawAreas(list) {
  drawMenu('area', 'Area', AREA_CHOICES.map(([key, name]) => [key, name, list.filter(j => inArea(j, key)).length]),
    chosenArea, keepArea);
}

/* Websites Radar does not load for you, and why. */
const NOT_LOADED = {
  'Academic Positions': 'Its terms do not allow copying or saving its content without written permission, also for private use. Search on its website.',
  'INOMICS': 'Its terms do not allow automated access without permission, so nobody loads it for you.',
  'FindAPhD': 'It shows a check against bots, so it cannot be loaded for you.'
};

/* What to say when the list is empty, so that an empty source is never a mystery. */
function emptyNote(inView) {
  const box = el('div', '', 'empty'), name = chosenSource;
  const say = text => box.append(el('p', text));
  const own = inView.filter(j => !name || isFrom(j, name)).length;
  if (own) {
    say(own + ' job(s)' + (name ? ' from ' + name : '') + ' are hidden by your search, area or other filters.');
    const reset = el('button', 'Clear filters');
    reset.type = 'button';
    reset.onclick = clearFilters;
    box.append(reset);
  } else if ($('view').value !== 'open') {
    say('Nothing here yet.');
  } else if (AUTOMATIC.includes(name)) {
    say(name + ' is loaded automatically once a day. It has no recent economics job to show right now.');
  } else if (name) {
    say('No ' + name + ' jobs in this browser. Jobs from this website are private: they are saved only where they were loaded.');
    if (NOT_LOADED[name]) say(NOT_LOADED[name]);
    const url = (SOURCES.find(s => s[0] === name) || [])[1];
    if (url) {
      const link = el('a', 'Open ' + name);
      link.href = url; link.target = '_blank'; link.rel = 'noopener noreferrer';
      box.append(link);
    }
  } else {
    say('No jobs to show.');
  }
  return box;
}

function clearFilters() {
  $('q').value = ''; $('min').value = '0'; $('fresh').checked = false; $('sponsor').checked = false;
  keepArea('');
  render();
}

/* ---------- your private jobs as a file, to move them to another browser ---------- */
function cleanSaved(list) {
  const text = (s, n) => String(s || '').slice(0, n), date = d => /^\d{4}-\d\d-\d\d$/.test(d || '') ? d : null;
  return (Array.isArray(list) ? list : []).slice(0, 3000)
    .filter(j => j && j.uid && j.title && j.source && /^https?:\/\//.test(j.url || ''))
    .map(j => ({
      source: text(j.source, 60), uid: text(j.uid, 300), url: text(j.url, 600), title: text(j.title, 200),
      employer: text(j.employer, 160), location: text(j.location, 160), salary_text: text(j.salary_text, 160),
      note: text(j.note, 120), posted: date(j.posted), deadline: date(j.deadline), deadline_from_text: !!j.deadline_from_text,
      first_seen: date(j.first_seen) || today, score: null, reasons: [], description: '', imported: true,
      econ: !!j.econ, rules: j.rules === 2 ? 2 : 0
    }));
}

function loadSaved(list) {
  const all = cleanSaved(list), live = all.filter(j => !j.deadline || j.deadline >= today);
  const wanted = live.filter(isEconJob);
  if (!wanted.length) { $('result').textContent = 'No open economics jobs found in that file.'; return; }
  const count = addImported(wanted, false);
  $('result').textContent = 'Loaded ' + count.added + ' new job(s), ' + count.known + ' already there.' +
    (all.length - live.length ? ' ' + (all.length - live.length) + ' with a passed deadline skipped.' : '') +
    (count.saved ? '' : ' This browser could not save them: they will disappear when you close the page.');
}

function saveMyJobs() {
  const link = el('a');
  link.href = URL.createObjectURL(new Blob([JSON.stringify({ radar: 1, jobs: imported })], { type: 'application/json' }));
  link.download = 'radar-my-jobs.json';
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}

function setUpExtras() {
  $('save').onclick = saveMyJobs;
  $('load').addEventListener('change', async e => {
    const file = e.target.files[0];
    if (!file) return;
    let data = null;
    try { data = JSON.parse(await file.text()); } catch (err) {}
    loadSaved(data && data.jobs);
    e.target.value = '';
  });
  document.addEventListener('click', e => {      // a click elsewhere closes the open list
    document.querySelectorAll('details.menu[open]').forEach(m => { if (!m.contains(e.target) && e.target.isConnected) m.open = false; });
  });
  const bookmark = $('bm');
  bookmark.href = 'javascript:' + encodeURIComponent('(' + sendToRadar + ')(' + JSON.stringify(SITE) + ')');
  bookmark.onclick = e => {
    e.preventDefault();
    $('result').textContent = 'Do not click it here: drag it to your bookmarks bar, then use it on a job website.';
  };
  addEventListener('hashchange', receiveFromBookmark);
  receiveFromBookmark();
}
