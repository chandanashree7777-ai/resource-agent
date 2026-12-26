// Search inside your own documents: split by heading, search by meaning and by exact words, then merge both.
// The text and its number form (vectors) stay in this browser.
const STOP = new Set('a an the and or but of to in on at for from by with as is are was were be been it its this that these those i you we they he she my your our their do does did can will would should what which who how why when where there here about into than then so if not no yes me us them have has had'.split(' '));
const stem = w => (w.length > 4 ? w.replace(/(?:ies)$/, 'y').replace(/(?:sses)$/, 'ss').replace(/([^s])s$/, '$1') : w);
export const words = t => (t.toLowerCase().match(/[\p{L}\p{N}\p{M}]+/gu) || []).filter(w => !STOP.has(w)).map(stem);

const isPage = l => /^\d{1,2}[.)]?\s+\p{Lu}/u.test(l) && l.length < 70 && !/[.!?,;:]$/.test(l) && !/[•|]|\b(?:19|20)\d\d\b/.test(l), isHead = l => l.length < 90 && !/[:•]| \/ /.test(l) && !/[.!?,;:]$/.test(l) && (/^\d{1,2}[.)]?\s+\p{L}/u.test(l) || /^#{1,4}\s/.test(l) || (/^\p{Lu}/u.test(l) && l.split(/\s+/).length < 10));
// lines printed on every page of a PDF (running titles, dates, page numbers) say nothing about the content
const running = text => { const n = new Map(), key = l => l.trim().replace(/\d+/g, '#'); for (const l of text.split('\n')) if (l.trim() && l.length < 100) n.set(key(l), (n.get(key(l)) || 0) + 1); return l => /^\W*\d{1,2} \p{L}+ \d{4}\W*\d*$/u.test(l.trim()) || (n.get(key(l)) > 9 && (/[•\/|]/.test(l) || /^\d+$/.test(l.trim()))); };
export function split(name, text, id, size = 900) {
  const out = [], skip = running(text); let head = '', page = '', part = [], n = 0; name = name.replace(/\.docx?(?: \(\d+\))?$/i, '').replace(/_/g, ' ');
  const flush = keep => { const body = part.join('\n').trim(); if (body.length > 25) out.push({ key: `${id}:${out.length}`, doc: id, name, page, head: page && head !== page ? `${page}, ${head}` : head, text: body }); const last = part[part.length - 1] || ''; part = keep && last.length < 260 ? [last] : []; n = part.join('').length; };
  for (const raw of text.split('\n')) {
    const line = raw.trim(); if (!line || skip(line)) continue;
    if (isPage(line)) { flush(false); page = head = line; part = [line]; n = line.length; continue; }
    if (isHead(line) && n > (/^\d/.test(line) ? 60 : 200)) { flush(false); head = line.replace(/^#+\s*/, ''); part = [line]; n = line.length; continue; }
    if (isHead(line) && !n) head = line.replace(/^#+\s*/, '');
    for (let rest = line; rest;) { // one very long paragraph is cut at a sentence end
      let bit = rest; if (rest.length > size) { const at = rest.slice(0, size).search(/[.!?]\s[^.!?]*$/); bit = rest.slice(0, at > 200 ? at + 1 : size); }
      if (n + bit.length > size && n) flush(true); part.push(bit); n += bit.length; rest = rest.slice(bit.length).trim();
    }
  }
  flush(false); return out;
}
export const forModel = c => `${c.name}${c.head ? ' > ' + c.head : ''}\n${c.text}`;

/* exact words (BM25) */
export function byWords(chunks, query) {
  const q = [...new Set(words(query))], docs = chunks.map(c => words(forModel(c))), avg = docs.reduce((s, d) => s + d.length, 0) / (docs.length || 1), N = docs.length;
  const df = new Map(q.map(w => [w, docs.filter(d => d.includes(w)).length]));
  return docs.map((d, i) => ({ i, s: q.reduce((s, w) => { const f = d.filter(x => x === w).length; return f ? s + Math.log(1 + (N - df.get(w) + .5) / (df.get(w) + .5)) * f * 2.2 / (f + 1.2 * (.25 + .75 * d.length / avg)) : s; }, 0) })).filter(x => x.s > 0).sort((a, b) => b.s - a.s);
}
/* meaning (vectors) */
const dot = (a, b) => { let s = 0; for (let i = 0; i < a.length; i++) s += a[i] * b[i]; return s; };
export const unit = v => { const n = Math.sqrt(dot(v, v)) || 1; return Float32Array.from(v, x => x / n); };
export const byMeaning = (chunks, vectors, q) => chunks.map((c, i) => ({ i, s: vectors[i] ? dot(vectors[i], q) : -1 })).filter(x => x.s > 0).sort((a, b) => b.s - a.s);
/* merge the lists by place, so neither kind of search can shout down the other */
export function merge(lists, chunks, top = 24) {
  const score = new Map(); for (const l of lists) l.slice(0, 40).forEach((x, place) => score.set(x.i, (score.get(x.i) || 0) + 1 / (60 + place)));
  return [...score].sort((a, b) => b[1] - a[1]).slice(0, top).map(([i]) => chunks[i]);
}

/* vectors are kept in this browser, so each document is prepared once */
const db = () => new Promise((ok, no) => { const r = indexedDB.open('desk', 1); r.onupgradeneeded = () => r.result.createObjectStore('vectors'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
const work = async (mode, fn) => { const d = await db(); return new Promise((ok, no) => { const t = d.transaction('vectors', mode), r = fn(t.objectStore('vectors')); t.oncomplete = () => { ok(r?.result); d.close(); }; t.onerror = () => { no(t.error); d.close(); }; }); };
const mark = t => { let h = 5381; for (let i = 0; i < t.length; i++) h = (h * 33 ^ t.charCodeAt(i)) >>> 0; return h + ':' + t.length; };
export const forget = id => work('readwrite', s => s.delete(id)).catch(() => {});
export async function vectorsFor(id, text, chunks, embed, tell = () => {}) {
  const sign = mark(text), old = await work('readonly', s => s.get(id)).catch(() => null); if (old?.sign === sign && old.list.length === chunks.length) return old.list;
  const list = new Array(chunks.length), groups = []; for (let i = 0; i < chunks.length; i += 12) groups.push(i); let done = 0;
  await Promise.all([0, 1, 2, 3].map(async () => { for (let i; (i = groups.shift()) !== undefined;) { const got = await embed(chunks.slice(i, i + 12).map(forModel)); got.forEach((v, k) => { list[i + k] = unit(v); }); done += got.length; tell(done, chunks.length); } }));
  await work('readwrite', s => s.put({ sign, list }, id)).catch(() => {}); return list;
}

/* readable text of a web page, for live evidence */
export function pageText(html) {
  const doc = new DOMParser().parseFromString(html, 'text/html'); doc.querySelectorAll('script,style,noscript,template,svg,nav,footer,header form').forEach(e => e.remove());
  return [...doc.querySelectorAll('h1,h2,h3,p,li,td')].map(e => e.textContent.replace(/\s+/g, ' ').trim()).filter((t, i, l) => t.length > 20 && l.indexOf(t) === i).join('\n').slice(0, 30000);
}

/* the whole document at a glance, for questions such as "which page is the weakest" */
const OPEN = /\b(confirm|verify|before launch|before publication|not yet|pending|placeholder|tbc|tbd|to be (?:added|confirmed|decided)|missing|needs? (?:a|an|to be)|add the|replace|awaiting|unresolved)\b/i;
export function overview(chunks) {
  const docs = new Map(); for (const c of chunks) { const d = docs.get(c.doc) || docs.set(c.doc, { name: c.name, pages: new Map() }).get(c.doc), k = c.page || 'Start of the document', p = d.pages.get(k) || d.pages.set(k, { n: 0, open: [] }).get(k); p.n += c.text.split(/\s+/).length; for (const l of c.text.split('\n')) if (OPEN.test(l) && !p.open.includes(l)) p.open.push(l); }
  return [...docs.values()].filter(d => d.pages.size > 1).slice(0, 3).flatMap(d => { const all = [...d.pages]; return [{ name: d.name, head: 'Map of all pages', text: all.map(([k, p]) => `${k}: ${p.n} words, ${p.open.length} open items`).join('\n').slice(0, 3800) }, ...all.filter(x => x[1].open.length).sort((a, b) => b[1].open.length - a[1].open.length).slice(0, 7).map(([k, p]) => ({ name: d.name, head: `${k}, open items`, text: p.open.slice(0, 9).join('\n').slice(0, 1400) }))]; });
}

/* "list all the URLs": every line with that label, from every page, found exactly and not by guessing */
export function labelled(chunks, q) {
  const asked = new Set(words(q)), found = new Map();
  for (const c of chunks) { const lines = c.text.split('\n'); lines.forEach((l, i) => { const m = l.match(/^\W*(\p{Lu}[\p{L}\d /&-]{1,32}?)\s*:\s*(\S.*)$/u); if (!m) return; const key = words(m[1]); if (!key.length || key.length > 4 || !key.every(w => asked.has(w) || asked.has(w + "s"))) return; const id = `${c.doc}|${key.join(' ')}`, next = lines[i + 1] || '', full = l.length > 80 && next && !/^[^:]{1,34}:/.test(next) ? `${m[2]} ${next}` : m[2], f = found.get(id) || found.set(id, { name: c.name, label: m[1], rows: [] }).get(id), row = `${c.page || 'Start of the document'}: ${full}`; if (!f.rows.includes(row)) f.rows.push(row); }); }
  return [...found.values()].filter(f => f.rows.length > 1).sort((a, b) => words(b.label).length - words(a.label).length || b.rows.length - a.rows.length).slice(0, 2).map(f => ({ name: f.name, head: `Every "${f.label}" line, page by page`, text: f.rows.join('\n').slice(0, 3800) }));
}
