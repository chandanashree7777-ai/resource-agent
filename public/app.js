import * as A from './analysis.js';
import * as D from './docs.js';
import * as N from './notes.js';
const $ = i => document.getElementById(i), esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';'), n0 = n => Number(n).toLocaleString('en-IN');
const safe = u => (/^https?:\/\//i.test(u) ? esc(u) : '#'), clock = s => { s = Math.floor(s); const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = String(s % 60).padStart(2, '0'); return h ? `${h}:${String(m).padStart(2, '0')}:${x}` : `${m}:${x}`; };
const keep = { get: k => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch { /* private window */ } } };

const CODES = 'AF AL DZ AR AM AU AT AZ BH BD BY BE BZ BJ BT BO BA BW BR BN BG BF BI KH CM CA CV CF TD CL CN CO KM CG CD CR CI HR CU CY CZ DK DJ DO EC EG SV GQ ER EE SZ ET FJ FI FR GA GM GE DE GH GR GT GN GW GY HT HN HK HU IS ID IR IQ IE IL IT JM JP JO KZ KE KW KG LA LV LB LS LR LY LT LU MO MG MW MY MV ML MT MR MU MX MD MC MN ME MA MZ MM NA NP NL NZ NI NE NG MK NO OM PK PA PG PY PE PH PL PT QA RO RU RW SA SN RS SC SL SG SK SI SO ZA KR SS ES LK SD SR SE CH SY TW TJ TZ TH TL TG TT TN TR TM UG UA AE GB US UY UZ VE VN YE ZM ZW'.split(' ');
const names = new Intl.DisplayNames(['en'], { type: 'region' }), place = c => (c === 'WW' ? 'Worldwide' : names.of(c));
$('cc').innerHTML = ['IN', 'WW', ...CODES.sort((a, b) => place(a).localeCompare(place(b)))].map(c => `<option value="${c}">${esc(place(c))}</option>`).join('');
$('cc').value = keep.get('cc') || 'IN'; if (!$('cc').value) $('cc').value = 'IN';

const T = {
  docs: { n: 'Documents', d: 'Upload your SEO document. It is saved here, and Keyword research and UX research are done for you.', l: '', p: '' },
  keywords: { n: 'Keyword research', d: 'Type a word or paste a website link. You get what people search, and the websites ranked at the top.', l: 'Word or website link', p: 'corporate video, or example.com', c: 1 },
  ux: { n: 'UX research', d: 'Type a service or paste your website. You get the audience, similar websites to study, how they build each section, and a check of your page.', l: 'Service or website link', p: 'example.com, or video production company', c: 1 },
  reason: { n: 'Design reasoning', d: 'Paste your website, your notes or a photo of them. It finds the weak points, then questions your reasoning. "I don\'t know" is a fine answer.', l: 'Website link', p: 'example.com' },
  youtube: { n: 'YouTube to text', d: 'Paste a video link to get the full transcript and its key moments.', l: 'YouTube link', p: 'https://www.youtube.com/watch?v=...' },
};
const asked = {}; let prep = 0;
let cur = 'keywords', run = 0, saved = [], off = false, talk = null; const res = {};
$('nav').innerHTML = Object.entries(T).map(([k, t]) => `<a href="#${k}">${t.n}</a>`).join('');
const say = t => { $('say').textContent = t; };
const show = () => {
  const h = location.hash.slice(1); cur = T[h] ? h : 'keywords'; const t = T[cur];
  $('h').textContent = t.n; $('d').textContent = t.d; $('lt').textContent = t.l; $('q').placeholder = t.p; $('cw').hidden = !t.c; document.querySelectorAll('.ux').forEach(e => { e.hidden = cur !== 'ux'; }); $('out').innerHTML = res[cur] || ''; $('f').hidden = cur === 'docs'; $('nb').hidden = cur !== 'reason'; $('q').required = cur !== 'reason'; if (asked[cur]) $('q').value = asked[cur]; if (cur === 'docs') drawDocs(); $('mine').hidden = cur !== 'keywords' || !saved.length;
  document.querySelectorAll('nav a').forEach(a => (a.hash === '#' + cur ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')));
};
addEventListener('hashchange', () => { show(); say(''); scrollTo(0, 0); });
$('cc').onchange = () => keep.set('cc', $('cc').value);

/* the engine */
const memory = new Map();
async function api(tool, body = {}) {
  if (!['suggest', 'ranked', 'page', 'youtube', 'popular'].includes(tool)) return ask(tool, body);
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
async function topicOf(q, cc, steps) {
  if (!isLink(q)) return { topic: q.toLowerCase().replace(/\s+/g, ' ') };
  const page = A.readPage(await api('page', { url: q })); steps.push([`Opened ${page.site}`, `"${page.title}", ${n0(page.words)} words`, 'To learn what the site sells from its own title and headings']);
  const phrases = A.topicPhrases(page); if (!phrases.length) throw new Error('The site opened, but its title and headings do not say what it sells. Type the service instead.');
  const topic = A.bestTopic(phrases, (await api('suggest', { words: phrases, cc })).answers); if (!topic) throw new Error('People do not search the phrases used on this site. Type the service in common words instead.');
  steps.push(['Found the main topic', `"${topic}"`, 'Of the phrases on the site, this one gets the most Google suggestions']); return { topic, page };
}
async function searches(topic, cc) { const asked = A.questions(topic); return A.mergeSuggestions(asked, (await api('suggest', { words: asked, cc })).answers, topic); }
const numberOf = (k, cc) => saved.find(s => s.keyword === k && s.country === cc)?.searches;
const rankList = l => `<ol class="rank">${l.map(s => `<li><b>${s.rank}</b><div><a href="${safe(s.url)}" target="_blank" rel="noopener noreferrer">${esc(s.title)}</a><p class="small dim">${esc(s.site)}. ${s.type}</p></div></li>`).join('')}</ol>`;
const tags = l => `<ul class="tags">${l.map(c => `<li>${esc(c.word)} <span>${c.n}</span></li>`).join('')}</ul>`;

const trafficCell = t => `<b>${t.level}</b><br><small class="dim">${t.why}</small>`;
const options = l => `<p><b>Ways to fix it</b></p><ol>${l.map(([what, reason], i) => `<li><b>${esc(what)}.</b>${i ? '' : ' <span class="sev s0">My pick</span>'} ${esc(reason)}</li>`).join('')}</ol>`;
const finding = c => `<div class="find"><h3>${c.name}</h3><p>${esc(c.saw)}</p><p><span class="dim">Why it matters:</span> ${esc(c.matters)} <span class="dim">${esc(c.rule)}</span></p>${c.level > 0 ? `<p><span class="dim">The law on your page:</span> ${esc(c.applied)}</p>${options(c.ways)}` : '<p><b>Keep this.</b></p>'}</div>`;
const reviewTop = (v, page, steps) => `<section><div class="top"><h2>Review of ${esc(page.site)}</h2>${why(steps)}</div><p class="verdict"><span class="sev s${v.ready ? 0 : 3}">${v.ready ? 'Ready to test with real users' : 'Fix first, then test with users'}</span></p><p class="lead">${esc(v.reason)}</p><div class="three"><div><div class="big">${v.critical.length}</div>Critical</div><div><div class="big">${v.moderate.length}</div>Moderate</div><div><div class="big">${v.positive.length}</div>Positive</div></div><h3>Your prediction</h3><p>${esc(v.guess.text)}</p><h3>Summary for your team</h3><p id="sum">${esc(v.summary)}</p><p><button id="cs">Copy summary</button></p></section>`;
const reviewAll = (v, a) => `<section><h2>Findings on your page</h2>${[['Critical', v.critical, 3], ['Moderate', v.moderate, 2], ['Positive', v.positive, 0]].filter(x => x[1].length).map(([n, l, s]) => `<h3 class="sev s${s}" style="margin-top:20px">${n}</h3>${l.map(finding).join('')}`).join('')}${v.blind.length ? `<p class="small dim">Could not check: ${esc(v.blind.map(c => c.name.toLowerCase()).join(', '))}. Colour, contrast and picture quality are not checked, because the page is read as code, not seen.</p>` : '<p class="small dim">Colour, contrast and picture quality are not checked, because the page is read as code, not seen.</p>'}</section><section><h2>Five phone testers</h2><p class="small dim">Made-up people with real needs. Each result is read from the page code, not from a real phone.</p><div class="scroll"><table class="stack"><thead><tr><th>Tester</th><th>Result</th><th>What happens</th><th>Fix</th></tr></thead><tbody>${v.testers.map(t => `<tr><td><b>${t.who}</b><br><small class="dim">${t.how}</small></td><td data-l="Result"><span class="sev s${t.bad ? 2 : 0}">${t.bad ? 'Has trouble' : 'Gets through'}</span></td><td data-l="What happens">${esc(t.saw)}</td><td data-l="Fix">${t.bad ? esc(t.fix) : '<span class="dim">Keep it</span>'}</td></tr>`).join('')}</tbody></table></div></section><section><h2>Fix list</h2><ol>${a.first.map(f => `<li><b>${esc(f.act)}</b> ${esc(f.why)}</li>`).join('')}</ol><h3>Compared with similar websites</h3><ul>${[...a.shows, ...a.missing].map(x => `<li>${esc(x)}</li>`).join('')}</ul><h3>Then test with real people</h3><ul>${v.tests.map(t => `<li>${esc(t)}</li>`).join('')}</ul><p class="small dim">This review follows usability rules. Only real users show how people truly behave.</p></section>`;
const TOOL = {
  async keywords(q, cc, put) {
    const steps = [], { topic, page } = await topicOf(q, cc, steps);
    const ranking = api('ranked', { word: topic, cc, name: place(cc) }).then(r => (r.blocked ? null : A.readRanked(r.html))).catch(() => null), keys = await searches(topic, cc); let top;
    if (!keys.length && !(top = await ranking)?.length) throw new Error(`Google has no suggestions for "${topic}" here. Try a shorter or more common word.`);
    if (!keys.some(k => k.k === topic)) { const want = A.intent(topic); keys.unshift({ k: topic, want, page: A.pageFor(topic, want), from: topic, place: 0 }); }
    keys.sort((a, b) => (numberOf(b.k, cc) ?? -1) - (numberOf(a.k, cc) ?? -1));
    keys.forEach(k => { k.n = numberOf(k.k, cc); });
    const draw = () => { const wait = top === undefined, steps2 = [...steps]; steps2.push(['Asked Google what people type', `${keys.length} different searches from 10 questions, such as "${topic} price" and "best ${topic}"`, 'Google suggestions come from searches real people make'], ['Sorted by what the person wants', 'Buy, Compare, Learn or Job', 'Words such as "price", "near me" and "jobs" show the reason for the search'], ['Got the top-ranked websites', top ? `${top.length} sites from DuckDuckGo, ${place(cc)}` : 'The search site did not answer', 'It can be read without a login. Google may show a different order'], ['Compared the numbers', 'Counts of each kind of search and each kind of website', 'The advice follows from these counts. No AI wrote it']);
    const missing = keys.filter(k => numberOf(k.k, cc) == null).length;
    put(`${wait ? '' : study(A.studyKeywords(topic, keys, top, page), steps2)}<section><h2>Top-ranked websites for "${esc(topic)}"</h2>${wait ? '<p class="dim">Loading the ranking…</p>' : top?.length ? rankList(top) : '<p>The search site did not answer this time. Press Start again in a minute.</p>'}<p class="small dim">Ranking from DuckDuckGo, ${esc(place(cc))}. <a href="https://www.google.com/search?q=${encodeURIComponent(topic)}${cc === 'WW' ? '' : '&gl=' + cc.toLowerCase()}" target="_blank" rel="noopener noreferrer">Compare with Google</a></p></section>
<section><h2>What people search (${keys.length})</h2><p class="small dim">${missing ? `Google does not give search numbers for free. For ${missing} keywords, open Check, then type the number once and it stays saved.` : 'All numbers are ones you saved.'}</p><div class="scroll"><table class="stack"><thead><tr><th>Keyword</th><th>Searches a month</th><th>They want to</th><th>Page to make</th></tr></thead><tbody>${keys.slice(0, 60).map(k => { const n = numberOf(k.k, cc); return `<tr><td><b>${esc(k.k)}</b></td><td class="nw" data-l="Searches a month"><input inputmode="numeric" data-k="${esc(k.k)}" data-c="${cc}" value="${n ?? ''}" placeholder="Not known" aria-label="Searches a month for ${esc(k.k)}"> <a href="https://tools.wordstream.com/fkt?website=${encodeURIComponent(k.k)}" target="_blank" rel="noopener noreferrer">Check</a></td><td data-l="They want to">${k.want}</td><td data-l="Page to make">${esc(k.page)}</td></tr>`; }).join('')}</tbody></table></div></section>`); };
    if (top === undefined) { draw(); top = await ranking; } draw();
    return page ? `Done. Main topic of ${page.site}: "${topic}".` : 'Done.';
  },
  async ux(q, cc, put, live) {
    const steps = [], { topic, page } = await topicOf(q, cc, steps), who = $('who').value, guess = $('guess').value, near = page && A.topicPhrases(page).find(x => x.startsWith(topic + ' in ')), words = [...new Set([topic, near || topic + ' services'])];
    const ranking = Promise.all(words.map(word => api('ranked', { word, cc, name: place(cc) }).then(r => (r.blocked ? [] : A.readRanked(r.html))).catch(() => []))), keys = await searches(topic, cc);
    const aud = A.audience(keys), ideas = A.concepts(topic, keys.map(k => k.k));
    const people = `<section><h2>What searchers want: "${esc(topic)}"</h2><p class="small dim">From ${keys.length} real searches, not interviews. The share is of the searches found, not of people.</p><div class="three">${aud.map(g => `<div><div class="big">${g.share}%</div><h3>${g.who}</h3><p><span class="dim">Need:</span> ${g.needs}</p><p><span class="dim">Show them:</span> ${g.show}</p><p class="small dim">They search: ${esc(g.proof.join(', '))}</p></div>`).join('')}</div>${ideas.length ? `<h3>Words people connect with it</h3>${tags(ideas)}` : ''}</section>`;
    steps.push(['Read what people search', `${keys.length} searches about "${topic}"`, 'Their words show who they are and what they want']);
    const list = page ? A.checks(page) : [], review = page ? A.review(page, list, guess, who) : null; put(people);
    const found = await ranking, seen = new Set(), top = found.flatMap((l, i) => l.map(s => ({ ...s, word: words[i] }))).filter(s => !seen.has(s.site) && seen.add(s.site)), pick = top.filter(s => s.type === 'Company or publisher' && s.site !== page?.site).slice(0, 8);
    if (live()) say(`Opening ${pick.length} similar websites…`);
    const sites = (await Promise.all(pick.map(s => api('page', { url: s.url, quick: true }).then(A.readPage).then(p => ({ ...p, rank: s.rank, word: s.word })).catch(() => null)))).filter(p => p && p.words > 80).slice(0, 5);
    steps.push(['Opened the top-ranked company websites', sites.map(s => s.site).join(', ') || 'None could be opened', 'To see their sections, words and technology']);
    const parts = A.PART_NAMES.map(name => ({ name, mine: page?.parts[name], with: sites.filter(s => s.parts[name]) }));
    if (page) steps.push([`Reviewed ${page.site}`, `${list.length} checks: ${review.critical.length} critical, ${review.moderate.length} moderate, ${review.positive.length} good`, 'Every finding is a count, a time or words from the page', "Nielsen heuristics, and Hick's, Fitts's, Miller's, Jakob's and other laws"], ['Checked your prediction', review.guess.text, 'Your guess is compared with the findings, so you see where you were right']);
    steps.push(['Estimated traffic and clicks', 'Tranco popularity ranking and the order of buttons on each page', 'Real traffic and clicks are private to each website, so these are guesses']);
    const all = page ? [page, ...sites] : sites, none = undefined;
    const draw = () => put(`${review ? reviewTop(review, page, steps) : study(A.studyPages(null, sites, list, parts, who), steps)}${people}
<section><h2>Sites to study</h2>${sites.length ? `<div class="scroll"><table class="stack"><thead><tr><th>Website</th><th>Main headline</th><th>Main action</th><th>Menu items</th><th>Form fields</th></tr></thead><tbody>${sites.map(s => `<tr><td><a href="${safe(s.url)}" target="_blank" rel="noopener noreferrer">${esc(s.site)}</a><br><small class="dim">Ranked ${s.rank} for "${esc(s.word)}"</small></td><td data-l="Headline">${esc(s.parts['First screen'] || 'Not found')}</td><td data-l="Main action">${esc(s.actions[0] || 'Not found')}</td><td data-l="Menu items">${s.menu.length || 'Not found'}</td><td data-l="Form fields">${s.form || 'None'}</td></tr>`).join('')}</tbody></table></div>` : '<p>No similar website could be opened this time. Press Start again in a minute.</p>'}</section>
${all.length ? `<section><h2>Traffic, click points and technology</h2><p class="small dim">Traffic and clicks are guesses. Only the owner of a website can see the real numbers. Technology is read from the page code.</p><div class="scroll"><table class="stack"><thead><tr><th>Website</th><th>Traffic guess</th><th>Likely click points</th><th>Technology</th></tr></thead><tbody>${all.map(s => { const t = A.trafficGuess(none); return `<tr><td><b>${esc(s.site)}</b>${s === page ? '<br><small class="dim">Your website</small>' : ''}</td><td data-l="Traffic guess" data-t="${esc(s.site)}">${trafficCell(t)}</td><td data-l="Likely click points">${s.clicks.length ? `<ol>${s.clicks.map(c => `<li>${esc(c.what)} <small class="dim">${c.why}</small></li>`).join('')}</ol>` : 'Could not tell'}</td><td data-l="Technology">${s.tech.length ? esc(s.tech.join(', ')) : '<span class="dim">Not recognised</span>'}</td></tr>`; }).join('')}</tbody></table></div></section>` : ''}
${sites.length ? `<section><h2>Section by section</h2><div class="scroll"><table class="stack"><thead><tr><th>Section</th><th>Used by</th><th>Their words</th>${page ? '<th>Your page</th>' : ''}<th>Designs</th></tr></thead><tbody>${parts.map(p => `<tr><td><b>${p.name}</b></td><td class="nw" data-l="Used by">${p.with.length} of ${sites.length}</td><td data-l="Their words">${p.with.slice(0, 3).map(s => `${esc(s.parts[p.name])} <small class="dim">${esc(s.site)}</small>`).join('<br>') || '<span class="dim">None</span>'}</td>${page ? `<td data-l="Your page">${p.mine ? esc(p.mine) : '<span class="sev s2">Not found</span>'}</td>` : ''}<td data-l="Designs">${A.partLinks(topic, p.name).map(l => `<a href="${safe(l.url)}" target="_blank" rel="noopener noreferrer">${l.name}</a>`).join('<br>')}</td></tr>`).join('')}</tbody></table></div><p class="small dim">Read from headings and short labels in the page code. A section with no label is not counted, so check your page before you add one.</p></section>` : ''}
<section><h2>Templates and inspiration</h2><p>For "${esc(A.niche(topic))}" websites.</p><div class="three">${A.templates(topic).map(t => `<div><h3><a href="${safe(t.url)}" target="_blank" rel="noopener noreferrer">${t.name}</a></h3><p class="dim">${t.use}</p></div>`).join('')}</div></section>
${review ? reviewAll(review, A.studyPages(page, sites, list, parts, who)) : ''}`);
    draw();
    (async () => { for (const [i, s] of all.entries()) { if (i) await new Promise(d => setTimeout(d, 1100)); if (!live()) return; const rank = await api('popular', { sites: [s.site] }).then(r => r.ranks[s.site] ?? null).catch(() => null), box = document.createElement('div'); box.innerHTML = res.ux; for (const root of [box, $('out')]) for (const c of root.querySelectorAll('[data-t]')) if (c.dataset.t === s.site) c.innerHTML = trafficCell(A.trafficGuess(rank)); res.ux = box.innerHTML; } remember('ux', q, cc, false); })();
    return 'Done.';
  },
  async reason(q, cc, put) {
    const notes = $('notes').value.trim(), mine = notes.length > 15 ? N.questionNotes(notes) : null;
    if (!isLink(q)) {
      if (!mine) throw new Error('Write a little more in your notes, or paste a website link.');
      talk = { page: {}, ask: mine.questions, at: 0, log: [] };
      put(`<section><div class="top"><h2>What I read in your notes</h2>${why([['Read your notes', `${mine.lines} statements`, 'Short words and questions are left out'], ['Looked for weak points', `${mine.weak} statements need a check`, 'Claims about everyone, numbers with no source, copying, orders, vague words, assumed causes and missing reasons'], ['Looked for what is missing', 'A user, a goal and evidence', 'A plan without these cannot be tested'], ['Judges your answers', 'Looks for proof, copying, taste or orders', 'It checks the words you use, so it can miss a good reason written in an unusual way']])}</div><p class="lead">${mine.weak ? `${mine.weak} of your ${mine.lines} statements need a stronger reason.` : 'Your statements hold up well. Let us check what is missing.'}</p></section><section><div id="chat"></div></section>`); drawTalk(); return 'Answer the questions below.';
    }
    const page = A.readPage(await api('page', { url: q })), list = A.checks(page), ask = [...(mine ? mine.questions.slice(0, 4) : []), ...list.filter(c => c.level >= 0).sort((a, b) => b.level - a.level)].slice(0, 7);
    talk = { page, ask, at: 0, log: [] };
    const steps = [[`Opened ${page.site}`, `${n0(page.words)} words, ${page.heads.length} headings, ${page.images} images`], [`Ran ${list.length} checks`, `${list.filter(c => c.level > 1).length} need work`, 'The biggest problems become the first questions', 'UX laws and Nielsen heuristics'], ['Judges your answers', 'Looks for proof, copying, taste or orders', 'It checks the words you use, so it can miss a good reason written in an unusual way']];
    put(`<section><h2>${esc(page.site)}</h2><p class="lead">${esc(page.parts['First screen'] || page.title)}</p><p class="dim">${esc(page.desc)}</p></section>${study(A.studyChecks(page, list), steps)}<section><div id="chat"></div></section>`); drawTalk(); return 'Answer the questions below.';
  },
  async youtube(q, cc, put, live, lang) {
    const v = await api('youtube', { url: q, lang }), t = A.transcript(v.xml), k = A.keyMoments(t.lines), link = s => `https://www.youtube.com/watch?v=${v.id}&t=${Math.floor(s)}s`;
    const s4 = A.studyTalk(t.lines, t.end);
    if (!t.lines.length) throw new Error('YouTube sent an empty transcript. Try again in a minute.');
    const steps = [['Asked YouTube for the caption list', `${v.tracks.length} caption tracks`], [`Read the ${v.language} captions`, `${t.count} lines, up to ${clock(t.end)} of ${clock(v.seconds)}`, 'Captions written by a person come first, because they have fewer mistakes'], ['Picked the key moments', `${k.moments.length} moments`, 'They hold the most of the words this video repeats. It is a word count, not a written summary']];
    put(`<section><div class="top"><h2>${esc(v.title)}</h2>${why(steps)}</div><p class="dim">${esc(v.channel)}, ${clock(v.seconds)}. ${esc(v.language)}${v.auto ? '. These captions are automatic, so names and numbers may be wrong' : ''}.</p><p><b>Talks most about:</b> ${esc(k.words.join(', ') || 'no word repeats enough')}</p></section>
<section><h2>Analysis</h2><p>${n0(s4.words)} words at about ${s4.pace} words a minute. ${s4.pace > 170 ? 'That is fast, so give people time to read any text.' : s4.pace < 110 ? 'That is slow, with long pauses.' : 'That is a normal speaking speed.'}</p>${s4.parts.length ? `<h3>How the topic changes</h3><ul>${s4.parts.map(p => `<li><a href="${link(p.s)}" target="_blank" rel="noopener noreferrer">${clock(p.s)}</a> ${esc(p.words.join(', ') || 'no word stands out')}</li>`).join('')}</ul>` : ''}</section>
<section><h2>Key moments</h2><ul>${k.moments.map(m => `<li><a href="${link(m.s)}" target="_blank" rel="noopener noreferrer">${clock(m.s)}</a> ${esc(m.t)}</li>`).join('')}</ul></section>
<section><div class="top"><h2>Full transcript</h2><button id="ct">Copy</button></div><div class="ask"><label class="grow">Find in transcript<input id="find" type="search"></label>${v.tracks.length > 1 ? `<label>Language<select id="lang">${v.tracks.map(x => `<option value="${esc(x.id)}"${x.id === v.now ? ' selected' : ''}>${esc(x.name)}</option>`).join('')}</select></label>` : ''}</div><div class="script" id="script" tabindex="0">${t.lines.map(l => `<p><a href="${link(l.s)}" target="_blank" rel="noopener noreferrer">${clock(l.s)}</a><span>${esc(l.t)}</span></p>`).join('')}</div></section>`);
    return `Done. ${t.count} lines, up to ${clock(t.end)}.`;
  },
};
async function start(tool, q, lang) {
  const id = ++run, cc = $('cc').value, began = performance.now(), live = () => id === run;
  $('bar').hidden = false; $('go').disabled = true; say({ youtube: 'Getting the transcript…', reason: 'Reading the page…' }[tool] || 'Collecting real data…'); res[tool] = ''; if (cur === tool) $('out').innerHTML = '';
  try { const done = await TOOL[tool](q, cc, html => { res[tool] = html; if (cur === tool) $('out').innerHTML = html; }, live, lang); if (live()) remember(tool, q, cc, true); if (live() && cur === tool) say(`${done} Took ${((performance.now() - began) / 1000).toFixed(1)} seconds.`); } catch (x) { if (live()) say(x.message); }
  if (live()) { $('bar').hidden = true; $('go').disabled = false; }
}
$('f').onsubmit = e => { e.preventDefault(); const n = cur === 'reason' && $('notes').value.trim(), link = $('q').value.trim(), q = link || (n ? `Notes: ${n.slice(0, 50).replace(/\s+/g, ' ')}` : ''); if (!q && cur === 'reason') return say('Paste a website link or your notes first.'); if (q) { asked[cur] = q; if (cur === 'keywords' || cur === 'ux') prep++; start(cur, q); } };

/* design reasoning */
function drawTalk() {
  const box = $('chat'); if (!box || !talk) return; const c = talk.ask[talk.at];
  const log = talk.log.map(x => `<div class="q">${esc(x.c.ask)}</div><div class="me">${esc(x.a)}</div><div>${x.r}</div>`).join('');
  if (c) box.innerHTML = `<h2>Question ${talk.at + 1} of ${talk.ask.length}</h2><div class="chat">${log}<div class="q">${esc(c.ask)}</div><p class="small dim">${esc(c.saw)} ${esc(c.rule)}.</p></div><form id="tf"><label>Your answer<textarea id="ans" maxlength="2000"></textarea></label><p><button class="main">Answer</button> <button type="button" id="idk">I don't know</button></p></form>`;
  else { const weak = talk.log.filter(x => x.kind !== 'proof'); box.innerHTML = `<h2>Your result</h2><p class="lead">${talk.log.length - weak.length} of ${talk.log.length} choices have proof.</p><div class="scroll"><table class="stack"><thead><tr><th>Choice</th><th>Your logic</th><th>Do this next</th></tr></thead><tbody>${talk.log.map(x => `<tr><td><b>${x.c.name}</b></td><td data-l="Your logic">${{ proof: 'Has proof', copied: 'Copied from others', asked: 'Someone asked for it', taste: 'Taste', short: 'Too short', reason: 'A reason, not tested', unknown: 'Not known' }[x.kind]}</td><td data-l="Next">${x.kind === 'proof' ? 'Keep it' : esc(x.c.find)}</td></tr>`).join('')}</tbody></table></div>${weak[0] ? `<p><b>Start with ${weak[0].c.name.toLowerCase()}.</b> ${esc(weak[0].c.fix)}</p>` : ''}<h2>Your answers</h2><div class="chat">${log}</div>`; }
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
  if (e.target.id === 'idk') answer("I don't know");
  if (e.target.id === 'cs') try { await navigator.clipboard.writeText($('sum').textContent); e.target.textContent = 'Copied'; } catch { say('Copy was blocked. Select the text instead.'); }
  if (e.target.id === 'ct') try { await navigator.clipboard.writeText([...document.querySelectorAll('#script p')].map(p => p.firstChild.textContent + ' ' + p.lastChild.textContent).join('\n')); e.target.textContent = 'Copied'; } catch { say('Copy was blocked. Select the text instead.'); }
});
$('out').addEventListener('input', e => {
  if (e.target.id !== 'find') return; const q = e.target.value.trim(), re = q.length > 1 && new RegExp('(' + q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ')', 'gi'); let first;
  for (const s of document.querySelectorAll('#script span')) { const t = s.textContent; s.innerHTML = re ? t.split(re).map((x, i) => (i % 2 ? `<mark>${esc(x)}</mark>` : esc(x))).join('') : esc(t); first ||= s.querySelector('mark'); } first?.scrollIntoView({ block: 'nearest' });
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
  if (e.target.id === 'lang') return start('youtube', $('q').value.trim(), e.target.value);
  const { k, c } = e.target.dataset; if (!k) return; const v = e.target.value.replace(/[,\s]/g, ''), old = saved.find(s => s.keyword === k && s.country === c);
  if (v && !/^\d{1,9}$/.test(v)) return say('Type the number using digits only.');
  try { await store({ keyword: k, country: c, searches: v ? +v : null, status: old?.status || 'new' }); say(`Saved "${k}".`); } catch (x) { say(x.message); }
});
$('rows').addEventListener('change', async e => { const { s, c } = e.target.dataset, old = saved.find(x => x.keyword === s && x.country === c); if (old) try { await store({ keyword: s, country: c, searches: old.searches, status: e.target.value }); say('Saved.'); } catch (x) { say(x.message); drawSaved(); } });
$('rows').addEventListener('click', async e => { const { x, c } = e.target.dataset; if (!x) return; try { if (!off) await api('remove', { keyword: x, country: c }); saved = saved.filter(s => !(s.keyword === x && s.country === c)); local(); drawSaved(); say('Removed.'); } catch (z) { say(z.message); } });

/* documents: Supabase, or this browser until Supabase is connected */
let docs = [], docsOff = false, open = null; const newId = () => crypto.randomUUID(), localDocs = () => { try { return JSON.parse(keep.get('docs') || '[]'); } catch { return []; } };
const dbox = { async list() { const r = await api('docs'); docsOff = !!r.off; docs = docsOff ? localDocs() : r.rows; }, async read(id) { return docsOff ? docs.find(d => d.id === id) : (await api('doc', { id })).row; },
  async save(d) { const row = { id: d.id, name: d.name, body: d.body, topic: d.topic || '' }; if (!docsOff) await api('docsave', row); const light = { ...row, size: row.body.length, updated_at: new Date().toISOString() }; if (!docsOff) delete light.body; docs = [light, ...docs.filter(x => x.id !== d.id)]; if (docsOff) try { localStorage.setItem('docs', JSON.stringify(docs)); } catch { throw new Error('This browser has no room left. Connect Supabase to save more documents.'); } },
  async drop(id) { if (!docsOff) await api('docremove', { id }); docs = docs.filter(d => d.id !== id); if (docsOff) keep.set('docs', JSON.stringify(docs)); } };
function drawDocs() {
  if (cur !== 'docs') return;
  $('out').innerHTML = `<section><label>Upload a document<input id="up" type="file" accept=".docx,.pdf,.txt,.md,.html,.csv"></label><p class="small dim">Word, PDF, text or Markdown, up to 25 MB. Only its text is saved.</p></section>${open ? `<section><h2>${esc(open.name)}</h2>
<div id="ready">${open.note || ''}</div><form id="df"><div class="ask"><label class="grow">Main topic to research<input id="dt" maxlength="120" value="${esc(open.topic)}" list="dl"></label><datalist id="dl">${(open.ideas || []).map(i => `<option value="${esc(i)}">`).join('')}</datalist><button type="button" class="main" id="dr">Research again</button></div>
<label>Name<input id="dn" maxlength="120" required value="${esc(open.name)}"></label><p></p><label>Text<textarea id="db" style="min-height:300px">${esc(open.body)}</textarea></label><p><button class="main">Save changes</button> <button type="button" id="dc">Close</button></p></form></section>` : ''}
<section><h2>Your documents (${docs.length})</h2>${docs.length ? `<table class="stack"><thead><tr><th>Name</th><th>Main topic</th><th>Changed</th><th></th></tr></thead><tbody>${docs.map(d => `<tr><td><b>${esc(d.name)}</b></td><td data-l="Main topic">${esc(d.topic || 'Not found yet')}</td><td data-l="Changed">${new Date(d.updated_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}</td><td><button data-open="${esc(d.id)}">Edit</button> <button data-drop="${esc(d.id)}" aria-label="Delete ${esc(d.name)}">Delete</button></td></tr>`).join('')}</tbody></table>` : '<p>No documents yet. Upload one to start.</p>'}<p class="small dim">${docsOff ? 'Saved in this browser only. Connect Supabase to see them on every device.' : 'Saved in your private Supabase database.'}</p></section>`;
}
async function prepare(topic) {
  const cc = $('cc').value, mine = ++prep, still = () => mine === prep, state = { keywords: 'working…', ux: 'working…' };
  const tell = () => { if (!open) return; open.note = `<p><b>Researching "${esc(topic)}"</b></p><ul><li><a href="#keywords">Keyword research</a>: ${esc(state.keywords)}</li><li><a href="#ux">UX research</a>: ${esc(state.ux)}</li></ul>`; if ($('ready')) $('ready').innerHTML = open.note; };
  tell(); await Promise.all(['keywords', 'ux'].map(async tool => { res[tool] = ''; asked[tool] = topic; try { await TOOL[tool](topic, cc, html => { if (still()) { res[tool] = html; if (cur === tool) $('out').innerHTML = html; } }, still); state[tool] = 'ready'; if (still()) remember(tool, topic, cc, true); } catch (x) { state[tool] = x.message; } if (still()) tell(); })); if (still()) say('Both are ready. Open Keyword research or UX research.');
}
async function topicFor(d) {
  const list = D.docPhrases(d.body); if (!list.length) return []; const { answers } = await api('suggest', { words: list.map(x => x.phrase), cc: $('cc').value }); return D.bestPhrase(list, answers).map(x => x.phrase);
}
$('out').addEventListener('change', async e => {
  if (e.target.id !== 'up' || !e.target.files[0]) return; const file = e.target.files[0]; say('Reading the document…'); $('bar').hidden = false;
  try { const f = await D.readFile(file), ideas = await topicFor(f).catch(() => []); open = { id: newId(), name: f.name, body: f.body, ideas, topic: ideas[0] || '' }; await dbox.save(open); drawDocs(); say(`Saved "${f.name}".${f.cut ? ' It was long, so only the first part was kept.' : ''}`); if (open.topic) prepare(open.topic); else say('Saved, but no clear topic was found. Type one and press Research again.'); }
  catch (x) { say(x.message); e.target.value = ''; } $('bar').hidden = true;
});
$('out').addEventListener('submit', async e => { if (e.target.id !== 'df') return; e.preventDefault(); try { Object.assign(open, { name: $('dn').value.trim(), body: $('db').value, topic: $('dt').value.trim() }); await dbox.save(open); drawDocs(); say('Saved.'); } catch (x) { say(x.message); } });
$('out').addEventListener('click', async e => {
  const b = e.target.closest('button'); if (!b) return;
  try {
    if (b.id === 'dc') { open = null; drawDocs(); }
    if (b.id === 'dr') { const t = $('dt').value.trim(); if (!t) return say('Type a topic first.'); Object.assign(open, { name: $('dn').value.trim() || open.name, body: $('db').value, topic: t }); await dbox.save(open); drawDocs(); say('Researching…'); prepare(t); }
    if (b.dataset.open) { say('Opening…'); const d = await dbox.read(b.dataset.open); open = { ...d, ideas: [] }; drawDocs(); say(''); scrollTo(0, 0); topicFor(open).then(l => { if (open?.id === d.id) { open.ideas = l; const x = $('dl'); if (x) x.innerHTML = l.map(i => `<option value="${esc(i)}">`).join(''); } }).catch(() => {}); }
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
function drawPast() { $('hl').innerHTML = past.length ? past.map(p => `<li><button data-h="${esc(p.id)}">${esc(p.query)}<small>${T[p.tool].n}, ${day(p.created_at)}</small></button><button data-hx="${esc(p.id)}" aria-label="Delete ${esc(p.query)} from history">✕</button></li>`).join('') + '<li><button data-hall>Delete all history</button></li>' : '<li><small style="padding:0 12px 8px">Your reports will appear here.</small></li>'; }
const pastLocal = () => { if (pastOff) for (let l = past.slice(0, 15); l.length; l = l.slice(0, -1)) try { localStorage.setItem('past', JSON.stringify(l)); return; } catch { /* no room: keep fewer */ } if (pastOff) keep.set('past', '[]'); };
async function loadPast() { const r = await api('history'); pastOff = !!r.off; if (pastOff) { try { past = JSON.parse(keep.get('past') || '[]'); } catch { past = []; } } else past = r.rows; drawPast(); }
function remember(tool, query, country, fresh) {
  if (fresh || !lastId[tool]) { const old = past.find(p => p.tool === tool && p.query === query && p.country === country); lastId[tool] = old?.id || newId(); }
  const item = { id: lastId[tool], tool, query, country, html: res[tool] }; past = [{ ...item, html: pastOff ? item.html : undefined, created_at: new Date().toISOString() }, ...past.filter(p => p.id !== item.id)].slice(0, 60); pastLocal(); drawPast();
  if (!pastOff) api('historysave', item).catch(x => say(x.message));
}
$('hl').onclick = async e => {
  const b = e.target.closest('button'); if (!b) return;
  try {
    if (b.dataset.h) { const p = pastOff ? past.find(x => x.id === b.dataset.h) : (await api('report', { id: b.dataset.h })).row; run++; prep++; $('bar').hidden = true; $('go').disabled = false; if (p.tool === 'reason') talk = null; res[p.tool] = p.tool === 'reason' ? p.html.replace(/<form id="tf">[\s\S]*?<\/form>/, '<p><b>Press Start to answer these questions again.</b></p>') : p.html; asked[p.tool] = p.query; $('cc').value = p.country; if (location.hash === '#' + p.tool) show(); else location.hash = p.tool; setTimeout(() => say(`Saved report from ${day(p.created_at)}. Press Start for a new one.`), 60); if (innerWidth < 861) $('past').open = false; scrollTo(0, 0); }
    const id = 'hall' in b.dataset ? 'all' : b.dataset.hx;
    if (id) { if (b.dataset.sure !== '1') { b.dataset.sure = '1'; b.dataset.was = b.textContent; b.textContent = 'Sure?'; setTimeout(() => { b.dataset.sure = ''; b.textContent = b.dataset.was; }, 4000); return; } if (!pastOff) await api('historyremove', { id }); past = id === 'all' ? [] : past.filter(p => p.id !== id); if (id === 'all') for (const k in lastId) delete lastId[k]; pastLocal(); drawPast(); }
  } catch (x) { say(x.message); }
};
$('past').open = innerWidth > 860;
$('out2').onclick = async () => { try { await fetch('/api/logout', { method: 'POST' }); } finally { location.replace('/'); } };

show(); drawPast(); loadPast().catch(x => say(x.message)); load().then(dbox.list).then(() => { if (cur === 'docs') drawDocs(); }).catch(x => say(x.message));
