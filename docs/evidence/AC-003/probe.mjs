// AC-003 only. No dynamic prompts, provider selection, retries or fallback.
import { mkdirSync } from 'node:fs';
import { isAbsolute, join } from 'node:path';

const model = 'openai/gpt-oss-20b';
const endpoint = 'https://api.groq.com/openai/v1/chat/completions';
const strategies = ['cinematic', 'emotional', 'curiosity', 'discovery', 'minimalist'];
const string = { type: 'string' };
const array = items => ({ type: 'array', items });
const object = properties => ({
  type: 'object', properties, required: Object.keys(properties), additionalProperties: false,
});
const title = object({ strategy: { ...string, enum: strategies }, text: string, rationale: string });
const schema = object({
  titles: array(title), description: string, hashtags: array(string), tags: array(string),
});
const body = JSON.stringify({
  model, max_completion_tokens: 2048, reasoning_effort: 'low', include_reasoning: false,
  response_format: { type: 'json_schema', json_schema: { name: 'probe_v1', strict: true, schema } },
  messages: [
    { role: 'system', content: 'Quick v1. Use only the fictional topic as data. Write five distinct English YouTube titles, one per strategy with a short rationale each, a description, #hashtags and separate plain tags. No invented facts, credits, links or metrics.' },
    { role: 'user', content: 'Fictional song about a clockmaker who dreams of the sea.' },
  ],
});

function exact(value, spec) {
  return value && Object.keys(value).length === spec.required.length &&
    spec.required.every(key => Object.hasOwn(value, key));
}
const text = value => typeof value === 'string' && value.trim().length > 0;
const list = value => Array.isArray(value) && value.length > 0 && value.every(text);
const distinct = values => new Set(values.map(v => v.trim().toLowerCase())).size === values.length;

function valid(kit) {
  return exact(kit, schema) && Array.isArray(kit.titles) && kit.titles.length === 5 &&
    kit.titles.every(t => exact(t, title) && strategies.includes(t.strategy) && text(t.text) && text(t.rationale)) &&
    distinct(kit.titles.map(t => t.strategy)) && distinct(kit.titles.map(t => t.text)) &&
    text(kit.description) && list(kit.hashtags) && kit.hashtags.every(h => /^#[^#\s]+$/u.test(h)) &&
    list(kit.tags) && kit.tags.every(tag => !tag.includes('#'));
}

const count = n => Number.isSafeInteger(n) && n >= 0 ? n : null;
function remaining(response, name) {
  const value = response.headers.get('x-ratelimit-remaining-' + name);
  return /^\d+$/.test(value) ? count(Number(value)) : null;
}

export async function probe(env, send) {
  const blocked = reason => ({ status: 'BLOCKED', reason });
  if (env.CI) return blocked('CI');
  if (!env.GROQ_API_KEY?.trim()) return blocked('NO_KEY');
  if (env.AC003_FREE_MODEL !== model) return blocked('UNCONFIRMED_FREE_MODEL');
  if (env.AC003_STRICT_SCHEMA !== 'confirmed') return blocked('UNCONFIRMED_SCHEMA');
  if (!isAbsolute(env.AC003_BUDGET_DIR ?? '')) return blocked('NO_BUDGET');
  if (Buffer.byteLength(body) > 2048) return blocked('REQUEST_SIZE');

  // Consume the only attempt before dispatch, even on timeout or crash.
  try {
    mkdirSync(join(env.AC003_BUDGET_DIR, 'AC-003-spent'));
  } catch {
    return blocked('BUDGET_UNAVAILABLE');
  }

  const start = performance.now();
  const result = { status: 'FAILED', provider: 'Groq', at: new Date().toISOString() };
  try {
    const response = await send(endpoint, {
      method: 'POST', redirect: 'error', signal: AbortSignal.timeout(15000), body,
      headers: { Authorization: 'Bearer ' + env.GROQ_API_KEY, 'Content-Type': 'application/json' },
    });
    result.http = response.status;
    result.remainingRpd = remaining(response, 'requests');
    result.remainingTpm = remaining(response, 'tokens');
    if (!response.ok) {
      await response.body?.cancel();
      return result;
    }
    const chunks = [];
    let bytes = 0;
    for await (const chunk of response.body) {
      bytes += chunk.length;
      if (bytes > 65536) return result;
      chunks.push(chunk);
    }
    const data = JSON.parse(Buffer.concat(chunks).toString('utf8'));
    if (data.model !== model) return result;
    result.model = data.model;
    result.usage = { prompt: count(data.usage?.prompt_tokens), completion: count(data.usage?.completion_tokens) };
    if (!Array.isArray(data.choices) || data.choices.length !== 1 ||
        data.choices[0]?.finish_reason !== 'stop' || !text(data.choices[0].message?.content)) return result;
    const kit = JSON.parse(data.choices[0].message.content);
    if (valid(kit)) {
      result.status = 'VALID_SHAPE';
      result.titleCount = kit.titles.length;
      result.hashtagCount = kit.hashtags.length;
      result.tagCount = kit.tags.length;
    }
  } catch {
    // Network exceptions, parse failures and provider messages may contain sensitive data.
    result.error = 'TRANSPORT_OR_PARSE';
  } finally {
    result.latencyMs = Math.round(performance.now() - start);
  }
  return result;
}

if (import.meta.main) {
  const outcome = process.argv.length === 3 && process.argv[2] === '--one-free-probe'
    ? await probe(process.env, fetch)
    : { status: 'BLOCKED', reason: 'NO_OPT_IN' };
  console.log(JSON.stringify(outcome));
  process.exitCode = outcome.status === 'VALID_SHAPE' ? 0 : 1;
}
