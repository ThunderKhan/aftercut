import { expect, it, vi } from "vitest";
import { parsePublishedFreeManifest, publishedFreeCandidates } from "@/server/byok/published-free-manifest";
vi.mock("server-only", () => ({}));
const now = Date.parse("2026-12-18T10:00:00Z");
const groq = { provider: "groq", model: "synthetic/future", pricingSource: "https://console.groq.com/docs/models",
  quotaSource: "https://console.groq.com/docs/rate-limits" };
const google = { provider: "google", model: "gemini-future", pricingSource: "https://aistudio.google.com/docs/pricing",
  quotaSource: "https://aistudio.google.com/docs/rate-limits" };
const envelope = { schemaVersion: 1, tier: "published-free-text", reviewedAt: "2026-12-18T09:00:00Z",
  expiresAt: "2026-12-18T20:00:00Z", entries: [groq, google] };

it("intersects exact reviewed IDs for the provider with current metadata", () => {
  const manifest = parsePublishedFreeManifest(envelope, now);
  expect(publishedFreeCandidates(manifest, "groq", [groq.model, google.model, "unknown"])).toEqual([groq.model]);
  expect(publishedFreeCandidates(manifest, "google", [groq.model])).toEqual([]);
  expect(publishedFreeCandidates(null, "google", [google.model])).toBeNull();
});
it("fails closed on stale, future, excessive, duplicate, malformed or foreign evidence", () => {
  expect(parsePublishedFreeManifest(envelope, Date.parse(envelope.expiresAt))).toBeNull();
  expect(parsePublishedFreeManifest(envelope, Date.parse(envelope.reviewedAt) - 1)).toBeNull();
  expect(parsePublishedFreeManifest({ ...envelope, expiresAt: "2026-12-20T12:00:00Z" }, now)).toBeNull();
  expect(parsePublishedFreeManifest({ ...envelope, entries: [groq, groq] }, now)).toBeNull();
  expect(parsePublishedFreeManifest({ ...envelope, entries: [{ ...google, pricingSource: "https://aistudio.google.com/docs/pricing?alternate=true" }] }, now)).toBeNull();
  expect(parsePublishedFreeManifest({ ...envelope, schemaVersion: 2 }, now)).toBeNull();
});
