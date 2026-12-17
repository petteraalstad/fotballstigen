// Cloudflare Pages Function: henter kampdata fra football-data.org.
// Nøkkelen ligger som hemmelig variabel FOOTBALL_DATA_KEY i Cloudflare.
// Ruter: /api/fd/matches/ÅÅÅÅ-MM-DD[/ÅÅÅÅ-MM-DD] · /api/fd/standings/PL · /api/fd/scorers/PL
const json = (o, s) => new Response(JSON.stringify(o), { status: s, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });

export async function onRequestGet({ request, env, waitUntil }) {
  const url = new URL(request.url);
  const parts = url.pathname.replace(/^\/api\/fd\/?/, '').split('/');
  const [type, arg] = parts;
  let path = null, ttl = 120;
  const iso = /^\d{4}-\d{2}-\d{2}$/;
  if (type === 'matches' && iso.test(arg || '') && iso.test(parts[2] || '')) {
    const span = (new Date(parts[2]) - new Date(arg)) / 864e5;
    if (span < 0 || span > 9) return json({ error: 'ugyldig' }, 400);
    path = `matches?dateFrom=${arg}&dateTo=${parts[2]}`;
  } else if (type === 'matches' && iso.test(arg || '')) {
    const n = new Date(new Date(arg + 'T00:00:00Z').getTime() + 864e5);
    path = `matches?dateFrom=${arg}&dateTo=${n.toISOString().slice(0, 10)}`;
  } else if ((type === 'standings' || type === 'scorers') && /^[A-Z0-9]{2,4}$/.test(arg || '')) {
    path = `competitions/${arg}/${type}`; ttl = 900;
  }
  if (!path) return json({ error: 'ugyldig' }, 400);
  if (!env.FOOTBALL_DATA_KEY) return json({ error: 'nokkel_mangler' }, 503);

  // Mellomlagring så vi holder oss under 10 kall i minuttet hos football-data.org
  const cache = caches.default;
  const cacheKey = new Request(url.origin + '/api/fd/' + parts.join('/'));
  const hit = await cache.match(cacheKey);
  if (hit) return hit;
  try {
    const r = await fetch('https://api.football-data.org/v4/' + path, { headers: { 'X-Auth-Token': env.FOOTBALL_DATA_KEY } });
    const body = await r.text();
    const res = new Response(body, { status: r.status, headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': r.ok ? `public, max-age=${ttl}` : 'no-store'
    }});
    if (r.ok) waitUntil(cache.put(cacheKey, res.clone()));
    return res;
  } catch (e) { return json({ error: 'nettverk' }, 502); }
}
