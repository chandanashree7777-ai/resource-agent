// Keyword desk engine. It fetches public pages for the app; all analysis happens in the browser.
// No AI service is used. Only the owner can sign in, with the APP_USER and APP_PASSWORD secrets.
const UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.6 Safari/605.1.15';
const DAY = { cf: { cacheTtlByStatus: { '200-299': 86400, '300-599': 0 }, cacheEverything: true } };
const REGIONS = { IN: 'in-en', US: 'us-en', GB: 'uk-en', AU: 'au-en', CA: 'ca-en', SG: 'sg-en', NZ: 'nz-en', IE: 'ie-en', ZA: 'za-en', PH: 'ph-en', MY: 'my-en', DE: 'de-de', FR: 'fr-fr', ES: 'es-es', IT: 'it-it', NL: 'nl-nl', BR: 'br-pt', MX: 'mx-es', JP: 'jp-jp' };

class Problem extends Error {}
const json = (data, status = 200, more = {}) => new Response(JSON.stringify(data), {
  status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', ...more },
});
const text = (v, max) => String(v ?? '').trim().slice(0, max);
const country = v => (/^[A-Z]{2}$/.test(v) ? v : 'IN');

async function get(url, options = {}, wait = 15000) {
  try {
    return await fetch(url, { ...options, headers: { 'user-agent': UA, 'accept-language': 'en-IN,en;q=0.8', ...options.headers }, signal: AbortSignal.timeout(wait) });
  } catch (error) {
    throw new Problem(error?.name === 'TimeoutError' ? 'That site took too long to answer.' : 'That site did not answer.');
  }
}

export function publicUrl(value) {
  let url;
  try { url = new URL(/^https?:\/\//i.test(value) ? value : 'https://' + value); } catch { throw new Problem('That link does not look right. Try something like example.com.'); }
  const host = url.hostname.toLowerCase();
  const allowed = /^https?:$/.test(url.protocol) && !url.username && !url.password && (!url.port || url.port === '80' || url.port === '443')
    && /^(?:[a-z0-9-]+\.)+[a-z][a-z0-9-]+$/.test(host) && !/\.(?:local|localhost|internal|lan|home|corp|test|invalid|example)$/.test(host);
  if (!allowed) throw new Problem('That link does not look right. Try something like example.com.');
  return url;
}

async function suggest({ words, cc }) {
  const list = (Array.isArray(words) ? words : []).map(w => text(w, 90)).filter(Boolean).slice(0, 12);
  const place = cc === 'WW' ? '' : '&gl=' + country(cc).toLowerCase();
  const answers = await Promise.all(list.map(async word => {
    try {
      const reply = await get(`https://suggestqueries.google.com/complete/search?client=firefox&ie=utf-8&oe=utf-8&hl=en${place}&q=${encodeURIComponent(word)}`, DAY, 8000);
      const data = JSON.parse(await reply.text());
      return Array.isArray(data?.[1]) ? data[1].map(String) : [];
    } catch { return null; }
  }));
  if (list.length && answers.every(a => a === null)) throw new Problem('Google suggestions did not answer. Try again in a minute.');
  return { answers: answers.map(a => a || []) };
}

async function ranked({ word, cc, name }) {
  const query = text(word, 120);
  const code = cc === 'WW' ? 'WW' : country(cc);
  const full = code !== 'WW' && !REGIONS[code] ? `${query} ${text(name, 60)}` : query;
  const ask = `?q=${encodeURIComponent(full)}&kl=${REGIONS[code] || 'wt-wt'}`;
  for (const address of ['https://html.duckduckgo.com/html/', 'https://lite.duckduckgo.com/lite/']) { // the second one is the backup
    const reply = await get(address + ask, DAY, 3500).catch(() => null), html = reply?.status === 200 ? await reply.text() : '';
    if (/result__a|result-link/.test(html)) return { html };
  }
  return { blocked: true, html: '' };
}

async function page({ url, quick }) {
  const target = publicUrl(text(url, 600));
  const started = Date.now();
  const reply = await get(target.href, { redirect: 'follow' }, quick ? 6000 : 20000);
  const seconds = (Date.now() - started) / 1000;
  if (!reply.status) throw new Problem('That website could not be found. Check the spelling.');
  if (reply.status >= 400) throw new Problem(`The website answered with an error (${reply.status}), so there was nothing to check.`);
  const finalUrl = publicUrl(reply.url || target.href).href;
  if (!/html/i.test(reply.headers.get('content-type') || 'text/html')) throw new Problem('That link is a file, not a web page.');
  const html = await reply.text();
  if (!html.trim()) throw new Problem('The website opened but sent an empty page.');
  return { url: finalUrl, seconds, size: html.length, html: html.slice(0, 3000000) };
}

// Tranco is a free public popularity ranking. It allows about one question a second.
async function popular({ sites }) {
  const list = [...new Set((Array.isArray(sites) ? sites : []).map(s => { try { return publicUrl(text(s, 200)).hostname.replace(/^www\./, ''); } catch { return ''; } }).filter(Boolean))].slice(0, 1), ranks = {};
  for (const site of list) {
    try {
      const reply = await get(`https://tranco-list.eu/api/ranks/domain/${site}`, DAY, 5000);
      ranks[site] = reply.status === 200 ? JSON.parse(await reply.text()).ranks?.[0]?.rank ?? 0 : null;
    } catch { ranks[site] = null; }
  }
  return { ranks };
}

const label = track => track.name?.simpleText ?? (track.name?.runs || []).map(r => r.text).join('');

async function youtube({ url, lang }) {
  const value = text(url, 600);
  const id = (value.match(/(?:youtu\.be\/|[?&]v=|\/shorts\/|\/live\/|\/embed\/)([\w-]{11})(?![\w-])/) || value.match(/^([\w-]{11})$/) || [])[1];
  if (!id) throw new Problem('Paste a YouTube video link.');
  const watch = await (await get(`https://www.youtube.com/watch?v=${id}`)).text();
  const key = watch.match(/"INNERTUBE_API_KEY":"([\w-]+)"/)?.[1];
  if (!key) throw new Problem('YouTube did not answer in the usual way. Wait a few minutes and try again.');
  const reply = await get(`https://www.youtube.com/youtubei/v1/player?key=${key}`, {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ context: { client: { clientName: 'ANDROID', clientVersion: '20.10.38' } }, videoId: id }),
  });
  let data; try { data = JSON.parse(await reply.text()); } catch { throw new Problem('YouTube did not answer in the usual way. Wait a few minutes and try again.'); }
  if (data.playabilityStatus?.status !== 'OK') throw new Problem(`YouTube says: ${data.playabilityStatus?.reason || 'this video is not available'}`);
  const tracks = data.captions?.playerCaptionsTracklistRenderer?.captionTracks || [];
  if (!tracks.length) throw new Problem('This video has no captions, so there is no transcript to get.');
  const track = tracks.find(t => t.vssId === lang) || tracks.find(t => /^en/.test(t.languageCode) && t.kind !== 'asr') || tracks.find(t => t.kind === 'asr') || tracks[0];
  const address = new URL(track.baseUrl);
  if (!/(^|\.)youtube\.com$/.test(address.hostname)) throw new Problem('YouTube gave an unusual caption address, so it was not opened.');
  address.searchParams.delete('fmt');
  const xml = await (await get(address.href)).text();
  if (!xml.includes('<text')) throw new Problem('YouTube sent an empty transcript. Try again in a minute.');
  const about = data.videoDetails || {};
  return { id, title: about.title, channel: about.author, seconds: Number(about.lengthSeconds) || 0, xml, language: label(track), auto: track.kind === 'asr', now: track.vssId, tracks: tracks.map(t => ({ id: t.vssId, name: label(t) })) };
}

// Saved keywords live in Supabase. The secret key stays here and never reaches the browser.
async function table(env, query, options = {}, name = 'keywords') {
  if (!env.SUPABASE_URL || !env.SUPABASE_SECRET_KEY) return null;
  const key = env.SUPABASE_SECRET_KEY;
  const headers = { apikey: key, 'content-type': 'application/json', ...options.headers };
  if (!key.startsWith('sb_')) headers.authorization = `Bearer ${key}`;
  const reply = await get(`${env.SUPABASE_URL.replace(/\/+$/, '')}/rest/v1/${name}${query}`, { ...options, headers });
  if (!reply.ok) { console.error('supabase', reply.status); throw new Problem('Your saved data could not be reached. Check the Supabase settings.'); }
  return reply;
}
async function saved(_, env) {
  const reply = await table(env, '?select=keyword,country,searches,status&order=updated_at.desc&limit=1000');
  return reply ? { rows: JSON.parse(await reply.text()) } : { off: true, rows: [] };
}
const row = b => {
  const keyword = text(b.keyword, 100).toLowerCase(), code = text(b.country, 2);
  if (!keyword || !/^[A-Z]{2}$/.test(code)) throw new Problem('That keyword could not be saved.');
  return { keyword, country: code };
};
async function save(body, env) {
  const item = row(body), n = body.searches;
  if (n != null && !(Number.isInteger(n) && n >= 0 && n < 1e10)) throw new Problem('Type the number of searches using digits only.');
  const status = ['new', 'writing', 'live'].includes(body.status) ? body.status : 'new';
  const reply = await table(env, '?on_conflict=keyword,country', { method: 'POST', headers: { prefer: 'resolution=merge-duplicates,return=minimal' }, body: JSON.stringify({ ...item, searches: n ?? null, status, updated_at: new Date().toISOString() }) });
  return { ok: !!reply, off: !reply };
}
async function remove(body, env) {
  const item = row(body);
  const reply = await table(env, `?keyword=eq.${encodeURIComponent(item.keyword)}&country=eq.${item.country}`, { method: 'DELETE' });
  return { ok: !!reply, off: !reply };
}

// Documents
const docId = v => { if (!/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(v || '')) throw new Problem('That document could not be found.'); return v; };
async function docs(_, env) {
  const reply = await table(env, '?select=id,name,topic,updated_at&order=updated_at.desc&limit=500', {}, 'documents');
  return reply ? { rows: JSON.parse(await reply.text()) } : { off: true, rows: [] };
}
async function doc({ id }, env) {
  const reply = await table(env, `?id=eq.${docId(id)}&select=id,name,topic,body,updated_at`, {}, 'documents'), found = reply && JSON.parse(await reply.text())[0];
  if (!found) throw new Problem('That document could not be found.');
  return { row: found };
}
async function docsave(b, env) {
  const item = { id: docId(b.id), name: text(b.name, 120), topic: text(b.topic, 120), body: String(b.body ?? '').slice(0, 300000), updated_at: new Date().toISOString() };
  if (!item.name) throw new Problem('Give the document a name.');
  const reply = await table(env, '?on_conflict=id', { method: 'POST', headers: { prefer: 'resolution=merge-duplicates,return=minimal' }, body: JSON.stringify(item) }, 'documents');
  return { ok: !!reply, off: !reply };
}
async function docremove({ id }, env) {
  const reply = await table(env, `?id=eq.${docId(id)}`, { method: 'DELETE' }, 'documents');
  return { ok: !!reply, off: !reply };
}

// Past reports
const TOOL_NAMES = ['keywords', 'ux', 'reason', 'youtube'];
async function history(_, env) {
  const reply = await table(env, '?select=id,tool,query,country,created_at&order=created_at.desc&limit=60', {}, 'history');
  return reply ? { rows: JSON.parse(await reply.text()) } : { off: true, rows: [] };
}
async function report({ id }, env) {
  const reply = await table(env, `?id=eq.${docId(id)}&select=id,tool,query,country,html,created_at`, {}, 'history'), found = reply && JSON.parse(await reply.text())[0];
  if (!found) throw new Problem('That report could not be found.');
  return { row: found };
}
async function historysave(b, env) {
  if (!TOOL_NAMES.includes(b.tool)) throw new Problem('That report could not be saved.');
  const item = { id: docId(b.id), tool: b.tool, query: text(b.query, 400), country: b.country === 'WW' ? 'WW' : country(b.country), html: String(b.html ?? '').slice(0, 600000) };
  const reply = await table(env, '?on_conflict=id', { method: 'POST', headers: { prefer: 'resolution=merge-duplicates,return=minimal' }, body: JSON.stringify(item) }, 'history');
  return { ok: !!reply, off: !reply };
}
async function historyremove({ id }, env) {
  const reply = await table(env, id === 'all' ? '?id=not.is.null' : `?id=eq.${docId(id)}`, { method: 'DELETE' }, 'history');
  return { ok: !!reply, off: !reply };
}

const TOOLS = { suggest, ranked, page, popular, youtube, saved, save, remove, docs, doc, docsave, docremove, history, report, historysave, historyremove };

// ---------- sign in: one owner, no public access ----------
const bytes = v => new TextEncoder().encode(v), hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
async function same(a, b) {
  const [x, y] = await Promise.all([a, b].map(v => crypto.subtle.digest('SHA-256', bytes(v)).then(d => new Uint8Array(d))));
  return x.reduce((diff, byte, i) => diff | (byte ^ y[i]), 0) === 0;
}
async function sign(value, env) { // changing the username or password signs every device out
  const key = await crypto.subtle.importKey('raw', bytes(`keyword-desk|${env.APP_USER}|${env.APP_PASSWORD}`), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return hex(await crypto.subtle.sign('HMAC', key, bytes(value)));
}
const ready = env => env.APP_USER && (env.APP_PASSWORD || '').length >= 12;
const cookie = (value, age) => `__Host-desk=${value}; Path=/; Max-Age=${age}; HttpOnly; Secure; SameSite=Strict`;
async function signedIn(request, env) {
  const value = (request.headers.get('cookie') || '').match(/(?:^|;\s*)__Host-desk=(\d{10,16})\.([0-9a-f]{64})(?:;|$)/);
  return !!value && ready(env) && Number(value[1]) > Date.now() && same(value[2], await sign(value[1], env));
}
async function login(request, env) {
  if (!ready(env)) return json({ error: 'Add APP_USER and APP_PASSWORD (12 or more characters) as secrets in Cloudflare first.' }, 503);
  if (env.LOGIN_LIMIT && !(await env.LOGIN_LIMIT.limit({ key: request.headers.get('cf-connecting-ip') || 'unknown' })).success) return json({ error: 'Too many tries. Wait a minute, then try again.' }, 429);
  let body; try { body = JSON.parse((await request.text()).slice(0, 2000)); } catch { body = {}; }
  const [user, password] = await Promise.all([same(String(body.user ?? ''), env.APP_USER), same(String(body.password ?? ''), env.APP_PASSWORD)]);
  if (!user || !password) return json({ error: 'The username or password is not right.' }, 401);
  const until = String(Date.now() + 7 * 86400000);
  return json({ ok: true }, 200, { 'set-cookie': cookie(`${until}.${await sign(until, env)}`, 7 * 86400) });
}
const GUARD = {
  'content-security-policy': "default-src 'none'; script-src 'self' 'wasm-unsafe-eval' https://cdnjs.cloudflare.com https://cdn.jsdelivr.net; worker-src blob: https://cdnjs.cloudflare.com; connect-src 'self' data: https://cdnjs.cloudflare.com https://cdn.jsdelivr.net; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com data:; img-src 'self' data:; form-action 'self'; base-uri 'none'; frame-ancestors 'none'",
  'referrer-policy': 'no-referrer', 'x-content-type-options': 'nosniff', 'x-frame-options': 'DENY', 'strict-transport-security': 'max-age=31536000', 'x-robots-tag': 'noindex', 'cache-control': 'no-store',
};
const OPEN = ['/style.css', '/login.js'];
async function asset(request, env, inside) {
  const url = new URL(request.url); if (!inside && !OPEN.includes(url.pathname)) url.pathname = '/login';
  const found = await env.ASSETS.fetch(new Request(url, { headers: { accept: request.headers.get('accept') || '*/*' } })), reply = new Response(found.body, found);
  for (const [k, v] of Object.entries(GUARD)) reply.headers.set(k, v);
  return reply;
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url), name = url.pathname.slice(5);
    if (!url.pathname.startsWith('/api/')) return asset(request, env, await signedIn(request, env));
    const origin = request.headers.get('origin');
    if (request.method !== 'POST' || (origin && origin !== url.origin)) return json({ error: 'Not found.' }, 404);
    if (name === 'login') return login(request, env);
    if (name === 'logout') return json({ ok: true }, 200, { 'set-cookie': cookie('', 0) });
    if (!(await signedIn(request, env))) return json({ error: 'Please sign in again.', code: 'access' }, 401);
    const tool = Object.hasOwn(TOOLS, name) ? TOOLS[name] : null;
    if (!tool) return json({ error: 'Not found.' }, 404);
    try {
      const body = await request.text();
      if (body.length > 1500000) throw new Problem('That is too large to save.');
      return json(await tool(JSON.parse(body || '{}'), env));
    } catch (error) {
      if (error instanceof Problem) return json({ error: error.message }, 422);
      console.error(name, error?.name);
      return json({ error: 'Something went wrong while reading this. Try again.' }, 500);
    }
  },
};
