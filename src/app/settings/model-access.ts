"use client";

import { useEffect, useRef, useState } from "react";

import type { ProviderPickerGroup } from "@/components/inference-identity/ProviderModelPicker";
import { byokStatus, type ReadyAccess } from "@/services/generation/byok-quick";
import { providerCatalog } from "@/services/generation/provider-catalog";

import { readKeyStatus, type VaultStatus } from "./key-status";

type Access = ReadyAccess | { state: "unchecked" | "checking" | "closed" | "sign-in" | "spent" };
const statusCopy: Record<Access["state"], string> = {
  unchecked: "Check your account to see which models you can use.",
  checking: "Checking account access…",
  closed: "Live generation isn’t configured here. You can still write copy in a browser draft.",
  "sign-in": "Sign in to the authorized account and complete verification before connecting a key.",
  ready: "Only verified routes can run. One attempt per UTC day, including failed requests.",
  spent: "The local allowance has been used, has expired, or is unavailable. You can keep editing.",
};

function pickerGroups(access: Access, vault: VaultStatus | null, catalogCandidates: Readonly<Record<string, readonly string[]>>): ProviderPickerGroup[] {
  const storage = vault?.kind === "ready" && vault.data.configured ? vault.data : null;
  return providerCatalog.filter(row => row.billing === "review-required" || row.billing === "advertised-free-variant").map(row => {
    const models = access.state === "ready" ? access.selections.filter(pair => pair.provider === row.id).map(pair => ({
      id: pair.model,
      label: row.models.find(model => model.id === pair.model)?.displayName ?? pair.model,
      availability: "selectable" as const,
    })) : [];
    const connected = storage?.credentials.some(key => key.provider === row.id && key.status === "configured" &&
      storage.versions[row.id] === key.version && storage.availableProviders.includes(row.id));
    return { id: row.id, label: row.displayName, models,
      candidates: (catalogCandidates[row.id] ?? []).filter(id => !models.some(model => model.id === id)),
      candidateLabel: row.id === "openrouter" ? "Listed at zero price on last refresh, not verified for your account" :
        "Published free tier, not verified for your account",
      ...(models.length ? {} : { note: !storage ? "Access unavailable" : !connected ?
        "Not connected" : "Key saved · No verified route" }) };
  });
}

// A check is explicit. Only a server grant confirmed against the matching saved
// key may become a selection. Discovered IDs are display-only suggestions.
export function useModelAccess(enabled: boolean) {
  const [catalogCandidates, setCatalogCandidates] = useState<Readonly<Record<string, readonly string[]>>>({});
  const [access, setAccess] = useState<Access>({ state: enabled ? "unchecked" : "closed" });
  const [vault, setVault] = useState<VaultStatus | null>(null);
  const [problem, setProblem] = useState("");
  const operation = useRef<AbortController | null>(null);

  useEffect(() => {
    function leave() {
      operation.current?.abort();
      operation.current = null;
      setAccess({ state: enabled ? "unchecked" : "closed" });
      setVault(null);
      setCatalogCandidates({});
      setProblem("");
    }
    window.addEventListener("pagehide", leave);
    return () => {
      window.removeEventListener("pagehide", leave);
      operation.current?.abort();
    };
  }, [enabled]);

  function reset(spent = false) {
    operation.current?.abort();
    operation.current = null;
    setVault(null);
    setCatalogCandidates({});
    setAccess({ state: spent ? "spent" : enabled ? "unchecked" : "closed" });
    setProblem("");
  }

  async function checkAccess() {
    if (!enabled || operation.current) return;
    const controller = new AbortController();
    operation.current = controller;
    setVault(null);
    setProblem("");
    setCatalogCandidates({});
    setAccess({ state: "checking" });
    try {
      const response = await fetch("/api/generate", {
        method: "GET", mode: "same-origin", credentials: "same-origin", cache: "no-store",
        redirect: "error", referrerPolicy: "strict-origin", signal: controller.signal,
      });
      const status = byokStatus.safeParse(await response.json());
      if (controller.signal.aborted) return;
      if (!response.ok || !status.success) {
        setAccess({ state: "closed" });
        setProblem("Couldn’t check the configured account. Try checking again.");
        return;
      }
      // A missing vault never triggers a provider check or a silent key substitution.
      const data = status.data;
      if (data.state !== "ready") {
        setAccess(data);
        return;
      }
      const keys = await readKeyStatus(controller.signal);
      if (controller.signal.aborted) return;
      const savedKeys = keys.kind === "ready" && keys.data.configured ? keys.data : null;
      const selections = await Promise.all(data.selections.map(async selection => {
        const credential = savedKeys?.credentials.find(row => row.provider === selection.provider && row.status === "configured");
        if (!credential || !savedKeys?.accountStamp || savedKeys.versions[selection.provider] !== credential.version ||
            !savedKeys.availableProviders.includes(selection.provider)) return null;
        try {
          const result = await fetch("/api/generate/models", {
            method: "POST", mode: "same-origin", credentials: "same-origin", cache: "no-store", redirect: "error",
            headers: { "Content-Type": "application/json" }, signal: controller.signal,
            body: JSON.stringify({ selection, profileRevision: data.profileRevision, version: credential.version, accountStamp: savedKeys.accountStamp }),
          });
          const catalog: unknown = await result.json();
          if (!result.ok || !catalog || typeof catalog !== "object" ||
              !("schemaVersion" in catalog) || catalog.schemaVersion !== 1 || !("state" in catalog)) return null;
          const candidates = "candidates" in catalog && Array.isArray(catalog.candidates)
            ? catalog.candidates.slice(0, 32).filter((id): id is string => typeof id === "string" && id.length <= 160 &&
                /^[A-Za-z0-9][A-Za-z0-9._/:-]{0,159}(?![\s\S])/u.test(id)) : [];
          return { provider: selection.provider, allowed: catalog.state === "listed" ? selection : null, candidates };
        } catch {
          return null;
        }
      }));
      if (controller.signal.aborted) return;
      setVault(keys);
      const available = selections.flatMap(row => row?.allowed ? [row.allowed] : []);
      setCatalogCandidates(Object.fromEntries(selections.flatMap(row => row ? [[row.provider, row.candidates] as const] : [])));
      setAccess({ ...data, selections: available });
      if (!available.length) setProblem(!savedKeys ? "Couldn’t verify saved keys. Check Settings." :
        !savedKeys.credentials.some(key => key.status === "configured") ? "No provider connected. Add a key in Settings, then refresh access." :
          "No verified route found. Check your keys and access, then refresh.");
    } catch {
      if (!controller.signal.aborted) {
        setAccess({ state: "closed" });
        setProblem("Couldn’t check account access. No generation was started.");
      }
    } finally {
      if (operation.current === controller) operation.current = null;
    }
  }

  return {
    enabled, access, vault, reset, checkAccess,
    message: problem || statusCopy[access.state],
    groups: access.state === "ready" ? pickerGroups(access, vault, catalogCandidates) : [],
  };
}

export type ModelAccess = ReturnType<typeof useModelAccess>;
