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
const STOP = new Set('the a an our your we you they it this that these those and or but for of to in on at with from by as is are was be been has have will can not no all any every each more most one two three new best top leading full right only just also into over about what why how who when which their its his her us my same other such than then so if do does did get make made need want help work build real better good great per via & award-winning'.split(' '));
// Whose document is it, and which website is theirs? Other sites named in it (parent company, sources, videos) are never taken as theirs.
const OTHERS = /(^|\.)(google|bing|youtube|youtu|instagram|facebook|linkedin|twitter|x|pinterest|vimeo|behance|whatsapp|wa|t|bit|gmail|yahoo|outlook|hotmail|wikipedia|schema|w3|wordpress|github|canva|figma|semrush|ahrefs|wordstream|moz|hubspot|medium|openai|chatgpt|claude|perplexity|example)\.(com|org|net|be|me|in|co|ly|ai|io)(\.\w\w)?$/;
const ENDS = 'com|in|co|org|net|io|ai|studio|agency|biz|info|me|tv|shop|store|digital|design|media|tech|app|dev|uk|us|ae|au|ca|sg|de|fr|eu';
const squash = s => s.toLowerCase().replace(/&/g, 'and').replace(/[^\p{L}\p{N}]/gu, '');
export const ownSite = (host, brand) => { const b = squash(brand), core = squash(host.replace(/\.(?:(?:co|com|org|net|gov|ac)\.)?[a-z]+$/, '').split('.').pop()); return b.length > 2 && core.length > 2 && (core === b || (b.length > 4 && core.startsWith(b)) || (core.length > 4 && b.startsWith(core))); };
export function docBrand(text) {
  const said = text.match(/^\W*(?:brand|company|client|business)(?: name)?\s*:\s*([^\n]{2,50})$/im); if (said) return said[1].replace(/[.,;]+$/, '').trim();
  const count = new Map(); for (const m of text.matchAll(/^\W*(?:seo |meta |page )?title(?: tag)?\s*:\s*(.+)$/gim)) { const bits = m[1].split(/\s+[|–—-]\s+/); if (bits.length > 1) for (const b of new Set([bits[0], bits[bits.length - 1]])) count.set(b.trim(), (count.get(b.trim()) || 0) + 1); }
  const top = [...count].sort((a, b) => b[1] - a[1])[0]; return top && top[1] > 1 ? top[0] : '';
}
export function docSite(text) {
  const brand = docBrand(text), seen = new Map(), named = [];
  for (const line of text.split('\n')) for (const m of line.matchAll(new RegExp(`(https?://|www\\.|@)?((?:[a-z0-9-]+\\.)+(?:[a-z]{2,}))(?![\\w-])`, 'gi'))) {
    const host = m[2].toLowerCase().replace(/^www\./, ''); if (OTHERS.test(host) || host.split('.').every((p, i, l) => i === l.length - 1 || p.length < 2) || !host.includes('.') || (!m[1] && !new RegExp(`\\.(${ENDS})$`).test(host))) continue;
    seen.set(host, (seen.get(host) || 0) + 1); if (/^\W*(?:our |client |live |official )?(?:website|site|domain|home ?page)(?: url| link)?\s*:/i.test(line)) named.push(host);
  }
  const hosts = [...seen].sort((a, b) => b[1] - a[1]).map(x => x[0]), site = named[0] || (brand ? hosts.find(h => ownSite(h, brand)) : hosts.length === 1 ? hosts[0] : '') || '';
  return { brand, site, others: hosts.filter(h => h !== site) };
}

export function docPhrases(raw) {
  // labels such as "Source film 1:" and links are notes for the team, not the topic; titles and main headings say the topic best
  const strong = [], text = raw.split('\n').map(l => { const m = l.match(/^\W*(\p{L}[\p{L}\d /&-]{1,34}):\s+(.*)$/u), body = (m ? m[2] : l).replace(/https?:\/\/\S+|\S+@\S+/g, ' '); if (m && /\b(title|h1|primary intent|(?:primary|main|target|focus) keywords?|positioning|core description)\b/i.test(m[1])) strong.push(body.toLowerCase()); return body; }).join('\n'), lead = strong.join('\n');
  const count = new Map(), re = new RegExp(`(?:^|[^\\p{L}])((?:[\\p{L}\\d&-]+ ){1,3}(?:${KIND}))(?![\\p{L}])`, 'giu');
  for (const line of text.split(/[\n.!?:;,|()"\u201c\u201d\u2013\u2014]+/)) for (const m of line.matchAll(re)) {
    const w = m[1].toLowerCase().trim().split(' '); while (w.length && STOP.has(w[0])) w.shift();
    if (w.length < 2 || w.slice(0, -1).some(x => STOP.has(x))) continue; const k = w.join(' '); count.set(k, (count.get(k) || 0) + 1);
  }
  for (const [k, n] of count) count.set(k, n + 3 * (lead.split(k).length - 1));
  // name the business, not only the thing it works with: "google ads" in an agency's document becomes "google ads agency"
  const low = text.toLowerCase(), kinds = ['agency', 'studio', 'company', 'clinic', 'classes', 'consultant', 'shop', 'hotel', 'restaurant', 'school'].map(k => [k, (low.split(new RegExp(`\\b${k}\\b`)).length - 1) * (k === 'company' ? .25 : 1)]).sort((a, b) => b[1] - a[1]), noun = kinds[0][1] > 2 ? kinds[0][0] : '', ends = /(agency|agencies|company|companies|studio|house|clinic|classes|shop|hotel|restaurant|school)$/;
  const list = [...count].filter(([, n]) => n > 1 || count.size < 8).sort((a, b) => b[1] - a[1]).slice(0, 7), out = new Map();
  for (const [p, n] of list) { out.set(p, n); const q = p.replace(/ (services?|management|production)$/, ''); if (noun && !ends.test(p) && q.split(' ').length < 4) { const k = `${q} ${noun}`; if (!low.includes(k) && list.some(([x]) => ends.test(x))) continue; out.set(k, Math.max(out.get(k) || 0, n + (low.slice(0, 6000).includes(q) ? 4 : 0) + 4 * (low.split(k).length - 1))); } }
  return [...out].slice(0, 12).map(([phrase, n]) => ({ phrase, n }));
}
export const bestPhrase = (list, answers) => list.map((x, i) => ({ ...x, asks: (answers[i] || []).length })).filter(x => x.asks).map(x => ({ ...x, v: x.asks + Math.min(x.n, 40) * .5 + (/(agency|company|studio|house|clinic|classes|consultant|shop|hotel|restaurant|school)$/.test(x.phrase) ? 12 : 0) })).sort((a, b) => b.v - a.v);
// products have no service word, such as "coffee subscription": then the page titles say what the document is about
export function titlePhrases(text) {
  const brand = squash(docBrand(text)), low = text.toLowerCase(), out = new Map();
  for (const m of text.matchAll(/^\W*(?:seo |meta |page )?(?:title(?: tag)?|h1|(?:primary|main|target|focus) keywords?)\s*:\s*(.+)$/gim)) for (const bit of m[1].split(/\s+[|–—-]\s+|[,;:]/)) {
    const p = bit.toLowerCase().replace(/[^\p{L}\p{N}& ]/gu, ' ').replace(/\s+(?:in )?(?:india|delhi|mumbai|bangalore|pune|noida|uk|usa)\s*$/, '').replace(/^(?:(?:the|best|top|our|buy|home)\s+)+/, '').replace(/\s+/g, ' ').trim(), n = p.split(' ').length;
    if (n > 1 && n < 6 && squash(p) !== brand) out.set(p, (out.get(p) || 0) + low.split(p).length - 1);
  }
  return [...out].sort((a, b) => b[1] - a[1]).slice(0, 10).map(([phrase, n]) => ({ phrase, n }));
}
