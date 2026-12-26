import * as A from './analysis.js';
const $ = i => document.getElementById(i), esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';'), n0 = n => Number(n).toLocaleString('en-IN');
const safe = u => (/^https?:\/\//i.test(u) ? esc(u) : '#'), clock = s => { s = Math.floor(s); const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = String(s % 60).padStart(2, '0'); return h ? `${h}:${String(m).padStart(2, '0')}:${x}` : `${m}:${x}`; };
const keep = { get: k => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch { /* private window */ } } };

const CODES = 'AF AL DZ AR AM AU AT AZ BH BD BY BE BZ BJ BT BO BA BW BR BN BG BF BI KH CM CA CV CF TD CL CN CO KM CG CD CR CI HR CU CY CZ DK DJ DO EC EG SV GQ ER EE SZ ET FJ FI FR GA GM GE DE GH GR GT GN GW GY HT HN HK HU IS ID IR IQ IE IL IT JM JP JO KZ KE KW KG LA LV LB LS LR LY LT LU MO MG MW MY MV ML MT MR MU MX MD MC MN ME MA MZ MM NA NP NL NZ NI NE NG MK NO OM PK PA PG PY PE PH PL PT QA RO RU RW SA SN RS SC SL SG SK SI SO ZA KR SS ES LK SD SR SE CH SY TW TJ TZ TH TL TG TT TN TR TM UG UA AE GB US UY UZ VE VN YE ZM ZW'.split(' ');
const names = new Intl.DisplayNames(['en'], { type: 'region' }), place = c => (c === 'WW' ? 'Worldwide' : names.of(c));
$('cc').innerHTML = ['IN', 'WW', ...CODES.sort((a, b) => place(a).localeCompare(place(b)))].map(c => `<option value="${c}">${esc(place(c))}</option>`).join('');
$('cc').value = keep.get('cc') || 'IN'; if (!$('cc').value) $('cc').value = 'IN';

const T = {
  keywords: { n: 'Keyword research', d: 'Type a word or paste a website link. You get what people search, and the websites ranked at the top.', l: 'Word or website link', p: 'corporate video, or example.com', c: 1 },
  ux: { n: 'UX research', d: 'Type a service or paste your website. You get the audience, similar websites to study, how they build each section, and a check of your page.', l: 'Service or website link', p: 'example.com, or video production company', c: 1 },
  reason: { n: 'Design reasoning', d: 'Paste your website. It measures the page, then asks why you made each choice. "I don\'t know" is a fine answer.', l: 'Website link', p: 'example.com' },
  youtube: { n: 'YouTube to text', d: 'Paste a video link to get the full transcript and its key moments.', l: 'YouTube link', p: 'https://www.youtube.com/watch?v=...' },
};
let cur = 'keywords', run = 0, saved = [], off = false, talk = null; const res = {}, how = [];
$('nav').innerHTML = Object.entries(T).map(([k, t]) => `<a href="#${k}">${t.n}</a>`).join('');
const say = t => { $('say').textContent = t; };
const show = () => {
  const h = location.hash.slice(1); cur = T[h] ? h : 'keywords'; const t = T[cur];
  $('h').textContent = t.n; $('d').textContent = t.d; $('lt').textContent = t.l; $('q').placeholder = t.p; $('cw').hidden = !t.c; $('out').innerHTML = res[cur] || ''; $('mine').hidden = cur !== 'keywords' || !saved.length;
  document.querySelectorAll('nav a').forEach(a => (a.hash === '#' + cur ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')));
};
addEventListener('hashchange', () => { show(); say(''); scrollTo(0, 0); });
$('cc').onchange = () => keep.set('cc', $('cc').value);

/* the engine */
const memory = new Map();
async function api(tool, body = {}) {
  if (!['suggest', 'ranked', 'page', 'youtube'].includes(tool)) return ask(tool, body);
  const key = tool + JSON.stringify(body), old = memory.get(key); if (old && Date.now() - old.at < 1800000) return old.reply;
  const reply = ask(tool, body); memory.set(key, { at: Date.now(), reply }); reply.then(r => { if (r.blocked) memory.delete(key); }, () => memory.delete(key));
  if (memory.size > 60) memory.delete(memory.keys().next().value); return reply;
}
async function ask(tool, body) {
  let reply, data;
  try { reply = await fetch('/api/' + tool, { method: 'POST', headers: { 'content-type': 'application/json', 'x-access-code': keep.get('code') || '' }, body: JSON.stringify(body) }); data = await reply.json(); } catch { throw new Error('The engine did not answer. Check your internet and try again.'); }
  if (data.code === 'access') { if (!$('gate').open) $('gate').showModal(); throw new Error('Enter your access code, then press Start again.'); }
  if (data.error) throw new Error(data.error); return data;
}
$('gf').onsubmit = async e => { e.preventDefault(); keep.set('code', $('gc').value.trim()); $('gm').textContent = 'Checking…'; $('gate').close(); try { await load(); $('gm').textContent = ''; } catch (x) { $('gm').textContent = keep.get('code') ? 'That code is not right. Try again.' : x.message; } };
$('gate').oncancel = e => e.preventDefault();

/* how I did this */
const why = steps => `<button type="button" data-how="${how.push(steps) - 1}">How I did this</button>`;
document.addEventListener('click', e => { const b = e.target.closest('[data-how]'); if (!b) return; $('bl').innerHTML = how[b.dataset.how].map(([did, found, reason, rule]) => `<li><strong>${esc(did)}</strong>${found ? `<span>Found: ${esc(found)}</span>` : ''}${rule ? `<span>Rule used: ${esc(rule)}</span>` : ''}${reason ? `<span>Why: ${esc(reason)}</span>` : ''}</li>`).join(''); $('box').showModal(); });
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
async function searches(topic, cc) { const asked = A.questions(topic); return A.mergeSuggestions(asked, (await api('suggest', { words: asked, cc })).answers); }
const numberOf = (k, cc) => saved.find(s => s.keyword === k && s.country === cc)?.searches;
const rankList = l => `<ol class="rank">${l.map(s => `<li><b>${s.rank}</b><div><a href="${safe(s.url)}" target="_blank" rel="noopener noreferrer">${esc(s.title)}</a><p class="small dim">${esc(s.site)}. ${s.type}</p></div></li>`).join('')}</ol>`;
const tags = l => `<ul class="tags">${l.map(c => `<li>${esc(c.word)} <span>${c.n}</span></li>`).join('')}</ul>`;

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
    const steps = [], { topic, page } = await topicOf(q, cc, steps);
    const near = page && A.topicPhrases(page).find(x => x.startsWith(topic + ' in ')), asked = [...new Set([topic, near || topic + ' services'])];
    const ranking = Promise.all(asked.map(word => api('ranked', { word, cc, name: place(cc) }).then(r => (r.blocked ? [] : A.readRanked(r.html))).catch(() => []))), keys = await searches(topic, cc);
    const aud = A.audience(keys), people = `<section><h2>Target audience for "${esc(topic)}"</h2><p class="small dim">Based on ${keys.length} real searches, not on interviews. The share is of the searches found, not of people.</p><div class="three">${aud.map(g => `<div><div class="big">${g.share}%</div><h3>${g.who}</h3><p><span class="dim">Need:</span> ${g.needs}</p><p><span class="dim">Show them:</span> ${g.show}</p><p class="small dim">They search: ${esc(g.proof.join(', '))}</p></div>`).join('')}</div></section>`;
    put(people); const found = await ranking;
    const seen = new Set(), top = found.flatMap((l, i) => l.map(s => ({ ...s, word: asked[i] }))).filter(s => !seen.has(s.site) && seen.add(s.site)), pick = top.filter(s => s.type === 'Company or publisher' && s.site !== page?.site).slice(0, 8);
    steps.push(['Read what people search', `${keys.length} searches about "${topic}"`, 'Their words show who they are and what they want']);
    if (live()) say(`Opening ${pick.length} similar websites…`);
    const sites = (await Promise.all(pick.map(s => api('page', { url: s.url, quick: true }).then(A.readPage).then(p => ({ ...p, rank: s.rank, word: s.word })).catch(() => null)))).filter(p => p && p.words > 80).slice(0, 5);
    steps.push(['Opened the top-ranked company sites', sites.map(s => s.site).join(', ') || 'None could be opened', 'To see which sections they use, and in what words']);
    const ideas = A.concepts(topic, keys.map(k => k.k)), talkOf = A.concepts(topic, sites.map(s => s.heads.map(h => h.t).join(' '))), list = page ? A.checks(page).sort((a, b) => b.level - a.level) : [];
    if (page) steps.push([`Measured ${page.site}`, `${list.length} checks, ${list.filter(c => c.level > 1).length} need work`, 'Each result is a count or a time, not an opinion', "Nielsen heuristics, and Hick's, Fitts's, Miller's, Jakob's and other laws"]);
    const parts = A.PART_NAMES.map(name => ({ name, mine: page?.parts[name], with: sites.filter(s => s.parts[name]) }));
    steps.push(['Compared your page with them', `${sites.length} websites side by side`, 'A gap that most of them do not have, plus a serious check, comes first in the advice']);
    put(`${study(A.studyPages(page, sites, list, parts), steps)}${people}
<section><h2>Concepts</h2><h3>People connect these words with it</h3>${ideas.length ? tags(ideas) : '<p class="dim">No word repeats enough.</p>'}<h3>Similar websites talk about</h3>${talkOf.length ? tags(talkOf) : '<p class="dim">No word repeats enough.</p>'}<p class="small dim">The first number counts searches with that word. The second counts websites.</p></section>
<section><h2>Similar websites to study</h2>${sites.length ? `<div class="scroll"><table class="stack"><thead><tr><th>Website</th><th>Main headline</th><th>Main action</th><th>Menu items</th><th>Form fields</th></tr></thead><tbody>${sites.map(s => `<tr><td><a href="${safe(s.url)}" target="_blank" rel="noopener noreferrer">${esc(s.site)}</a><br><small class="dim">Ranked ${s.rank} for "${esc(s.word)}"</small></td><td data-l="Headline">${esc(s.parts['First screen'] || 'Not found')}</td><td data-l="Main action">${esc(s.actions[0] || 'Not found')}</td><td data-l="Menu items">${s.menu.length || 'Not found'}</td><td data-l="Form fields">${s.form || 'None'}</td></tr>`).join('')}</tbody></table></div>` : '<p>No similar website could be opened this time. Press Start again in a minute.</p>'}</section>
${sites.length ? `<section><h2>How they build each section</h2><div class="scroll"><table class="stack"><thead><tr><th>Section</th><th>Used by</th><th>Their words</th>${page ? '<th>Your page</th>' : ''}<th>Designs</th></tr></thead><tbody>${parts.map(p => `<tr><td><b>${p.name}</b></td><td class="nw" data-l="Used by">${p.with.length} of ${sites.length}</td><td data-l="Their words">${p.with.slice(0, 3).map(s => `${esc(s.parts[p.name])} <small class="dim">${esc(s.site)}</small>`).join('<br>') || '<span class="dim">None</span>'}</td>${page ? `<td data-l="Your page">${p.mine ? esc(p.mine) : '<span class="sev s2">Not found</span>'}</td>` : ''}<td data-l="Designs">${A.partLinks(topic, p.name).map(l => `<a href="${safe(l.url)}" target="_blank" rel="noopener noreferrer">${l.name}</a>`).join('<br>')}</td></tr>`).join('')}</tbody></table></div><p class="small dim">Read from headings and short labels in the page code. A section with no label is not counted, so check your page before you add one.</p></section>` : ''}
<section><h2>Templates and inspiration</h2><p>For "${esc(A.niche(topic))}" websites.</p><div class="three">${A.templates(topic).map(t => `<div><h3><a href="${safe(t.url)}" target="_blank" rel="noopener noreferrer">${t.name}</a></h3><p class="dim">${t.use}</p></div>`).join('')}</div></section>
${page ? `<section><h2>Check of ${esc(page.site)}</h2>${page.words < 120 ? '<p><b>This site builds its text with scripts, so little of it could be read. Some results may be wrong.</b></p>' : ''}<div class="scroll"><table class="stack"><thead><tr><th>Check</th><th>Result</th><th>What was measured</th><th>Fix</th></tr></thead><tbody>${list.map(c => `<tr><td><b>${c.name}</b><br><small class="dim">${c.rule}</small></td><td data-l="Result">${level(c)}</td><td data-l="Measured">${esc(c.saw)}</td><td data-l="Fix">${c.level > 0 ? esc(c.fix) : c.level < 0 ? '<span class="dim">Check it by eye</span>' : '<span class="dim">Keep it</span>'}</td></tr>`).join('')}</tbody></table></div><p class="small dim">Colour, contrast and picture quality are not checked, because the page is read as code, not seen.</p></section>` : ''}`);
    return 'Done.';
  },
  async reason(q, cc, put) {
    if (!isLink(q)) throw new Error('Paste a website link, such as example.com.');
    const page = A.readPage(await api('page', { url: q })), list = A.checks(page), ask = list.filter(c => c.level >= 0).sort((a, b) => b.level - a.level).slice(0, 7);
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
  try { const done = await TOOL[tool](q, cc, html => { res[tool] = html; if (cur === tool) $('out').innerHTML = html; }, live, lang); if (live() && cur === tool) say(`${done} Took ${((performance.now() - began) / 1000).toFixed(1)} seconds.`); } catch (x) { if (live()) say(x.message); }
  if (live()) { $('bar').hidden = true; $('go').disabled = false; }
}
$('f').onsubmit = e => { e.preventDefault(); const q = $('q').value.trim(); if (q) start(cur, q); };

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
  const r = kind === 'unknown' ? `<p>That is fine. <b>Likely reason:</b> ${esc(c.likely)}</p><p><b>${c.level > 0 ? 'Does it work? Probably not well.' : 'Does it work? The check found no problem.'}</b> ${esc(c.level > 0 ? c.fix : 'Keep it, but learn why.')}</p><p><b>How to find out:</b> ${esc(c.find)}</p>` : `<p>${A.REPLY[kind]}</p>${kind === 'proof' ? '' : `<p><b>How to test it:</b> ${esc(c.find)}</p>`}`;
  talk.log.push({ c, a, r, kind }); talk.at++; drawTalk(); $('ans')?.focus();
}
$('out').addEventListener('submit', e => { if (e.target.id === 'tf') { e.preventDefault(); answer($('ans').value); } });
$('out').addEventListener('click', async e => {
  if (e.target.id === 'idk') answer("I don't know");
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
show(); load().catch(x => say(x.message));
