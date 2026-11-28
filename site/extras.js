/* Deadlines, areas, and the one-click "Send to Radar" bookmark for job websites. */
const SITE = 'https://elermatech.github.io/radar/';
let myDates = {};
try { myDates = JSON.parse(localStorage.getItem('radar-deadlines')) || {}; } catch (e) {}

const due = j => j.deadline || myDates[j.uid] || null;
const niceDate = d => new Date(d + 'T12:00:00Z').toLocaleDateString('en-GB',
  { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });

/* A job you imported that Adzuna also lists is shown once: your copy, which has the jobs.ac.uk deadline. */
function copyKey(j) {
  const words = (text, noise) => ((text || '').toLowerCase().match(/[a-z0-9]+/g) || [])
    .filter(w => !noise.includes(w)).join(' ');
  const employer = words(j.employer, ['the', 'ltd', 'limited', 'plc', 'llp', 'inc', 'uk', 'recruitment']);
  const where = /london/i.test(j.location) ? 'london' : words((j.location || '').split(',')[0], []);
  return employer ? [words(j.title, ['a', 'an', 'the', 'at', 'in']), employer, where].join('|') : null;
}

function withoutCopies(online, imported) {
  const mine = new Map(imported.map(j => [copyKey(j), j]));
  mine.delete(null);
  return online.filter(j => {
    const twin = mine.get(copyKey(j));
    if (twin && marks[j.uid] && !marks[twin.uid]) marks[twin.uid] = marks[j.uid];   // keep Saved / Applied / Dismissed
    return !twin;
  });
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
    importFromSite(payload);
  }
  $('result').scrollIntoView({ block: 'center' });
}

function importFromSite(payload) {
  const r = RadarSites.fromBookmark(payload, today);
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

/* ---------- only economics jobs are shown ---------- */
const isEconJob = j => j.rules === 2 ? !!j.econ    // jobs saved under older rules: judge by what is left
  : RadarSites.isEcon(j.title, j.employer, (j.reasons || []).map(r => r[0]).join(' . '));

/* ---------- source buttons: every website is listed, also when it has no jobs ---------- */
const SOURCES = [
  ['Adzuna', ''],
  ['The Economic Misfit', 'https://theeconomicmisfit.com/econjobboard/'],
  ['jobs.ac.uk', 'https://www.jobs.ac.uk/search/?keywords=economics&location=London'],
  ['INOMICS', 'https://inomics.com/top/jobs'],
  ['EconJobMarket', 'https://econjobmarket.org/positions'],
  ['EURAXESS', 'https://euraxess.ec.europa.eu/jobs/search?f%5B0%5D=keywords%3Aeconomics'],
  ['FindAPhD', 'https://www.findaphd.com/phds/?Keywords=economics'],
  ['Bank of England', 'https://eoff.fa.em1.ukg.oraclecloud.com/hcmUI/CandidateExperience/en/sites/CX_1001/jobs?keyword=economics'],
  ['Academic Positions', 'https://academicpositions.com/jobs/field/economics']
];
const AUTOMATIC = ['Adzuna', 'The Economic Misfit'];
let chosenSource = '';

function drawSources(list) {
  const names = [...new Set([...SOURCES.map(s => s[0]), ...list.map(j => j.source)])];
  const button = (value, label) => {
    const b = el('button', label);
    b.type = 'button';
    b.setAttribute('aria-pressed', chosenSource === value);
    b.onclick = () => { chosenSource = value; render(); };
    return b;
  };
  $('sources').replaceChildren(button('', 'All sources (' + list.length + ')'),
    ...names.map(n => button(n, n + ' (' + list.filter(j => j.source === n).length + ')')));
}

/* What to say when the list is empty, so that an empty source is never a mystery. */
function emptyNote(inView) {
  const box = el('div', '', 'empty'), name = chosenSource;
  const say = text => box.append(el('p', text));
  const own = inView.filter(j => !name || j.source === name).length;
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
    say('No ' + name + ' jobs yet. This website is not loaded automatically: you add its jobs yourself, and only you see them.');
    const url = (SOURCES.find(s => s[0] === name) || [])[1];
    if (url) {
      const link = el('a', 'Open ' + name);
      link.href = url; link.target = '_blank'; link.rel = 'noopener noreferrer';
      box.append(link, el('p', 'Then click "Send to Radar" in your bookmarks bar (see "Import jobs from other websites" above). Only economics jobs are added.'));
    }
    if (name === 'jobs.ac.uk') say('Its lists do not show the department, so many economics posts are left out. Open a post and click the bookmark on its own page: a job you pick that way is always added.');
  } else {
    say('No jobs to show.');
  }
  return box;
}

function clearFilters() {
  $('q').value = ''; $('min').value = '0'; $('fresh').checked = false; $('sponsor').checked = false;
  chosenAreas.clear();
  try { localStorage.setItem('radar-areas', '[]'); } catch (e) {}
  render();
}

/* ---------- area buttons: pick as many as you like ---------- */
let chosenAreas = new Set();
try { chosenAreas = new Set(JSON.parse(localStorage.getItem('radar-areas')) || []); } catch (e) {}

const inChosenArea = j => !chosenAreas.size || RadarSites.areasOf(j).some(a => chosenAreas.has(a));

function drawAreas(list) {
  const count = {};
  list.forEach(j => RadarSites.areasOf(j).forEach(a => { count[a] = (count[a] || 0) + 1; }));
  const button = (label, pressed, onclick) => {
    const b = el('button', label);
    b.type = 'button';
    b.setAttribute('aria-pressed', pressed);
    b.onclick = () => {
      onclick();
      try { localStorage.setItem('radar-areas', JSON.stringify([...chosenAreas])); } catch (e) {}
      render();
    };
    return b;
  };
  $('areas').replaceChildren(button('All areas', !chosenAreas.size, () => chosenAreas.clear()),
    ...RadarSites.AREAS.filter(([key]) => count[key] || chosenAreas.has(key)).map(([key, name]) =>
      button(name + ' (' + (count[key] || 0) + ')', chosenAreas.has(key),
        () => { chosenAreas.has(key) ? chosenAreas.delete(key) : chosenAreas.add(key); })));
}

function setUpExtras() {
  const bookmark = $('bm');
  bookmark.href = 'javascript:' + encodeURIComponent('(' + sendToRadar + ')(' + JSON.stringify(SITE) + ')');
  bookmark.onclick = e => {
    e.preventDefault();
    $('result').textContent = 'Do not click it here: drag it to your bookmarks bar, then use it on a job website.';
  };
  addEventListener('hashchange', receiveFromBookmark);
  receiveFromBookmark();
}
