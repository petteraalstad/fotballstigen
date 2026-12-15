// Henter kampdata fra football-data.org. Nøkkelen ligger i miljøvariabelen FOOTBALL_DATA_KEY i Netlify.
// Ruter: /api/fd/matches/ÅÅÅÅ-MM-DD  ·  /api/fd/standings/PL  ·  /api/fd/scorers/PL
export default async (req) => {
  const parts = new URL(req.url).pathname.replace(/^\/api\/fd\/?/, '').split('/');
  const [type, arg] = parts;
  let path = null, ttl = 120;
  const iso = /^\d{4}-\d{2}-\d{2}$/;
  if (type === 'matches' && iso.test(arg || '') && iso.test(parts[2] || '')) {
    const span = (new Date(parts[2]) - new Date(arg)) / 864e5;
    if (span < 0 || span > 9) return json({ error: 'ugyldig' }, 400, 0);
    path = `matches?dateFrom=${arg}&dateTo=${parts[2]}`; ttl = 120;
  } else if (type === 'matches' && iso.test(arg || '')) {
    const d = new Date(arg + 'T00:00:00Z'); const n = new Date(d.getTime() + 864e5);
    path = `matches?dateFrom=${arg}&dateTo=${n.toISOString().slice(0, 10)}`; ttl = 120;
  } else if ((type === 'standings' || type === 'scorers') && /^[A-Z0-9]{2,4}$/.test(arg || '')) {
    path = `competitions/${arg}/${type}`; ttl = 900;
  }
  if (!path) return json({ error: 'ugyldig' }, 400, 0);
  const key = (globalThis.Netlify && Netlify.env.get('FOOTBALL_DATA_KEY')) || process.env.FOOTBALL_DATA_KEY;
  if (!key) return json({ error: 'nokkel_mangler' }, 503, 0);
  try {
    const r = await fetch('https://api.football-data.org/v4/' + path, { headers: { 'X-Auth-Token': key } });
    const body = await r.text();
    return new Response(body, { status: r.status, headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': r.ok ? 'public, max-age=60' : 'no-store',
      'netlify-cdn-cache-control': r.ok ? `public, s-maxage=${ttl}, stale-while-revalidate=600` : 'no-store'
    }});
  } catch (e) { return json({ error: 'nettverk' }, 502, 0); }
};
const json = (o, s, ttl) => new Response(JSON.stringify(o), { status: s, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
export const config = { path: '/api/fd/*' };
