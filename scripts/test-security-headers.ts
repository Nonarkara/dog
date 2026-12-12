/** Security headers on every Worker response (design/hardening-probe-2026-12-13.md, Slice A).
 * npm run test:security. CSP enforced after live report-only observation (13 Dec 2026).
 */
import assert from 'node:assert/strict';
import worker from '../worker/index';
import { secureResponse, CSP_POLICY } from '../worker/security';

const db = { prepare: () => { throw new Error('DB must not be touched by these routes'); } };
const env = {
  DB: db,
  ASSETS: { async fetch(request: Request) {
    return new URL(request.url).pathname === '/some/route'
      ? new Response('nope', { status: 404 })
      : new Response('<html>dog</html>', { headers: { 'Content-Type': 'text/html' } });
  } },
  PARK_ROOM: { idFromName: () => ({}), get: () => ({ fetch: async () => new Response('room') }) },
} as never;

const checkHeaders = (res: Response) => {
  assert.equal(res.headers.get('strict-transport-security'), 'max-age=31536000; includeSubDomains');
  assert.equal(res.headers.get('x-content-type-options'), 'nosniff');
  assert.equal(res.headers.get('referrer-policy'), 'strict-origin-when-cross-origin');
  assert.equal(res.headers.get('x-frame-options'), 'SAMEORIGIN');
  assert.match(res.headers.get('permissions-policy') ?? '', /camera=\(self\)/);
  assert.match(res.headers.get('permissions-policy') ?? '', /microphone=\(\)/);
};

// Health: JSON, no-store, document CSP does not apply to APIs.
const health = await worker.fetch(new Request('https://dog.example/api/health'), env);
assert.equal(health.status, 200);
checkHeaders(health);
assert.equal(health.headers.get('cache-control'), 'no-store');
assert.equal(health.headers.get('content-security-policy'), null);
assert.deepEqual(await health.json(), { status: 'ok', service: 'dog-os', version: '1.0.0' });

// Push 405 (before any DB use): the handler's own json() lacks no-store; the wrapper adds it.
const push = await worker.fetch(new Request('https://dog.example/api/push'), env);
assert.equal(push.status, 405);
checkHeaders(push);
assert.equal(push.headers.get('cache-control'), 'no-store');

// Unknown API route: 404 with headers.
const unknown = await worker.fetch(new Request('https://dog.example/api/nope'), env);
assert.equal(unknown.status, 404);
checkHeaders(unknown);

// Document asset: enforcing CSP present, no forced API cache rule.
const doc = await worker.fetch(new Request('https://dog.example/'), env);
assert.equal(doc.status, 200);
checkHeaders(doc);
assert.equal(doc.headers.get('cache-control'), null);
const csp = doc.headers.get('content-security-policy') ?? '';
assert.match(csp, /default-src 'self'/);
assert.match(csp, /object-src 'none'/);
assert.match(csp, /frame-ancestors 'self'/);
assert.equal(csp, CSP_POLICY);
assert.equal(doc.headers.get('content-security-policy-report-only'), null, 'report-only phase is over: enforcing header only');

// SPA fallback: asset 404 then index, still wrapped.
const fallback = await worker.fetch(new Request('https://dog.example/some/route'), env);
assert.equal(fallback.status, 200);
checkHeaders(fallback);

// Exact /api path is an API path: no-store from the wrapper, no document CSP.
const bareApi = await worker.fetch(new Request('https://dog.example/api'), env);
assert.equal(bareApi.status, 404);
checkHeaders(bareApi);
assert.equal(bareApi.headers.get('cache-control'), 'no-store');
assert.equal(bareApi.headers.get('content-security-policy'), null);

// 101 upgrade responses pass through byte-identical (park socket).
const upgrade = { status: 101 } as Response;
assert.equal(secureResponse(upgrade, new URL('https://dog.example/api/park/room1')), upgrade);

// Null-body statuses reconstruct with a null body, never a carried stream.
const fake304 = {
  status: 304, statusText: 'Not Modified',
  headers: new Headers({ etag: '"x"' }),
  body: new ReadableStream({ start(c) { c.close(); } }),
} as unknown as Response;
const rebuilt304 = secureResponse(fake304, new URL('https://dog.example/assets/app.js'));
assert.equal(rebuilt304.status, 304);
assert.equal(rebuilt304.headers.get('etag'), '"x"');
assert.equal(rebuilt304.headers.get('x-content-type-options'), 'nosniff');
assert.equal(await rebuilt304.text(), '');

console.log('PASS security headers: HSTS/nosniff/referrer/frame/permissions on health, push, unknown API, /api exact, document and SPA fallback; API no-store; CSP enforced on documents only; 101 untouched; 304 null-body reconstruction');
