// A live practice call with the Sharma ji agent on Sarvam Voice Agents.
// The browser gets a one-time link, so the key never leaves the server.
import { randomUUID } from 'node:crypto';
import { HttpError } from './http.js';

const RUNTIME = 'https://apps.sarvam.ai/api/app-runtime';

export function createCall({ apiKey, org, workspace, agent, fetchImpl = fetch, log = console.error }) {
  const ready = Boolean(apiKey && org && workspace && agent);
  return {
    ready,
    async link() {
      if (!ready) throw new HttpError(503, 'Calls are not set up here. Try the six questions instead.');
      const response = await fetchImpl(`${RUNTIME}/orgs/${org}/workspaces/${workspace}/apps/${agent}/url?interaction_type=call`, {
        headers: { 'X-API-Key': apiKey }, signal: AbortSignal.timeout(10_000),
      });
      const { url } = response.ok ? await response.json() : {};
      if (!url) {
        log(`Voice Agents returned ${response.status}`);
        throw new HttpError(response.status === 429 ? 429 : 502, 'Sharma ji is not picking up. Try again in a minute.');
      }
      const link = new URL(url);
      if (link.protocol !== 'wss:') throw new HttpError(502, 'Sharma ji is not picking up. Try again in a minute.');
      link.searchParams.set('user_identifier', randomUUID());
      link.searchParams.set('user_identifier_type', 'custom');
      link.searchParams.set('interaction_type', 'call');
      return link.href;
    },
  };
}
