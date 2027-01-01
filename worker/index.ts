import {drainEmailDeletions} from './emailAuth';
import { validRoom } from '../src/domain/parkProtocol';
import { handleAccounts, type AccountEnv } from './accounts';
import { handlePush, sendDuePushes, type PushEnv } from './push';
import { handleCare, purgeOldVisits, type CareEnv } from './care';
import { secureResponse } from './security';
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

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    const reply = (response: Response) => secureResponse(response, url);

    if (url.pathname === "/version.json") {
      const asset = await env.ASSETS.fetch(request);
      const headers = new Headers(asset.headers);
      headers.set("Cache-Control", "no-store");
      headers.set("Content-Type", "application/json");
      return reply(new Response(asset.body, { status: asset.status, headers }));
    }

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
