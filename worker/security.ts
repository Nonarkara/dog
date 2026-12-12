/**
 * Headers every Worker response carries. Lives outside the entrypoint:
 * Cloudflare Workers only allows handler-shaped exports from the entry
 * module, so constants exported from worker/index.ts fail at startup
 * ("Incorrect type for map entry … not of type 'function or
 * ExportedHandler'") — caught by independent review, 13 Dec 2026.
 *
 * CSP enforced 13 Dec 2026 after a report-only phase on the live build
 * (Worker e7050295): zero violations across entry, play, coach, record,
 * photo, park (incl. WebSocket) and own-mode screens in the live probe.
 * `'unsafe-inline'`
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
export const CSP_POLICY = [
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

const isApiPath = (pathname: string) => pathname === '/api' || pathname.startsWith('/api/');
// Null-body statuses must not carry a stream into a reconstructed Response.
const NULL_BODY = new Set([204, 205, 304]);

export function secureResponse(response: Response, url: URL): Response {
  if (response.status === 101) return response;
  const headers = new Headers(response.headers);
  for (const [name, value] of Object.entries(SECURITY_HEADERS)) headers.set(name, value);
  if (isApiPath(url.pathname) && !headers.has('Cache-Control')) headers.set('Cache-Control', 'no-store');
  if (!isApiPath(url.pathname)) headers.set('Content-Security-Policy', CSP_POLICY);
  return new Response(NULL_BODY.has(response.status) ? null : response.body, {
    status: response.status, statusText: response.statusText, headers,
  });
}
