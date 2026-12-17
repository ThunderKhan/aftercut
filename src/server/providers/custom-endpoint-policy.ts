import "server-only";
import { z } from "zod";

import {
  customProviderSelection, customUpstreamModelId, readOwnedCustomProvider,
} from "@/services/providers/custom-provider-catalog";

const hostLabel = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/u;
const localZones = new Set([
  "alt", "arpa", "corp", "example", "home", "internal", "intranet", "invalid",
  "lan", "local", "localdomain", "localhost", "onion", "test",
]);
const localHostLabels = new Set(["instance-data", "localhost", "metadata"]);
const fixedPath = /^\/[A-Za-z0-9_-][A-Za-z0-9_.~-]*(?:\/[A-Za-z0-9_-][A-Za-z0-9_.~-]*)*\/?$/u;

function canonicalHttpsEndpoint(text: string): boolean {
  const url = URL.parse(text);
  if (!url || url.href !== text || url.protocol !== "https:" || url.port ||
      url.username || url.password || url.search || url.hash ||
      !fixedPath.test(url.pathname) || text !== url.origin + url.pathname) return false;
  const host = url.hostname;
  const labels = host.split(".");
  const tld = labels.at(-1);
  return host.length <= 253 && labels.length >= 2 && !!tld && /^[a-z]{2,63}$/u.test(tld) &&
    !localZones.has(tld) && labels.every(label =>
      hostLabel.test(label) && !label.startsWith("xn--") && !localHostLabels.has(label));
}

// Conservative IPv4 unicast candidates, not evidence of a route to the public
// Internet. Reject IPv6 (including mapped IPv4) until it has its own reviewed egress policy.
function publicIpv4Candidate(address: string): boolean {
  if (address !== address.trim() || !/^(?:0|[1-9]\d{0,2})(?:\.(?:0|[1-9]\d{0,2})){3}$/u.test(address)) return false;
  const parts = address.split(".").map(Number);
  const [a, b, c, d] = parts;
  if (a === undefined || b === undefined || c === undefined || parts.some(part => part > 255)) return false;
  return !(a === 0 || a === 10 || a === 127 || a >= 224 ||
    (a === 100 && b >= 64 && b <= 127) ||
    (a === 168 && b === 63 && c === 129 && d === 16) || // Azure platform address
    (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && (b === 168 || (b === 0 && (c === 0 || c === 2)) ||
      (b === 31 && c === 196) || (b === 52 && c === 193) ||
      (b === 88 && c === 99) || (b === 175 && c === 48))) ||
    (a === 198 && (b === 18 || b === 19 || (b === 51 && c === 100))) ||
    (a === 203 && b === 0 && c === 113));
}

const pinnedAddresses = z.array(z.string().min(7).max(15).refine(publicIpv4Candidate)).min(1).max(16)
  .refine(addresses => new Set(addresses).size === addresses.length);
const addressEvidence = z.strictObject({ hostname: z.string().max(253), addresses: pinnedAddresses });
const endpoint = z.strictObject({
  id: z.uuid(),
  revision: z.uuid(),
  ownerId: z.uuid(),
  // Full canonical destination only; no path parameters or endpoint discovery.
  endpoint: z.string().max(512).refine(canonicalHttpsEndpoint),
  addresses: pinnedAddresses,
  models: z.array(customUpstreamModelId).min(1).max(64)
    .refine(models => new Set(models).size === models.length),
});
const operatorCatalog = z.array(endpoint).max(128)
  .refine(entries => new Set(entries.map(value => value.id)).size === entries.length);

export type CustomEndpointReview =
  | { status: "unavailable"; dispatchAllowed: false }
  | { status: "needs-operator-approval"; dispatchAllowed: false }
  | { status: "needs-egress-verification"; dispatchAllowed: false }
  | { status: "pinned-metadata-only"; dispatchAllowed: false };

// Pure policy review, never a request plan. Pass trusted host config and fresh
// DNS answers for the exact provisioned host from an isolated egress service.
// Do not expose the allowlist, destination, addresses or rejected input to UI/logs.
export function reviewCustomEndpoint(
  session: unknown, stored: unknown, selection: unknown,
  trustedOperatorCatalog: unknown, trustedAddressEvidence: unknown,
): CustomEndpointReview {
  const provider = readOwnedCustomProvider(session, stored);
  const choice = customProviderSelection.safeParse(selection);
  if (!provider || !choice.success || choice.data.providerId !== provider.id) {
    return { status: "unavailable", dispatchAllowed: false };
  }
  const option = provider.models.find(model => model.id === choice.data.modelId);
  if (!option) return { status: "unavailable", dispatchAllowed: false };

  const catalog = operatorCatalog.safeParse(trustedOperatorCatalog);
  const approved = catalog.success && catalog.data.find(entry =>
    entry.id === provider.endpointId && entry.revision === provider.endpointRevision &&
    entry.ownerId === provider.ownerId && entry.models.includes(option.upstreamId));
  if (!approved) return { status: "needs-operator-approval", dispatchAllowed: false };

  const resolved = addressEvidence.safeParse(trustedAddressEvidence);
  if (!resolved.success || resolved.data.hostname !== new URL(approved.endpoint).hostname ||
      !resolved.data.addresses.every(address => approved.addresses.includes(address))) {
    return { status: "needs-egress-verification", dispatchAllowed: false };
  }

  // A match is not authorization. No route, fetch, connector or credential use.
  return { status: "pinned-metadata-only", dispatchAllowed: false };
}
