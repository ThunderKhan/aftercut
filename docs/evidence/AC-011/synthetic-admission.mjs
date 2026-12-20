// Detached AC-011 fixture only. Never import this into Studio or a hosted route.
// The two limits are deliberately tiny fictional values for observable races.
import { DatabaseSync } from 'node:sqlite';

const fixtureId = /^fixture-(?:guest|attempt)-[a-z0-9-]{1,36}$/;
const fixtureEpochMs = Date.UTC(2026, 11, 20);
const dayMs = 86_400_000;
const maxAgeMs = 5 * 60_000;
const fixturePolicy = Object.freeze({ daily: 3, perGuestDaily: 2 });

export function openSyntheticAdmissionLedger(path) {
  const database = new DatabaseSync(path);
  try {
    // A short local SQLite lock wait serializes separate processes, not retries of inference.
    database.exec(`
      PRAGMA busy_timeout = 250;
      PRAGMA synchronous = FULL;
      CREATE TABLE IF NOT EXISTS fixture_clock (
        only_row INTEGER PRIMARY KEY CHECK (only_row = 1),
        newest_day INTEGER NOT NULL
      ) STRICT;
      CREATE TABLE IF NOT EXISTS fixture_reservations (
        attempt_id TEXT PRIMARY KEY,
        guest_id TEXT NOT NULL,
        utc_day INTEGER NOT NULL
      ) STRICT;
      CREATE INDEX IF NOT EXISTS fixture_reservations_by_day_guest
        ON fixture_reservations (utc_day, guest_id);
    `);
  } catch (error) {
    database.close();
    throw error;
  }

  const clock = database.prepare('SELECT newest_day AS day FROM fixture_clock WHERE only_row = 1');
  const observe = database.prepare(`INSERT INTO fixture_clock VALUES (1, ?)
    ON CONFLICT(only_row) DO UPDATE SET newest_day = excluded.newest_day`);
  const prior = database.prepare('SELECT 1 FROM fixture_reservations WHERE attempt_id = ?');
  const total = database.prepare('SELECT COUNT(*) AS used FROM fixture_reservations WHERE utc_day = ?');
  const guestTotal = database.prepare(`SELECT COUNT(*) AS used FROM fixture_reservations
    WHERE utc_day = ? AND guest_id = ?`);
  const spend = database.prepare('INSERT INTO fixture_reservations VALUES (?, ?, ?)');

  return {
    // The caller stands in for a trusted issuer that has already validated an exact, approved request.
    // Only strict fixture-namespace IDs and a synthetic time window are accepted; no request body is stored.
    reserve(grant, nowMs) {
      const { guestId, attemptId, issuedAtMs } = grant ?? {};
      if (typeof guestId !== 'string' || !guestId.startsWith('fixture-guest-') || !fixtureId.test(guestId)
        || typeof attemptId !== 'string' || !attemptId.startsWith('fixture-attempt-') || !fixtureId.test(attemptId)
        || !Number.isSafeInteger(nowMs) || nowMs < fixtureEpochMs || nowMs >= fixtureEpochMs + 2 * dayMs
        || !Number.isSafeInteger(issuedAtMs) || issuedAtMs < fixtureEpochMs
        || issuedAtMs > nowMs || nowMs - issuedAtMs >= maxAgeMs
        || Math.floor(issuedAtMs / dayMs) !== Math.floor(nowMs / dayMs)) return 'invalid';
      const utcDay = Math.floor(nowMs / dayMs);
      let open = false;
      try {
        database.exec('BEGIN IMMEDIATE');
        open = true;
        const lastDay = clock.get()?.day;
        let result;
        if (lastDay !== undefined && utcDay < lastDay) result = 'unavailable';
        else {
          if (lastDay !== utcDay) observe.run(utcDay);
          if (prior.get(attemptId)) result = 'used';
          else if (total.get(utcDay).used >= fixturePolicy.daily) result = 'budget-exhausted';
          else if (guestTotal.get(utcDay, guestId).used >= fixturePolicy.perGuestDaily) result = 'guest-exhausted';
          else {
            spend.run(attemptId, guestId, utcDay);
            result = 'admitted';
          }
        }
        database.exec('COMMIT');
        return result;
      } catch {
        if (open) try { database.exec('ROLLBACK'); } catch { /* uncertain write: do not authorize */ }
        return 'unavailable';
      }
    },
    close() { database.close(); },
  };
}
