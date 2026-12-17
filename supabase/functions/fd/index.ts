// Supabase Edge Function "fd": henter kampdata fra football-data.org.
// Nøkkelen ligger som hemmelighet FOOTBALL_DATA_KEY under Edge Functions → Secrets.
// Ruter: /fd/matches/ÅÅÅÅ-MM-DD[/ÅÅÅÅ-MM-DD] · /fd/standings/PL · /fd/scorers/PL
// Svar mellomlagres i tabellen fd_cache, så vi holder oss under 10 kall i minuttet hos football-data.org.
const CORS = {
  'access-control-allow-origin': '*',
  'access-control-allow-headers': 'authorization, apikey, content-type, x-client-info',
  'access-control-allow-methods': 'GET, OPTIONS',
};
const json = (o: unknown, s: number) =>
  new Response(JSON.stringify(o), { status: s, headers: { ...CORS, 'content-type': 'application/json', 'cache-control': 'no-store' } });

const SB_URL = Deno.env.get('SUPABASE_URL')!;
const SB_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const db = (path: string, init: RequestInit = {}) =>
  fetch(`${SB_URL}/rest/v1/${path}`, { ...init, headers: { apikey: SB_KEY, authorization: `Bearer ${SB_KEY}`, 'content-type': 'application/json', ...(init.headers || {}) } });

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  const parts = new URL(req.url).pathname.replace(/^.*?\/fd\/?/, '').split('/').filter(Boolean);
  const [type, arg] = parts;
  let path: string | null = null, ttl = 120;
  const iso = /^\d{4}-\d{2}-\d{2}$/;
  if (type === 'matches' && iso.test(arg || '') && iso.test(parts[2] || '')) {
    const span = (+new Date(parts[2]) - +new Date(arg)) / 864e5;
    if (span < 0 || span > 9) return json({ error: 'ugyldig' }, 400);
    path = `matches?dateFrom=${arg}&dateTo=${parts[2]}`;
  } else if (type === 'matches' && iso.test(arg || '')) {
    const n = new Date(new Date(arg + 'T00:00:00Z').getTime() + 864e5);
    path = `matches?dateFrom=${arg}&dateTo=${n.toISOString().slice(0, 10)}`;
  } else if ((type === 'standings' || type === 'scorers') && /^[A-Z0-9]{2,4}$/.test(arg || '')) {
    path = `competitions/${arg}/${type}`; ttl = 900;
  }
  if (!path) return json({ error: 'ugyldig' }, 400);
  const key = parts.join('/');
  const out = (body: string, status: number, age: number) =>
    new Response(body, { status, headers: { ...CORS, 'content-type': 'application/json; charset=utf-8', 'cache-control': status === 200 ? `public, max-age=${Math.max(30, age)}` : 'no-store' } });

  // 1) Fersk kopi i mellomlageret?
  let cached: { body: string; fetched_at: string } | null = null;
  try {
    const r = await db(`fd_cache?key=eq.${encodeURIComponent(key)}&select=body,fetched_at`);
    if (r.ok) cached = (await r.json())[0] || null;
  } catch (_) { /* ignorer */ }
  const ageS = cached ? (Date.now() - Date.parse(cached.fetched_at)) / 1000 : Infinity;
  if (cached && ageS < ttl) return out(cached.body, 200, ttl - ageS);

  // 2) Hent nytt fra football-data.org
  const token = Deno.env.get('FOOTBALL_DATA_KEY');
  if (!token) return cached ? out(cached.body, 200, 30) : json({ error: 'nokkel_mangler' }, 503);
  try {
    const r = await fetch('https://api.football-data.org/v4/' + path, { headers: { 'X-Auth-Token': token } });
    const body = await r.text();
    if (r.ok) {
      await db('fd_cache', { method: 'POST', headers: { prefer: 'resolution=merge-duplicates' },
        body: JSON.stringify({ key, body, fetched_at: new Date().toISOString() }) }).catch(() => {});
      return out(body, 200, ttl);
    }
    // Ved feil (f.eks. for mange kall) brukes siste kjente svar hvis vi har det
    return cached ? out(cached.body, 200, 30) : out(body, r.status, 0);
  } catch (_) {
    return cached ? out(cached.body, 200, 30) : json({ error: 'nettverk' }, 502);
  }
});
