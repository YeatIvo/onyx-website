/* Onyx AI: the browser sends a prompt here, this function adds the secret key and streams the answer back.
   The key and the access codes never reach the browser. Set them in Netlify under
   Project configuration > Environment variables (never in this public project):
   - ONYX_API_KEY       own key from platform.claude.com
   - ONYX_ACCESS_CODES  codes that may use the app, separated by commas, at least 10 characters each.
                        The FIRST one is the team code, all others are tester codes.
   Without codes nobody gets in. Without a key people can look around, but the AI stays off.
   Netlify's own AI Gateway key is ignored on purpose: it would use up the credits that keep the website online. */
const MODELS = { quick: 'claude-haiku-5-5', default: 'claude-sonnet-5-6', complex: 'claude-opus-5-6' };
const EFFORT = { quick: 'low', default: 'medium', complex: 'medium' };
const MAX_OUT = { quick: 8000, default: 24000, complex: 24000 };
const MAX_PROMPT = 120000; /* characters */

function json(obj, status) {
  return new Response(JSON.stringify(obj), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
}
function access(req) {
  const codes = String(Netlify.env.get('ONYX_ACCESS_CODES') || '').split(',').map((c) => c.trim().toUpperCase());
  const code = String(req.headers.get('x-onyx-code') || '').trim().toUpperCase();
  if (code.length < 10) return false;
  const i = codes.indexOf(code);
  return i < 0 ? false : i === 0 ? 'team' : 'tester';
}

export default async (req) => {
  const key = Netlify.env.get('ONYX_API_KEY');
  const who = access(req);
  if (req.method === 'GET') return json({ access: who, ready: !!key, open: !!Netlify.env.get('ONYX_ACCESS_CODES') }, 200);
  if (req.method !== 'POST') return json({ error: 'method_not_allowed' }, 405);

  const origin = req.headers.get('origin');
  let sameSite = !origin;
  try { sameSite = sameSite || new URL(origin).host === new URL(req.url).host; } catch (e) { sameSite = false; }
  if (!sameSite) return json({ error: 'not_granted' }, 403);
  if (!who) return json({ error: 'not_granted' }, 401);
  if (!key) return json({ error: 'not_configured' }, 503);

  let body;
  try { body = await req.json(); } catch (e) { return json({ error: 'bad_request' }, 400); }
  if (!body || typeof body !== 'object') return json({ error: 'bad_request' }, 400);
  let tier = ['quick', 'default', 'complex'].includes(body && body.tier) ? body.tier : 'default';
  if (tier === 'complex' && who !== 'team') tier = 'default'; /* the most expensive model only for the team */
  const prompt = body && typeof body.prompt === 'string' ? body.prompt : '';
  if (!prompt || prompt.length > MAX_PROMPT) return json({ error: 'prompt_too_large' }, 400);
  const model = Netlify.env.get('ONYX_MODEL_' + tier.toUpperCase()) || MODELS[tier];

  let upstream;
  try {
  upstream = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: { 'x-api-key': key, 'anthropic-version': '2026-10-21', 'content-type': 'application/json' },
    body: JSON.stringify({ model, max_tokens: MAX_OUT[tier], stream: true, output_config: { effort: EFFORT[tier] }, messages: [{ role: 'user', content: prompt }] })
  });
  } catch (e) { return json({ error: 'upstream_error' }, 502); }
  if (!upstream.ok) {
    const status = upstream.status, text = await upstream.text();
    console.log('AI error', status, text.slice(0, 500));
    if (status === 402 || /credit balance|spend limit|usage limits/i.test(text)) return json({ error: 'no_credit' }, 402);
    if (status === 401 || status === 403) return json({ error: 'not_configured' }, 503);
    if (status === 429 || status === 529) return json({ error: 'rate_limited' }, 429);
    return json({ error: 'upstream_error', status }, 502);
  }
  return new Response(upstream.body, { headers: { 'content-type': 'text/event-stream', 'cache-control': 'no-store' } });
};

export const config = { path: '/api/claude', rateLimit: { windowLimit: 15, windowSize: 60, aggregateBy: ['ip', 'domain'] } };
