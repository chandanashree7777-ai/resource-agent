// All the thinking happens here, with plain rules. Nothing is guessed by an AI.
export const uniq = list => { const seen = new Set(); return list.filter(x => { const k = x.toLowerCase(); return !seen.has(k) && seen.add(k); }); };
const clean = s => (s || '').replace(/\s+/g, ' ').trim();
export const siteOf = url => { try { return new URL(url).hostname.replace(/^www\./, ''); } catch { return ''; } };

/* ---------- keywords ---------- */
const CITY = /\b(delhi|ncr|mumbai|bangalore|bengaluru|hyderabad|chennai|pune|kolkata|ahmedabad|surat|jaipur|noida|gurgaon|gurugram|kochi|coimbatore|indore|lucknow|chandigarh|goa|dubai|abu dhabi|london|new york|los angeles|singapore|sydney|melbourne|toronto)\b/i;
const SERVICE = /\b(company|companies|agency|agencies|services?|studios?|house|houses|firms?|consultants?|classes|coaching|photographers?|photography|videographers?|shop|store|clinic|salon|hotel|restaurant|makers?|designers?|developers?|repair|rental|pest control|cleaning|cleaners?|planners?|consultancy|contractors?|lawyers?|advocates?|dentists?|tutors?|trainers?|therapists?|artists?|tailors?|mechanics?|painters?|decorators?|electricians?|plumbers?|movers|packers|grooming|catering|caterers?|physiotherapists?|detailing|massage|spa|gym|tuitions?|lessons|treatment|surgery|doctors?|architects?|astrologers?|bakery|laundry|installation|installers?)\b/;
// the topic's own words are set aside first, so "yoga classes near me" is not read as wanting to learn
export function intent(k, topic = '') {
  k = k.toLowerCase(); topic = topic.toLowerCase();
  const stem = w => w.replace(/(es|s)$/, ''), own = new Set(topic.split(/\s+/).map(stem)), rest = ' ' + k.split(/\s+/).filter(w => !own.has(stem(w))).join(' ') + ' ';
  if (/\bfor sale\b/.test(k)) return 'Not clear';
  if (/\bin (hindi|english|tamil|telugu|marathi|bengali|kannada|malayalam|gujarati|urdu|punjabi|spanish|french|german|arabic|italian|chinese|japanese|korean)\b|\b(kya|kaise|kyu|kyon|matlab|hota|hai)\b/.test(rest)) return 'Learn';
  if (/\b(hsn|sac code|gst rate|direction|angle|scheme|subsidy|insurance claim|diagram|drawing|kit|diy|at home|certification|certificate|qualifications?|licen[cs]e|courses?|training|class 1\d|project report|business plan|in (?:corel ?draw|photoshop|illustrator|canva|figma|excel|word|python))\b/.test(rest)) return 'Learn';
  if (/\b(income|earnings?|earn|articleship|freshers?|apprentice\w*|recruitment|walk.?in)\b/.test(rest)) return 'Job';
  if (/\bformula\b/.test(rest)) return 'Learn';
  if (/\b(robots?|machines?|tools?|products?|supplies|chemicals?|spray|liquid|brush|gloves)\b/.test(rest) && !/\b(rent|hire)\b/.test(rest)) return 'Not clear';
  if (/^(?:tax|gst|insurance) for \w+$/.test(k)) return 'Learn';
  if (/\b(jobs?|salary|careers?|internships?|hiring|vacancy|vacancies)\b/.test(rest)) return 'Job';
  if (/\b(templates?|software|apps?|pdf|ppt|free download|invoice|scripts?|syllabus|cameras?|equipment|names?|hashtags?|captions?|logo|quotes|website|instagram|youtube|pinterest|reddit)\b/.test(rest) && !/\bfor (youtube|instagram)\b/.test(rest)) return 'Learn';
  if (/\bhow (much|many)\b|\b(prices?|pricing|costs?|costing|rates?|charges|quotation|budget|cheap|affordable|packages?|fees)\b|\bfree\b(?! (?:consultation|quote|estimate|delivery|trial|demo))/.test(rest)) return 'Compare';
  if (/\b(how|what|why|when|which|meaning|definition|tutorials?|learn|guide|tips|benefits|process|steps|examples?|ideas?|beginners|poses?)\b/.test(rest)) return 'Learn';
  if (/\b(best|top|vs|versus|list|reviews?|alternatives?|good)\b/.test(rest)) return 'Compare';
  if (/\b(near me|nearby|hire|buy|book|booking|online|rent|in \p{L}+)\b/u.test(rest) || CITY.test(rest) || SERVICE.test(k)) return 'Buy';
  return 'Not clear';
}
export function pageFor(k, want) {
  if (want === 'Job') return 'Leave out: job seekers, not customers';
  if (/\bfor sale\b/i.test(k)) return 'Leave out: they want to buy a business';
  if (want === 'Compare' && /\bhow much\b|\b(pric\w+|costs?|costing|rates?|charges?|quot\w+|budget|packages?|cheap|affordable|fees|free)\b/i.test(k)) return 'Price page or price section';
  if (want === 'Learn') return 'Guide or article';
  if (/near me|\bin \p{L}/iu.test(k) || CITY.test(k)) return 'Page for this place';
  return { Compare: 'Comparison page with proof', Learn: 'Guide or article', Buy: 'Main service page' }[want] || 'Read the top results first, then decide';
}
export const questions = s => [s, s + ' ', 'best ' + s, s + ' price', s + ' cost', s + ' near me', s + ' for', 'how ' + s, s + ' in', 'top ' + s];
export function mergeSuggestions(asked, answers, topic = asked[0]) {
  const seen = new Set(), out = [];
  answers.forEach((list, i) => list.forEach((k, n) => { k = clean(k.toLowerCase()); if (k && k.length < 71 && !seen.has(k)) { seen.add(k); out.push({ k, from: asked[i].trim(), place: n + 1 }); } }));
  const order = { Buy: 0, Compare: 1, 'Not clear': 2, Learn: 3, Job: 4 };
  return out.map(x => { const want = intent(x.k, topic); return { ...x, want, page: pageFor(x.k, want) }; }).sort((a, b) => order[a.want] - order[b.want] || a.place - b.place);
}
const LISTS = /(^|\.)(clutch\.co|goodfirms\.co|designrush\.com|sortlist\.[a-z.]+|justdial\.com|sulekha\.com|indiamart\.com|yelp\.[a-z.]+|upcity\.com|themanifest\.com|topdevelopers\.co|expertise\.com|bark\.com|tripadvisor\.[a-z.]+|g2\.com|capterra\.[a-z.]+|techbehemoths\.com|glassdoor\.[a-z.]+|indeed\.[a-z.]+|ambitionbox\.com|naukri\.com|productionhub\.com|urbanpro\.com|f6s\.com|practo\.com|lybrate\.com|whatclinic\.com|houzz\.[a-z.]+|magicbricks\.com|99acres\.com|upwork\.com|fiverr\.com|freelancer\.[a-z.]+|urbancompany\.com|wedmegood\.com|weddingwire\.[a-z.]+|weddingbazaar\.com|shaadisaga\.com|threebestrated\.[a-z]+|classpass\.com|zomato\.com|booking\.com|makemytrip\.com|trustpilot\.com|shiksha\.com|collegedunia\.com|careers360\.com|swiggy\.com|dineout\.[a-z.]+|eazydiner\.com|nobroker\.in|yellowpages\.[a-z.]+|checkatrade\.com|thumbtack\.com|angi\.com|zocdoc\.com|tradeindia\.com|exportersindia\.com|etsy\.com|airbnb\.[a-z.]+|olx\.[a-z.]+|quikr\.com|cybo\.com|biddaro\.com|hometriangle\.com|fresha\.com|superprof\.[a-z.]+|starofservice\.[a-z.]+|booksy\.com|treatwell\.[a-z.]+|vagaro\.com|mybuilder\.com|ratedpeople\.com|homeadvisor\.com|yell\.com|sitejabber\.com|asklaila\.com|grotal\.com|bookmyshow\.com|expedia\.[a-z.]+|agoda\.com|goibibo\.com|cochranelawyers\.com|avvo\.com|findlaw\.com|policybazaar\.com)$/;
const LISTING = /^\d+\+? (?!ways|steps|tips|things|reasons|ideas|types|facts|benefits|signs)|\bfind (?!us\b|out\b)|\bnear (?:you|me) in\b|\b(?:shops|studios|services|clinics|companies) near you\b|\b\d{2,}\+? \w+s\b(?= \||,| in | across )|\bhire local\b|\b\d[\d,]{2,} (?:across|verified|providers|professionals)\b|\b(top|best) \d+\b|\b\d+\+ (best|top|\w+ \w+s) in\b|\b(top|best)\b(?!-).*\b(companies|agencies|firms|studios|services|houses)\b|\b(companies|agencies|firms|studios|houses) (in|near|for)\b|\b\d+\+? (best|top|listed)\b|\blist of\b|\b(directory|listings|marketplace|complete atlas)\b/i;
const BIG = /(^|\.)(youtube\.com|wikipedia\.org|reddit\.com|quora\.com|linkedin\.com|facebook\.com|instagram\.com|medium\.com|pinterest\.[a-z.]+|amazon\.[a-z.]+|flipkart\.com|vimeo\.com|x\.com|twitter\.com|britannica\.com|wikihow\.com|investopedia\.com|healthline\.com|webmd\.com|mayoclinic\.org|clevelandclinic\.org|hopkinsmedicine\.org|medicinenet\.com|gov|gov\.[a-z]{2}|nic\.in|nhs\.uk)$/;
export const isGuide = title => /\b(courses?|guide|what is|what are|101|tutorials?|jobs|diploma|degree|how to|how does|how it works|process|decoding|\d+ ways|benefits|types of|step.by.step|meaning|definition|ideas)\b/i.test(title);
export function readRanked(html, same = false) {
  const doc = new DOMParser().parseFromString(html, 'text/html'), out = [], seen = new Set();
  const lite = [...doc.querySelectorAll('a.result-link')].map(a => ({ a, note: a.closest('tr')?.nextElementSibling?.querySelector('.result-snippet') }));
  const rows = lite.length ? lite : [...doc.querySelectorAll('.result:not(.result--ad)')].map(b => ({ a: b.querySelector('a.result__a'), note: b.querySelector('.result__snippet') }));
  for (const { a, note } of rows) {
    if (!a) continue;
    let url = a.getAttribute('href') || ''; if (url.startsWith('//')) url = 'https:' + url;
    try { url = new URL(url).searchParams.get('uddg') || url; } catch { continue; }
    const site = siteOf(url); if (!/^https?:/.test(url) || !site || seen.has(same ? url : site) || /(^|\.)duckduckgo\.com$/.test(site)) continue; seen.add(same ? url : site);
    out.push({ rank: out.length + 1, url, site, title: clean(a.textContent), note: clean(note?.textContent), type: BIG.test(site) ? 'Social or reference' : LISTS.test(site) || /(directory|guide|near-?(?:me|you)|atlas|finder|listing|^find|compare|bbb\.org)/.test(site) || LISTING.test(a.textContent) ? 'List or directory' : 'Company or publisher' });
    if (out.length === 10) break;
  }
  return out;
}
const DULL = new Set('in for the a an of and to near me best how is what with on at by vs top your you are do i we our company companies this that from all more can get why when who not have has will just like into about its was were they them their my it as or be so if up out no any new use using used make made one'.split(' '));
export function concepts(topic, texts, least = 2) {
  const skip = new Set([...DULL, ...topic.toLowerCase().split(/\s+/)]), count = new Map();
  for (const t of texts) for (const w of new Set(t.toLowerCase().split(/[^\p{L}\p{N}]+/u))) if (w.length > 2 && !skip.has(w) && !/^\d+$/.test(w)) count.set(w, (count.get(w) || 0) + 1);
  return [...count].filter(x => x[1] >= least).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 14).map(([word, n]) => ({ word, n }));
}
export function audience(keys) {
  const groups = [['People ready to hire', 'Buy', 'A company that fits and is easy to reach', 'Your service, your place, your best work and one clear contact button'], ['People comparing', 'Compare', 'Price, choices and proof', 'A starting price, results, reviews, and how you differ'], ['People learning', 'Learn', 'A simple answer, ideas or examples', 'A short guide with examples, then a gentle link to your service'], ['Job seekers', 'Job', 'A job, not your service', 'A careers page, so they do not fill in your enquiry form']];
  const known = keys.filter(k => k.want !== 'Not clear').length || 1;
  return groups.map(([who, want, needs, show]) => { const l = keys.filter(k => k.want === want); return { who, needs, show, n: l.length, share: Math.round(l.length / known * 100), proof: l.slice(0, 4).map(k => k.k) }; }).filter(g => g.n).sort((a, b) => b.n - a.n);
}

/* ---------- reading a page ---------- */
const MAIN = /^(get (?:a|in|your|started|quote)|book|contact|call|enquire|enquiry|inquire|request|start|buy|shop|sign ?up|talk|let.?s (?:talk|connect|work|chat|start|discuss)|schedule|hire|whatsapp|chat|quote|try|connect|reach|order|speak)\b/i;
const PARTS = [['Services', /(?<!full.)\b(services?|what we (?:do|offer)|solutions|capabilit\w+|expertise)\b/i], ['Past work', /\b(portfolio|our work|(?:recent|selected|latest|featured) (?:work|projects)|(?:^|smile |photo |our |featured )gallery|^projects$|(?:all|view) projects|moments we|before (?:and|&) after|transformations|case stud\w+|showreel|featured (?:work|films?|projects?)|our films?|success stories)\b|\bin action\b/i], ['Clients', /\b((?:our|featured|happy|key|worked with|trusted) (?:clients?|customers|brands|partners)|^clients$|clients we|brands? (?:we|that|who)|trusted by|companies we)\b/i], ['Reviews', /\bwhat (?:our |my )?\w+ (?:say|think)\b|^(?:our |client |customer )?(?:testimonials?|reviews?)\b|\b((?:clients|customers|patients|people|students) (?:have to )?(?:say|love|think)|real stories|clients.{0,2} words|love letters|kind words)\b/i], ['How it works', /\b(process|how (?:it|we) works?|way we work|our approach|workflow|step \d|steps)\b/i], ['Prices', /\b(pricing|prices|price list|costs?(?! effective)|packages|plans|fees)\b/i], ['Why choose us', /\b(why (?:choose|us|work|partner|hire)|what makes us|sets us apart)\b/i], ['About and team', /^about\b|\b((?<!join )our team|meet our \w+|meet the team|who we are|our story|(?:our|the|meet).{0,12}founders?)\b/i], ['Questions (FAQ)', /\b(faqs?|questions (?:we|you|people|often)|frequently asked|common questions)\b/i], ['Contact', /\b(contact|get in touch|enquir\w+|let.?s (?:talk|connect|work|create)|reach us|start a project)\b/i]];
export const PART_NAMES = ['First screen', ...PARTS.map(p => p[0])];
export function readPage({ html, url, seconds, size }) {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  const meta = n => doc.querySelector(`meta[name="${n}" i]`)?.getAttribute('content') || '';
  const p = { url, site: siteOf(url), seconds, size, title: clean(doc.title), desc: clean(meta('description')), viewport: meta('viewport'), noindex: /noindex/i.test(meta('robots')) };
  p.tech = TECH.filter(([, re]) => re.test(html)).map(t => t[0]).slice(0, 10);
  doc.querySelectorAll('script,style,noscript,template,svg,iframe[hidden]').forEach(e => e.remove());
  const words = e => clean(e?.textContent);
  p.heads = [...doc.querySelectorAll('h1,h2,h3,h4')].map(h => ({ l: +h.tagName[1], t: words(h) })).filter(h => h.t && h.t.length < 200);
  p.h1 = p.heads.filter(h => h.l === 1).map(h => h.t);
  const home = u => { try { const x = new URL(u, url); return siteOf(x.href) === p.site && x.pathname.replace(/\/+$/, '') === ''; } catch { return false; } };
  const topLinks = box => {
    const links = [...box.querySelectorAll('a')].filter(a => !(a.querySelector('img') && !words(a))).map(a => { let depth = 0; for (let e = a.parentElement; e && e !== box.parentElement; e = e.parentElement) if (e.tagName === 'UL') depth++; return { t: words(a).replace(/^(.{3,}?)\s?\1$/, '$1'), depth }; }).filter(l => l.t && l.t.length < 40 && !/^(instagram|facebook|youtube|linkedin|twitter|x|whatsapp|pinterest|skip to .*|menu|close|search|login|sign in)$/i.test(l.t) && !/^[+\d][\d\s()-]{6,}$/.test(l.t) && !l.t.includes('@'));
    const inLists = links.filter(l => l.depth), least = Math.min(...inLists.map(l => l.depth)), first = uniq(inLists.filter(l => l.depth === least).map(l => l.t));
    return first.length > 2 ? first : uniq(links.map(l => l.t));
  };
  const menus = s => [...doc.querySelectorAll(s)].filter(n => !n.closest('footer') && !/^(BODY|HTML|MAIN|LI|A)$/.test(n.tagName)).map(topLinks).find(l => l.length > 1 && l.length < 21);
  p.menu = menus('nav, [role="navigation"]') || menus('header') || menus('[id*="menu" i], [class*="menu" i], [class*="navbar" i]') || [];
  const buttons = [...doc.querySelectorAll('a,button,input[type="submit"]')].map(b => clean(b.value && b.tagName === 'INPUT' ? b.getAttribute('value') : b.textContent)).filter(t => t && t.length < 46);
  p.actions = uniq(buttons.filter(t => MAIN.test(t) && !t.includes('@')));
  p.vague = buttons.filter(t => /^(read more|click here|learn more|more|here|know more|view more|explore)\W*$/i.test(t)).length;
  p.form = Math.max(0, ...[...doc.querySelectorAll('form')].map(f => f.querySelectorAll('input:not([type=hidden]):not([type=submit]):not([type=button]):not([type=search]):not([type=image]):not([type=reset]):not([type=checkbox]):not([type=radio]),textarea,select').length));
  const images = [...doc.images]; p.images = images.length; p.noAlt = images.filter(i => !i.hasAttribute('alt')).length;
  const has = s => !!doc.querySelector(s); p.contact = [has('a[href^="tel:"]') && 'phone', has('a[href^="mailto:"]') && 'email', has('a[href*="wa.me"],a[href*="api.whatsapp"]') && 'WhatsApp'].filter(Boolean);
  p.long = [...doc.querySelectorAll('p')].filter(e => words(e).split(' ').length > 80).length;
  p.logoHome = [...doc.querySelectorAll('header a,nav a,a')].slice(0, 12).some(a => home(a.getAttribute('href') || 'x:'));
  const body = doc.body?.cloneNode(true); body?.querySelectorAll('*').forEach(e => e.append(' ')); p.words = clean(body?.textContent).split(' ').filter(Boolean).length;
  const labels = [...doc.querySelectorAll('p,span,div,strong,b,h5,h6')].filter(e => !e.children.length && !e.closest('nav,header,footer,a,button,[class*="menu" i]')).map(words).filter(t => t && t.length < 45 && t.split(' ').length < 7);
  const title = (t, n) => t.split(' ').length <= 11 && (n === 'Questions (FAQ)' || !/\?$/.test(t) || t.split(' ').length < 6);
  const fields = [...doc.querySelectorAll('input:not([type=hidden]):not([type=submit]):not([type=button]):not([type=image]):not([type=reset]),textarea,select')];
  p.fields = fields.length; p.noLabel = fields.filter(f => !(f.id && doc.querySelector(`label[for="${CSS.escape(f.id)}"]`)) && !f.closest('label') && !f.getAttribute('aria-label') && !f.getAttribute('aria-labelledby') && !f.title).length;
  const hint = f => `${f.name} ${f.id} ${f.placeholder || ''}`; p.badKeys = fields.filter(f => f.tagName === 'INPUT' && ((/phone|mobile|whatsapp/i.test(hint(f)) && !['tel', 'number'].includes(f.type) && f.inputMode !== 'tel') || (/e-?mail/i.test(hint(f)) && f.type !== 'email'))).length;
  p.lang = doc.documentElement.getAttribute('lang') || ''; p.lazy = images.filter(i => i.getAttribute('loading') === 'lazy' || i.hasAttribute('data-src') || i.hasAttribute('data-lazy-src')).length; p.autoplay = doc.querySelectorAll('video[autoplay]').length;
  p.clicks = clickPoints(p, doc);
  p.parts = Object.fromEntries(PARTS.map(([n, re]) => [n, p.heads.find(h => title(h.t, n) && re.test(h.t))?.t || labels.find(t => title(t, n) && re.test(t)) || ''])); p.parts['First screen'] = p.h1[0] || p.heads[0]?.t || '';
  return p;
}
export function topicPhrases(p) {
  const brand = p.site.split('.')[0].replace(/\W/g, ''), out = [];
  for (const s of [p.title, ...p.h1, p.desc, ...p.heads.filter(h => h.l === 2).slice(0, 6).map(h => h.t)]) for (const bit of (s || '').split(/\s*[|–—:.,!?•&]\s*|\s+-\s+|\s+(?:and|with|that|for|by|from)\s+/i)) {
    const x = clean(bit.toLowerCase().replace(/#\s*1\b|\b(the|best|leading|top|your|our|we are|an?|welcome to|home|trusted|award.winning|premier|professional)\b/g, ' ').replace(/[^\p{L}\p{N} -]/gu, ' ')), n = x.split(' ').length;
    if (n < 2 || n > 6 || x.replace(/\W/g, '') === brand) continue;
    const place = x.match(/^(.+?) in \p{L}+/u); if (place && place[1].includes(' ')) out.push(place[1]); out.push(x);
  }
  return uniq(out).slice(0, 12);
}
export const bestTopic = (phrases, answers) => phrases.map((p, i) => ({ p, v: (answers[i] || []).length + (intent(p) === 'Buy' && (answers[i] || []).length ? 5 : 0) - i * .3, n: (answers[i] || []).length })).filter(x => x.n).sort((a, b) => b.v - a.v)[0]?.p;

/* ---------- checks: a count or a time, never an opinion ---------- */
export function checks(p) {
  const out = [], add = (name, rule, level, saw, fix, ask, likely, find) => out.push({ name, rule, level, saw, fix, ask, likely, find });
  let n = p.menu.length;
  add('Menu choices', n && n < 3 ? 'Recognition, not recall (Nielsen)' : "Hick's law", !n ? -1 : n > 9 ? 3 : n > 7 || n < 3 ? 2 : 0, n ? `${n} items: ${p.menu.slice(0, 10).join(', ')}${n > 10 ? ' and more' : ''}` : 'No menu could be read in the page code.', n && n < 3 ? 'Add 3 to 5 links people look for, such as Services, Work, Prices and About.' : 'Keep 5 to 7 items. Group the rest or move them to the footer.', n && n < 3 ? `Your menu has only ${n} items. How does a visitor find your services or past work?` : `Your menu has ${n} items. Which two do customers really need first, and why are the others there?`, n && n < 3 ? 'One-page websites often start with a small menu and it never grows.' : 'Menus often grow because every service wants its own place.', n && n < 3 ? 'Ask 5 people to find your past work and count how long it takes.' : 'Look in your analytics at which menu links people click. Remove the ones almost nobody uses.');
  const h = p.h1; add('Main headline', 'Match with the real world (Nielsen)', h.length === 1 ? 0 : h.length ? 1 : 3, h.length === 1 ? `One main headline: "${h[0]}"` : h.length ? `${h.length} main headlines, so no single message leads.` : 'The page code has no main headline (H1).', 'Use one headline that says what you do, for whom and where.', h.length ? `Your headline says "${h[0]}". Would a stranger know what you sell in 5 seconds? How do you know?` : 'There is no main headline. What should a stranger understand first?', 'Page builders often style big text without marking it as the headline.', 'Show the page to someone for 5 seconds, hide it, and ask what the company does.');
  const a = p.actions; add('One clear action', 'Von Restorff effect', !a.length ? 3 : a.length > 4 ? 2 : 0, a.length ? `${a.length} different action label${a.length > 1 ? 's' : ''}: ${a.slice(0, 6).join(', ')}` : 'No clear action such as Contact, Book or Get a quote was found.', 'Pick one main action and use the same words for it everywhere.', a.length > 1 ? `You use ${a.length} different action labels. Which one do you want most, and why are the others there?` : a.length ? `Your main action is "${a[0]}". Why this one, and not a call or a price request?` : 'What is the one thing a visitor should do here?', 'Buttons are often added one at a time, without choosing a main one.', 'Ask 5 people what they would press first. If the answers differ, the main action is not clear.');
  n = p.form; add('Form length', "Tesler's law, error prevention", !n ? -1 : n > 6 ? 3 : n > 4 ? 2 : 0, n ? `The longest form asks for ${n} thing${n > 1 ? 's' : ''}.` : 'No form was found on this page.', 'Ask only for what you need to reply. Get the rest later.', `The form asks for ${n} things. Which ones do you need before the first reply?`, 'Sales teams often ask for everything at once to save a call.', 'Remove two fields for two weeks and compare how many enquiries arrive.');
  const proof = p.parts.Clients || p.parts.Reviews; add('Proof', 'Social proof', proof ? 0 : 2, proof ? `Found: "${proof}"` : 'No heading about clients or reviews was found.', 'Show 3 to 6 real clients, each with a result.', proof ? `You show "${proof}". Does it say what changed for the client, or only show a logo?` : 'Why should a new visitor believe you? What proof do they see?', 'Teams know their own good work, so they forget to show it.', 'Ask your last 3 clients what made them trust you. Put that on the page.');
  add('Price help', 'Fear of hidden cost', p.parts.Prices ? 0 : 1, p.parts.Prices ? `Found: "${p.parts.Prices}"` : 'No heading about price or packages was found.', 'Give a starting price, or say what changes the price.', p.parts.Prices ? 'You show prices. What should a visitor do right after reading them?' : 'Is the price hidden on purpose? What does a visitor think when they cannot find it?', 'Many companies hide prices because each project is different.', 'Count how many enquiries ask about price first. If most do, show a starting price.');
  n = p.contact.length; add('Easy to reach', "Fitts's law", n ? 0 : 2, n ? `Tap to contact: ${p.contact.join(', ')}` : 'No tap-to-call, email or WhatsApp link was found.', 'Add a tap-to-call or WhatsApp link near the top on phones.', 'How many taps does it take to reach you from a phone?', 'Contact details are often typed as plain text, so they cannot be tapped.', 'Open the site on your phone and try to call yourself. Count the taps.');
  const lock = /user-scalable\s*=\s*(no|0)|maximum-scale\s*=\s*1(\.0+)?\s*(,|$)/i.test(p.viewport); add('Works on phones', "Jakob's law", !p.viewport ? 3 : lock ? 2 : 0, !p.viewport ? 'The phone setting (viewport) is missing.' : lock ? 'The page stops people from zooming in.' : 'The phone setting is there and zoom is allowed.', 'Add the phone setting and allow zoom.', 'Did you design for the phone or the desktop first, and why?', 'Design files usually start with the desktop size.', 'Check in your analytics what share of visitors use a phone.');
  n = p.seconds; add('Speed of first answer', 'Doherty threshold', n > 3 ? 3 : n > 1.5 ? 2 : n > .8 ? 1 : 0, `The page code arrived in ${n.toFixed(1)} seconds and is ${Math.round(p.size / 1024)} KB. Images are not counted.`, 'Use page caching, better hosting and fewer plugins.', `The page took ${n.toFixed(1)} seconds to answer. What on it is worth the wait?`, 'Heavy themes, plugins and big videos are the usual cause.', 'Test the page on PageSpeed Insights and read the phone result.');
  if (p.words >= 120) { n = p.long; add('Easy to scan', "Miller's law", n > 3 ? 2 : n ? 1 : 0, `${n} paragraph${n === 1 ? ' is' : 's are'} longer than 80 words. The page has ${p.words.toLocaleString('en-IN')} words.`, 'Break long text into short parts with clear headings.', 'Which part of this text would nobody miss if you removed it?', 'Text is often written to sound complete, not to be scanned.', 'Ask someone to find your price or process in 10 seconds.'); }
  add('Answers to doubts', 'Help and documentation (Nielsen)', p.parts['Questions (FAQ)'] ? 0 : 1, p.parts['Questions (FAQ)'] ? `Found: "${p.parts['Questions (FAQ)']}"` : 'No questions and answers section was found.', 'Answer the 5 questions people ask before they buy.', 'Which 5 doubts do people have before they contact you? Where are they answered?', 'Teams answer these on calls and never write them down.', 'Read your last 20 enquiries and list the questions that repeat.');
  n = p.noAlt; add('Images explained', 'Accessibility (WCAG 1.1.1)', !p.images ? -1 : n > 5 ? 2 : n ? 1 : 0, p.images ? `${n} of ${p.images} images have no text description.` : 'No images were found in the page code.', 'Add a short description to each image that carries meaning.', `${n} of your images have no description. What would a blind visitor miss?`, 'Upload tools do not force you to fill in the description.', 'Turn images off in the browser and see if the page still makes sense.');
  n = p.vague; add('Clear link words', 'Recognition, not recall (Nielsen)', n > 5 ? 2 : n > 1 ? 1 : 0, `${n} link${n === 1 ? ' says' : 's say'} only "read more", "click here" or similar.`, 'Say where the link goes, such as "See our corporate films".', `${n} links say only "read more" or similar. What does each one promise?`, 'Website themes add "read more" by default.', 'Read only the links aloud. If you cannot tell where they go, rename them.');
  // a page that builds its text with scripts cannot be judged from its code: say so instead of guessing
  if (p.words < 120) for (const c of out) if (c.level > 0 && !['Works on phones', 'Speed of first answer'].includes(c.name)) { c.level = -1; c.saw = 'Could not check. This website builds its text with scripts.'; }
  return out;
}

/* ---------- judging an answer in the reasoning tool ---------- */
export function judge(answer) {
  const a = ' ' + answer.toLowerCase() + ' ';
  if (/\b(don'?t know|not sure|no idea|dont know)\b/.test(a)) return 'unknown';
  if (/\b(test(ed|s|ing)?|data|analytics|survey|interview(ed|s)?|users? (said|told|asked)|customers? (said|told|asked|ask)|measured|%|percent|results? (show|showed)|heatmap|recordings?|a\/b)\b/.test(a) || /\d+ (users|people|customers|clients|visitors|enquiries)/.test(a)) return 'proof';
  if (/\b(competitors?|others?|other (sites|companies)|everyone|trend|trending|standard|common|inspir\w+|copied|template|theme)\b/.test(a)) return 'copied';
  if (/\b(client|boss|manager|founder|ceo|team|owner) (want\w*|ask\w*|said|told|decid\w*|like\w*)\b/.test(a)) return 'asked';
  if (/\b(i (think|feel|like|believe|guess)|looks?|beautiful|nice|clean|modern|cool|premium|aesthetic)\b/.test(a)) return 'taste';
  return a.trim().split(/\s+/).length < 6 ? 'short' : 'reason';
}
export const REPLY = {
  proof: 'Strong. You have evidence, so this choice can stay. Write down where the proof came from.',
  copied: 'Weak. Other sites doing it does not prove that it works for your visitors. You cannot see their results.',
  asked: 'Weak for users. It explains who decided, but not whether it helps the visitor.',
  taste: 'This is taste, not proof. It may be right, but test it before you depend on it.',
  short: 'Too short to judge. Say who it helps and what they do because of it.',
  reason: 'This is a reason, but there is no evidence in it yet. Check it once with real people or numbers.',
};

/* ---------- analysis: compares the numbers and says what follows from them ---------- */
const middle = l => { const s = [...l].sort((a, b) => a - b); return s.length ? s[Math.floor(s.length / 2)] : null; };
const many = (n, one, more) => `${n} ${n === 1 ? one : more}`;
const cityIn = t => (t || '').match(CITY)?.[1].toLowerCase();
export function studyKeywords(topic, keys, top, page) {
  const own = page?.site, mine = page && cityIn([page.title, page.desc, ...page.h1].join(' '));
  const by = w => keys.filter(k => k.want === w), pct = n => Math.round(n / keys.length * 100), buy = by('Buy'), compare = by('Compare'), learn = by('Learn'), local = keys.filter(k => k.page === 'Page for this place'), price = keys.filter(k => k.page === 'Price page or price section');
  const shows = [`${pct(buy.length)}% of the ${keys.length} searches come from people looking for a company, ${pct(compare.length)}% are comparing and ${pct(learn.length)}% want to learn.`], missing = [], first = [];
  if (local.length) shows.push(`${many(local.length, 'search names', 'searches name')} a place or say "near me", so location matters${local.length * 4 > keys.length ? ' a lot' : ''}.`);
  if (top?.length) {
    const lists = top.filter(s => s.type === 'List or directory'), firms = top.filter(s => s.type === 'Company or publisher'), at = own && top.find(s => s.site === own);
    shows.push(`${lists.length} of the ${top.length} top results are lists or directories, and ${firms.length} are single companies or publishers.`);
    if (own) (at ? shows : missing).push(at ? `${own} is ranked ${at.rank} for "${topic}".` : `${own} is not in the top ${top.length} for "${topic}".`);
    if (lists.length * 2 >= top.length) first.push({ act: `Get listed on ${lists.slice(0, 3).map(s => s.site).join(', ')}.`, why: 'These lists hold most of the top places, and one new page rarely beats them.' });
    else if (firms.length) first.push({ act: `Study ${firms[0].site} before you write your page.`, why: 'It is the highest-ranked single website, so it shows what works for this search.' });
  }
  const city = mine ? local.find(k => k.k.includes(mine)) || { k: `${topic} in ${mine}` } : page ? local.find(k => /near me/.test(k.k)) : local.find(k => / in | near me/.test(k.k) && k.want === 'Buy') || local[0];
  if (city) first.push({ act: `Make one page for "${city.k}".`, why: `${mine ? 'Your website says you work there. ' : ''}A search with a place comes from someone close to hiring, and fewer pages compete for it.` });
  if (price.length) first.push({ act: 'Add a starting price or a price guide.', why: `${many(price.length, 'search is', 'searches are')} about price, such as "${price[0].k}".` });
  if (!keys.some(k => k.n != null)) missing.push('No search numbers are saved yet, so this order comes from what people want, not from how many search.');
  return { shows, missing, first: first.slice(0, 3) };
}
const CARE = { new: ['Main headline', 'Proof', 'One clear action'], compare: ['Price help', 'Proof', 'Answers to doubts'], back: ['Speed of first answer', 'Menu choices', 'Easy to reach'] };
export function studyPages(page, sites, list, parts, who = 'new') {
  const shows = [], missing = [], first = [], common = parts.filter(p => p.name !== 'First screen' && sites.length && p.with.length * 2 >= sites.length).sort((a, b) => b.with.length - a.with.length);
  if (sites.length) shows.push(`Similar websites most often have: ${common.slice(0, 5).map(p => `${p.name} (${p.with.length} of ${sites.length})`).join(', ') || 'different sections, with no clear pattern'}.`);
  const menu = middle(sites.map(s => s.menu.length).filter(Boolean)), form = middle(sites.map(s => s.form).filter(Boolean)), act = sites.filter(s => s.actions.length);
  if (menu) shows.push(`Their menus have about ${menu} items${page?.menu.length ? `. Yours has ${page.menu.length}` : ''}.`);
  if (form) shows.push(`Their forms ask for about ${form} things${page?.form ? `. Yours asks for ${page.form}` : ''}.`);
  if (act.length) shows.push(`Their main action is ${[...new Set(act.map(s => `"${s.actions[0]}"`))].slice(0, 3).join(', ')}.`);
  if (!page) { const rare = parts.filter(p => p.name !== 'First screen' && p.with.length && p.with.length * 2 < sites.length); if (rare.length) missing.push(`Few of them show: ${rare.map(p => p.name).join(', ')}. This is a chance to be different.`); (common.length ? common : [...rare].sort((a, b) => b.with.length - a.with.length)).slice(0, 3).forEach(p => first.push({ act: `Include ${p.name.toLowerCase()}.`, why: `${p.with.length} of ${sites.length} similar websites have it, ${common.length ? 'so visitors expect it' : 'so it is worth testing on your page'}.` })); return { shows, missing, first }; }
  const speed = middle(sites.map(s => s.seconds)); if (speed && page.seconds > speed * 1.4) missing.push(`Your page answered in ${page.seconds.toFixed(1)} seconds. Similar websites took about ${speed.toFixed(1)}.`);
  const gaps = common.filter(p => !page.parts[p.name]); if (gaps.length) missing.push(`Not found on your page: ${gaps.map(p => p.name).join(', ')}.`);
  const ranked = [...list.filter(c => c.level > 0).map(c => ({ act: c.fix, why: `${c.saw.replace(/([^.])$/, "$1.")} Rule: ${c.rule}.`, v: c.level * 10 + (CARE[who]?.includes(c.name) ? 6 : 0), tag: c.name })), ...gaps.map(p => ({ act: `Add a section for ${p.name.toLowerCase()}.`, why: `${p.with.length} of ${sites.length} similar websites have it.`, v: p.with.length / sites.length * 22, tag: { Clients: 'Proof', Reviews: 'Proof', Prices: 'Price help', 'Questions (FAQ)': 'Answers to doubts' }[p.name] || p.name }))].sort((a, b) => b.v - a.v);
  const used = new Set(); for (const r of ranked) if (!used.has(r.tag) && first.length < 3) { used.add(r.tag); first.push(r); }
  if (!missing.length) missing.push('No big gap was found against these websites.');
  return { shows, missing, first };
}
export function studyChecks(page, list) {
  const seen = list.filter(c => c.level >= 0), good = seen.filter(c => c.level === 0), bad = seen.filter(c => c.level > 1), blind = list.filter(c => c.level < 0);
  return { shows: [`${good.length} of ${seen.length} checks are good, and ${bad.length} need work.`, ...(good.length ? [`Working well: ${good.slice(0, 5).map(c => c.name.toLowerCase()).join(', ')}.`] : [])], missing: [...bad.map(c => c.saw), ...(blind.length ? [`Could not be checked: ${blind.map(c => c.name.toLowerCase()).join(', ')}.`] : []), ...(page.words < 120 ? ['This site builds its text with scripts, so little of it could be read.'] : [])], first: bad.sort((a, b) => b.level - a.level).slice(0, 2).map(c => ({ act: c.fix, why: c.rule })) };
}
/* ---------- templates: links that open each site with the topic already filled in ---------- */
export const niche = t => t.replace(/\b(company|companies|agency|agencies|services?|firms?|near me|in \p{L}+)\b/giu, ' ').replace(/\s+/g, ' ').trim() || t;
export function templates(topic) {
  const n = niche(topic), q = encodeURIComponent(n), site = encodeURIComponent(n + ' website design');
  return [['Pinterest', 'Ideas and moodboards', `https://www.pinterest.com/search/pins/?q=${site}`], ['Envato ThemeForest', 'Ready templates to buy', `https://themeforest.net/search/${q}`], ['Framer', 'Templates you can edit online', `https://www.framer.com/marketplace/search/?q=${q}`], ['21st.dev', 'Ready website parts with code', 'https://21st.dev/community/components/s/hero'], ['Three.js', '3D examples with code', 'https://threejs.org/examples/'], ['Awwwards', 'Award sites in your niche', `https://www.awwwards.com/websites/?text=${q}`], ['Awwwards 3D', 'Real websites made with Three.js', 'https://www.awwwards.com/websites/three-js/'], ['Behance', 'Full design projects', `https://www.behance.net/search/projects/${site}`], ['Dribbble', 'Single screens and styles', `https://dribbble.com/search/${encodeURIComponent((n + ' website').replace(/\s+/g, '-'))}`]].map(([name, use, url]) => ({ name, use, url }));
}
const BLOCK = { 'First screen': 'hero', Services: 'features', 'Past work': 'gallery', Clients: 'clients', Reviews: 'testimonials', 'How it works': 'steps', Prices: 'pricing-section', 'Why choose us': 'comparison', 'About and team': 'team', 'Questions (FAQ)': 'faq', Contact: 'contact' };
export function partLinks(topic, part) {
  const q = encodeURIComponent(`${niche(topic)} website ${part === 'First screen' ? 'hero' : part.toLowerCase()} section`), out = [{ name: 'Pinterest', url: `https://www.pinterest.com/search/pins/?q=${q}` }, { name: 'Dribbble', url: `https://dribbble.com/search/${q.replace(/%20/g, '-')}` }];
  if (BLOCK[part]) out.push({ name: '21st.dev', url: `https://21st.dev/community/components/s/${BLOCK[part]}` }); return out;
}

/* ---------- technology, clicks and traffic ---------- */
const TECH = [['WordPress', /wp-content|wp-includes/i], ['WooCommerce', /woocommerce/i], ['Elementor', /elementor/i], ['WPBakery', /js_composer|wpb_/i], ['Shopify', /cdn\.shopify\.com|Shopify\.theme/], ['Wix', /static\.parastorage\.com|X-Wix-|wixBiSession/i], ['Squarespace', /static1\.squarespace|squarespace\.com/i], ['Webflow', /data-wf-(?:page|site)|assets\.website-files|webflow\.js/i], ['Framer', /framerusercontent\.com|data-framer-/i], ['Next.js', /\/_next\/|__NEXT_DATA__/], ['Nuxt', /\/_nuxt\/|__NUXT__/], ['React', /react(?:-dom)?(?:\.production)?(?:\.min)?\.js|data-reactroot/i], ['Vue', /vue(?:\.runtime)?(?:\.global)?(?:\.prod)?(?:\.min)?\.js|data-v-app/i], ['Three.js', /three(?:\.module)?(?:\.min)?\.js|\/three@/i], ['GSAP', /gsap|TweenMax|ScrollTrigger/], ['Bootstrap', /bootstrap(?:\.bundle)?(?:\.min)?\.(?:css|js)/i], ['Tailwind CSS', /cdn\.tailwindcss|tailwind(?:\.min)?\.css/i], ['jQuery', /jquery[\w.-]*\.js/i], ['Google Tag Manager', /googletagmanager\.com\/gtm/i], ['Google Analytics', /gtag\/js|google-analytics\.com/i], ['Meta Pixel', /connect\.facebook\.net|fbq\(/i], ['Hotjar', /static\.hotjar\.com/i], ['Microsoft Clarity', /clarity\.ms/i], ['HubSpot', /js\.hs-scripts|hsforms/i], ['YouTube video', /youtube(?:-nocookie)?\.com\/embed/i], ['Vimeo video', /player\.vimeo\.com/i]];
function clickPoints(p, doc) {
  const out = [], add = (what, why) => { if (what && out.length < 4 && !out.some(o => o.what.toLowerCase() === what.toLowerCase())) out.push({ what, why }); };
  const spots = [...doc.querySelectorAll('a,button')].map(b => ({ t: clean(b.textContent), head: !!b.closest('header,nav') })).filter(x => MAIN.test(x.t) && x.t.length < 46 && !x.t.includes('@'));
  const times = t => spots.filter(s => s.t.toLowerCase() === t.toLowerCase()).length, lead = spots.find(s => !s.head) || spots[0];
  if (lead) add(lead.t, times(lead.t) > 1 ? `main button, shown ${times(lead.t)} times` : 'first action button');
  const item = p.menu.find(m => /work|portfolio|service|shop|product|class|pric|project|film/i.test(m)) || p.menu.find(m => !/^home$/i.test(m)); if (item) add(item, 'menu link people look for');
  if (doc.querySelector('video,iframe[src*="youtube"],iframe[src*="vimeo"],a[href*="youtu"]')) add('Video', 'moving pictures draw attention');
  if (p.contact.includes('WhatsApp')) add('WhatsApp', 'quick contact on phones'); else if (p.contact.includes('phone')) add('Phone number', 'quick contact on phones');
  if (p.form) add('Form', `${p.form} field${p.form > 1 ? 's' : ''}`); return out;
}
export function trafficGuess(rank) {
  if (rank === undefined) return { level: 'Checking…', why: '' };
  if (rank === null) return { level: 'Not known', why: 'The ranking did not answer' };
  if (rank === 0) return { level: 'Low', why: 'Not among the most popular 1 million or so websites' };
  const n = `World rank about ${rank.toLocaleString('en-IN')}`; return rank <= 50000 ? { level: 'Very high', why: n } : rank <= 250000 ? { level: 'High', why: n } : { level: 'Medium', why: n };
}

/* ---------- the review: intake, severity, evidence, prediction, verdict ---------- */
const MATTERS = { 'Menu choices': 'People leave when they cannot see where to go next.', 'Main headline': 'It is the first thing people read, and it decides if they stay.', 'One clear action': 'If nothing leads, people do nothing.', 'Form length': 'Each extra field gives people a reason to stop.', Proof: 'New visitors look for a reason to believe you.', 'Price help': 'People fear a hidden cost and go to a site that shows one.', 'Easy to reach': 'A ready customer is lost if contact takes effort.', 'Works on phones': 'Many people will only ever see the phone version.', 'Speed of first answer': 'People feel a wait after about one second.', 'Easy to scan': 'People scan first and read later.', 'Answers to doubts': 'A doubt with no answer stops the enquiry.', 'Images explained': 'Blind visitors and Google both read this text.', 'Clear link words': 'People choose links by their words.' };
const AREAS = { find: ['finding things', ['Menu choices', 'Clear link words']], understand: ['understanding what you do', ['Main headline', 'Easy to scan']], trust: ['trusting you', ['Proof', 'Answers to doubts']], price: ['knowing the price', ['Price help']], contact: ['contacting you', ['One clear action', 'Easy to reach', 'Form length']], speed: ['speed and phones', ['Speed of first answer', 'Works on phones']] };
export function review(page, list, guess, who = 'new') {
  const all = list.map(c => ({ ...c, matters: MATTERS[c.name] || '', ways: ways(page, c), applied: applied(page, c) })), care = CARE[who] || [], sort = (a, b) => b.level - a.level || care.includes(b.name) - care.includes(a.name);
  const critical = all.filter(c => c.level === 3).sort(sort), moderate = all.filter(c => c.level === 1 || c.level === 2).sort(sort), positive = all.filter(c => c.level === 0), blind = all.filter(c => c.level < 0), thin = page.words < 120;
  const big = moderate.filter(c => c.level === 2).length, ready = !critical.length && big < 3 && !thin, lead = critical[0] || moderate[0];
  const reason = thin ? 'This website builds its text with scripts, so too little could be read to call it ready.' : ready ? 'No critical problem was found, so your time with real users will not be spent on known issues.' : critical.length ? `${critical.length} critical problem${critical.length > 1 ? 's' : ''} would waste a test with real users. Start with: ${critical[0].name.toLowerCase()}.` : `${big} clear problems are still open. Start with: ${lead.name.toLowerCase()}.`;
  const area = AREAS[guess], hits = area ? all.filter(c => area[1].includes(c.name) && c.level >= 0) : [], worst = Math.max(-1, ...hits.map(c => c.level)), found = hits.filter(c => c.level === worst).map(c => c.name.toLowerCase()).join(' and ');
  const text = !area ? `You were not sure. The review points to ${lead ? lead.name.toLowerCase() : 'no clear problem'}.` : worst < 0 ? `Not clear. You expected trouble with ${area[0]}, but it could not be checked from the page code.` : worst >= 2 ? `Supported. You expected trouble with ${area[0]}, and ${found} needs work.` : worst === 1 ? `Partly supported. ${found[0].toUpperCase() + found.slice(1)} has a small issue, but it is not the biggest one.` : `Challenged. You expected trouble with ${area[0]}, but those checks are good${lead ? `. The bigger problem is ${lead.name.toLowerCase()}` : ''}.`;
  const summary = `${page.site}: ${ready ? 'ready to test with real users' : 'fix first, then test'}. ${critical.length} critical, ${moderate.length} moderate and ${positive.length} positive findings.${lead ? ` Top fix: ${lead.fix}` : ''} This is a rule-based review, not a test with real users.`;
  return { critical, moderate, positive, blind, ready, reason, guess: { text }, summary, testers: testers(page), tests: [...critical, ...moderate].slice(0, 3).map(c => c.find) };
}

/* ---------- phone testers: the page seen by five different people ---------- */
export function testers(p) {
  const lock = /user-scalable\s*=\s*(no|0)|maximum-scale\s*=\s*1(\.0+)?\s*(,|$)/i.test(p.viewport), heavy = p.images - p.lazy, T = (who, how, bad, saw, fix) => ({ who, how, bad, saw, fix });
  return [T('Meera, small old phone', 'Reads on a narrow screen', !p.viewport, p.viewport ? 'The page is set to fit phone screens.' : 'The page is not set to fit phone screens, so text will be tiny.', 'Add the phone setting (viewport).'),
    T('Mr Rao, needs large text', 'Zooms in to read', lock, lock ? 'Zoom is blocked, so he cannot make the text bigger.' : 'Zoom is allowed.', 'Remove the zoom limit.'),
    T('Arjun, slow mobile internet', 'Waits for the page to load', p.seconds > 1.5 || heavy > 25 || p.autoplay > 0, `${p.seconds.toFixed(1)} seconds for the page code, ${heavy} images load at once${p.autoplay ? `, and ${p.autoplay} video${p.autoplay > 1 ? 's play' : ' plays'} by itself` : ''}.`, 'Load images only when they are near the screen, and let people start videos.'),
    T('Sana, cannot see the screen', 'Listens with a screen reader', !p.lang || p.noAlt > 0 || !p.h1.length || p.noLabel > 0, [!p.lang && 'no page language', p.noAlt && `${p.noAlt} images with no description`, !p.h1.length && 'no main headline', p.noLabel && `${p.noLabel} of ${p.fields} form fields with no label`].filter(Boolean).join(', ').replace(/^./, c => c.toUpperCase()) || 'Language, headline, images and form labels are all there.', 'Add the missing descriptions, labels and headline.'),
    T('Dev, one hand on the bus', 'Wants to contact you fast', !p.contact.some(c => c !== 'email') || p.badKeys > 0, `${p.contact.length ? `Tap to contact: ${p.contact.join(', ')}` : 'Nothing to tap to call or message'}${p.badKeys ? `. ${p.badKeys} form field${p.badKeys > 1 ? 's open' : ' opens'} the wrong keyboard` : ''}.`, 'Add tap-to-call or WhatsApp, and use phone and email field types.')];
}

/* ---------- ways to fix each problem: the first one is the pick ---------- */
const WAYS = {
  'Menu choices': p => p.menu.length < 3 ? [['Add Services, Work, Prices and About to the menu', 'People see at once what you offer. It takes about a day if the content exists.'], ['Keep one page, and let the menu jump to its sections', 'Quick to do, but it gives Google fewer pages to rank.']] : [['Group the items under 5 or 6 clear names', 'Nothing is lost, and the first choice gets easier.'], ['Move rarely used items to the footer', 'Fast and easy to undo. Check your analytics before you choose what to move.'], ['Show only the main 4 and add one "More" item', 'The cleanest look, but hidden items get fewer visits.']],
  'Main headline': p => p.h1.length > 1 ? [['Keep one main headline and make the others smaller headings', 'One message leads. The look can stay the same.'], ['Give each headline its own page', 'Better for Google, but it needs more content.']] : [['Say what you do, for whom and where', 'Clear for people and for Google. Best when visitors do not know you.'], ['Lead with the result the client gets', 'More emotional, but add what you do in the line below.'], ['Keep your slogan, and put a clear line above it', 'Protects your style, but the clear line must be the real headline (H1).']],
  'One clear action': p => p.actions.length > 1 ? [['Choose one action and use the same words everywhere', 'People learn one button. It is the easiest thing to measure.'], ['Keep one main button and make the rest plain links', 'Keeps every choice, but only one stands out.']] : [['Add one button such as "Get a quote"', 'Best for people who are ready to talk about price.'], ['Add a WhatsApp button', 'Less effort on phones, but you must answer quickly.'], ['Add "See our work" first, then contact', 'Good when trust matters more than speed.']],
  'Form length': () => [['Ask for name, contact and one line about the need', 'Few people stop, and you can ask the rest in your reply.'], ['Split it into two short steps', 'Keeps your questions, but shows only a few at a time.'], ['Keep the long form and offer WhatsApp beside it', 'No change to your process, but the form still loses people.']],
  Proof: () => [['Show 3 to 6 clients, each with a result', 'The strongest proof, because it shows what changed.'], ['Show short reviews with a name and company', 'Quick to collect. Ask first, and never make one up.'], ['Show client logos only', 'Fast, but it says nothing about the result.']],
  'Price help': () => [['Give a starting price', 'Removes the biggest doubt, and fewer wrong enquiries arrive.'], ['Explain what changes the price', 'Good when every project differs. It still builds trust.'], ['Offer three packages', 'Easy to compare, but it needs fixed offers.']],
  'Easy to reach': () => [['Add WhatsApp and tap-to-call at the bottom on phones', 'Always near the thumb.'], ['Make the number at the top tappable', 'A small change, but it is far from the thumb.']],
  'Works on phones': p => p.viewport ? [['Remove the zoom limit', 'One line of code, and it helps everyone who needs larger text.'], ['Make the text larger and also remove the limit', 'Better reading for all, but the layout needs a check.']] : [['Add the phone setting (viewport) and check each section', 'The page cannot fit a phone without it.'], ['Move to a theme made for phones', 'More work, but it fixes the whole site at once.']],
  'Speed of first answer': () => [['Turn on page caching', 'The biggest gain for the least work.'], ['Remove plugins you do not need', 'Free, and it also lowers security risk. Test after each one.'], ['Move to faster hosting', 'Helps every page, but it costs money and takes planning.']],
  'Easy to scan': () => [['Split long text under clear headings', 'Keeps the words, and people find their part.'], ['Cut each long paragraph to its main point', 'Faster to read, but someone must choose what to drop.']],
  'Answers to doubts': () => [['Add 5 questions near the contact form', 'Doubts are answered right before people decide.'], ['Answer each doubt in its own section', 'Reads better, but it is harder to find.']],
  'Images explained': () => [['Describe the images that carry meaning', 'Helps blind visitors and Google. Mark decoration as empty.'], ['Start with the home page and top service pages', 'A smaller job that covers most visits.']],
  'Clear link words': () => [['Name what each link opens', 'People can choose without reading around it.'], ['Make the title the link and drop "read more"', 'Less clutter, and a larger area to tap.']],
};
const APPLIED = {
  'Menu choices': p => p.menu.length < 3 ? `Recognition, not recall: people should see their options. Your menu shows only ${p.menu.length}, so they must guess that your services exist.` : `Hick's law: each extra choice makes a decision slower. Your menu asks people to choose between ${p.menu.length} things before they start.`,
  'Main headline': p => `Match with the real world: use the words your visitor already has in mind. ${p.h1.length ? `Your page has ${p.h1.length} main headlines, so no single message comes first.` : 'Your page has no main headline, so the first message is left to chance.'}`,
  'One clear action': p => `Von Restorff effect: the one thing that looks different is noticed and remembered. ${p.actions.length ? `With ${p.actions.length} different actions, none of them is the different one.` : 'Your page has no action that stands out.'}`,
  'Form length': p => `Tesler's law: some effort always remains, so your team should carry it, not the visitor. Your form gives ${p.form} fields of that effort to the visitor.`,
  Proof: () => 'Social proof: people look at what others did before they decide. Your page has no section that shows it.',
  'Price help': () => 'Loss aversion: a possible hidden cost feels worse than a known price. Your page leaves that worry open.',
  'Easy to reach': () => "Fitts's law: near and large targets are quicker to hit. On your page there is nothing to tap, so contact takes several steps.",
  'Works on phones': p => `Jakob's law: people expect your page to act like the other pages on their phone. ${p.viewport ? 'Yours blocks zoom, and most do not.' : 'Yours is not set to fit the screen.'}`,
  'Speed of first answer': p => `Doherty threshold: people stay focused when the system answers in under about half a second. Your page took ${p.seconds.toFixed(1)} seconds before any image loaded.`,
  'Easy to scan': p => `Miller's law: people hold only a little at once. ${p.long} of your paragraphs are over 80 words.`,
  'Answers to doubts': () => 'Help and documentation: answers should be easy to find at the moment of doubt. Your page has no place for them.',
  'Images explained': p => `Accessibility: every picture with meaning needs words. ${p.noAlt} of your ${p.images} images have none.`,
  'Clear link words': p => `Recognition, not recall: a link should explain itself. ${p.vague} of yours say only "read more" or similar.`,
};
export const ways = (p, c) => (c.level > 0 && WAYS[c.name] ? WAYS[c.name](p) : []);
export const applied = (p, c) => (c.level > 0 && APPLIED[c.name] ? APPLIED[c.name](p) : '');
