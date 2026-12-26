// Keyword desk engine. It fetches public pages for the app; all analysis happens in the browser.
// No AI service is used. Set the ACCESS_CODE secret in Cloudflare so only you can use it.
const UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.6 Safari/605.1.15';
const DAY = { cf: { cacheTtl: 86400, cacheEverything: true } };
const REGIONS = { IN: 'in-en', US: 'us-en', GB: 'uk-en', AU: 'au-en', CA: 'ca-en', SG: 'sg-en', NZ: 'nz-en', IE: 'ie-en', ZA: 'za-en', PH: 'ph-en', MY: 'my-en', DE: 'de-de', FR: 'fr-fr', ES: 'es-es', IT: 'it-it', NL: 'nl-nl', BR: 'br-pt', MX: 'mx-es', JP: 'jp-jp' };

class Problem extends Error {}
const json = (data, status = 200) => new Response(JSON.stringify(data), {
  status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' },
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
  const reply = await get(`https://html.duckduckgo.com/html/?q=${encodeURIComponent(full)}&kl=${REGIONS[code] || 'wt-wt'}`, DAY);
  const html = await reply.text();
  if (reply.status !== 200 || !html.includes('result__a')) return { blocked: true, html: '' };
  return { html };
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
async function table(env, query, options = {}) {
  if (!env.SUPABASE_URL || !env.SUPABASE_SECRET_KEY) return null;
  const key = env.SUPABASE_SECRET_KEY;
  const headers = { apikey: key, 'content-type': 'application/json', ...options.headers };
  if (!key.startsWith('sb_')) headers.authorization = `Bearer ${key}`;
  const reply = await get(`${env.SUPABASE_URL.replace(/\/+$/, '')}/rest/v1/keywords${query}`, { ...options, headers });
  if (!reply.ok) { console.error('supabase', reply.status); throw new Problem('Your saved keywords could not be reached. Check the Supabase settings.'); }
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

const TOOLS = { suggest, ranked, page, youtube, saved, save, remove };

async function sameCode(given, real) {
  const hash = async v => new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(v)));
  const [a, b] = await Promise.all([hash(given), hash(real)]);
  return a.reduce((diff, byte, i) => diff | (byte ^ b[i]), 0) === 0;
}

export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url);
    if (!pathname.startsWith('/api/')) return env.ASSETS.fetch(request);
    const tool = Object.hasOwn(TOOLS, pathname.slice(5)) ? TOOLS[pathname.slice(5)] : null;
    if (request.method !== 'POST' || !tool) return json({ error: 'Not found.' }, 404);
    if (!env.ACCESS_CODE) return json({ error: 'Set the ACCESS_CODE secret in Cloudflare first.' }, 503);
    if (!(await sameCode(request.headers.get('x-access-code') || '', env.ACCESS_CODE))) return json({ error: 'That access code is not right.', code: 'access' }, 401);
    try {
      const body = (await request.text()).slice(0, 20000);
      return json(await tool(JSON.parse(body || '{}'), env));
    } catch (error) {
      if (error instanceof Problem) return json({ error: error.message }, 422);
      console.error(pathname, error?.message);
      return json({ error: 'Something went wrong while reading this. Try again.' }, 500);
    }
  },
};
