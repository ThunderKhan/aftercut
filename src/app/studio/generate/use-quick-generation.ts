"use client";

import { useCallback, useEffect, useId, useRef, useState, type FormEvent } from "react";

import { useModelAccess } from "@/app/settings/model-access";
import { useOrdinaryModelAccess, type OrdinaryModelGrant } from "@/app/settings/ordinary-model-access";
import { useStudioScheme } from "@/browser/studio-appearance";
import { ordinaryReadinessMessages } from "@/services/credentials/ordinary-readiness";
import type { ProviderPickerSelection } from "@/components/inference-identity/ProviderModelPicker";
import { byokPublicInput, byokRequest, type ByokPublicInput } from "@/services/generation/byok-quick";
import { providerSelection, type NamedProviderSelection } from "@/services/generation/provider-catalog";
import { resolveProviderIdentity } from "@/services/identity/registry";
import { releaseResult, type ReleaseResult } from "@/services/release-contract";

export function useQuickGeneration(mayCheckAccess: boolean, allowReplacement = false, ordinaryByok = false) {
  const scheme = useStudioScheme();
  const prefix = useId();
  const ownerModels = useModelAccess(mayCheckAccess && !ordinaryByok);
  const ordinaryModels = useOrdinaryModelAccess(mayCheckAccess && ordinaryByok);
  const access = ordinaryByok ? ordinaryModels.access : ownerModels.access;
  const { vault } = ownerModels;
  const models = ordinaryByok ? { ...ownerModels, groups: ordinaryModels.groups, message: ordinaryModels.message } : ownerModels;
  const [choice, setChoice] = useState<ProviderPickerSelection | null>(null);
  const [singleUse, setSingleUse] = useState(false);
  const [topic, setTopic] = useState("");
  const [type, setType] = useState("");
  const [language, setLanguage] = useState<ByokPublicInput["language"]>("en");
  const [consent, setConsent] = useState(false);
  const [pending, setPending] = useState(false);
  const [refreshingSelectedAccess, setRefreshingSelectedAccess] = useState(false);
  const [problem, setProblem] = useState("");
  const [result, setResult] = useState<Extract<ReleaseResult, { ok: true }> | null>(null);
  const [resultInput, setResultInput] = useState<ByokPublicInput | null>(null);
  const keyInput = useRef<HTMLInputElement>(null);
  const connectKeyInput = useCallback((node: HTMLInputElement | null) => { keyInput.current = node; }, []);
  function clearCredential() {
    if (keyInput.current) keyInput.current.value = "";
  }
  const operation = useRef<AbortController | null>(null);
  const refreshing = useRef(false);
  const selectionRevision = useRef(0);

  const selected = choice && access.state === "ready" ? access.selections.find(row =>
    row.provider === choice.providerId && row.model === choice.modelId) : undefined;
  // The destination of the public editor is an explicit choice, not proof of
  // access: keep it visible while checking, but dispatch only with a live grant.
  const namedChoice = ordinaryByok && choice &&
    providerSelection.safeParse({ provider: choice.providerId, model: choice.modelId });
  const editorSelection = namedChoice && namedChoice.success && namedChoice.data.provider !== "xai"
    ? namedChoice.data : selected;
  const host = editorSelection?.provider ?? result?.generation.provider;
  const providerName = host ? resolveProviderIdentity(host, "light").name : "";
  const account = vault?.kind === "ready" && vault.data.configured ? vault.data : null;
  const saved = selected && account?.accountStamp && account.availableProviders.includes(selected.provider) ?
    account.credentials.find(row => row.provider === selected.provider && row.status === "configured" &&
      account.versions[row.provider] === row.version) : undefined;
  const ordinaryGrant = selected && selected.provider !== "xai" ? ordinaryModels.grants[selected.provider] : undefined;
  const usingSaved = ordinaryByok ? Boolean(ordinaryGrant) : Boolean(saved && !singleUse);

  // Never restore a provider key, consent or a prior account grant on navigation.
  useEffect(() => {
    function leave() {
      const active = operation.current;
      refreshing.current = false;
      operation.current = null;
      active?.abort();
      if (keyInput.current) keyInput.current.value = "";
      setConsent(false);
      setPending(false);
      setRefreshingSelectedAccess(false);
      setChoice(null);
      setSingleUse(false);
      if (active) setProblem("The request was interrupted. Check your account before trying again.");
    }
    window.addEventListener("pagehide", leave);
    return () => {
      window.removeEventListener("pagehide", leave);
      operation.current?.abort();
    };
  }, []);

  function choose(next: ProviderPickerSelection | null) {
    selectionRevision.current += 1;
    if (keyInput.current) keyInput.current.value = "";
    setConsent(false);
    setSingleUse(false);
    setProblem("");
    setChoice(next);
  }

  function checkAccess() {
    if (operation.current || (result && !allowReplacement)) return;
    if (ordinaryByok) {
      void ordinaryModels.checkAccess("retry", () => setProblem(""));
      return;
    }
    choose(null);
    void ownerModels.checkAccess();
  }

  function checkAccessOnOpen() {
    if (!ordinaryByok || operation.current || (result && !allowReplacement)) return;
    void ordinaryModels.checkAccess("open");
  }

  function invalidateOrdinaryModelAccess(reason: "session" | "keys" = "session") {
    if (!ordinaryByok) return;
    if (reason === "keys" && operation.current && !refreshing.current) {
      // Already dispatched: don’t cancel its receipt, but the next chooser
      // must not reuse verified labels from the old key inventory.
      if (ordinaryGrant) ordinaryModels.requirePickerRefresh(ordinaryGrant);
      return;
    }
    const active = operation.current;
    const beforeSend = refreshing.current;
    refreshing.current = false;
    operation.current = null;
    active?.abort();
    setPending(false);
    setRefreshingSelectedAccess(false);
    if (reason === "keys" && beforeSend) {
      if (ordinaryGrant) ordinaryModels.requirePickerRefresh(ordinaryGrant);
      setProblem("The saved key changed. Open Choose model to check access again. Nothing was sent.");
      return;
    }
    if (reason === "keys") {
      // A key change revokes the cached grants, not the public draft or its
      // chosen destination. Discovery can run again on the next deliberate open.
      ordinaryModels.reset();
      return;
    }
    resetSelection();
    if (active) setProblem(beforeSend ? "The session changed. Nothing was sent." :
      "The session changed. The provider may already have received the request; it won’t be repeated automatically.");
  }

  function resetSelection() {
    choose(null);
    if (ordinaryByok) ordinaryModels.reset(); else ownerModels.reset();
  }

  async function dispatch(
    candidate: unknown, expectedSelection: NamedProviderSelection, approved: true, onAccepted?: () => void,
    isIntentCurrent?: () => boolean,
  ) {
    if (operation.current || pending || (result && !allowReplacement) || access.state !== "ready" || !selected ||
        selected.provider !== expectedSelection.provider || selected.model !== expectedSelection.model) return;
    const input = byokPublicInput.safeParse(candidate);
    const secretField = keyInput.current;
    const credential = usingSaved && saved && account?.accountStamp ?
      { source: "saved", version: saved.version, accountStamp: account.accountStamp } :
      { source: "once", key: secretField?.value };
    if (secretField) secretField.value = "";
    setConsent(false);
    if (!input.success) {
      setProblem("Enter a short public topic without credentials, URLs, line breaks or angle brackets.");
      return;
    }
    let payload: unknown;
    if (ordinaryByok) {
      if (ordinaryModels.pickerRefreshRequired || !ordinaryGrant ||
          ordinaryGrant.selection.provider !== selected.provider || ordinaryGrant.selection.model !== selected.model ||
          ((ordinaryGrant.used || ordinaryGrant.freshUntil <= Date.now()) && !isIntentCurrent)) {
        setProblem("Open Choose model to check access again before sending.");
        return;
      }
    } else {
      const status = ownerModels.access;
      const parsed = byokRequest.safeParse({
        schemaVersion: 2, profileRevision: status.state === "ready" ? status.profileRevision : undefined,
        consent: approved, input: input.data, selection: selected, credential,
      });
      if (!parsed.success) {
        setProblem("Check the selected provider and key before continuing.");
        return;
      }
      payload = parsed.data;
    }

    const controller = new AbortController();
    const originalSelectionRevision = selectionRevision.current;
    const current = () => operation.current === controller && !controller.signal.aborted &&
      selectionRevision.current === originalSelectionRevision && (isIntentCurrent?.() ?? true);
    operation.current = controller;
    setProblem("");
    let requestStarted = false;
    let ordinaryAttempt: OrdinaryModelGrant | undefined;
    try {
      if (ordinaryByok && ordinaryGrant) {
        let grant = ordinaryGrant;
        if (grant.used || grant.freshUntil <= Date.now()) {
          if (!current()) return;
          refreshing.current = true;
          setRefreshingSelectedAccess(true);
          const checked = await ordinaryModels.refreshSelectedAccess(grant, controller.signal);
          if (!current()) return;
          if (checked.kind !== "verified") {
            if (checked.kind === "sign-in" || checked.issue === "stale") ordinaryModels.requirePickerRefresh(ordinaryGrant);
            setProblem(checked.kind === "sign-in" ? "Sign in again before sending. Nothing was sent." :
              checked.issue === "stale" ? "Open Choose model to check access again. Nothing was sent." :
              ordinaryReadinessMessages[checked.issue] + " Nothing was sent.");
            return;
          }
          grant = checked.grant;
          if (grant.revision === ordinaryGrant.revision || grant.freshUntil <= Date.now()) {
            setProblem("The access check didn’t return a fresh approval. Nothing was sent.");
            return;
          }
        }
        ordinaryAttempt = grant;
        payload = { schemaVersion: 1, accountStamp: grant.accountStamp, revision: grant.revision,
          version: grant.version, selection: selected, consent: approved, input: input.data };
      }
      if (!current()) return;
      refreshing.current = false;
      setRefreshingSelectedAccess(false);
      setPending(true);
      onAccepted?.();
      // Keep the chosen model/public editor, but never send its revision twice.
      // Even a failed connection can have reached the server.
      if (ordinaryGrant && ordinaryAttempt) ordinaryModels.markGrantUsed(ordinaryGrant, ordinaryAttempt);
      requestStarted = true;
      const response = await fetch(ordinaryByok ? "/api/studio/provider-generate" : "/api/generate", {
        method: "POST",
        mode: "same-origin",
        credentials: "same-origin",
        referrerPolicy: "strict-origin",
        cache: "no-store",
        redirect: "error",
        signal: controller.signal,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const parsedResult = releaseResult.safeParse(await response.json());
      if (controller.signal.aborted) return;
      if (response.ok && parsedResult.success && parsedResult.data.ok &&
          parsedResult.data.generation.provider === selected.provider &&
          parsedResult.data.generation.model === selected.model && parsedResult.data.generation.mode === "quick") {
        setResult(parsedResult.data);
        setResultInput(input.data);
        if (!ordinaryByok) ownerModels.reset(true);
      } else {
        if (!ordinaryByok) resetSelection();
        else if (ordinaryGrant && [401, 403, 409].includes(response.status)) ordinaryModels.requirePickerRefresh(ordinaryGrant);
        setProblem(parsedResult.success && !parsedResult.data.ok ? parsedResult.data.message :
          ordinaryByok ? "No valid provider result was received. Check provider usage before sending again." :
            "No valid provider result was received. Check the request allowance before trying again.");
      }
    } catch {
      if (!controller.signal.aborted) {
        if (requestStarted) {
          if (!ordinaryByok) resetSelection();
          setProblem("The connection ended before a result arrived. The provider may already have received the request.");
        } else if (current()) {
          setProblem("Couldn’t refresh model access. Nothing was sent.");
        }
      }
    } finally {
      if (operation.current === controller) {
        operation.current = null;
        refreshing.current = false;
        setRefreshingSelectedAccess(false);
        setPending(false);
      }
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!consent || !selected) return;
    await dispatch({ topic, ...(type ? { type } : {}), language }, selected, consent);
  }

  // Studio supplies the public input and exact route shown before the user clicks.
  // An access refresh belongs to this click only and may not outlive its public intent.
  function sendFromStudio(input: ByokPublicInput, expectedSelection: NamedProviderSelection, onAccepted?: () => void,
    isIntentCurrent?: () => boolean) {
    return dispatch(input, expectedSelection, true, onAccepted, isIntentCurrent);
  }

  function stopWaiting() {
    operation.current?.abort();
    operation.current = null;
    refreshing.current = false;
    setRefreshingSelectedAccess(false);
    setPending(false);
    if (!ordinaryByok) resetSelection();
    setProblem("Stopped waiting here. The provider may already have received the request; it won’t be repeated automatically.");
  }


  return {
    scheme, prefix, models, access, selected, editorSelection, providerName, saved, usingSaved, choice,
    topic, setTopic, type, setType, language, setLanguage, consent, setConsent, pending, problem, result, resultInput,
    connectKeyInput, clearCredential, setSingleUse, setProblem, choose, checkAccess, checkAccessOnOpen,
    canRetryAccess: ordinaryModels.canRetry, accessExpired: ordinaryModels.accessExpired,
    pickerRefreshRequired: ordinaryByok && ordinaryModels.pickerRefreshRequired,
    checkStatus: ordinaryModels.checkStatus, coolingDown: ordinaryModels.coolingDown, readinessIssues: ordinaryModels.readinessIssues,
    invalidateOrdinaryModelAccess, resetSelection, submit, sendFromStudio, stopWaiting, refreshingSelectedAccess,
  };
}
