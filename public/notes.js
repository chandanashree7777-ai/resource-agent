// Notes: read a photo in the browser, then find the weak points in what was written.
import { judge } from './analysis.js';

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
    else if (/\b(should|must|need to|have to|will add|we will|plan to|want to)\b/.test(l) && judge(line) !== 'proof') c = make('A decision with no reason', 'Ask why first', `You wrote ${q}`, `You wrote ${q}. Why this, and what happens if you do not do it?`, 'Plans are often written as tasks, so the reason gets lost.', 'Ask "why" three times and write down the last answer.', 'Add "because" and finish the sentence with something you saw.');
    if (c && !out.some(o => o.name === c.name && out.filter(x => x.name === c.name).length > 1)) out.push(c);
  }
  const gaps = [];
  if (!/\b(users?|visitors?|customers?|clients?|people|audience|students?|patients?|buyers?)\b/.test(low)) gaps.push(make('No user in the notes', 'Start from the user need', 'Your notes do not mention who this is for.', 'Your notes do not say who this is for. Who exactly is it, and what are they trying to do?', 'The team knows the audience, so nobody writes it down.', 'Describe the last real customer in two sentences and check the plan against them.', 'Put one line about the user at the top.'));
  if (!/\b(goal|measure|metric|kpi|success|conver\w+|increase|reduce|enquir\w+|sales|sign.?ups?|target|%)\b/.test(low)) gaps.push(make('No way to tell success', 'Make it testable', 'Your notes have no goal or number.', 'Your notes have no goal. How will you know in one month that this worked?', 'Goals feel obvious at the start, so they are left out.', 'Write today\'s number and the number you hope for.', 'Add one goal with a date.'));
  if (!/\b(tested?|interview\w*|survey|analytics|data|feedback|research|observed|said|told)\b/.test(low)) gaps.push(make('No evidence in the notes', 'Check the evidence', 'Your notes do not mention any test, data or customer words.', 'Your notes have no evidence yet. Which part are you least sure about, and how could you check it this week?', 'Notes are usually written before anyone checks.', 'Talk to 3 customers about the part you doubt most.', 'Mark each line as "seen" or "guess".'));
  return { questions: [...out.slice(0, 5), ...gaps].slice(0, 7), lines: lines.length, weak: out.length };
}
