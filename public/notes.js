// Notes: read a photo in the browser, then find the weak points in what was written.
import { judge, isGuide } from './analysis.js';

export async function readPhoto(file, tell) {
  if (!/^image\/(png|jpeg|webp|bmp)$/.test(file.type)) throw new Error('Use a JPG, PNG or WebP photo.');
  if (file.size > 20000000) throw new Error('This photo is too large. Use one under 20 MB.');
  const image = await createImageBitmap(file, { imageOrientation: 'from-image' }).catch(() => { throw new Error('This photo could not be opened.'); });
  // enlarge small photos and remove colour, which helps the reader
  const scale = Math.min(3, Math.max(.4, 2000 / Math.max(image.width, image.height))), canvas = Object.assign(document.createElement('canvas'), { width: Math.round(image.width * scale), height: Math.round(image.height * scale) }), g = canvas.getContext('2d');
  g.filter = 'grayscale(1) contrast(1.25)'; g.drawImage(image, 0, 0, canvas.width, canvas.height);
  const lib = await import('https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.esm.min.js').catch(() => { throw new Error('The photo reader did not load. Check your internet and try again.'); });
  const worker = await lib.default.createWorker('eng', 1, { logger: m => { if (m.status === 'recognizing text') tell(`Reading your notes… ${Math.round(m.progress * 100)}%`); } });
  try { const { data } = await worker.recognize(canvas); return { text: data.text.replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim(), sure: Math.round(data.confidence) }; } finally { await worker.terminate(); }
}

const cut = s => (s.length > 130 ? s.slice(0, 127).replace(/\s\S*$/, '') + '…' : s);
const make = (name, rule, saw, ask, likely, find, fix) => ({ name, rule, level: 2, saw, ask, likely, find, fix });
export function questionNotes(text) {
  const lines = text.split(/\n+|(?<=[.!?])\s+/).map(s => s.replace(/^(?:[\s\-*•]|\d+[.)]\s)+/, '').trim()).filter(s => s.split(/\s+/).length > 3), out = [], low = ' ' + text.toLowerCase() + ' ';
  for (const line of lines) {
    const l = line.toLowerCase(), q = `"${cut(line)}"`; let m, c;
    if (/\?$/.test(line)) continue;
    if ((m = l.match(/\b(always|never|everyone|everybody|nobody|no one|all (?:users|people|customers|visitors|clients))\b/))) c = make('A claim about everyone', 'Overgeneralisation', `You wrote ${q}`, `You wrote ${q}. Can you name one kind of person this is not true for?`, 'Words like "everyone" often come from one or two people we remember well.', 'Look for one customer who does not fit. If you find one quickly, narrow the claim.', 'Say who it is true for, and how many you saw.');
    else if ((m = l.match(/\b\d+(?:[.,]\d+)*\s?(?:%|percent|x|times|lakh|crore|k|users|people|customers|clients)\b/)) && !/\b(source|according|analytics|survey|report|data|tested|measured)\b/.test(l)) c = make('A number with no source', 'Check the evidence', `You wrote ${q}`, `You wrote ${q}. Where does "${m[0].trim()}" come from, and how old is it?`, 'Numbers are often copied from a meeting or a blog and never checked.', 'Find the first place the number was published. If you cannot, do not use it.', 'Add the source and date beside the number.');
    else if (judge(line) === 'copied') c = make('Following others', 'Bandwagon effect', `You wrote ${q}`, `You wrote ${q}. How do you know it works for them, and are your visitors the same?`, 'Copying feels safe, but you cannot see their results.', 'Test it with 5 of your own customers before you build it.', 'Write the problem it solves for your visitors, then decide.');
    else if (judge(line) === 'asked') c = make('Someone asked for it', 'Start from the user need', `You wrote ${q}`, `You wrote ${q}. What visitor problem does this solve?`, 'Requests often arrive as solutions, and the problem behind them is not said.', 'Ask that person what they saw happen that made them want it.', 'Write the problem first, then list two other ways to solve it.');
    else if ((m = l.match(/\b(better|easy|easier|simple|modern|clean|fast|faster|good|nice|premium|attractive|engaging|user.friendly|intuitive)\b/))) c = make('A word you cannot measure', 'Make it testable', `You wrote ${q}`, `You wrote ${q}. What would you see or count that shows it is "${m[0]}"?`, 'Words like this feel clear to the writer, and each reader imagines something else.', 'Choose one thing to count, such as enquiries a week or seconds to find the price.', `Replace "${m[0]}" with something you can count.`);
    else if (/\b(because|so that|therefore|since|as a result|leads? to|will (?:increase|improve|help|bring|get|make))\b/.test(l) && judge(line) !== 'proof') c = make('A cause you assume', 'Correlation is not cause', `You wrote ${q}`, `You wrote ${q}. What else could cause the same result?`, 'We often join two things because they happened together.', 'Change only this one thing for two weeks and compare.', 'Write what result would prove you wrong.');
    else if (/\b(should|must|need to|have to|will add|we will|plan to|want to)\b/.test(l) && judge(line) !== 'proof') c = make('A decision with no reason', 'Ask why first', `You wrote ${q}`, `You wrote ${q}. What did you see or hear that gave you this idea?`, 'Plans are often written as tasks, so the reason gets lost.', 'Ask "why" three times and write down the last answer.', 'Add "because" and finish the sentence with something you saw.');
    if (c && !out.some(o => o.name === c.name && out.filter(x => x.name === c.name).length > 1)) out.push(c);
  }
  const gaps = [];
  if (!/\b(customers?|clients?|visitors?|users?|audience|workers|employees|seniors|students|parents|women|children|kids|patients|dentists|doctors|teachers|farmers|founders|freelancers|travell?ers|beginners|people|buyers?|brands|companies|businesses|startups|families)\b/.test(low)) gaps.push(make('No user in the notes', 'Start from the user need', 'Your notes do not mention who this is for.', 'Your notes do not say who this is for. Who exactly is it, and what are they trying to do?', 'The team knows the audience, so nobody writes it down.', 'Describe the last real customer in two sentences and check the plan against them.', 'Put one line about the user at the top.'));
  if (!/\b(goal|measure|metric|kpi|success|conver\w+|increase|reduce|enquir\w+|sales|sign.?ups?|target|%)\b/.test(low)) gaps.push(make('No way to tell success', 'Make it testable', 'Your notes have no goal or number.', 'Your notes have no goal. How will you know in one month that this worked?', 'Goals feel obvious at the start, so they are left out.', 'Write today\'s number and the number you hope for.', 'Add one goal with a date.'));
  if (!/\b(tested?|interview\w*|survey|analytics|data|feedback|research|observed|said|told)\b/.test(low)) gaps.push(make('No evidence in the notes', 'Check the evidence', 'Your notes do not mention any test, data or customer words.', 'Your notes have no evidence yet. Which part are you least sure about, and how could you check it this week?', 'Notes are usually written before anyone checks.', 'Talk to 3 customers about the part you doubt most.', 'Mark each line as "seen" or "guess".'));
  return { questions: [...out.slice(0, 5), ...gaps].slice(0, 7), lines: lines.length, weak: out.length };
}

/* ---------- the honest advisor: risks, market, guesses, verdict, better way. Rules only, and it says what it cannot know ---------- */
export const isPageChange = text => /\b(home ?page|landing page|headline|button|menu|layout|banner|footer|header|redesign|logo|colou?rs?|font|hero|section|website design|contact page|about page|web ?page|services page|phone number|navigation|pop.?up|contact form|search bar)\b/i.test(text);
const EDGE = new Set('a an the to of for in at on by my our your out up about and or with some new own i we be is are from into'.split(' '));
const START = /^(?:(?:my|the|our)\s+)?(?:(?:business\s+)?idea(?:\s+is|\s*:)?\s*)?(?:(?:i|we)(?:'m|'re|'d|\s+am|\s+are|\s+will|\s+would|\s+should|\s+can)?\s+)?(?:(?:want|wish|like|love|plan|planning|think|thinking|going|hope|hoping|trying|need|looking|dream|dreaming)\s+)?(?:(?:to|of|about|on)\s+)?/;
const DOING = /^(?:to\s+)?(?:start(?:ing)?|make|making|open(?:ing)?|build(?:ing)?|launch(?:ing)?|creat(?:e|ing)|develop(?:ing)?|sell(?:ing)?|offer(?:ing)?|provid(?:e|ing)|run(?:ning)?|do(?:ing)?|begin(?:ning)?|becom(?:e|ing)|be(?:ing)?|set(?:ting)? up|rent(?:ing)? out|work(?:ing)? as)\s+/;
// "a website for tuition classes" is about tuition classes: the container is not the market
const SHELL = /^(?:(?:mobile|web|online|small|new)\s+)*(?:web ?site|app|application|platform|portal|business|company|startup|start.?up|shop|store|service|brand|tool)$/;
export function ideaTopics(text) {
  const first = text.toLowerCase().replace(/[’‘]/g, "'").split(/[\n.!?]+/).map(s => s.trim()).find(s => s.split(/\s+/).length > 1) || '';
  const verbs = '(?:find|book|buy|sell|hire|get|compare|manage|order|rent|learn|track|share|list|plan|help|clean|repair|remind|teach|deliver)', object = s => s.replace(new RegExp(`^(?:[\\w-]+ ){1,3}(?:can|could|to) (?=${verbs}\\b)`), '').replace(new RegExp(`^(?:[\\w-]+ )?${verbs}s? `), '');
  const strip = s => { let old; do { old = s; s = s.replace(DOING, '').replace(/^(?:(?:a|an|the|my|our|new|small|own|some)\s+)+/, ''); } while (s !== old); return s; };
  const bare = strip(first.replace(START, '')), rent = /^(?:i |we )?.*\brent(?:ing)? out\b/.test(first) ? ' rental' : '';
  const clause = bare.split(/\b(?:because|so that|that|which|where|who|but|using|and|when|if)\b|[,;:()]/)[0].trim();
  let base = clause.split(/\b(?:for|in|at|near|from|to|with|by)\b/)[0].trim(), rest = '';
  if (SHELL.test(base)) { const m = bare.match(/\b(?:for|to|that|which|where|about)\s+(.+)$/); if (m) { rest = strip(m[1].replace(/^(?:people|users?|customers?)\s+(?:can|could|who)\s+/, '').replace(/^(?:helps?|lets?|allows?|connects?|teach(?:es)?)\s+/, '')).split(/\b(?:because|so that|and|,)\b/)[0].trim(); rest = strip(object(rest)); } }
  const aid = clause.match(/^help(?:ing)? .+? with (.+)$/) || bare.match(/^help(?:ing)? .+? with ([^,.]+)/); if (aid) { base = strip(aid[1].trim()); rest = base; }
  const good = s => s && s.length < 80 && !EDGE.has(s.split(' ')[0]) && !EDGE.has(s.split(' ').pop()) && !SHELL.test(s), out = [], add = (s, w) => { s = s.replace(/\s+/g, ' ').trim(); if (good(s) && !out.some(o => o === s)) out.push(s); };
  if (rest) { const shell = /app/.test(base) ? 'app' : /tool|platform|portal/.test(base) ? 'platform' : ''; if (shell) add(`${rest.split(' ').slice(0, 3).join(' ')} ${shell}`); base = rest.split(/\b(?:for|in|at|near|from|to|with|by)\b/)[0].trim(); add(rest.split(' ').slice(0, 6).join(' ')); }
  else add(clause.split(/\s+/).slice(0, 7).join(' '));
  if (rent) add(base + rent); add(base);
  const w = base.split(/\s+/); for (let n = w.length - 1; n > 1; n--) add(w.slice(-n).join(' ')); for (let n = w.length - 1; n > 1; n--) add(w.slice(0, n).join(' '));
  return out.slice(0, 10);
}
// the first ones say the idea best, so a later and shorter one wins only when nobody searches the earlier ones
export const bestIdeaTopic = (list, answers) => list.map((p, i) => ({ p, v: Math.min((answers[i] || []).length, 6) - i * 1.5 + (p.split(' ').length > 1 ? 1 : 0), n: (answers[i] || []).length })).filter(x => x.n > 1).sort((a, b) => b.v - a.v)[0]?.p || list[0];

export function marketOf(topic, keys, top, own = '') {
  if (!topic) return null; const rivals = (top || []).filter(s => s.site !== own), firms = rivals.filter(s => s.type === 'Company or publisher' && !isGuide(s.title || '')), lists = rivals.filter(s => s.type === 'List or directory'), n = keys.length;
  const level = !top?.length ? 'unknown' : n < 12 ? 'quiet' : lists.length > 1 || n > 45 ? 'crowded' : 'busy';
  const text = { unknown: 'I am not sure. The search site did not answer, so I could not see who already does this.', quiet: `Quiet. I found only ${n} searches about "${topic}". That can mean a gap, or that people do not want it.`, busy: `Busy. I found ${n} searches about "${topic}", and other companies already answer them.`, crowded: `Crowded. I found ${n} different searches about "${topic}"${lists.length > 1 ? `, and ${lists.length} of the top results are lists that compare companies` : ''}. People have many choices.` }[level];
  const narrow = keys.map(k => k.k).filter(k => k !== topic && / (?:for|in) /.test(k) && !/\b(?:free|jobs?|salary|course|meaning|pdf|near me)\b/.test(k)).slice(0, 3);
  return { topic, level, text, narrow, who: (firms.length ? firms : rivals).slice(0, 5) };
}
const said = (re, t) => re.test(t);
export function adviseIdea(text, market) {
  const low = text.toLowerCase(), page = isPageChange(text), { questions, weak } = questionNotes(text), risks = [], add = (w, name, why, better, next) => risks.push({ w, name, why, better, next });
  const proof = said(/\b(tested|interviewed|survey(?:ed)?|analytics|measured|pre.?orders?|already (?:sold|paid|bought)|paying|\d+ (?:people|customers|clients|users|visitors) (?:said|told|asked|paid|bought|want))\b/, low);
  if (!proof) add(3, 'No proof that anyone wants it', 'Nothing here shows that a real person asked for this, tried it or paid for it. So far it is your opinion.', 'Prove the need before you build anything.', page ? 'Show the page to 5 people who do not know you. Ask what they would press and why.' : 'Talk to 5 people who have this problem. Ask what they do about it today and what they last paid for it. If fewer than 3 really have the problem, change the idea.');
  if (market?.level === 'quiet') add(3, 'Few people search for it', `Only ${market.who.length ? 'a few searches were' : 'very few searches were'} found, so people may not know they need it. Finding customers will cost more.`, 'Describe it in the words people already use for the problem.', 'Ask 5 people how they would search for this. Check those words in Keyword research.');
  if (market?.level === 'crowded') add(2, 'Many others already do this', 'People can compare you with many companies. If you look the same, they choose the cheapest or the best known.', market.narrow.length ? `Start narrower. People already search "${market.narrow[0]}", which is easier to be the best at.` : 'Choose one small group and be the best for them first.', `Open ${market.who.slice(0, 3).map(s => s.site).join(', ') || 'the top 3 competitors'} and write down one thing that all of them do badly.`);
  if (!said(/\b(for (?:\w+ ){0,3}(?:people|women|men|kids|children|seniors|students|parents|brands|companies|businesses|startups|beginners|families|teams|owners|\w+ers)|customers?|clients?|visitors?|users?|audience|workers|employees|seniors|students|parents|women|children|kids|patients|dentists|doctors|teachers|farmers|founders|freelancers|travell?ers|beginners)\b/, low)) add(2, 'You do not say who it is for', 'An idea for everyone is hard to sell, because nobody feels it is made for them.', 'Pick one kind of person first.', 'Write one line: who it is for, and what they are trying to do.');
  if (!page && !said(/\b(unlike|different|only one|first to|cheaper|faster|nobody (?:else )?(?:does|offers)|instead of|better than|special)\b/, low)) add(2, 'No reason to choose you', 'You do not say what you do that the others do not.', 'Find one difference that a customer would pay for.', 'Finish this sentence: "People choose us instead of the others because…"');
  if (!page && !said(/(₹|\$|\b(?:price|pay|paid|pays|cost|costs|budget|revenue|profit|charge|fees?|subscription|rupees|rs|lakh)\b)/, low)) add(1, 'No money plan', 'You do not say who pays, how much, or what it costs you.', 'Decide a price before you decide the features.', 'Write the price, the cost, and how many sales pay for one month.');
  if (!said(/\b(goal|measure|target|success|enquir\w+|sales|sign.?ups?|orders|within|by (?:january|february|march|april|may|june|july|august|september|october|november|december)|\d+%)\b/, low)) add(1, 'No way to tell if it fails', 'Without a number and a date, a bad idea can run for a year.', 'Set a stop point now.', 'Write one number and one date. If you miss it, stop or change the idea.');
  if (weak > 2) add(1, 'Too many guesses together', `${weak} of your statements are guesses. If one is wrong, the rest can fail with it.`, 'Test the guess that everything else depends on.', 'Mark each line as "seen" or "guess", and test the first guess.');
  risks.sort((a, b) => b.w - a.w); const points = risks.reduce((s, r) => s + r.w, 0), names = risks.slice(0, 2).map(r => r.name.toLowerCase()).join(', and ');
  const little = text.trim().split(/\s+/).length < 20;
  const verdict = little && points >= 4 ? { s: 2, title: 'Not yet. Do not spend money on it.', why: `You told me too little to call it good or bad. The biggest gaps: ${names}. Add these in the notes box and press Start again for a stronger answer.` } : points >= 7 ? { s: 3, title: page ? 'No. Do not make this change yet.' : 'No. As written, this is a bad idea to spend money on.', why: `The main reasons: ${names}. It can become a good idea if you fix these.` } : points >= 4 ? { s: 2, title: 'Not yet. It is risky.', why: `The main reasons: ${names}. Test it small before you build it.` } : { s: 1, title: 'It is worth a small test.', why: risks.length ? `It is better thought out than most, but one risk is open: ${risks[0].name.toLowerCase()}.` : 'I found no big gap in what you wrote. That is not proof that it will work.' };
  const unsure = ['I judge what you wrote, not your skill, money or contacts. Those can change the answer.', ...(page ? ['This is a change to a page, so I did not count the market.'] : !market ? ['I could not tell which market this is in. Say in 2 or 3 words what you would sell.'] : market.level === 'unknown' ? [] : ['How busy a market is comes from searches and the top 10 results. I cannot count every company or see their sales.'])];
  return { risks, market, questions, verdict, unsure };
}
export function adviseSite(page, review, market) {
  const risks = [...review.critical, ...review.moderate].map(c => ({ w: c.level, name: c.name, why: `${c.saw}${/[.!?]$/.test(c.saw) ? '' : '.'} ${c.matters}`, better: c.ways[0] ? `${c.ways[0][0]}. ${c.ways[0][1]}` : c.fix, next: c.find })), big = risks.filter(r => r.w > 1).length, thin = page.words < 120;
  const verdict = thin ? { s: 2, title: 'I am not sure.', why: 'This website builds its text with scripts, so I could read too little to judge it fairly.' } : review.critical.length ? { s: 3, title: 'No. This page is not ready for visitors you pay for.', why: `${review.critical.length === 1 ? 'One serious problem' : `${review.critical.length} serious problems`} would waste them, starting with: ${review.critical[0].name.toLowerCase()}.` } : big > 1 ? { s: 2, title: 'Not yet. It works, but it loses people.', why: `${big} clear problems are open, starting with: ${risks[0].name.toLowerCase()}.` } : { s: 1, title: 'It is good enough to test with real users.', why: 'I found no serious problem in the page code. That is not proof that it brings customers.' };
  return { risks, market, verdict, unsure: ['I read the page code. I cannot see colours, pictures, or how many visitors leave.', ...(review.blind.length ? [`I could not check: ${review.blind.map(c => c.name.toLowerCase()).join(', ')}.`] : []), ...(market && market.level !== 'unknown' ? ['How busy a market is comes from searches and the top 10 results. I cannot count every company or see their sales.'] : [])] };
}
export function usefulLinks(about, cc) {
  const q = encodeURIComponent(about), gl = cc === 'WW' ? '' : cc;
  return {
    people: [
      { name: 'Reddit', use: 'Honest talk and complaints', url: `https://www.reddit.com/search/?q=${q}` },
      { name: 'Quora', use: 'Questions people ask', url: `https://www.quora.com/search?q=${q}` },
      { name: 'Google Trends', use: 'Is interest going up or down', url: `https://trends.google.com/trends/explore?q=${q}${gl ? '&geo=' + gl : ''}` },
      { name: 'Google', use: 'Who ranks today', url: `https://www.google.com/search?q=${q}${gl ? '&gl=' + gl.toLowerCase() : ''}` },
    ],
    designs: [
      { name: 'Pinterest', use: 'Ideas and moodboards', url: `https://www.pinterest.com/search/pins/?q=${q}%20website%20design` },
      { name: 'Behance', use: 'Full design projects', url: `https://www.behance.net/search/projects/${q}` },
      { name: 'Awwwards', use: 'Award-winning websites', url: `https://www.awwwards.com/websites/?text=${q}` },
      { name: 'Product Hunt', use: 'New products like this', url: `https://www.producthunt.com/search?q=${q}` },
    ],
  };
}
