import * as A from './analysis.js';
import * as D from './docs.js';
import * as N from './notes.js';
import * as R from './rag.js';
const $ = i => document.getElementById(i), esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';'), n0 = n => Number(n).toLocaleString('en-IN');
const safe = u => (/^https?:\/\//i.test(u) ? esc(u) : '#');
const keep = { get: k => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch { /* private window */ } } };

const CODES = 'AF AL DZ AR AM AU AT AZ BH BD BY BE BZ BJ BT BO BA BW BR BN BG BF BI KH CM CA CV CF TD CL CN CO KM CG CD CR CI HR CU CY CZ DK DJ DO EC EG SV GQ ER EE SZ ET FJ FI FR GA GM GE DE GH GR GT GN GW GY HT HN HK HU IS ID IR IQ IE IL IT JM JP JO KZ KE KW KG LA LV LB LS LR LY LT LU MO MG MW MY MV ML MT MR MU MX MD MC MN ME MA MZ MM NA NP NL NZ NI NE NG MK NO OM PK PA PG PY PE PH PL PT QA RO RU RW SA SN RS SC SL SG SK SI SO ZA KR SS ES LK SD SR SE CH SY TW TJ TZ TH TL TG TT TN TR TM UG UA AE GB US UY UZ VE VN YE ZM ZW'.split(' ');
const names = new Intl.DisplayNames(['en'], { type: 'region' }), place = c => (c === 'WW' ? 'Worldwide' : names.of(c));
$('cc').innerHTML = ['IN', 'WW', ...CODES.sort((a, b) => place(a).localeCompare(place(b)))].map(c => `<option value="${c}">${esc(place(c))}</option>`).join('');
$('cc').value = keep.get('cc') || 'IN'; if (!$('cc').value) $('cc').value = 'IN';

const T = {
  docs: { n: 'Documents', d: 'Upload your SEO document. It is saved here, then the keywords, UX research, study case and inspiration board are made for you.', l: '', p: '' },
  ask: { n: 'Ask and think', d: 'Ask anything about your documents, your reports or your market. A reasoning model finds the proof, thinks it through and checks its own answer.', l: 'Your question', p: 'Which page in my document needs the most work, and why?', c: 1 },
  keywords: { n: 'Keyword research', d: 'Type a word or paste a website link. You get what people search, and the websites ranked at the top.', l: 'Word or website link', p: 'corporate video, or example.com', c: 1 },
  ux: { n: 'UX research', d: 'The thinking. Who your visitors are, what stops them on your page, and what to fix first.', l: 'Your website or service', p: 'example.com, or video production company', c: 1 },
  study: { n: 'UI/UX study case', d: 'The layout. How each section should look, how competitors build it, and your website in detail.', l: 'Your website or service', p: 'example.com, or video production company', c: 1 },
  board: { n: 'Inspiration board', d: 'Designs to look at. Search any kind of website and open real examples of each section.', l: 'What do you want designs for?', p: 'video production company' },
  reason: { n: 'Design reasoning', d: 'An honest advisor. Share an idea, a website or a photo of your notes. You get a short, honest answer and useful links. The steps are hidden until you want them.', l: 'Your idea or website link', p: 'I want to start online yoga classes for seniors', c: 1 },
  history: { n: 'All history', d: 'Every report you made, newest first. Pin the important ones to keep them on top, and give them your own names.', l: '', p: '' },
};
const asked = {}; let prep = 0;
let cur = 'keywords', run = 0, saved = [], off = false, talk = null; const res = {};
$('nav').innerHTML = Object.entries(T).filter(([k]) => k !== 'history').map(([k, t]) => `<a href="#${k}">${t.n}</a>`).join('');
const say = t => { $('say').textContent = t; };
const show = () => {
  const h = location.hash.slice(1); cur = T[h] ? h : 'keywords'; const t = T[cur];
  $('h').textContent = t.n; $('d').textContent = t.d; $('lt').textContent = t.l; $('q').placeholder = t.p; $('cw').hidden = !t.c; document.querySelectorAll('.ux').forEach(e => { e.hidden = cur !== 'ux'; }); $('out').innerHTML = res[cur] || ''; $('f').hidden = cur === 'docs' || cur === 'history'; if (cur === 'history') drawAll(); $('nb').hidden = cur !== 'reason'; $('q').required = cur !== 'reason'; if (asked[cur]) $('q').value = asked[cur]; if (cur === 'docs') drawDocs(); $('mine').hidden = cur !== 'keywords' || !saved.length;
  document.querySelectorAll('nav a').forEach(a => (a.hash === '#' + cur ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')));
};
addEventListener('hashchange', () => { show(); say(''); scrollTo(0, 0); });
$('cc').onchange = () => keep.set('cc', $('cc').value);

/* the engine */
const memory = new Map();
async function api(tool, body = {}) {
  if (!['suggest', 'ranked', 'page', 'popular'].includes(tool)) return ask(tool, body);
  const key = tool + JSON.stringify(body), old = memory.get(key); if (old && Date.now() - old.at < 1800000) return old.reply;
  const reply = ask(tool, body); memory.set(key, { at: Date.now(), reply }); reply.then(r => { if (r.blocked) memory.delete(key); }, () => memory.delete(key));
  if (memory.size > 60) memory.delete(memory.keys().next().value); return reply;
}
async function ask(tool, body) {
  let reply, data;
  try { reply = await fetch('/api/' + tool, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }); data = await reply.json(); } catch { throw new Error('The engine did not answer. Check your internet and try again.'); }
  if (data.code === 'access') { location.replace('/'); throw new Error('Please sign in again.'); }
  if (data.error) throw new Error(data.error); return data;
}

/* how I did this */
const why = steps => `<button type="button" data-how="${esc(JSON.stringify(steps))}">How I did this</button>`;
document.addEventListener('click', e => { const b = e.target.closest('[data-how]'); if (!b) return; $('bl').innerHTML = JSON.parse(b.dataset.how).map(([did, found, reason, rule]) => `<li><strong>${esc(did)}</strong>${found ? `<span>Found: ${esc(found)}</span>` : ''}${rule ? `<span>Rule used: ${esc(rule)}</span>` : ''}${reason ? `<span>Why: ${esc(reason)}</span>` : ''}</li>`).join(''); $('box').showModal(); });
$('bx').onclick = () => $('box').close(); $('box').onclick = e => { if (e.target === $('box')) $('box').close(); };

const study = (a, steps) => `<section><div class="top"><h2>Analysis</h2>${why(steps)}</div>${a.first.length ? `<h3>Do this first</h3><ol>${a.first.map(f => `<li><b>${esc(f.act)}</b> ${esc(f.why)}</li>`).join('')}</ol>` : ''}<div class="three"><div><h3>What the data shows</h3><ul>${a.shows.map(x => `<li>${esc(x)}</li>`).join('')}</ul></div>${a.missing.length ? `<div><h3>What is missing</h3><ul>${a.missing.map(x => `<li>${esc(x)}</li>`).join('')}</ul></div>` : ''}</div></section>`;
const isLink = v => !/\s/.test(v) && /^(https?:\/\/)?[\w-]+(\.[\w-]+)+(:\d+)?([/?#].*)?$/i.test(v);
const LEVEL = ['Good', 'Small issue', 'Needs work', 'Serious'], level = c => (c.level < 0 ? '<span class="dim">Could not check</span>' : `<span class="sev s${c.level}">${LEVEL[c.level]}</span>`);
async function topicOf(q, cc, steps, given) {
  if (!isLink(q)) return { topic: q.toLowerCase().replace(/\s+/g, ' ') };
  let page; try { page = A.readPage(await api('page', { url: q })); } catch (x) { if (!given) throw x; steps.push([`Could not open ${q}`, x.message, 'So this report uses only the topic from your document']); return { topic: given, missed: `${q} did not open: ${x.message}` }; } steps.push([`Opened ${page.site}`, `"${page.title}", ${n0(page.words)} words`, 'To learn what the site sells from its own title and headings']);
  if (given) { steps.push(['Took the main topic from your document', `"${given}"`, 'Your document says what the pages should be found for']); return { topic: given, page }; }
  const phrases = A.topicPhrases(page); if (!phrases.length) throw new Error('The site opened, but its title and headings do not say what it sells. Type the service instead.');
  const topic = A.bestTopic(phrases, (await api('suggest', { words: phrases, cc })).answers); if (!topic) throw new Error('People do not search the phrases used on this site. Type the service in common words instead.');
  steps.push(['Found the main topic', `"${topic}"`, 'Of the phrases on the site, this one gets the most Google suggestions']); return { topic, page };
}
async function searches(topic, cc) { const asked = A.questions(topic), r = await api('suggest', { words: asked, cc }); return Object.assign(A.mergeSuggestions(asked, r.answers, topic), { backup: r.backup || 0, lost: r.lost || 0 }); }
const numberOf = (k, cc) => saved.find(s => s.keyword === k && s.country === cc)?.searches;
const rankList = l => `<ol class="rank">${l.map(s => `<li><b>${s.rank}</b><div><a href="${safe(s.url)}" target="_blank" rel="noopener noreferrer">${esc(s.title)}</a><p class="small dim">${esc(s.site)}. ${s.type}</p></div></li>`).join('')}</ol>`;
const tags = l => `<ul class="tags">${l.map(c => `<li>${esc(c.word)} <span>${c.n}</span></li>`).join('')}</ul>`;

const trafficCell = t => `<b>${t.level}</b><br><small class="dim">${t.why}</small>`;
const options = l => `<p><b>Ways to fix it</b></p><ol>${l.map(([what, reason], i) => `<li><b>${esc(what)}.</b>${i ? '' : ' <span class="sev s0">My pick</span>'} ${esc(reason)}</li>`).join('')}</ol>`;
const finding = c => `<div class="find"><h3>${c.name}</h3><p>${esc(c.saw)}</p><p><span class="dim">Why it matters:</span> ${esc(c.matters)} <span class="dim">${esc(c.rule)}</span></p>${c.level > 0 ? `<p><span class="dim">The law on your page:</span> ${esc(c.applied)}</p>${options(c.ways)}` : '<p><b>Keep this.</b></p>'}</div>`;
const reviewTop = (v, page, steps) => `<section><div class="top"><h2>Review of ${esc(page.site)}</h2>${why(steps)}</div><p class="verdict"><span class="sev s${v.ready ? 0 : 3}">${v.ready ? 'Ready to test with real users' : 'Fix first, then test with users'}</span></p><p class="lead">${esc(v.reason)}</p><div class="three"><div><div class="big">${v.critical.length}</div>Critical</div><div><div class="big">${v.moderate.length}</div>Moderate</div><div><div class="big">${v.positive.length}</div>Positive</div></div><h3>Your prediction</h3><p>${esc(v.guess.text)}</p><h3>Summary for your team</h3><p id="sum">${esc(v.summary)}</p><p><button id="cs">Copy summary</button></p></section>`;
const reviewAll = (v, a) => `<section><h2>Findings on your page</h2>${[['Critical', v.critical, 3], ['Moderate', v.moderate, 2], ['Positive', v.positive, 0]].filter(x => x[1].length).map(([n, l, s]) => `<details class="fold"${s === 3 ? ' open' : ''}><summary><b class="sev s${s}">${n} (${l.length})</b></summary>${l.map(finding).join('')}</details>`).join('')}${v.blind.length ? `<p class="small dim">Could not check: ${esc(v.blind.map(c => c.name.toLowerCase()).join(', '))}. Colour, contrast and picture quality are not checked, because the page is read as code, not seen.</p>` : '<p class="small dim">Colour, contrast and picture quality are not checked, because the page is read as code, not seen.</p>'}</section><section><h2>Five phone testers</h2><p class="small dim">Made-up people with real needs. Each result is read from the page code, not from a real phone.</p><div class="scroll"><table class="stack"><thead><tr><th>Tester</th><th>Result</th><th>What happens</th><th>Fix</th></tr></thead><tbody>${v.testers.map(t => `<tr><td><b>${t.who}</b><br><small class="dim">${t.how}</small></td><td data-l="Result"><span class="sev s${t.bad ? 2 : 0}">${t.bad ? 'Has trouble' : 'Gets through'}</span></td><td data-l="What happens">${esc(t.saw)}</td><td data-l="Fix">${t.bad ? esc(t.fix) : '<span class="dim">Keep it</span>'}</td></tr>`).join('')}</tbody></table></div></section><section><h2>Fix list</h2><ol>${a.first.map(f => `<li><b>${esc(f.act)}</b> ${esc(f.why)}</li>`).join('')}</ol><h3>Compared with similar websites</h3><ul>${[...a.shows, ...a.missing].map(x => `<li>${esc(x)}</li>`).join('')}</ul><h3>Then test with real people</h3><ul>${v.tests.map(t => `<li>${esc(t)}</li>`).join('')}</ul><p class="small dim">This review follows usability rules. Only real users show how people truly behave.</p></section>`;
/* a small sample page for each section. Every part: how it is drawn, sample text, its name, why it is there */
const SAMPLE = {
  'First screen': t => [['h', `${t} that brings you customers`, 'Headline', 'Says what you do in one line, so people know they are in the right place.'], ['p', 'For growing brands in your city. Ready in 3 weeks.', 'Short line', 'Adds who it is for and one promise.'], ['b', 'Get a free quote', 'Main button', 'The one thing you want people to press.'], ['i', 'Photo or short video of your best work', 'Picture', 'Shows the quality before people read more.']],
  Services: t => [['h', 'What we do', 'Section title', 'Tells people what this part is about.'], ['r', [`${t} for ads`, `${t} for social media`, `${t} for events`], 'Service boxes', 'One box for each service, so people find theirs quickly.'], ['l', 'See this service', 'Link', 'Takes people to the full page of that service.']],
  'Past work': () => [['h', 'Our recent work', 'Section title', 'Promises proof, not talk.'], ['i', 'Your best project', 'Big project', 'The strongest work goes first, because many people look at only one.'], ['p', 'Orders grew by 40% in 2 months.', 'Result', 'Says what changed for the client. Use only your real numbers.'], ['r', ['Project 2', 'Project 3'], 'More projects', 'Shows that the first one was not luck.']],
  Clients: () => [['h', 'Trusted by 50+ brands', 'Short claim', 'Gives one number that people remember. Use your real number.'], ['r', ['Logo 1', 'Logo 2', 'Logo 3'], 'Client logos', 'A known name builds trust without any reading.'], ['r', ['Logo 4', 'Logo 5', 'Logo 6'], 'Second row', 'Six to eight logos are enough.']],
  Reviews: () => [['h', 'What clients say', 'Section title', 'Shows that these are other people\'s words.'], ['q', '"They understood us on day one and finished on time."', 'Review', 'One short review is read more than a long one.'], ['p', 'Asha Rao, Marketing Head, Sample Company', 'Name and company', 'A full name makes the review believable.']],
  'How it works': () => [['h', 'How we work', 'Section title', 'Answers "what happens if I contact you?"'], ['s', ['1. Call: tell us what you need', '2. Plan: we send an idea and a price', '3. Make: we do the work', '4. Deliver: you check and approve'], 'Steps', 'Three to five short steps make the work feel easy and safe.'], ['b', 'Book a call', 'Button', 'People press it here because they now know the first step.']],
  Prices: () => [['h', 'Simple prices', 'Section title', 'Price is the first question most people have.'], ['r', ['Basic, from ₹25,000', 'Full, from ₹75,000'], 'Price boxes', 'A starting price helps people decide if you fit their budget. Use your real prices.'], ['b', 'Ask for my price', 'Button', 'For people who need something different.']],
  'Why choose us': () => [['h', 'Why brands choose us', 'Section title', 'Prepares people to compare you with others.'], ['r', ['10 years of work', 'One team, start to end', 'Reply in 1 day'], 'Reasons', 'Three facts that competitors cannot easily say. Use only true ones.']],
  'About and team': () => [['h', 'The people behind the work', 'Section title', 'Turns a company into real people.'], ['r', ['Photo: Founder', 'Photo: Designer', 'Photo: Manager'], 'Team photos', 'Real faces are trusted more than stock pictures.'], ['p', 'Started in 2015 by two friends who love good stories.', 'Short story', 'One or two lines about why you do this.']],
  'Questions (FAQ)': () => [['h', 'Common questions', 'Section title', 'Shows people where to find answers.'], ['s', ['How much does it cost?  +', 'How long does it take?  +', 'What is included?  +'], 'Questions', 'Write the questions people really ask. Press one to open its answer.']],
  Contact: () => [['h', 'Tell us about your project', 'Section title', 'Friendlier than only "Contact".'], ['s', ['Your name', 'Phone or email', 'What do you need?'], 'Form', 'Three boxes are enough. Every extra box loses people.'], ['b', 'Send', 'Button', 'Big and easy to press on a phone.'], ['p', 'We reply within 1 working day.', 'Promise', 'Tells people what happens after they press Send.']],
};
const DRAW = { h: x => `<strong>${esc(x)}</strong>`, p: x => `<span>${esc(x)}</span>`, q: x => `<em>${esc(x)}</em>`, b: x => `<span class="mb">${esc(x)}</span>`, l: x => `<u>${esc(x)}</u>`, i: x => `<span class="mi">${esc(x)}</span>`, r: x => `<span class="mr">${x.map(y => `<span>${esc(y)}</span>`).join('')}</span>`, s: x => `<span class="ms">${x.map(y => `<span>${esc(y)}</span>`).join('')}</span>` };
const sample = (part, topic) => { const n = A.niche(topic); return SAMPLE[part](n[0].toUpperCase() + n.slice(1)); };
const mini = (l, numbers = true) => `<div class="mini" aria-hidden="true">${l.map(([kind, words], i) => `<div>${numbers ? `<b>${i + 1}</b>` : ''}${DRAW[kind](words)}</div>`).join('')}</div>`;
/* each section: its job, how to do it well, the law behind it */
const SLIDE = {
  'First screen': ['Say what you do, for whom and where, before anyone scrolls.', 'Use one clear headline and one main button.', "Hick's law: fewer choices make the first click faster."],
  Services: ['Help people find the one thing they came for.', 'Name each service in the words people search.', "Miller's law: short groups are easier to remember than a long list."],
  'Past work': ['Prove that you can do it.', 'Lead with your best project and say what changed because of it.', 'Aesthetic-usability effect: good-looking work makes people trust the rest.'],
  Clients: ['Show that others already trust you.', 'Use names people in your market will know.', 'Social proof: people follow the choices of others like them.'],
  Reviews: ['Let customers speak for you.', 'Add a full name, a company and a result to each review.', 'Social proof: a real name is easier to believe.'],
  'How it works': ['Remove the fear of not knowing what happens next.', 'Show three to five steps and what you need from them.', 'Goal-gradient effect: people move faster when the end is in sight.'],
  Prices: ['Answer the question most people hide.', 'If prices change by project, give a starting price or a range.', "Hick's law: two or three choices are easier than many."],
  'Why choose us': ['Say what you do differently.', 'Use facts and numbers that a competitor could not copy.', 'Von Restorff effect: the thing that differs is the thing remembered.'],
  'About and team': ['Show the real people behind the work.', 'Use real photos, names and roles.', 'Social proof: people trust people more than a logo.'],
  'Questions (FAQ)': ['Answer the doubts that stop an enquiry.', 'Start with price, time and what is included.', "Tesler's law: do the hard thinking so the visitor does not have to."],
  Contact: ['Make asking easy.', 'Ask only for what you need to reply.', "Fitts's law: big, close buttons are easier to press."],
};
/* one collection of facts, shared by UX research and the study case */
async function compare(q, cc, live, given, steps) {
  const { topic, page, missed } = await topicOf(q, cc, steps, given), near = page && A.topicPhrases(page).find(x => x.startsWith(topic + ' in ')), buyer = /(production|marketing|design|development|advertising|photography|management|consulting|software|films?|videos?|ads)$/.test(topic) ? topic + ' company' : topic, words = [...new Set([buyer, near || topic + ' services'])];
  const ranking = Promise.all(words.map(word => api('ranked', { word, cc, name: place(cc) }).then(r => (r.blocked ? [] : A.readRanked(r.html))).catch(() => []))), keys = await searches(topic, cc), aud = A.audience(keys), ideas = A.concepts(topic, keys.map(k => k.k));
  steps.push(['Read what people search', `${keys.length} searches about "${topic}"`, 'Their words show who they are and what they want']);
  const found = await ranking, seen = new Set(), top = found.flatMap((l, i) => l.map(s => ({ ...s, word: words[i] }))).filter(s => !seen.has(s.site) && seen.add(s.site)), pick = top.filter(s => s.type === 'Company or publisher' && s.site !== page?.site && !A.isGuide(s.title)).slice(0, 8);
  if (live()) say(`Opening ${pick.length} competitor websites…`);
  const sites = (await Promise.all(pick.map(s => api('page', { url: s.url, quick: true }).then(A.readPage).then(p => ({ ...p, rank: s.rank, word: s.word })).catch(() => null)))).filter(p => p && p.words > 80).slice(0, 5);
  steps.push(['Opened the top-ranked company websites', sites.map(s => s.site).join(', ') || 'None could be opened', 'To see their sections, words and technology']);
  return { topic, page, missed, keys, aud, ideas, sites, who: $('who').value, parts: A.PART_NAMES.map(name => ({ name, mine: page?.parts[name], with: sites.filter(s => s.parts[name]) })) };
}
/* reasoning: gather evidence, think, check, and search once more if something is missing */
const embed = async texts => (await api('aivectors', { texts })).vectors;
async function library(tell) { // every saved document and report, split and ready to search
  const files = []; for (const d of docs) { const full = await dbox.read(d.id); if (full?.body) files.push({ id: 'doc-' + d.id, name: d.name, text: full.body }); }
  for (const p of past.slice(0, 20)) if (p.html && p.tool !== 'ask') { const box = new DOMParser().parseFromString(p.html, 'text/html'); files.push({ id: 'rep-' + p.id, name: `${T[p.tool].n}: ${titleOf(p)}`, text: [...box.querySelectorAll('h2,h3,p,li,tr')].map(e => e.textContent.replace(/\s+/g, ' ').trim()).filter(Boolean).join('\n').slice(0, 40000) }); }
  const chunks = [], vectors = []; for (const f of files) { const c = R.split(f.name, f.text, f.id); if (!c.length) continue; const v = await R.vectorsFor(f.id, f.text, c, embed, (a, b) => tell(`Preparing "${f.name}": ${a} of ${b} parts. This is needed only once.`)); chunks.push(...c); vectors.push(...v); }
  return { chunks, vectors, files };
}
async function webEvidence(query, cc) {
  const r = await api('ranked', { word: query, cc, name: place(cc) }).catch(() => null), top = r && !r.blocked ? A.readRanked(r.html) : [], out = top.map(s => ({ name: s.site, head: 'Search result ' + s.rank, url: s.url, text: `${s.title}. ${s.note}` }));
  const pages = await Promise.all(top.filter(s => s.type !== 'Social or reference').slice(0, 3).map(s => api('page', { url: s.url, quick: true }).then(p => R.split(s.site, R.pageText(p.html), s.url).map(c => ({ ...c, url: s.url }))).catch(() => [])));
  const parts = pages.flat(), good = R.byWords(parts, query).slice(0, 8).map(x => parts[x.i]); return [...good, ...out.slice(0, 6)];
}
const sure = { high: 'High', medium: 'Medium', low: 'Low' };
const proofs = r => (r.points.length ? `<ol>${r.points.map(p => `<li>${esc(p.text)}<br><small class="dim">"${esc(p.quote)}" ${p.url ? `<a href="${safe(p.url)}" target="_blank" rel="noopener noreferrer">${esc(p.name)}</a>` : esc(p.name + (p.head ? ', ' + p.head : ''))}</small></li>`).join('')}</ol>` : '<p>No proof was found in the sources.</p>');
const thinking = r => `<section><details class="fold"><summary>Show how it thought</summary>${r.steps.length ? `<h3>Steps</h3><ol>${r.steps.map(s => `<li>${esc(s)}</li>`).join('')}</ol>` : ''}${r.unsure.length ? `<h3>What it is not sure about</h3><ul>${r.unsure.map(s => `<li>${esc(s)}</li>`).join('')}</ul>` : ''}<p class="small dim">It read the ${r.read} best passages. ${r.dropped ? `${r.dropped} ${r.dropped === 1 ? 'claim was' : 'claims were'} removed because the quote was not in the source.` : 'Every quote above was found in its source.'} A model can still be wrong, so check important answers.</p></details></section>`;
const TOOL = {
  async ask(q, cc, put, live) {
    const tell = t => { if (live()) say(t); }; tell('Reading your documents…');
    const [{ chunks, vectors, files }, plan] = await Promise.all([library(tell), api('aiplan', { question: q, names: docs.map(d => `${d.name}${d.topic ? ` (about: ${d.topic})` : ''}`) })]), queries = [...new Set([q, ...plan.queries])].slice(0, 4); let asking = q; if (/\b(competitors?|competition|rivals?|alternatives?)\b/i.test(q) && docs[0]?.topic) { asking = `${q}\nHow to answer: name 3 to 5 companies from the public web sources that sell "${docs[0].topic}" in ${place(cc)}. Those companies are the competitors. Give one point for each, with a quote that shows what it sells. Say which one to watch first and why. Do not name list websites such as Clutch.`; plan.web = `${docs[0].topic} company`; plan.broad = false; } plan.broad ||= /\b(pages?|sections?)\b/i.test(q) && /\b(which|most|least|longest|shortest|weakest|strongest|best|worst|compare|all|every|sabse|kaun|kaunsa|konsa)\b/i.test(q);
    const find = async list => { if (!chunks.length) return []; const v = (await embed(list)).map(R.unit); return R.merge(list.flatMap((x, i) => [R.byWords(chunks, x), R.byMeaning(chunks, vectors, v[i])]), chunks, 20); };
    tell('Searching by meaning and by exact words…'); let [mine, web] = await Promise.all([find(queries), plan.web || !chunks.length ? webEvidence(plan.web || q, cc) : []]);
    tell('Thinking…'); let r = await api('aithink', { question: asking, broad: plan.broad, passages: [...(plan.broad ? R.overview(chunks) : []), ...mine.slice(0, asking !== q ? 0 : web.length ? 12 : 22), ...web].slice(0, 30) });
    if (r.more && !plan.broad && (!r.points.length || r.confidence === 'low') && live()) { tell(`Something was missing, so it is searching again: ${r.more}`); const [a, b] = await Promise.all([find([r.more]), plan.web ? webEvidence(r.more, cc) : []]), key = p => p.text.slice(0, 80), seen = new Set(), next = [...a.slice(0, 10), ...mine.slice(0, 8), ...b.slice(0, 8), ...web.slice(0, 4)].filter(p => !seen.has(key(p)) && seen.add(key(p))); r = await api('aithink', { question: q, passages: next, last: true }); web = b; }
    put(`<section><div class="top"><h2>Answer</h2>${why([['Planned the search', queries.join('; '), 'Different words find different parts of a document'], ['Searched your own work', `${chunks.length} parts from ${files.length} documents and reports`, 'By meaning and by exact words, and the two lists are merged'], ...(web.length ? [['Looked on the web', plan.web || q, 'The question needs facts from outside your documents']] : []), ['Chose the best passages', `${r.read} were read`, 'A second model scores each passage against your question'], ['Thought, then checked itself', `${r.points.length} claims kept, ${r.dropped} removed`, 'A claim stays only if its exact quote is in the source']])}</div><p class="lead">${esc(r.answer)}</p><p class="small dim">Confidence: ${sure[r.confidence]}</p></section><section><h2>Proof</h2>${proofs(r)}</section>${thinking(r)}`);
    return 'Done.';
  },
  async keywords(q, cc, put, live, given) {
    const steps = [], { topic, page, missed } = await topicOf(q, cc, steps, given);
    const ranking = api('ranked', { word: topic, cc, name: place(cc) }).then(r => (r.blocked ? null : A.readRanked(r.html))).catch(() => null), keys = await searches(topic, cc); let top;
    if (!keys.length && !(top = await ranking)?.length) throw new Error(`Google has no suggestions for "${topic}" here. Try a shorter or more common word.`);
    if (!keys.some(k => k.k === topic)) { const want = A.intent(topic); keys.unshift({ k: topic, want, page: A.pageFor(topic, want), from: topic, place: 0 }); }
    keys.sort((a, b) => (numberOf(b.k, cc) ?? -1) - (numberOf(a.k, cc) ?? -1));
    keys.forEach(k => { k.n = numberOf(k.k, cc); });
    const draw = () => { const wait = top === undefined, steps2 = [...steps]; steps2.push(['Asked Google what people type', `${keys.length} different searches from 10 questions, such as "${topic} price" and "best ${topic}"`, `Google suggestions come from searches real people make${keys.backup ? `. Google did not answer ${keys.backup} of 10 questions, so DuckDuckGo suggestions were used for those` : ''}${keys.lost ? `. ${keys.lost} questions got no answer, so some searches may be missing` : ''}`], ['Sorted by what the person wants', 'Buy, Compare, Learn or Job', 'Words such as "price", "near me" and "jobs" show the reason for the search'], ['Got the top-ranked websites', top ? `${top.length} sites from DuckDuckGo, ${place(cc)}` : 'The search site did not answer', 'It can be read without a login. The country name is added to the search. Google may show a different order'], ['Compared the numbers', 'Counts of each kind of search and each kind of website', 'The advice follows from these counts. No AI wrote it']);
    const missing = keys.filter(k => numberOf(k.k, cc) == null).length;
    put(`${wait ? '' : study(A.studyKeywords(topic, keys, top, page), steps2)}<section><h2>Top-ranked websites for "${esc(topic)}"</h2>${wait ? '<p class="dim">Loading the ranking…</p>' : top?.length ? rankList(top) : '<p>The search site did not answer this time. Press Start again in a minute.</p>'}<p class="small dim">Ranking from DuckDuckGo, ${esc(place(cc))}. <a href="https://www.google.com/search?q=${encodeURIComponent(topic)}${cc === 'WW' ? '' : '&gl=' + cc.toLowerCase()}" target="_blank" rel="noopener noreferrer">Compare with Google</a></p></section>
<section><h2>What people search (${keys.length})</h2><p class="small dim">${missing ? `Google does not give search numbers for free. For ${missing} keywords, open Check, then type the number once and it stays saved.` : 'All numbers are ones you saved.'}</p><div class="scroll"><table class="stack"><thead><tr><th>Keyword</th><th>Searches a month</th><th>They want to</th><th>Page to make</th></tr></thead><tbody>${keys.slice(0, 60).map(k => { const n = numberOf(k.k, cc); return `<tr><td><b>${esc(k.k)}</b></td><td class="nw" data-l="Searches a month"><input inputmode="numeric" data-k="${esc(k.k)}" data-c="${cc}" value="${n ?? ''}" placeholder="Not known" aria-label="Searches a month for ${esc(k.k)}"> <a href="https://tools.wordstream.com/fkt?website=${encodeURIComponent(k.k)}" target="_blank" rel="noopener noreferrer">Check</a></td><td data-l="They want to">${k.want}</td><td data-l="Page to make">${esc(k.page)}</td></tr>`; }).join('')}</tbody></table></div></section>`); };
    if (top === undefined) { draw(); top = await ranking; } draw();
    return missed || (page ? `Done. Main topic of ${page.site}: "${topic}".` : 'Done.');
  },
  async ux(q, cc, put, live, given) {
    const steps = [], { topic, page, missed, keys, aud, ideas, sites, parts, who } = await compare(q, cc, live, given, steps), list = page ? A.checks(page) : [], review = page ? A.review(page, list, $('guess').value, who) : null, notes = A.studyPages(page || null, sites, list, parts, who);
    if (page) steps.push([`Reviewed ${page.site}`, `${list.length} checks: ${review.critical.length} critical, ${review.moderate.length} moderate, ${review.positive.length} good`, 'Every finding is a count, a time or words from the page', "Nielsen heuristics, and Hick's, Fitts's, Miller's, Jakob's and other laws"], ['Checked your prediction', review.guess.text, 'Your guess is compared with the findings, so you see where you were right']);
    put(`${review ? reviewTop(review, page, steps) : study(notes, steps)}
<section><h2>What searchers want: "${esc(topic)}"</h2><p class="small dim">From ${keys.length} real searches, not interviews. The share is of the searches found, not of people.</p><div class="three">${aud.map(g => `<div><div class="big">${g.share}%</div><h3>${g.who}</h3><p><span class="dim">Need:</span> ${g.needs}</p><p><span class="dim">Show them:</span> ${g.show}</p><p class="small dim">They search: ${esc(g.proof.join(', '))}</p></div>`).join('')}</div>${ideas.length ? `<h3>Words people connect with it</h3>${tags(ideas)}` : ''}</section>
${review ? reviewAll(review, notes) : ''}<section><h2>Next</h2><p><a href="#study">UI/UX study case</a> shows the layout and your competitors. <a href="#board">Inspiration board</a> has designs to look at.</p></section>`);
    return missed || 'Done.';
  },
  async study(q, cc, put, live, given) {
    const steps = [], { topic, page, missed, aud, sites, parts } = await compare(q, cc, live, given, steps), m = sites.length, all = page ? [page, ...sites] : sites, main = aud.find(g => /hire/.test(g.who)) || aud[0], low = s => s[0].toLowerCase() + s.slice(1);
    steps.push(['Made a sample of each section', `${parts.length} sections with dummy text`, 'The sample shows a common layout, not a copy of any website'], ['Estimated traffic and clicks', 'Tranco popularity ranking and the order of buttons on each page', 'Real traffic and clicks are private to each website, so these are guesses']);
    const clear = t => A.niche(topic).toLowerCase().split(/\s+/).some(w => w.length > 2 && t.toLowerCase().includes(w.replace(/(es|s)$/, '')));
    const todo = p => { if (p.mine && p.name === 'First screen' && !clear(p.mine)) return `Change it. Your headline is "${p.mine}", which does not say what you do.`; const n = p.with.length, seen = `${n} of ${m} competitors ${n === 1 ? 'has' : 'have'} it`; return page ? (p.mine ? `Keep it. Your page says "${p.mine.replace(/[.,:;]+$/, '')}".` : !m ? 'Not found on your page. Check it, then add it.' : n * 2 >= m ? `Add it. ${seen}, and it was not found on your page.` : `Optional. Only ${seen}, so test it before you spend much time.`) : !m ? 'Include it.' : n * 2 >= m ? `Include it. ${seen}.` : `Optional. Only ${seen}.`; };
    put(`<section><div class="top"><h2>What searchers want</h2>${why(steps)}</div><p class="lead">${main ? `For "${esc(topic)}", ${low(main.who)} need this: ${low(main.needs)}. Show them ${low(main.show)}.` : `Layout for "${esc(topic)}".`}</p></section>
<section><div class="top"><div><h2>Layout, section by section</h2><p class="dim">The small page is an example. The numbers match the list beside it. Press Next for the next section.</p></div><span><button data-go="-1" aria-label="Previous section">Previous</button> <button data-go="1" aria-label="Next section">Next</button></span></div><div class="deck" tabindex="0" aria-label="Sections">${parts.map((p, i) => { const s = SLIDE[p.name], l = sample(p.name, topic); return `<article class="slide"><div>${mini(l)}<p class="small dim">Sample text only. Put your own words here.</p></div><div><small class="dim">${i + 1} of ${parts.length}</small><h2>${p.name}</h2><p>${s[0]}</p><h3>What each part is for</h3><ol>${l.map(x => `<li><b>${x[2]}.</b> ${x[3]}</li>`).join('')}</ol><h3>How competitors do it</h3>${p.with.length ? `<ul>${p.with.slice(0, 3).map(x => `<li><b>${esc(x.site)}:</b> ${esc(x.parts[p.name])}</li>`).join('')}</ul>` : '<p class="dim">None of them label this section.</p>'}<h3>What to do</h3><p>${esc(todo(p))} ${s[1]}</p><p class="small dim">${s[2]}</p><p class="small">${A.partLinks(topic, p.name).map(l => `<a href="${safe(l.url)}" target="_blank" rel="noopener noreferrer">${l.name}</a>`).join(' &nbsp; ')}</p></div></article>`; }).join('')}</div><p class="small dim">Read from headings and short labels in the page code. A section with no label is not counted, so check your page before you add one.</p></section>
<section><h2>Competitor study</h2>${m ? `<div class="scroll"><table class="stack"><thead><tr><th>Website</th><th>Main headline</th><th>Main action</th><th>Menu items</th><th>Form fields</th></tr></thead><tbody>${sites.map(s => `<tr><td><a href="${safe(s.url)}" target="_blank" rel="noopener noreferrer">${esc(s.site)}</a><br><small class="dim">Ranked ${s.rank} for "${esc(s.word)}"</small></td><td data-l="Headline">${esc(s.parts['First screen'] || 'Not found')}</td><td data-l="Main action">${esc(s.actions[0] || 'Not found')}</td><td data-l="Menu items">${s.menu.length || 'Not found'}</td><td data-l="Form fields">${s.form || 'None'}</td></tr>`).join('')}</tbody></table></div>` : '<p>No competitor website could be opened this time. Press Start again in a minute.</p>'}</section>
${page ? `<section><h2>Your website in detail</h2><table><tbody>${[['Website', page.site], ['Title on Google', page.title || 'Not found'], ['Description on Google', page.desc || 'Not found'], ['Main headline', page.parts['First screen'] || 'Not found'], ['Main action', page.actions[0] || 'Not found'], ['Menu', page.menu.length ? `${page.menu.length} items` : 'Not found'], ['Words on the page', n0(page.words)], ['Answer time', `${page.seconds.toFixed(1)} seconds`], ['Sections found', parts.filter(p => p.mine).map(p => p.name).join(', ') || 'None'], ['Sections not found', parts.filter(p => !p.mine).map(p => p.name).join(', ') || 'None']].map(([a, b]) => `<tr><td class="dim">${a}</td><td>${esc(b)}</td></tr>`).join('')}</tbody></table></section>` : ''}
${all.length ? `<section><h2>Traffic, click points and technology</h2><p class="small dim">Traffic and clicks are guesses. Only the owner of a website can see the real numbers. Technology is read from the page code.</p><div class="scroll"><table class="stack"><thead><tr><th>Website</th><th>Traffic guess</th><th>Likely click points</th><th>Technology</th></tr></thead><tbody>${all.map(s => `<tr><td><b>${esc(s.site)}</b>${s === page ? '<br><small class="dim">Your website</small>' : ''}</td><td data-l="Traffic guess" data-t="${esc(s.site)}">${trafficCell(A.trafficGuess(undefined))}</td><td data-l="Likely click points">${s.clicks.length ? `<ol>${s.clicks.map(c => `<li>${esc(c.what)} <small class="dim">${c.why}</small></li>`).join('')}</ol>` : 'Could not tell'}</td><td data-l="Technology">${s.tech.length ? esc(s.tech.join(', ')) : '<span class="dim">Not recognised</span>'}</td></tr>`).join('')}</tbody></table></div></section>` : ''}`);
    (async () => { for (const [i, s] of all.entries()) { if (i) await new Promise(d => setTimeout(d, 1100)); if (!live()) return; const rank = await api('popular', { sites: [s.site] }).then(r => r.ranks[s.site] ?? null).catch(() => null), box = document.createElement('div'); if (!live()) return; box.innerHTML = res.study; for (const root of [box, $('out')]) for (const c of root.querySelectorAll('[data-t]')) if (c.dataset.t === s.site) c.innerHTML = trafficCell(A.trafficGuess(rank)); res.study = box.innerHTML; } remember('study', q, cc, false); })();
    return missed || 'Done.';
  },
  async board(q, cc, put, live, given) {
    const { topic, missed } = await topicOf(q, cc, [], given), name = A.niche(topic), a = l => `<a href="${safe(l.url)}" target="_blank" rel="noopener noreferrer">${l.name}</a>`;
    put(`<section><h2>Whole websites for "${esc(name)}"</h2><div class="three">${A.templates(topic).map(t => `<div><h3>${a(t)}</h3><p class="dim">${t.use}</p></div>`).join('')}</div></section>
<section><h2>One section at a time</h2><p class="small dim">Each small page is a sample with dummy text. Open a link to see real designs of that section.</p><div class="board">${A.PART_NAMES.map(p => `<article>${mini(sample(p, topic), false)}<h3>${p}</h3><p class="small">${A.partLinks(topic, p).map(a).join(' &nbsp; ')}</p></article>`).join('')}</div></section>`);
    return missed || 'Done.';
  },
  async reason(q, cc, put) {
    const link = isLink(q), notes = [link || q.startsWith('Notes: ') ? '' : q, $('notes').value.trim()].filter(Boolean).join('\n'), idea = notes.split(/\s+/).length > 3;
    if (!link && !idea) throw new Error('Write one full sentence about your idea, or paste a website link.');
    let page, topic = '', own = '', advice; const steps = [], list = [];
    if (link) { page = A.readPage(await api('page', { url: q })); own = page.site; list.push(...A.checks(page)); steps.push([`Opened ${own}`, `${n0(page.words)} words, and ran ${list.length} checks`, 'Every finding is a count, a time or words from the page', 'UX laws and Nielsen heuristics']); const p = A.topicPhrases(page); topic = p.length ? A.bestTopic(p, (await api('suggest', { words: p, cc })).answers) || '' : ''; }
    else if (!N.isPageChange(notes)) { const t = N.ideaTopics(notes); topic = t.length ? N.bestIdeaTopic(t, (await api('suggest', { words: t, cc })).answers) || '' : ''; }
    const [keys, top] = topic ? await Promise.all([searches(topic, cc), api('ranked', { word: topic, cc, name: place(cc) }).then(r => (r.blocked ? [] : A.readRanked(r.html))).catch(() => [])]) : [[], []], market = N.marketOf(topic, keys, top, own);
    if (topic) steps.push(['Looked at the market', `${keys.length} searches and ${top.length} top results for "${topic}"`, 'To see who already does this']);
    if (link) { advice = N.adviseSite(page, A.review(page, list, '', 'new'), market); advice.questions = [...(idea ? N.questionNotes(notes).questions.slice(0, 4) : []), ...list.filter(c => c.level >= 0).sort((a, b) => b.level - a.level)].slice(0, 7); }
    else { advice = N.adviseIdea(notes, market); steps.unshift(['Read your idea', `${advice.risks.length} risks found`, 'It looks for proof, who it is for, a difference, money and a stop point', 'If something important is not written, it counts as a risk']); }
    steps.push(['Gave a verdict', advice.verdict.title, 'The more and bigger the risks, the harder the verdict. It never agrees to be nice']);
    talk = { page: page || {}, ask: advice.questions, at: 0, log: [], verdict: advice.verdict };
    const { risks, verdict } = advice, risk = r => `<li><b>${esc(r.name)}.</b> ${esc(r.why)}</li>`, best = risks[0], about = topic || N.ideaTopics(notes)[0] || own, links = N.usefulLinks(about, cc), facts = [...(market ? [{ name: 'Search data', text: market.text }, { name: 'What people search', text: keys.slice(0, 40).map(k => `${k.k} (${k.want})`).join('; ') }] : []), ...top.map(s => ({ name: s.site, head: 'Search result ' + s.rank, url: s.url, text: `${s.title}. ${s.note}` })), ...(page ? [{ name: own, url: page.url, text: `Title: ${page.title}. Description: ${page.desc}. Headings: ${page.heads.slice(0, 25).map(h => h.t).join(' | ')}` }, ...list.filter(c => c.level >= 0).map(c => ({ name: own, head: c.name, url: page.url, text: `${c.saw}\nRating: ${LEVEL[c.level]}.` }))] : [])];
    let ai = null, noAi = ''; try { ai = await api('aithink', { mode: 'idea', question: link ? `Is this web page ready for paying visitors? ${own}${idea ? '. Notes: ' + notes : ''}` : notes, passages: facts.slice(0, 30), last: true }); } catch (x) { noAi = x.message; }
    const color = { yes: 1, test: 2, no: 3 }, row = l => `<li><a href="${safe(l.url)}" target="_blank" rel="noopener noreferrer">${esc(l.name)}</a> <span class="dim">${esc(l.use)}</span></li>`;
    if (ai) { steps.push(['Thought it through', `${ai.points.length} proven claims, ${ai.dropped} removed`, 'A reasoning model weighed the evidence, and each quote was checked against its source']); talk.verdict = { s: color[ai.verdict], title: ai.title }; }
    put(`${ai ? `<section><div class="top"><h2>Short answer</h2>${why(steps)}</div><p class="verdict"><span class="sev s${color[ai.verdict]}">${esc(ai.title)}</span></p><p class="lead">${esc(ai.answer)}</p><p><b>Biggest risk:</b> ${esc(ai.risk)}</p><p><b>A better way:</b> ${esc(ai.better)}</p><p><b>Do this next:</b> ${esc(ai.next)}</p><p class="small dim">Confidence: ${sure[ai.confidence]}</p></section>${ai.points.length ? `<section><h2>Proof</h2>${proofs(ai)}</section>` : ''}` : `<section><div class="top"><h2>Short answer</h2>${why(steps)}</div><p class="verdict"><span class="sev s${verdict.s}">${esc(verdict.title)}</span></p><p class="lead">${best ? `Biggest risk: ${esc(best.name[0].toLowerCase() + best.name.slice(1))}.` : 'I found no big risk in what I could read.'}</p><p><b>Do this next:</b> ${esc(best ? best.next : 'Show it to 5 real people and watch what they do. Do not explain anything.')}</p><p class="small dim">${esc(noAi)} This answer uses fixed rules.</p></section>`}
<section><h2>Links for "${esc(about)}"</h2>${market?.who.length ? `<h3>Who already does this</h3><ul>${market.who.map(s => row({ url: s.url, name: s.site, use: s.title })).join('')}</ul>` : ''}<div class="three"><div><h3>What people ask and search</h3><ul>${links.people.map(row).join('')}</ul></div><div><h3>Designs and examples</h3><ul>${links.designs.map(row).join('')}</ul></div></div><p class="small dim">${market?.who.length ? `The companies come from the top results in ${esc(place(cc))}, and some may be guides. ` : ''}The other links open a search that is already filled in.</p></section>
<section><details class="fold"><summary>Show the steps and questions</summary>
${ai ? `${ai.steps.length ? `<h3>How it thought</h3><ol>${ai.steps.map(s => `<li>${esc(s)}</li>`).join('')}</ol>` : ''}` : `<h3>All the risks</h3>${risks.length ? `<ol>${risks.map(risk).join('')}</ol>` : '<p>None found.</p>'}<h3>How crowded it is</h3><p>${esc(market ? market.text : N.isPageChange(notes) ? 'This is a change to a page, not a new business, so there is no market to count.' : 'I am not sure. I could not tell what market this is in.')}</p>
<h3>Why this verdict</h3><p>${esc(verdict.why)}</p>${best ? `<h3>A better way</h3><ul>${risks.slice(0, 2).map(r => `<li>${esc(r.better)}</li>`).join('')}</ul>` : ''}`}
<h3>Questions to test your idea</h3><div id="chat"></div><h3>What I am not sure about</h3><ul>${(ai?.unsure.length ? ai.unsure : advice.unsure).map(x => `<li>${esc(x)}</li>`).join('')}</ul></details></section>`);
    drawTalk(); return 'Done.';
  },
};
async function start(tool, q) {
  const id = ++run, cc = $('cc').value, began = performance.now(), live = () => id === run;
  $('bar').hidden = false; $('go').disabled = true; say(tool === 'reason' ? 'Reading and thinking…' : tool === 'ask' ? 'Planning the search…' : 'Collecting real data…'); res[tool] = ''; if (cur === tool) $('out').innerHTML = '';
  try { const done = await TOOL[tool](q, cc, html => { res[tool] = html; if (cur === tool) $('out').innerHTML = html; }, live); if (live()) remember(tool, q, cc, true); if (live() && cur === tool) say(`${done} Took ${((performance.now() - began) / 1000).toFixed(1)} seconds.`); } catch (x) { if (live()) say(x.message); }
  if (live()) { $('bar').hidden = true; $('go').disabled = false; }
}
$('f').onsubmit = e => { e.preventDefault(); const n = cur === 'reason' && $('notes').value.trim(), link = $('q').value.trim(), q = link || (n ? `Notes: ${n.slice(0, 50).replace(/\s+/g, ' ')}` : ''); if (!q && cur === 'reason') return say('Write your idea, paste a website link, or add your notes first.'); if (q) { asked[cur] = q; if (cur === 'keywords' || cur === 'ux') prep++; start(cur, q); } };

/* design reasoning */
function drawTalk() {
  const box = $('chat'); if (!box || !talk) return; const c = talk.ask[talk.at];
  const log = talk.log.map(x => `<div class="q">${esc(x.c.ask)}</div><div class="me">${esc(x.a)}</div><div>${x.r}</div>`).join('');
  if (c) box.innerHTML = `<p class="small dim">Question ${talk.at + 1} of ${talk.ask.length}</p><div class="chat">${log}<div class="q">${esc(c.ask)}</div>${c.saw.startsWith('You wrote') ? '' : `<p class="small dim">${esc(c.saw)}</p>`}</div><form id="tf"><label>Your answer<textarea id="ans" maxlength="2000"></textarea></label><p><button class="main">Answer</button> <button type="button" id="idk">I don't know</button></p></form>`;
  else { const weak = talk.log.filter(x => x.kind !== 'proof'); box.innerHTML = `<h3>After your answers</h3><p class="lead">${weak.length * 2 > talk.log.length ? `Your answers did not change my verdict. ${weak.length} of ${talk.log.length} points are still guesses.` : `This is stronger now. ${talk.log.length - weak.length} of ${talk.log.length} points have proof. Fix the others before you spend money.`}</p><div class="scroll"><table class="stack"><thead><tr><th>Choice</th><th>Your logic</th><th>Do this next</th></tr></thead><tbody>${talk.log.map(x => `<tr><td><b>${x.c.name}</b></td><td data-l="Your logic">${{ proof: 'Has proof', copied: 'Copied from others', asked: 'Someone asked for it', taste: 'Taste', short: 'Too short', reason: 'A reason, not tested', unknown: 'Not known' }[x.kind]}</td><td data-l="Next">${x.kind === 'proof' ? 'Keep it' : esc(x.c.find)}</td></tr>`).join('')}</tbody></table></div>${weak[0] ? `<p><b>Fix this first: ${weak[0].c.name.toLowerCase()}.</b> ${esc(weak[0].c.fix)}</p>` : ''}<h3>Your answers</h3><div class="chat">${log}</div>`; }
  res.reason = $('out').innerHTML;
}
function answer(a) {
  a = a.trim(); if (!a || !talk) return; const c = talk.ask[talk.at], kind = A.judge(a);
  let r = kind === 'unknown' ? `<p>That is fine. <b>Likely reason:</b> ${esc(c.likely)}</p><p><b>${c.level > 0 ? 'Does it work? Probably not well.' : 'Does it work? The check found no problem.'}</b> ${esc(c.level > 0 ? c.fix : 'Keep it, but learn why.')}</p><p><b>How to find out:</b> ${esc(c.find)}</p>` : `<p>${A.REPLY[kind]}</p>${kind === 'proof' ? '' : `<p><b>How to test it:</b> ${esc(c.find)}</p>`}`;
  const more = A.ways(talk.page, c); if (more.length) r += `<p>${esc(A.applied(talk.page, c))}</p>${options(more)}`;
  talk.log.push({ c, a, r, kind }); talk.at++; drawTalk(); $('ans')?.focus();
}
$('out').addEventListener('submit', e => { if (e.target.id === 'tf') { e.preventDefault(); answer($('ans').value); } });
$('out').addEventListener('click', async e => {
  const step = e.target.closest('[data-go]'); if (step) { const d = document.querySelector('.deck'), w = d.firstElementChild.offsetWidth + 16; d.scrollTo({ left: (Math.round(d.scrollLeft / w) + +step.dataset.go) * w, behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' }); }
  if (e.target.id === 'idk') answer("I don't know");
  if (e.target.id === 'cs') try { await navigator.clipboard.writeText($('sum').textContent); e.target.textContent = 'Copied'; } catch { say('Copy was blocked. Select the text instead.'); }
});
/* saved keywords: Supabase, or this browser until Supabase is connected */
const local = () => { if (off) keep.set('saved', JSON.stringify(saved)); };
function drawSaved() {
  $('mine').hidden = cur !== 'keywords' || !saved.length; $('mt').textContent = `Saved keywords (${saved.length})`; $('mn').textContent = off ? 'Saved in this browser only. Connect Supabase to see them on every device.' : 'Saved in your Supabase database.';
  $('rows').innerHTML = [...saved].sort((a, b) => (b.searches ?? -1) - (a.searches ?? -1)).map(s => `<tr><td><b>${esc(s.keyword)}</b></td><td data-l="Country">${esc(place(s.country))}</td><td data-l="Searches a month">${s.searches == null ? 'Not known' : n0(s.searches)}</td><td data-l="Page"><select data-s="${esc(s.keyword)}" data-c="${s.country}" aria-label="Page status for ${esc(s.keyword)}">${[['new', 'Not started'], ['writing', 'Writing'], ['live', 'Live']].map(([v, t]) => `<option value="${v}"${s.status === v ? ' selected' : ''}>${t}</option>`).join('')}</select></td><td><button data-x="${esc(s.keyword)}" data-c="${s.country}" aria-label="Remove ${esc(s.keyword)}">Remove</button></td></tr>`).join('');
}
async function load() { const r = await api('saved'); off = !!r.off; if (off) { try { saved = JSON.parse(keep.get('saved') || '[]'); } catch { saved = []; } } else saved = r.rows; drawSaved(); }
async function store(item) { if (!off) await api('save', item); saved = [{ ...item }, ...saved.filter(s => !(s.keyword === item.keyword && s.country === item.country))]; local(); drawSaved(); }
$('out').addEventListener('change', async e => {
  const { k, c } = e.target.dataset; if (!k) return; const v = e.target.value.replace(/[,\s]/g, ''), old = saved.find(s => s.keyword === k && s.country === c);
  if (v && !/^\d{1,9}$/.test(v)) return say('Type the number using digits only.');
  try { await store({ keyword: k, country: c, searches: v ? +v : null, status: old?.status || 'new' }); say(`Saved "${k}".`); } catch (x) { say(x.message); }
});
$('rows').addEventListener('change', async e => { const { s, c } = e.target.dataset, old = saved.find(x => x.keyword === s && x.country === c); if (old) try { await store({ keyword: s, country: c, searches: old.searches, status: e.target.value }); say('Saved.'); } catch (x) { say(x.message); drawSaved(); } });
$('rows').addEventListener('click', async e => { const { x, c } = e.target.dataset; if (!x) return; try { if (!off) await api('remove', { keyword: x, country: c }); saved = saved.filter(s => !(s.keyword === x && s.country === c)); local(); drawSaved(); say('Removed.'); } catch (z) { say(z.message); } });

/* documents: Supabase, or this browser until Supabase is connected */
let docs = [], docsOff = false, open = null; const newId = () => crypto.randomUUID(), localDocs = () => { try { return JSON.parse(keep.get('docs') || '[]'); } catch { return []; } };
const dbox = { async list() { const r = await api('docs'); docsOff = !!r.off; docs = docsOff ? localDocs() : r.rows; }, async read(id) { return docsOff ? docs.find(d => d.id === id) : (await api('doc', { id })).row; },
  async save(d) { const row = { id: d.id, name: d.name, body: d.body, topic: d.topic || '', site: d.site || '' }; if (!docsOff) await api('docsave', row); const light = { ...row, size: row.body.length, updated_at: new Date().toISOString() }; if (!docsOff) delete light.body; docs = [light, ...docs.filter(x => x.id !== d.id)]; if (docsOff) try { localStorage.setItem('docs', JSON.stringify(docs)); } catch { throw new Error('This browser has no room left. Connect Supabase to save more documents.'); } },
  async drop(id) { if (!docsOff) await api('docremove', { id }); R.forget('doc-' + id); docs = docs.filter(d => d.id !== id); if (docsOff) keep.set('docs', JSON.stringify(docs)); } };
function drawDocs() {
  if (cur !== 'docs') return;
  $('out').innerHTML = `<section><label>Upload a document<input id="up" type="file" accept=".docx,.pdf,.txt,.md,.html,.csv"></label><p class="small dim">Word, PDF, text or Markdown, up to 25 MB. Only its text is saved.</p></section>${open ? `<section><h2>${esc(open.name)}</h2>
<div id="ready">${open.note || ''}</div><form id="df"><div class="ask"><label class="grow">Main topic to research<input id="dt" maxlength="120" value="${esc(open.topic)}" list="dl"></label><datalist id="dl">${(open.ideas || []).map(i => `<option value="${esc(i)}">`).join('')}</datalist><label class="grow">Website<input id="dw" maxlength="200" value="${esc(open.site)}" placeholder="example.com" autocapitalize="none" spellcheck="false"></label><button type="button" class="main" id="dr">Research again</button></div><p id="dq">${esc(open.ask || '')}</p>
<label>Name<input id="dn" maxlength="120" required value="${esc(open.name)}"></label><p></p><label>Text<textarea id="db" style="min-height:300px">${esc(open.body)}</textarea></label><p><button class="main">Save changes</button> <button type="button" id="dc">Close</button></p></form></section>` : ''}
<section><h2>Your documents (${docs.length})</h2>${docs.length ? `<table class="stack"><thead><tr><th>Name</th><th>Main topic</th><th>Changed</th><th></th></tr></thead><tbody>${docs.map(d => `<tr><td><b>${esc(d.name)}</b></td><td data-l="Main topic">${esc(d.topic || 'Not found yet')}</td><td data-l="Changed">${new Date(d.updated_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}</td><td><button data-open="${esc(d.id)}">Edit</button> <button data-drop="${esc(d.id)}" aria-label="Delete ${esc(d.name)}">Delete</button></td></tr>`).join('')}</tbody></table>` : '<p>No documents yet. Upload one to start.</p>'}<p class="small dim">${docsOff ? 'Saved in this browser only. Connect Supabase to see them on every device.' : 'Saved in your private Supabase database.'}</p></section>`;
}
async function prepare(topic, site) {
  const cc = $('cc').value, mine = ++prep, still = () => mine === prep, tools = ['keywords', 'ux', 'study', 'board'], state = Object.fromEntries(tools.map(t => [t, 'working…']));
  const tell = () => { if (!open) return; open.note = `<p><b>Researching "${esc(topic)}"${site ? ` for ${esc(site)}` : ''}</b></p><ul>${tools.map(t => `<li><a href="#${t}">${T[t].n}</a>: ${esc(state[t])}</li>`).join('')}</ul>`; if ($('ready')) $('ready').innerHTML = open.note; };
  tell(); await Promise.all(tools.map(async tool => { res[tool] = ''; const q = tool === 'board' ? topic : site || topic; asked[tool] = q; try { const done = await TOOL[tool](q, cc, html => { if (still()) { res[tool] = html; if (cur === tool) $('out').innerHTML = html; } }, still, topic); state[tool] = / did not open: /.test(done) ? `ready, but ${done}` : 'ready'; if (still()) remember(tool, q, cc, true); } catch (x) { state[tool] = x.message; } if (still()) tell(); })); if (still()) say('Everything is ready. Choose a report from the menu.');
}
// the document's own website: named in it, else found by searching the brand, else asked for
async function siteFor(d) {
  const { brand, site, others } = D.docSite(d.body); if (site) return { site, ask: `Your website was read from the document: ${site}. If it is wrong, change it and press Research again.` };
  const other = others.length ? ` The document names ${others.slice(0, 2).join(' and ')}, but that does not look like ${brand ? brand + "'s own site" : 'your own site for certain'}.` : '';
  if (brand) for (const word of [brand, brand + ' official website']) {
    const r = await api('ranked', { word, cc: $('cc').value, name: place($('cc').value) }).catch(() => null), hit = r && !r.blocked && A.readRanked(r.html).find(s => s.type !== 'Social or reference' && D.ownSite(s.site, brand));
    if (hit) return { site: hit.site, ask: `The document has no link to ${brand}'s website, so I searched and found ${hit.site}. If it is wrong, change it and press Research again.` };
  }
  return { site: '', ask: `What is ${brand ? brand + "'s" : 'your'} website? I could not find it.${other} Type the link in Website and press Research again. If the site is not online yet, leave it empty.` };
}
async function topicFor(d) {
  for (const list of [D.docPhrases(d.body), D.titlePhrases(d.body)]) { if (!list.length) continue; const { answers } = await api('suggest', { words: list.map(x => x.phrase), cc: $('cc').value }), best = D.bestPhrase(list, answers).map(x => x.phrase); if (best.length) return best; }
  return [];
}
$('out').addEventListener('change', async e => {
  if (e.target.id !== 'up' || !e.target.files[0]) return; const file = e.target.files[0]; say('Reading the document…'); $('bar').hidden = false;
  try { const f = await D.readFile(file), [ideas, web] = await Promise.all([topicFor(f).catch(() => []), siteFor(f)]); open = { id: newId(), name: f.name, body: f.body, ideas, topic: ideas[0] || '', ...web }; await dbox.save(open); drawDocs(); say(`Saved "${f.name}".${f.cut ? ' It was long, so only the first part was kept.' : ''}`); if (open.topic) prepare(open.topic, open.site); else say('Saved, but no clear topic was found. Type one and press Research again.'); }
  catch (x) { say(x.message); e.target.value = ''; } $('bar').hidden = true;
});
const siteTyped = () => { const v = $('dw').value.trim(); if (v && !isLink(v)) throw new Error('That website link does not look right. Try something like example.com.'); return v; };
$('out').addEventListener('submit', async e => { if (e.target.id !== 'df') return; e.preventDefault(); try { Object.assign(open, { name: $('dn').value.trim(), body: $('db').value, topic: $('dt').value.trim(), site: siteTyped() }); await dbox.save(open); drawDocs(); say('Saved.'); } catch (x) { say(x.message); } });
$('out').addEventListener('click', async e => {
  const b = e.target.closest('button'); if (!b) return;
  try {
    if (b.id === 'dc') { open = null; drawDocs(); }
    if (b.id === 'dr') { const t = $('dt').value.trim(); if (!t) return say('Type a topic first.'); Object.assign(open, { name: $('dn').value.trim() || open.name, body: $('db').value, topic: t, site: siteTyped(), ask: '' }); await dbox.save(open); drawDocs(); say('Researching…'); prepare(t, open.site); }
    if (b.dataset.open) { say('Opening…'); const d = await dbox.read(b.dataset.open); open = { ...d, ideas: [] }; drawDocs(); say(''); scrollTo(0, 0); if (d.site === undefined) { say('Finding the website and topic again…'); const [l, web] = await Promise.all([topicFor(d).catch(() => []), siteFor(d)]); if (open?.id !== d.id) return; Object.assign(open, web, { ideas: l, topic: l[0] || d.topic }); await dbox.save(open); drawDocs(); say(''); if (open.topic) prepare(open.topic, open.site); return; }
      topicFor(open).then(l => { if (open?.id === d.id) { open.ideas = l; const x = $('dl'); if (x) x.innerHTML = l.map(i => `<option value="${esc(i)}">`).join(''); } }).catch(() => {}); }
    if (b.dataset.drop) { if (b.dataset.sure !== '1') { b.dataset.sure = '1'; b.textContent = 'Press again to delete'; setTimeout(() => { b.dataset.sure = ''; b.textContent = 'Delete'; }, 4000); return; } await dbox.drop(b.dataset.drop); if (open?.id === b.dataset.drop) open = null; drawDocs(); say('Deleted.'); }
  } catch (x) { say(x.message); }
});

/* notes from a photo */
$('photo').onchange = async e => {
  const file = e.target.files[0]; if (!file) return; $('bar').hidden = false; say('Getting the reader ready. The first time takes longer…');
  try { const { text, sure } = await N.readPhoto(file, say); if (text.length < 5) throw new Error('No text was found in this photo. Try a sharper, straight photo.'); $('notes').value = [$('notes').value.trim(), text].filter(Boolean).join('\n\n'); say(sure < 70 ? `Read, but only ${sure}% sure. Correct the text, then press Start.` : 'Read. Check the text, then press Start.'); } catch (x) { say(x.message); }
  e.target.value = ''; $('bar').hidden = true;
};

/* history: past reports, newest first */
let past = [], pastOff = false; const lastId = {}, day = t => new Date(t).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
let naming = ''; const titleOf = p => p.label || p.query, inOrder = l => [...l].sort((a, b) => !!b.pinned - !!a.pinned || new Date(b.created_at) - new Date(a.created_at));
async function editPast(id, change) { if (!pastOff) await api('historyedit', { id, ...change }); past = inOrder(past.map(p => (p.id === id ? { ...p, ...change } : p))); pastLocal(); drawPast(); }
function drawAll() {
  $('out').innerHTML = `<section>${past.length ? `<h2>${past.length} ${past.length === 1 ? 'report' : 'reports'}</h2><table class="stack"><thead><tr><th>Report</th><th>Tool</th><th>Country</th><th>Date</th><th></th></tr></thead><tbody>${past.map(p => `<tr><td>${naming === p.id ? `<form data-name="${esc(p.id)}" class="ask"><label class="grow">New name<input id="hn" maxlength="100" value="${esc(titleOf(p))}"></label><button class="main">Save</button><button type="button" data-hr="">Cancel</button></form>` : `<b>${esc(titleOf(p))}</b>${p.pinned ? ' <span class="sev s1">Pinned</span>' : ''}${p.label ? `<br><small class="dim">${esc(p.query)}</small>` : ''}`}</td><td data-l="Tool">${T[p.tool].n}</td><td data-l="Country">${esc(place(p.country))}</td><td data-l="Date">${new Date(p.created_at).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}</td><td class="nw"><button data-h="${esc(p.id)}">Open</button> <button data-hp="${esc(p.id)}" aria-pressed="${!!p.pinned}">${p.pinned ? 'Unpin' : 'Pin'}</button> <button data-hr="${esc(p.id)}">Rename</button> <button data-hx="${esc(p.id)}" aria-label="Delete ${esc(titleOf(p))} from history">Delete</button></td></tr>`).join('')}</tbody></table>` : '<p>No reports yet. Use any tool and the report will appear here.</p>'}<p class="small dim">${pastOff ? 'Saved in this browser only, up to 60 reports. Connect Supabase to see them on every device.' : 'Saved in your private Supabase database.'}</p></section>`;
}
function drawPast() { if (cur === 'history') drawAll(); $('hl').innerHTML = past.length ? past.slice(0, 5).map(p => `<li><button data-h="${esc(p.id)}">${esc(titleOf(p))}<small>${p.pinned ? 'Pinned. ' : ''}${T[p.tool].n}, ${day(p.created_at)}</small></button><button data-hx="${esc(p.id)}" aria-label="Delete ${esc(p.query)} from history">✕</button></li>`).join('') + '<li><a href="#history">View all history</a></li>' : '<li><small style="padding:0 12px 8px">Your reports will appear here.</small></li>'; }
const pastLocal = () => { if (pastOff) for (let l = past.slice(0, 60); l.length; l = l.slice(0, -1)) try { localStorage.setItem('past', JSON.stringify(l)); return; } catch { /* no room: keep fewer */ } if (pastOff) keep.set('past', '[]'); };
async function loadPast() { const r = await api('history'); pastOff = !!r.off; if (pastOff) { try { past = JSON.parse(keep.get('past') || '[]'); } catch { past = []; } } else past = r.rows; past = inOrder(past.filter(p => T[p.tool])); drawPast(); }
function remember(tool, query, country, fresh) {
  if (tool === 'board') return;
  if (fresh || !lastId[tool]) { const old = past.find(p => p.tool === tool && p.query === query && p.country === country); lastId[tool] = old?.id || newId(); }
  const item = { id: lastId[tool], tool, query, country, html: res[tool] }; const was = past.find(p => p.id === item.id); past = inOrder([{ ...item, label: was?.label || '', pinned: !!was?.pinned, html: pastOff ? item.html : undefined, created_at: new Date().toISOString() }, ...past.filter(p => p.id !== item.id)]).slice(0, 60); pastLocal(); drawPast();
  if (!pastOff) api('historysave', item).catch(x => say(x.message));
}
const pastClick = async e => {
  const b = e.target.closest('button'); if (!b) return;
  try {
    if (b.dataset.h) { const p = pastOff ? past.find(x => x.id === b.dataset.h) : (await api('report', { id: b.dataset.h })).row; run++; prep++; $('bar').hidden = true; $('go').disabled = false; if (p.tool === 'reason') talk = null; res[p.tool] = p.tool === 'reason' ? p.html.replace(/<form id="tf">[\s\S]*?<\/form>/, '<p><b>Press Start to answer these questions again.</b></p>') : p.html; asked[p.tool] = p.query; $('cc').value = p.country; if (location.hash === '#' + p.tool) show(); else location.hash = p.tool; setTimeout(() => say(`Saved report from ${day(p.created_at)}. Press Start for a new one.`), 60); if (innerWidth < 861) $('past').open = false; scrollTo(0, 0); }
    if (b.dataset.hp) await editPast(b.dataset.hp, { pinned: !past.find(p => p.id === b.dataset.hp)?.pinned });
    if ('hr' in b.dataset) { naming = b.dataset.hr; drawAll(); $('hn')?.select(); }
    const id = b.dataset.hx;
    if (id && b.dataset.sure === '1') R.forget('rep-' + id);
    if (id) { if (b.dataset.sure !== '1') { b.dataset.sure = '1'; b.dataset.was = b.textContent; b.textContent = 'Sure?'; setTimeout(() => { b.dataset.sure = ''; b.textContent = b.dataset.was; }, 4000); return; } if (!pastOff) await api('historyremove', { id }); past = past.filter(p => p.id !== id); for (const k in lastId) if (lastId[k] === id) delete lastId[k]; pastLocal(); drawPast(); }
  } catch (x) { say(x.message); }
};
$('out').addEventListener('submit', async e => { const id = e.target.dataset.name; if (!id) return; e.preventDefault(); const label = $('hn').value.trim(); naming = ''; try { await editPast(id, { label }); say('Renamed.'); } catch (x) { say(x.message); } });
$('hl').onclick = pastClick; $('out').addEventListener('click', pastClick);
$('past').open = innerWidth > 860;
$('out2').onclick = async () => { try { await fetch('/api/logout', { method: 'POST' }); } finally { location.replace('/'); } };

show(); drawPast(); loadPast().catch(x => say(x.message)); load().then(dbox.list).then(() => { if (cur === 'docs') drawDocs(); }).catch(x => say(x.message));
