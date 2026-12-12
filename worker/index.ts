import {drainEmailDeletions} from './emailAuth';
import { validRoom } from '../src/domain/parkProtocol';
import { handleAccounts, type AccountEnv } from './accounts';
import { handlePush, sendDuePushes, type PushEnv } from './push';
import { handleCare, purgeOldVisits, type CareEnv } from './care';
export { ParkRoom } from './parkRoom';

interface DurableObjectNamespace {
  idFromName(name: string): unknown;
  get(id: unknown): { fetch: (request: Request) => Promise<Response> };
}

interface Env extends AccountEnv, Omit<PushEnv,'DB'>, CareEnv {
  ASSETS: {
    fetch: (request: Request) => Promise<Response>;
  };
  PARK_ROOM: DurableObjectNamespace;
}

/**
 * Headers every response carries. The API handlers set their own JSON
 * content type; this layer owns the transport/document policy so a new
 * route cannot forget it. 101 upgrade responses pass through untouched:
 * a reconstructed Response would break the live park socket.
 *
 * CSP ships report-only first (see design/hardening-probe-2026-12-13.md):
 * enforce once the live console shows no violations. `'unsafe-inline'`
 * for scripts exists because index.html carries the load-failure reveal;
 * Clerk's external JS (email sign-in, currently disabled) is allowed so
 * enabling it does not silently break, and must be re-audited then.
 */
export const SECURITY_HEADERS: Record<string, string> = {
  'Strict-Transport-Security': 'max-age=31536000; includeSubDomains',
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'X-Frame-Options': 'SAMEORIGIN',
  'Permissions-Policy': 'camera=(self), microphone=(), geolocation=(), payment=(), clipboard-write=(self)',
};
export const CSP_REPORT_ONLY = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline' https://*.clerk.accounts.dev",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "media-src 'self' blob: data:",
  "font-src 'self' data:",
  "connect-src 'self' wss: https://*.clerk.accounts.dev https://accounts.google.com https://oauth2.googleapis.com https://api.line.me https://access.line.me https://appleid.apple.com",
  "worker-src 'self' blob:",
  "manifest-src 'self'",
  "frame-src 'self' https://*.clerk.accounts.dev https://challenges.cloudflare.com",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'self'",
].join('; ');

export function secureResponse(response: Response, url: URL): Response {
  if (response.status === 101) return response;
  const headers = new Headers(response.headers);
  for (const [name, value] of Object.entries(SECURITY_HEADERS)) headers.set(name, value);
  if (url.pathname.startsWith('/api/') && !headers.has('Cache-Control')) headers.set('Cache-Control', 'no-store');
  if (!url.pathname.startsWith('/api/')) headers.set('Content-Security-Policy-Report-Only', CSP_REPORT_ONLY);
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    const reply = (response: Response) => secureResponse(response, url);

    if (url.pathname === "/api/health") {
      return reply(new Response(JSON.stringify({ status: "ok", service: "dog-os", version: "1.0.0" }), {
        headers: { "Content-Type": "application/json" },
      }));
    }

    // His calls, when the app is closed.
    const push = await handlePush(request, env as unknown as PushEnv, url);
    if (push) return reply(push);

    // Sign-in, cloud-saved dogs, export, delete.
    const account = await handleAccounts(request, env, url);
    if (account) return reply(account);

    // The care ledger: park visits, and the keeper's summary.
    const care = await handleCare(request, env as CareEnv, url);
    if (care) return reply(care);

    // A live park room: one Durable Object per invite link.
    const live = url.pathname.match(/^\/api\/park\/([^/]+)$/);
    if (live) {
      // Room codes are already URL-safe. Reject encoded input before routing.
      const room = live[1];
      if (!validRoom(room)) return reply(new Response('Unknown park', { status: 404 }));
      return reply(await env.PARK_ROOM.get(env.PARK_ROOM.idFromName(room)).fetch(request));
    }

    if (url.pathname === '/api' || url.pathname.startsWith('/api/')) {
      return reply(Response.json({ error: 'Unknown API route' }, {
        status: 404,
        headers: { 'Cache-Control': 'no-store' },
      }));
    }

    // Try serving asset directly
    const assetResponse = await env.ASSETS.fetch(request);
    if (assetResponse.status !== 404) {
      return reply(assetResponse);
    }

    // SPA fallback to index.html
    const indexRequest = new Request(new URL("/", request.url).toString(), request);
    return reply(await env.ASSETS.fetch(indexRequest));
  },

  async scheduled(_event: unknown, env: Env): Promise<void> {
    const outcomes = await Promise.allSettled([
      sendDuePushes(env as unknown as PushEnv),
      purgeOldVisits(env as CareEnv),
      drainEmailDeletions(env),
    ]);
    const failures = outcomes.flatMap(outcome => outcome.status === 'rejected' ? [outcome.reason] : []);
    if (failures.length) throw new AggregateError(failures, 'A scheduled task failed.');
  },
};
