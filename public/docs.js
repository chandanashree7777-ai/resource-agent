// Documents: read a file in the browser, save its text, and find what it is about.
const LIMIT = 300000;
const tidy = s => s.replace(/\r/g, '').replace(/[ \t\u00a0]+/g, ' ').replace(/ *\n */g, '\n').replace(/\n{3,}/g, '\n\n').trim();

async function unzip(buffer, wanted) {
  const view = new DataView(buffer), bytes = new Uint8Array(buffer); let end = buffer.byteLength - 22;
  while (end >= 0 && view.getUint32(end, true) !== 0x06054b50) end--;
  if (end < 0) throw new Error('This Word file could not be read. Save it again as .docx and retry.');
  let at = view.getUint32(end + 16, true);
  for (let i = view.getUint16(end + 10, true); i > 0; i--) {
    const method = view.getUint16(at + 10, true), size = view.getUint32(at + 20, true), full = view.getUint32(at + 24, true), n = view.getUint16(at + 28, true), extra = view.getUint16(at + 30, true), note = view.getUint16(at + 32, true), local = view.getUint32(at + 42, true);
    if (new TextDecoder().decode(bytes.subarray(at + 46, at + 46 + n)) === wanted) {
      if (full > 40000000) throw new Error('This Word file is too large.');
      const start = local + 30 + view.getUint16(local + 26, true) + view.getUint16(local + 28, true), data = bytes.subarray(start, start + size);
      return new TextDecoder().decode(method === 0 ? data : await new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer());
    }
    at += 46 + n + extra + note;
  }
  throw new Error('This Word file has no text in it.');
}
async function word(buffer) {
  const doc = new DOMParser().parseFromString(await unzip(buffer, 'word/document.xml'), 'text/xml'), ns = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
  return [...doc.getElementsByTagNameNS(ns, 'p')].map(p => [...p.getElementsByTagNameNS(ns, '*')].map(e => (e.localName === 't' ? e.textContent : e.localName === 'tab' ? ' ' : e.localName === 'br' ? '\n' : '')).join('')).join('\n');
}
async function pdf(buffer) {
  const base = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/4.10.38/', lib = await import(base + 'pdf.min.mjs').catch(() => { throw new Error('The PDF reader did not load. Check your internet and try again.'); });
  lib.GlobalWorkerOptions.workerSrc = base + 'pdf.worker.min.mjs';
  const file = await lib.getDocument({ data: buffer, isEvalSupported: false }).promise, out = [];
  for (let i = 1; i <= Math.min(file.numPages, 200); i++) { const page = await (await file.getPage(i)).getTextContent(); out.push(page.items.map(t => t.str + (t.hasEOL ? '\n' : ' ')).join('')); }
  return out.join('\n');
}
export async function readFile(file) {
  if (file.size > 25000000) throw new Error('This file is too large. Use one under 25 MB.');
  const kind = file.name.toLowerCase().split('.').pop(); let text;
  if (kind === 'docx') text = await word(await file.arrayBuffer());
  else if (kind === 'pdf') text = await pdf(await file.arrayBuffer());
  else if (['txt', 'md', 'csv', 'html', 'htm'].includes(kind)) { text = await file.text(); if (kind.startsWith('htm')) text = new DOMParser().parseFromString(text, 'text/html').body.innerText; }
  else throw new Error('Use a Word (.docx), PDF, text or Markdown file.');
  text = tidy(text); if (text.length < 20) throw new Error(kind === 'pdf' ? 'No text was found. This PDF may be a scan.' : 'No text was found in this file.');
  return { name: file.name.replace(/\.[^.]+$/, '').slice(0, 120), body: text.slice(0, LIMIT), cut: text.length > LIMIT };
}

const KIND = 'agency|agencies|company|companies|services?|studio|house|production|marketing|advertising|management|design|development|photography|consult(?:ing|ants?)|software|clinic|classes|training|store|generation|ads|films?|videos?';
const STOP = new Set('the a an our your we you they it this that these those and or but for of to in on at with from by as is are was be been has have will can not no all any every each more most one two three new best top leading full right only just also into over about what why how who when which their its his her us my same other such than then so if do does did get make made need want help work build real better good great great, per via'.split(' '));
export function docPhrases(text) {
  const count = new Map(), re = new RegExp(`(?:^|[^\\p{L}])((?:[\\p{L}\\d&-]+ ){1,3}(?:${KIND}))(?![\\p{L}])`, 'giu');
  for (const line of text.split(/[\n.!?:;,|()"\u201c\u201d\u2013\u2014]+/)) for (const m of line.matchAll(re)) {
    const w = m[1].toLowerCase().trim().split(' '); while (w.length && STOP.has(w[0])) w.shift();
    if (w.length < 2 || w.slice(0, -1).some(x => STOP.has(x))) continue; const k = w.join(' '); count.set(k, (count.get(k) || 0) + 1);
  }
  // name the business, not only the thing it works with: "google ads" in an agency's document becomes "google ads agency"
  const low = text.toLowerCase(), kinds = ['agency', 'studio', 'company', 'clinic', 'classes', 'consultant', 'shop', 'hotel', 'restaurant', 'school'].map(k => [k, (low.split(new RegExp(`\\b${k}\\b`)).length - 1) * (k === 'company' ? .25 : 1)]).sort((a, b) => b[1] - a[1]), noun = kinds[0][1] > 2 ? kinds[0][0] : '', ends = /(agency|agencies|company|companies|studio|house|clinic|classes|shop|hotel|restaurant|school)$/;
  const list = [...count].filter(([, n]) => n > 1 || count.size < 8).sort((a, b) => b[1] - a[1]).slice(0, 7), out = new Map();
  for (const [p, n] of list) { out.set(p, n); const q = p.replace(/ (services?|management|production)$/, ''); if (noun && !ends.test(p) && q.split(' ').length < 4) { const k = `${q} ${noun}`; out.set(k, Math.max(out.get(k) || 0, n + (low.slice(0, 6000).includes(q) ? 4 : 0) + 4 * (low.split(k).length - 1))); } }
  return [...out].slice(0, 12).map(([phrase, n]) => ({ phrase, n }));
}
export const bestPhrase = (list, answers) => list.map((x, i) => ({ ...x, asks: (answers[i] || []).length })).filter(x => x.asks).map(x => ({ ...x, v: x.asks + Math.min(x.n, 40) * .5 + (/(agency|company|studio|house|clinic|classes|consultant|shop|hotel|restaurant|school)$/.test(x.phrase) ? 12 : 0) })).sort((a, b) => b.v - a.v);
