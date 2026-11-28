/* Deadlines, and the one-click "Send to Radar" bookmark for jobs.ac.uk. */
const SITE = 'https://elermatech.github.io/radar/';
let myDates = {};
try { myDates = JSON.parse(localStorage.getItem('radar-deadlines')) || {}; } catch (e) {}

const due = j => j.deadline || myDates[j.uid] || null;
const niceDate = d => new Date(d + 'T12:00:00Z').toLocaleDateString('en-GB',
  { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });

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
      el('span', j.source === 'Adzuna' ? 'not supplied by Adzuna: check the advert' : 'check the advert', 'mute'));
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

/* Runs on jobs.ac.uk when you click the bookmark. It reads only the job cards on the page you are viewing. */
function sendToRadar(site) {
  const links = [...document.querySelectorAll('a[href*="/job/"]')];
  if (!/(^|\.)jobs\.ac\.uk$/.test(location.hostname) || !links.length) {
    alert('Open a jobs.ac.uk page that lists jobs, then click this bookmark.');
    return;
  }
  const html = links.map(link => {
    const copy = link.cloneNode(true);
    copy.querySelectorAll('svg,img,script,style').forEach(n => n.remove());
    [copy, ...copy.querySelectorAll('*')].forEach(n => [...n.attributes].forEach(a => {
      if (a.name !== 'href') n.removeAttribute(a.name);
    }));
    return copy.outerHTML;
  }).join('');
  window.open(site + '#jobsac=' + encodeURIComponent(html), 'radar');
}

/* The jobs arrive after the # sign, which browsers do not send to any server. */
function receiveFromBookmark() {
  if (!location.hash.startsWith('#jobsac=')) return;
  let html = '';
  try { html = decodeURIComponent(location.hash.slice(8)); } catch (e) {}
  history.replaceState(null, '', location.pathname + location.search);
  $('importer').open = true;
  importHtml(html.length < 2e6 ? html : '', true);
  $('result').scrollIntoView({ block: 'center' });
}

function setUpExtras() {
  const bookmark = $('bm');
  bookmark.href = 'javascript:' + encodeURIComponent('(' + sendToRadar + ')(' + JSON.stringify(SITE) + ')');
  bookmark.onclick = e => {
    e.preventDefault();
    $('result').textContent = 'Do not click it here: drag it to your bookmarks bar, then use it on jobs.ac.uk.';
  };
  addEventListener('hashchange', receiveFromBookmark);
  receiveFromBookmark();
}
