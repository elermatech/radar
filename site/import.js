/* Private import of jobs.ac.uk adverts that you copied yourself.
   Everything stays in this browser: nothing is uploaded or published. */
(function (root) {
  const MONTHS = ['jan','feb','mar','apr','may','jun','jul','aug','sep','oct','nov','dec'];
  const NOISE = /^(featured|academic & research|professional & support services|phd \/ studentship|read description|save|apply|new)$/i;
  // footer and menu links in e-mails; whole phrases, so "Research" or "Account Manager" are not caught
  const NOT_A_JOB = /\b(unsubscribe|view (this e-?mail|in (your )?browser|online)|privacy (policy|notice)|terms (and|&|of)|(manage|edit|update) (your )?(alerts?|preferences|subscription|account)|your account|jobs by e-?mail|read (description|more)|apply now|search (jobs|again|all)|sign in|log ?in|register|career advice|contact us|help (centre|page)|facebook|linkedin|twitter|recruiters?|advertis(e|ing))\b/i;
  const JOB_PATH = /^\/job\/([A-Za-z0-9]+)(\/[^?#]*)?/;

  function trusted(href) {
    try {
      const u = new URL(href, 'https://www.jobs.ac.uk/');
      const ok = u.hostname === 'jobs.ac.uk' || u.hostname.endsWith('.jobs.ac.uk');
      return ok && /^https?:$/.test(u.protocol) ? u : null;
    } catch (e) { return null; }
  }

  function lines(node) {
    const out = [], walker = node.ownerDocument.createTreeWalker(node, 4 /* text nodes */);
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      if (n.parentElement && n.parentElement.closest('style,script')) continue;
      const t = n.textContent.replace(/\s+/g, ' ').trim();
      if (t) out.push(t);
    }
    return out;
  }

  function isoDate(text, kind, now) {
    const m = /(\d{1,2})(?:st|nd|rd|th)?\s+([A-Za-z]{3})[a-z]*\.?(?:\s+(\d{4}))?/.exec(text || '');
    if (!m) return null;
    const month = MONTHS.indexOf(m[2].toLowerCase());
    if (month < 0) return null;
    let year = m[3] ? +m[3] : now.getFullYear();
    let t = Date.UTC(year, month, +m[1]);
    if (!m[3]) {   // no year shown: "placed" is in the past, "closes" is not long gone
      if (kind === 'placed' && t > now.getTime() + 2 * 864e5) t = Date.UTC(year - 1, month, +m[1]);
      if (kind === 'closes' && t < now.getTime() - 60 * 864e5) t = Date.UTC(year + 1, month, +m[1]);
    }
    return new Date(t).toISOString().slice(0, 10);
  }

  function describe(rows, heading, linkText) {
    const text = rows.filter(r => !NOISE.test(r));
    const all = text.join('\n');
    const info = { title: heading || '', employer: '', location: '', salary_text: '', posted: null, deadline: null };
    const metaAt = text.findIndex(r => /·.*·\s*Placed\b/i.test(r));
    if (metaAt >= 0) {                       // "Employer · Region · Placed 23 Nov"
      const p = text[metaAt].split('·').map(s => s.trim());
      info.employer = p[0]; info.location = p[1];
      if (!info.title && metaAt > 0) info.title = text[metaAt - 1];
    }
    const after = label => {                 // "Label: value" on one line or two
      const i = text.findIndex(r => new RegExp('^' + label + '\\s*:', 'i').test(r));
      if (i < 0) return '';
      return text[i].replace(/^[^:]*:\s*/, '') || text[i + 1] || '';
    };
    const locAt = text.findIndex(r => /^Location\s*:/i.test(r));
    if (!info.employer && locAt > 0 && text[locAt - 1] !== info.title) info.employer = text[locAt - 1];
    info.location = info.location || after('Location');
    info.salary_text = after('Salary') ||
      text.slice(metaAt + 1).find(r => /£|^competitive$|^not specified$/i.test(r) && r !== info.title) || '';
    const closes = /\bCloses?:?\s+(\d{1,2}[^\n]{0,18})/i.exec(all);
    const placed = /\b(?:Date Placed|Placed On|Placed):?\s+(\d{1,2}[^\n]{0,18})/i.exec(all);
    info.closesText = closes && closes[1]; info.placedText = placed && placed[1];
    if (!info.title) info.title = linkText;
    return info;
  }

  function parse(html, now) {
    now = now || new Date();
    const doc = new DOMParser().parseFromString(html, 'text/html');   // inert: runs no scripts
    const links = [...doc.querySelectorAll('a[href]')].map(a => ({ a, url: trusted(a.getAttribute('href')) })).filter(x => x.url);
    const groups = new Map();
    for (const x of links) {
      const m = JOB_PATH.exec(x.url.pathname);
      if (!m) continue;
      const code = m[1].toUpperCase();
      if (!groups.has(code)) groups.set(code, { anchors: [], url: 'https://www.jobs.ac.uk' + m[0] });
      groups.get(code).anchors.push(x.a);
    }
    let guessed = false;
    if (!groups.size) {                      // e.g. e-mail alerts that use tracking links
      for (const x of links) {
        const t = x.a.textContent.replace(/\s+/g, ' ').trim();
        if (t.length < 12 || NOT_A_JOB.test(t) || /^(https?:|www\.)/i.test(t) || /^(blog|career-advice)\./.test(x.url.hostname)) continue;
        groups.set(x.url.href, { anchors: [x.a], url: x.url.href });
        guessed = true;
      }
    }
    const codeOf = a => { for (const [k, g] of groups) if (g.anchors.includes(a)) return k; return null; };
    const jobs = [];
    for (const [code, g] of groups) {
      let rows = g.anchors.flatMap(lines);
      let box = g.anchors[0];
      if (rows.length < 3 && !guessed) {     // title-only link: read the surrounding block
        while (box.parentElement && box.parentElement !== doc.documentElement &&
               [...box.parentElement.querySelectorAll('a[href]')].every(a => [null, code].includes(codeOf(a))))
          box = box.parentElement;
        rows = lines(box);
      }
      const head = g.anchors.map(a => a.querySelector('h1,h2,h3,h4,h5,h6')).find(Boolean) ||
                   box.querySelector('h1,h2,h3,h4,h5,h6');
      const linkText = g.anchors.map(a => a.textContent.replace(/\s+/g, ' ').trim())
        .find(t => t && !NOISE.test(t)) || '';
      const short = linkText.length <= 160 && g.anchors.every(a => lines(a).length < 3);
      const info = describe(rows, head ? head.textContent.replace(/\s+/g, ' ').trim() : (short ? linkText : ''), linkText);
      if (!info.title || NOT_A_JOB.test(info.title) && guessed) continue;
      jobs.push({
        source: 'jobs.ac.uk', uid: 'jobsac:' + code, title: info.title.slice(0, 200),
        employer: info.employer.slice(0, 120), location: info.location.slice(0, 80), url: g.url,
        salary_text: info.salary_text.slice(0, 160), posted: isoDate(info.placedText, 'placed', now),
        deadline: isoDate(info.closesText, 'closes', now), first_seen: now.toISOString().slice(0, 10),
        score: null, reasons: [], description: '', imported: true
      });
    }
    return { jobs, guessed };
  }

  /* The same card reader, for the text lines the bookmark sends. */
  function describeCard(rows, heading, linkText, now) {
    now = now || new Date();
    const info = describe(rows, heading, linkText);
    info.posted = isoDate(info.placedText, 'placed', now);
    info.deadline = isoDate(info.closesText, 'closes', now);
    return info;
  }

  /* Minimal reader for saved e-mails (.eml): returns the HTML part. */
  function emailHtml(raw) {
    const split = raw.replace(/\r\n/g, '\n');
    const cut = split.indexOf('\n\n');
    if (cut < 0) return '';
    const head = split.slice(0, cut).replace(/\n[ \t]+/g, ' '), body = split.slice(cut + 2);
    const type = (/^content-type:\s*([^\n]+)/im.exec(head) || [])[1] || '';
    const boundary = /boundary="?([^";\s]+)"?/i.exec(type);
    if (boundary) {
      for (const part of body.split('--' + boundary[1]).slice(1)) {
        const found = emailHtml(part.replace(/^\n/, ''));
        if (found) return found;
      }
      return '';
    }
    if (!/text\/html/i.test(type)) return '';
    const enc = ((/^content-transfer-encoding:\s*(\S+)/im.exec(head) || [])[1] || '').toLowerCase();
    const charset = (/charset="?([\w-]+)/i.exec(type) || [])[1] || 'utf-8';
    let bytes;
    if (enc === 'base64') bytes = atob(body.replace(/\s+/g, ''));
    else if (enc === 'quoted-printable')
      bytes = body.replace(/=\n/g, '').replace(/=([0-9A-F]{2})/gi, (m, h) => String.fromCharCode(parseInt(h, 16)));
    else return body;
    try { return new TextDecoder(charset).decode(Uint8Array.from(bytes, c => c.charCodeAt(0))); }
    catch (e) { return bytes; }
  }

  root.JobsAcImport = { parse, emailHtml, describeCard };
})(window);
