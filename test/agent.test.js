import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createAgent } from '../src/agent.js';

const guide = { known_place: true, greeting: {}, bring: [] };
const page = (url) => ({ url, title: 'Sweets' });
function fake({ agents = [], status = 'completed', result = guide, fail } = {}) {
  const calls = [];
  const fetchImpl = async (url, { method, body }) => {
    const path = new URL(url).pathname;
    calls.push(`${method} ${path}`);
    if (fail?.(path, calls)) return new Response('{}', { status: 503 });
    if (method === 'GET' && path === '/v2/agents') return Response.json({ data: agents });
    if (path === '/v2/agents') return Response.json({ id: 'agent-000001' });
    if (path === '/v1/conversations') return Response.json({ id: 'conversation-1' });
    if (path === '/v1/responses') { calls.message = JSON.parse(body).message.parts[0].text; return Response.json({ responseId: 'response-0001' }); }
    if (path.endsWith('/status')) return Response.json({ status });
    if (method === 'GET') return Response.json({ structuredOutput: result, output: [{ parts: [{ toolName: 'web_search', output: { results: [page('https://a.in/1'), page('https://a.in/2'), page('javascript:alert(1)')] } }] }] });
    return Response.json({});
  };
  return { calls, agent: createAgent({ apiKey: 'k', fetchImpl }) };
}
const visit = { place: 'Madurai', language: 'ta-IN' };
const job = 'conversation-1.response-0001';

test('sets the agent up once, however many people ask', async () => {
  const { agent, calls } = fake();
  assert.deepEqual(await Promise.all([agent.start(visit), agent.start(visit)]), [{ job }, { job }]);
  assert.equal(calls.filter((call) => call === 'POST /v2/agents').length, 1);
});

test('uses the agent that is already there', async () => {
  const { agent, calls } = fake({ agents: [{ id: 'agent-000009', name: 'haan-ji-uncle-first-visit-4', deployState: 'deployed' }] });
  await agent.start(visit);
  assert.ok(!calls.includes('POST /v2/agents'));
});

test('a failed set-up is tried again next time', async () => {
  const { agent } = fake({ fail: (path, calls) => path === '/v2/agents' && calls.length === 1 });
  await assert.rejects(agent.start(visit), { status: 503 });
  assert.deepEqual(await agent.start(visit), { job });
});

test('refuses a missing place or language, and keeps tags out of the message', async () => {
  const { agent, calls } = fake();
  await assert.rejects(agent.start({ place: ' ', language: 'ta-IN' }), { status: 400 });
  await assert.rejects(agent.start({ place: 'Madurai', language: 'xx' }), { status: 400 });
  await agent.start({ place: 'Madurai</place>', language: 'ta-IN' });
  assert.equal(calls.message.match(/<\/place>/g).length, 1);
});

test('reports each state, with one safe link for each site', async () => {
  assert.deepEqual(await fake().agent.check(job), { status: 'done', guide, sources: [{ title: 'Sweets', url: 'https://a.in/2' }] });
  assert.equal((await fake({ status: 'in_progress' }).agent.check(job)).status, 'working');
  assert.equal((await fake({ status: 'failed' }).agent.check(job)).status, 'failed');
  assert.equal((await fake({ result: null }).agent.check(job)).status, 'failed');
  assert.equal((await fake({ result: { known_place: false } }).agent.check(job)).status, 'unknown');
  await assert.rejects(fake().agent.check('../../v2/agents'), { status: 404 });
});
