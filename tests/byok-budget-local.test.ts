import { mkdir, mkdtemp, readdir, rm, stat } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, afterEach, beforeAll, expect, test, vi } from "vitest";

// Never access the operator's actual home or qualify a provider account.
const fixture = vi.hoisted(() => ({ home: "" }));
vi.mock("server-only", () => ({}));
vi.mock("node:os", async importOriginal => ({
  ...(await importOriginal<typeof import("node:os")>()),
  homedir: () => fixture.home,
}));

const ownerA = "11111111-1111-4111-8111-111111111111";
const ownerB = "22222222-2222-4222-8222-222222222222";
const ownerC = "33333333-3333-4333-8333-333333333333";
const ownerD = "44444444-4444-4444-8444-444444444444";
const day = "2030-03-08";
const nextDay = "2030-03-09";
let quota: typeof import("@/server/byok/profile");
let quotaDirectory: string;

beforeAll(async () => {
  fixture.home = await mkdtemp(join(tmpdir(), "aftercut-quota-test-"));
  quotaDirectory = join(fixture.home, ".aftercut-byok");
  await mkdir(quotaDirectory, { mode: 0o700 });
  quota = await import("@/server/byok/profile");
});
afterEach(() => vi.restoreAllMocks());
afterAll(async () => {
  if (fixture.home) await rm(fixture.home, { recursive: true, force: true });
});

const owner = (ownerId: string, expiresAt: string) => ({ ownerId, expiresAt });
const time = (iso: string) => vi.spyOn(Date, "now").mockReturnValue(Date.parse(iso));

// These checks exercise exclusive reservation only. No provider route is called.
test.skipIf(process.platform === "win32")("a real local ledger gives one concurrent request the last unit and remembers it", async () => {
  time(`${day}T23:45:00.000Z`);
  const profile = owner(ownerA, `${day}T23:59:00.000Z`);
  expect(await quota.byokBudgetAvailable(profile)).toBe(true);
  const before = new Set(await readdir(quotaDirectory));
  const attempts = await Promise.all(Array.from({ length: 16 }, () => quota.reserveByokAttempt(profile)));
  expect(attempts.filter(Boolean)).toHaveLength(1);
  expect(await quota.byokBudgetAvailable(profile)).toBe(false);
  const markers = (await readdir(quotaDirectory)).filter(name => !before.has(name));
  expect(markers).toHaveLength(1);
  const [marker] = markers;
  if (!marker) throw new Error("Expected a persisted quota reservation");
  expect((await stat(join(quotaDirectory, marker))).mode & 0o077).toBe(0);
  vi.resetModules();
  const freshModule = await import("@/server/byok/profile");
  expect(await freshModule.byokBudgetAvailable(profile)).toBe(false);
  expect(await freshModule.reserveByokAttempt(profile)).toBe(false);
  expect(await freshModule.byokBudgetAvailable(owner(ownerB, profile.expiresAt))).toBe(true);
});

test.skipIf(process.platform === "win32")("a different UTC date requires fresh same-day authorization and gets its own unit", async () => {
  const clock = time(`${day}T23:59:00.000Z`);
  const before = owner(ownerC, `${day}T23:59:59.999Z`);
  expect(await quota.reserveByokAttempt(before)).toBe(true);
  clock.mockReturnValue(Date.parse(`${nextDay}T00:00:00.000Z`));
  expect(await quota.byokBudgetAvailable(before)).toBe(false);
  expect(await quota.reserveByokAttempt(before)).toBe(false);
  const after = owner(ownerC, `${nextDay}T00:15:00.000Z`);
  expect(await quota.byokBudgetAvailable(after)).toBe(true);
  expect(await quota.reserveByokAttempt(after)).toBe(true);
  expect(await quota.reserveByokAttempt(after)).toBe(false);
});

test("expired, cross-date, and overlong approvals reserve nothing", async () => {
  time(`${day}T23:45:00.000Z`);
  const invalid = [
    owner(ownerD, `${day}T23:45:00.000Z`),
    owner(ownerD, `${nextDay}T00:15:00.000Z`),
    owner(ownerD, "not-a-date"),
  ];
  for (const profile of invalid) {
    expect(await quota.byokBudgetAvailable(profile)).toBe(false);
    expect(await quota.reserveByokAttempt(profile)).toBe(false);
  }
  vi.restoreAllMocks();
  time(`${day}T10:00:00.000Z`);
  expect(await quota.reserveByokAttempt(owner(ownerD, `${day}T11:00:00.001Z`))).toBe(false);
});
