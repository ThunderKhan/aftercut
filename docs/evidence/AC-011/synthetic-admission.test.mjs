import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtempDisposableSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { test } from 'node:test';
import { openSyntheticAdmissionLedger } from './synthetic-admission.mjs';

const dayOne = Date.UTC(2026, 11, 20, 16);
const dayTwo = dayOne + 86_400_000;
const moduleUrl = new URL('./synthetic-admission.mjs', import.meta.url).href;
const grant = (guest, attempt, issuedAtMs = dayOne) => ({
  guestId: 'fixture-guest-' + guest, attemptId: 'fixture-attempt-' + attempt, issuedAtMs,
});
function fresh(t) {
  const temp = mkdtempDisposableSync(join(tmpdir(), 'aftercut-ac011-fixture-'));
  t.after(() => temp.remove());
  return join(temp.path, 'proof.sqlite');
}
function use(path, work) {
  const gate = openSyntheticAdmissionLedger(path);
  try { return work(gate); } finally { gate.close(); }
}
async function race(path, grants, now) {
  const cmd = `
    import { openSyntheticAdmissionLedger } from ${JSON.stringify(moduleUrl)};
    const [path, value, now] = process.argv.slice(1);
    const gate = openSyntheticAdmissionLedger(path);
    process.stdin.once('data', () => {
      console.log(gate.reserve(JSON.parse(value), Number(now)));
      gate.close();
    });
    console.log('READY');
  `;
  const children = grants.map((value) => {
    const child = spawn(process.execPath, ['--input-type=module', '-e', cmd, path, JSON.stringify(value), String(now)], {
      stdio: ['pipe', 'pipe', 'pipe'], timeout: 4_000,
    });
    const ready = Promise.withResolvers();
    let output = '', detail = '';
    const result = new Promise((resolve, reject) => {
      child.stdout.on('data', (chunk) => {
        output += chunk;
        if (output.replaceAll('\r', '').includes('READY\n')) ready.resolve();
      });
      child.stderr.on('data', (chunk) => { detail += chunk; });
      child.on('error', (error) => { ready.reject(error); reject(error); });
      child.stdin.on('error', (error) => { ready.reject(error); reject(error); });
      child.on('close', (code, signal) => {
        const match = /^READY\n([^\s]+)\n$/.exec(output.replaceAll('\r', ''));
        if (code === 0 && match) resolve(match[1]);
        else {
          const error = new Error(`Broken fixture child: ${code ?? signal}, ${detail}`);
          ready.reject(error);
          reject(error);
        }
      });
    });
    return { child, ready: ready.promise, result };
  });
  const outcomes = Promise.all(children.map(({ result }) => result));
  // A child may fail before delivering READY. Do not leave a rejected result unobserved.
  outcomes.catch(() => {});
  try {
    await Promise.all(children.map(({ ready }) => ready));
    for (const { child } of children) child.stdin.end('start');
    return await outcomes;
  } finally {
    for (const { child } of children) child.stdin.destroy();
  }
}

test('only fresh exact fixture grants for this day are considered, and only opaque IDs reach storage', (t) => {
  const path = fresh(t);
  use(path, (gate) => {
    assert.equal(gate.reserve(null, dayOne), 'invalid');
    assert.equal(gate.reserve({ ...grant('abc', 'q1'), guestId: 'real-person' }, dayOne), 'invalid');
    assert.equal(gate.reserve({ ...grant('abc', 'q1'), attemptId: 'fixture-attempt-path/to' }, dayOne), 'invalid');
    assert.equal(gate.reserve(grant('abc', 'q1', dayOne - 300_000), dayOne), 'invalid');
    assert.equal(gate.reserve(grant('abc', 'q1', dayOne + 1), dayOne), 'invalid');
    assert.equal(gate.reserve(grant('abc', 'q1', Date.UTC(2026, 11, 21, 0, 0) - 1), Date.UTC(2026, 11, 21)), 'invalid');
    assert.equal(gate.reserve(grant('abc', 'q1'), Infinity), 'invalid');
    assert.equal(gate.reserve({ ...grant('abc', 'q1'), syntheticPrivateCanary: 'never persisted' }, dayOne), 'admitted');
  });
  const db = new DatabaseSync(path, { readOnly: true });
  try {
    const rows = db.prepare('SELECT * FROM fixture_reservations').all().map((row) => ({ ...row }));
    assert.deepEqual(rows, [{ attempt_id: 'fixture-attempt-q1', guest_id: 'fixture-guest-abc', utc_day: Math.floor(dayOne / 86_400_000) }]);
  } finally { db.close(); }
});

test('a grant remains spent after close, restart, uncertain dispatch, or a different guest presenting it', (t) => {
  const path = fresh(t);
  assert.equal(use(path, (gate) => gate.reserve(grant('a', 'one'), dayOne)), 'admitted');
  // The modeled caller stops before reporting a result: no completion or refund is required to keep the spend.
  use(path, (gate) => {
    assert.equal(gate.reserve(grant('b', 'one'), dayOne), 'used');
    assert.equal(gate.reserve(grant('a', 'one'), dayOne), 'used');
    assert.equal(gate.reserve(grant('a', 'two'), dayOne), 'admitted');
    assert.equal(gate.reserve(grant('a', 'three'), dayOne), 'guest-exhausted');
    assert.equal(gate.reserve(grant('b', 'four'), dayOne), 'admitted');
    assert.equal(gate.reserve(grant('c', 'five'), dayOne), 'budget-exhausted');
  });
});

test('separate processes cannot reuse an attempt, overspend the same guest or split the last shared slot', async (t) => {
  const path = fresh(t);
  use(path, () => {});
  const duplicate = await race(path, [grant('a', 'same'), grant('a', 'same')], dayOne);
  assert.deepEqual(duplicate.sort(), ['admitted', 'used']);
  const perGuest = await race(path, ['single-a', 'single-b'].map((id) => grant('a', id)), dayOne);
  assert.deepEqual(perGuest.sort(), ['admitted', 'guest-exhausted']);
  const aggregate = await race(path, ['b', 'c'].map((id) => grant(id, 'final-' + id)), dayOne);
  assert.deepEqual(aggregate.sort(), ['admitted', 'budget-exhausted']);
  const reopened = new DatabaseSync(path, { readOnly: true });
  try {
    const used = reopened.prepare('SELECT COUNT(*) AS used FROM fixture_reservations GROUP BY guest_id ORDER BY used DESC').all();
    assert.deepEqual(used.map((row) => row.used), [2, 1]);
  } finally { reopened.close(); }
});

test('new UTC day has independent limits, while past-day reentry and replay remain closed', (t) => {
  const path = fresh(t);
  use(path, (gate) => {
    assert.equal(gate.reserve(grant('a', 'used'), dayOne), 'admitted');
    assert.equal(gate.reserve(grant('a', 'used'), dayTwo), 'invalid');
    assert.equal(gate.reserve(grant('a', 'used', dayTwo), dayTwo), 'used');
    assert.equal(gate.reserve(grant('a', 'day-two', dayTwo), dayTwo), 'admitted');
    assert.equal(gate.reserve(grant('b', 'past-day'), dayOne), 'unavailable');
    assert.equal(gate.reserve(grant('a', 'day-two-second', dayTwo), dayTwo), 'admitted');
    assert.equal(gate.reserve(grant('a', 'day-two-third', dayTwo), dayTwo), 'guest-exhausted');
  });
});

test('an unavailable writer cannot authorize an attempt', (t) => {
  const path = fresh(t);
  use(path, (gate) => {
    const writer = new DatabaseSync(path);
    try {
      writer.exec('BEGIN IMMEDIATE');
      assert.equal(gate.reserve(grant('a', 'contended'), dayOne), 'unavailable');
    } finally {
      writer.exec('ROLLBACK');
      writer.close();
    }
    assert.equal(gate.reserve(grant('a', 'contended'), dayOne), 'admitted');
  });
});
