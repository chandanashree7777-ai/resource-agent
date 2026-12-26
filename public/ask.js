// One question, from search to checked answer. Used by "Ask and think" and by the accuracy test, so both run the same steps.
import * as R from './rag.js';
const RIVALS = /\b(competitors?|competition|rivals?|alternatives?)\b/i;
const MARKET = /\b(competitors?|competition|rivals?|alternatives?|market|industry|trends?|other (?:companies|agencies|studios)|usual(?:ly)?|average|typical(?:ly)?|charge|going rate|news|latest|20\d\d|google|ranking|demand|india's)\b/i;
const WHOLE = q => /\b(pages?|sections?)\b/i.test(q) && /\b(which|most|least|longest|shortest|weakest|strongest|best|worst|compare|all|every|sabse|kaun|kaunsa|konsa)\b/i.test(q);

// the part before and after a good match often holds the rest of the answer
const around = (chunks, found, top = 3) => { const out = new Set(); found.forEach((c, i) => { const at = chunks.indexOf(c); if (i < top) for (const k of [at, at + 1, at - 1]) { if (chunks[k]?.doc === c.doc && (k === at || chunks[k].page === c.page)) out.add(chunks[k]); } else out.add(c); }); return [...out]; };

export async function answer({ q, topic = '', country = 'India', chunks, vectors, names, api, web, tell = () => {}, live = () => true }) {
  const embed = async texts => (await api('aivectors', { texts })).vectors;
  const plan = await api('aiplan', { question: q, names }), queries = [...new Set([q, ...plan.queries])].slice(0, 4); let asking = q;
  if (RIVALS.test(q) && topic) { asking = `${q}\nHow to answer: name 3 to 5 companies from the public web sources that sell "${topic}" in ${country}. Those companies are the competitors. Give one point for each, with a quote that shows what it sells. Say which one to watch first and why. Do not name list websites such as Clutch.`; plan.web = `${topic} company`; plan.broad = false; }
  plan.broad ||= WHOLE(q); if (chunks.length && !MARKET.test(q)) plan.web = ''; // questions about your own work need no web search
  const exact = R.labelled(chunks, q);
  const find = async list => { if (!chunks.length) return []; const v = (await embed(list)).map(R.unit); return R.merge(list.flatMap((x, i) => [R.byWords(chunks, x), R.byMeaning(chunks, vectors, v[i])]), chunks, 20); };
  tell('Searching by meaning and by exact words…'); let [mine, outside] = await Promise.all([find(queries), plan.web || !chunks.length ? web(plan.web || q) : []]); mine = around(chunks, mine);
  tell('Thinking…'); const rivals = asking !== q; let used = [...(rivals ? [] : exact), ...(plan.broad ? R.overview(chunks) : []), ...mine.slice(0, rivals ? 0 : outside.length ? 14 : 24), ...outside].slice(0, 30);
  let r = await api('aithink', { question: asking, broad: plan.broad, passages: used });
  if (r.more && !plan.broad && (!r.points.length || r.confidence === 'low') && live()) {
    tell(`Something was missing, so it is searching again: ${r.more}`); const [a, b] = await Promise.all([find([r.more]), plan.web ? web(r.more) : []]), key = p => p.text.slice(0, 80), seen = new Set();
    used = [...exact, ...around(chunks, a).slice(0, 12), ...mine.slice(0, 8), ...b.slice(0, 8), ...outside.slice(0, 4)].filter(p => !seen.has(key(p)) && seen.add(key(p))); outside = b.length ? b : outside;
    r = await api('aithink', { question: asking, passages: used, last: true });
  }
  if (r.points.length && r.confidence !== 'high' && live()) { tell('Checking the answer once more…'); r = await api('aicheck', { question: q, result: r, passages: used, broad: plan.broad }).catch(() => r); }
  return { r, plan, queries, outside };
}
