import {
  credentialListResponse, credentialRemoveResponse, credentialWriteResponse,
  type CredentialProvider,
} from "@/services/credentials/contract";

type StatusData = Extract<ReturnType<typeof credentialListResponse.parse>, { ok: true }>;

export type VaultStatus =
  | { kind: "loading" | "signed-out" | "restricted" | "unavailable" }
  | { kind: "ready"; data: StatusData };

export type MutationResult = "saved" | "removed" | "signed-out" | "restricted" | "stale" | "invalid" | "unconfirmed";

export type KeyChange =
  | { kind: "save"; expectedVersion: number | null; key: string }
  | { kind: "remove"; expectedVersion: number };

const endpoint = "/api/credentials";

function accessProblem(status: number) {
  if (status === 401) return "signed-out" as const;
  if (status === 403) return "restricted" as const;
  return null;
}

function transport(signal: AbortSignal): RequestInit {
  return {
    signal, mode: "same-origin", credentials: "same-origin", redirect: "error", cache: "no-store",
    // Send only our origin, never the page URL. Mutations require a matching Origin header.
    referrerPolicy: "strict-origin",
  };
}

export async function readKeyStatus(signal: AbortSignal): Promise<VaultStatus> {
  try {
    const response = await fetch(endpoint, transport(signal));
    const problem = accessProblem(response.status);
    if (problem) return { kind: problem };
    if (!response.ok) return { kind: "unavailable" };
    const parsed = credentialListResponse.safeParse(await response.json());
    return parsed.success && parsed.data.ok && (!parsed.data.configured || parsed.data.accountStamp)
      ? { kind: "ready", data: parsed.data }
      : { kind: "unavailable" };
  } catch {
    return { kind: "unavailable" };
  }
}

export async function changeKey(
  provider: CredentialProvider, change: KeyChange, accountStamp: string, signal: AbortSignal,
): Promise<MutationResult> {
  try {
    const response = await fetch(endpoint + "/" + provider, {
      ...transport(signal),
      method: change.kind === "save" ? "PUT" : "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        schemaVersion: 1, accountStamp, expectedVersion: change.expectedVersion,
        ...(change.kind === "save" ? { key: change.key } : {}),
      }),
    });
    const problem = accessProblem(response.status);
    if (problem) return problem;
    if (response.status === 409) return "stale";
    if (response.status === 400) return "invalid";
    if (!response.ok) return "unconfirmed";
    const body: unknown = await response.json();
    if (change.kind === "save") {
      const parsed = credentialWriteResponse.safeParse(body);
      return parsed.success && parsed.data.ok && parsed.data.credential.provider === provider ? "saved" : "unconfirmed";
    }
    const parsed = credentialRemoveResponse.safeParse(body);
    return parsed.success && parsed.data.ok ? "removed" : "unconfirmed";
  } catch {
    return "unconfirmed";
  }
}
