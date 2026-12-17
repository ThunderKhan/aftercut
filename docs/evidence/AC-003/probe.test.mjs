import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import { mkdtempDisposableSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { probe } from './probe.mjs';

// Synthetic transport only. Never inherit server credentials or send traffic.
const known = 'openai/gpt-oss-20b';
const fixtureCanary = 'test-only-canary';
function budget() {
  const dir = mkdtempDisposableSync(join(tmpdir(), 'ac003-test-'));
  after(() => dir.remove());
  return dir.path;
}

const env = {
  GROQ_API_KEY: fixtureCanary,
  AC003_FREE_MODEL: known,
  AC003_STRICT_SCHEMA: 'confirmed',
  AC003_BUDGET_DIR: budget(),
};
const kit = {
  titles: ['cinematic', 'emotional', 'curiosity', 'discovery', 'minimalist']
    .map((strategy, i) => ({ strategy, text: 'Title ' + i, rationale: fixtureCanary })),
  description: fixtureCanary, hashtags: ['#music'], tags: ['song'],
};
function response(data = kit, model = known) {
  return Response.json({
    model, choices: [{ finish_reason: 'stop', message: { content: JSON.stringify(data) } }],
    usage: { prompt_tokens: 123, completion_tokens: 234, extra: fixtureCanary },
  }, { headers: { 'x-ratelimit-remaining-requests': '99' } });
}

test('unconfirmed plan, wrong ID, unsupported schema, missing credential or budget cannot dispatch', async () => {
  let calls = 0;
  for (const override of [
    { AC003_FREE_MODEL: undefined }, { AC003_FREE_MODEL: 'another-model' },
    { AC003_STRICT_SCHEMA: 'unknown' }, { GROQ_API_KEY: '' },
    { AC003_BUDGET_DIR: undefined }, { CI: 'true' },
  ]) {
    const result = await probe({ ...env, ...override }, () => calls++);
    assert.equal(result.status, 'BLOCKED');
  }
  assert.equal(calls, 0);
});

test('one fixed request per budget, strict schema, redacted shape and actual counts', async () => {
  let calls = 0;
  const send = async (url, options) => {
    calls++;
    assert.equal(url, 'https://api.groq.com/openai/v1/chat/completions');
    assert.equal(options.method, 'POST');
    assert.equal(options.redirect, 'error');
    assert.ok(options.signal instanceof AbortSignal);
    const body = JSON.parse(options.body);
    assert.equal(body.model, known);
    assert.equal(Buffer.byteLength(options.body), 1115);
    assert.equal(body.max_completion_tokens, 2048);
    assert.equal(body.response_format.json_schema.strict, true);
    const shape = body.response_format.json_schema.schema;
    for (const spec of [shape, shape.properties.titles.items]) {
      assert.deepEqual(spec.required, Object.keys(spec.properties));
      assert.equal(spec.additionalProperties, false);
    }
    assert.equal(body.messages.length, 2);
    assert.ok(!options.body.includes(fixtureCanary));
    return response();
  };
  const [first, second] = await Promise.all([probe(env, send), probe(env, send)]);
  assert.equal(calls, 1);
  assert.equal(second.status, 'BLOCKED');
  assert.equal(first.status, 'VALID_SHAPE');
  assert.ok(!JSON.stringify(first).includes(fixtureCanary));
  assert.equal(first.model, known);
  assert.deepEqual(first.usage, { prompt: 123, completion: 234 });
  assert.equal(first.remainingRpd, 99);
  assert.equal(first.titleCount, 5);
});

test('reject malformed kits, mismatched provenance, oversized data, quota and transport errors without retries or leaks', async () => {
  const duplicate = [...kit.titles.slice(1), kit.titles[1]];
  for (const makeResponse of [
    () => response({ ...kit, titles: duplicate }),
    () => response({ ...kit, titles: kit.titles.slice(1) }),
    () => Response.json({ model: known, choices: [{ finish_reason: 'length', message: { content: JSON.stringify(kit) } }] }),
    () => response({ ...kit, tags: ['#music'] }),
    () => response({ ...kit, description: ' ' }),
    () => response({ ...kit, extra: fixtureCanary }),
    () => response(kit, fixtureCanary),
    () => new Response(fixtureCanary, { status: 429 }),
    () => new Response(fixtureCanary),
    () => new Response('x'.repeat(65537)),
    () => { throw new Error(fixtureCanary); },
  ]) {
    let calls = 0;
    const isolated = { ...env, AC003_BUDGET_DIR: budget() };
    const send = () => { calls++; return makeResponse(); };
    const result = await probe(isolated, send);
    assert.equal(result.status, 'FAILED');
    assert.ok(!JSON.stringify(result).includes(fixtureCanary));
    assert.equal((await probe(isolated, send)).status, 'BLOCKED');
    assert.equal(calls, 1);
  }
});
