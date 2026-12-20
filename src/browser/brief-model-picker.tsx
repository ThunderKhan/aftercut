"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useLayoutEffect, useRef } from "react";
import { useStudioAccountAccess } from "@/app/studio/studio-profile-menu";
import { subscribeStudioProviderKeyChanges } from "@/browser/studio-provider-key-changes";

import type { ModelAccess } from "@/app/settings/model-access";
import type { OrdinaryReadinessIssue } from "@/services/credentials/ordinary-readiness";
import type { OrdinaryModelCheckStatus } from "@/app/settings/ordinary-model-access";
import { providerCatalog, providerSelection, type NamedProviderSelection } from "@/services/generation/provider-catalog";
import { briefProviderBrandMarks, identityAssets } from "@/services/identity/asset-manifest";
import { resolveInferenceIdentity, resolveProviderIdentity, type IdentityTheme } from "@/services/identity/registry";

import styles from "./brief-model-picker.module.css";

type Props = {
  open: boolean;
  onSelect: (selection: NamedProviderSelection) => void;
  selection?: NamedProviderSelection;
  verifiedRoutes: readonly NamedProviderSelection[];
  state: ModelAccess["access"]["state"];
  theme: IdentityTheme;
  disabled?: boolean;
  ordinaryAccess?: boolean;
  accessMessage?: string;
  canRetryAccess?: boolean;
  checkStatus?: OrdinaryModelCheckStatus;
  coolingDown?: boolean;
  accessExpired?: boolean;
  readinessIssues?: Partial<Record<"groq" | "google" | "openrouter", string>>;
  onCheckAccess?: (() => void) | undefined;
  onOpenAccess?: (() => void) | undefined;
  onInvalidateAccess?: ((reason?: "session" | "keys") => void) | undefined;
  onPrivateBrief: () => void;
  onSettingsNavigate: (event: { preventDefault: () => void }) => void;
};

export const studioModelAccessCardId = "studio-model-access-card";

const issueProviders = [["groq", "Groq"], ["google", "Gemini"], ["openrouter", "OpenRouter"]] as const;
const issueCopy = {
  "approval-required": { text: "This route needs operator approval." },
  "approval-expired": { text: "The route approval expired." },
  "approval-invalid": { text: "The route approval does not match this setup." },
  "key-mismatch": { text: "The saved key does not match the approved key.", settings: true },
  "key-unavailable": { text: "Could not read the saved key.", settings: true },
  "catalog-refused": { text: "The provider refused the model check." },
  "catalog-rate-limited": { text: "The provider rate-limited the model check.", retry: true },
  "catalog-timeout": { text: "The provider check timed out.", retry: true },
  "catalog-unavailable": { text: "Could not complete the provider check.", retry: true },
  "model-not-verified": { text: "The provider did not verify this exact model." },
  "check-cooldown": { text: "Wait before checking again.", retry: true },
  "check-timeout": { text: "The model check did not finish.", retry: true },
  "check-unavailable": { text: "Could not check this saved model.", retry: true },
  stale: { text: "The key or session changed during the check.", retry: true },
} satisfies Record<OrdinaryReadinessIssue, { text: string; settings?: true; retry?: true }>;

function describeReadinessIssue(reason: string | undefined): { text: string; settings?: true; retry?: true } | undefined {
  if (!reason || !Object.hasOwn(issueCopy, reason)) return;
  return issueCopy[reason as keyof typeof issueCopy];
}

// This is the baseline catalog, never a list of upstream discovery candidates.
const groups = providerCatalog.filter(row =>
  row.billing === "review-required" || row.billing === "advertised-free-variant");

function sameSelection(left: NamedProviderSelection | undefined, right: NamedProviderSelection) {
  return left?.provider === right.provider && left.model === right.model;
}

export function BriefModelPicker({
  open, onSelect, selection, verifiedRoutes, state, theme, disabled = false,
  ordinaryAccess = false, accessMessage, canRetryAccess = false, accessExpired = false, checkStatus = "idle",
  coolingDown = false, readinessIssues, onCheckAccess, onOpenAccess, onInvalidateAccess, onPrivateBrief, onSettingsNavigate,
}: Props) {
  const { access: account, checking: checkingAccount } = useStudioAccountAccess();
  const root = useRef<HTMLElement>(null);
  const focusAfterCheck = useRef(false);
  const openingObserved = useRef(false);
  const hadStudioViewer = useRef(false);

  // The picker is inside StudioFrame's existing verified-session context. No
  // new session query or auto-check is needed before the person opens it.
  useEffect(() => {
    if (!open || !ordinaryAccess) {
      openingObserved.current = false;
      return;
    }
    // A pending or transiently unavailable session is not a model check.
    // Keep this deliberate open eligible until its signed-in viewer is known.
    if (openingObserved.current || checkingAccount || account !== "studio" || !onOpenAccess) return;
    openingObserved.current = true;
    onOpenAccess();
  }, [open, ordinaryAccess, account, checkingAccount, onOpenAccess]);

  useEffect(() => {
    if (!ordinaryAccess || checkingAccount) return;
    const signedIn = account === "studio";
    if (!signedIn && hadStudioViewer.current) onInvalidateAccess?.();
    hadStudioViewer.current = signedIn;
  }, [ordinaryAccess, account, checkingAccount, onInvalidateAccess]);

  const invalidate = useRef(onInvalidateAccess);
  useEffect(() => { invalidate.current = onInvalidateAccess; }, [onInvalidateAccess]);
  useEffect(() => {
    if (!ordinaryAccess) return;
    function accountChanged() { invalidate.current?.("session"); }
    const unsubscribe = subscribeStudioProviderKeyChanges(() => invalidate.current?.("keys"));
    window.addEventListener("aftercut:studio-account-updated", accountChanged);
    return () => {
      unsubscribe();
      window.removeEventListener("aftercut:studio-account-updated", accountChanged);
    };
  }, [ordinaryAccess]);

  const checking = state === "checking";
  const isVerified = (provider: string, model: string) => state === "ready" &&
    (!ordinaryAccess || (account === "studio" && !accessExpired)) &&
    verifiedRoutes.some(route => route.provider === provider && route.model === model);
  const listedGroups = groups.map(group => ({
    ...group,
    models: group.models.map(entry => ({ entry, verified: isVerified(group.id, entry.id) }))
      .sort((left, right) => Number(right.verified) - Number(left.verified)),
  }));
  const availableCount = listedGroups.reduce((total, group) =>
    total + group.models.filter(model => model.verified).length, 0);
  const hasVerifiedRoutes = availableCount > 0;
  // Keep provider marks and catalog entries; put usable routes ahead of informational ones.
  listedGroups.sort((left, right) => Number(right.models[0]?.verified ?? false) - Number(left.models[0]?.verified ?? false));

  const signedIn = ordinaryAccess ? account === "studio" : account !== "guest";
  const signedInAccess = signedIn && Boolean(onCheckAccess) && state !== "sign-in";
  const legacyCheck = open && signedInAccess && !hasVerifiedRoutes && !ordinaryAccess && !checking;
  const namedIssues = (checkStatus === "verified" || checkStatus === "unverified" || checkStatus === "unavailable")
    ? issueProviders.flatMap(([id, label]) => {
      const issue = describeReadinessIssue(readinessIssues?.[id]);
      return issue ? [{ id, label, ...issue }] : [];
    }) : [];
  const hasAccessProblem = checkStatus === "unverified" || checkStatus === "unavailable" || checkStatus === "expired";
  const sessionProblem = account === "studio" && checkStatus === "sign-in";
  const showProblemCard = open && ordinaryAccess && !checkingAccount && !checking &&
    (sessionProblem || (signedInAccess &&
      ((!hasVerifiedRoutes && (hasAccessProblem || checkStatus === "no-key" || (checkStatus === "idle" && canRetryAccess))) ||
        (checkStatus === "verified" && namedIssues.length > 0))));
  const showCard = showProblemCard || legacyCheck;
  const supportsRetry = namedIssues.length === 0 || namedIssues.some(issue => issue.retry);
  const wait = showProblemCard && !sessionProblem && !hasVerifiedRoutes && checkStatus !== "no-key" && supportsRetry && coolingDown;
  const showSettings = showProblemCard &&
    (checkStatus === "no-key" || checkStatus === "unavailable" || namedIssues.some(issue => issue.settings));
  const showRetry = showProblemCard && !wait && canRetryAccess && supportsRetry;
  const cardTitle = legacyCheck ? "Saved model access" : checkStatus === "no-key" ? "No saved model key" :
    hasVerifiedRoutes ? "Some models are not verified" : "Model access not verified";
  const cardText = wait ? "Wait a few seconds before retrying." :
    sessionProblem ? "Sign in to Studio again before checking model access." :
    checkStatus === "no-key" ? "Add a provider key in Settings." :
    checkStatus === "expired" ? "The previous check expired." :
    checkStatus === "idle" ? "Check saved model access again." :
    checkStatus === "unavailable" ? "Couldn’t check saved model access." : "No saved model was verified.";
  // Do not announce old provider results after the whole check expires.
  const showNames = showProblemCard && namedIssues.length > 0 && checkStatus !== "expired" && checkStatus !== "no-key";
  const accessibleIssue = showNames ? namedIssues.map(issue => issue.label + ": " + issue.text).join(" ") : cardText;
  const status = hasVerifiedRoutes ? `${availableCount} verified model${availableCount === 1 ? "" : "s"}` :
    checking ? "Checking model access…" :
    ordinaryAccess && checkingAccount ? "Checking sign-in…" :
    accessExpired ? "Saved model access expired." :
    ordinaryAccess && checkStatus === "spent" ? "Model access was used in this tab." :
    signedIn && onCheckAccess && accessMessage ? accessMessage : "No models available";

  useLayoutEffect(() => {
    if (!open) {
      focusAfterCheck.current = false;
      return;
    }
    if (!hasVerifiedRoutes || !focusAfterCheck.current) return;
    focusAfterCheck.current = false;
    if (document.activeElement === document.body || document.activeElement === root.current) {
      const picker = root.current;
      if (picker) {
        picker.scrollTop = 0;
        picker.querySelector<HTMLButtonElement>("ul button:not(:disabled)")?.focus({ preventScroll: true });
      }
    }
  }, [hasVerifiedRoutes, open]);
  const showProgress = ordinaryAccess && (checking || checkingAccount || checkStatus === "spent");
  const statusId = "studio-brief-model-status";
  const neutral = identityAssets[theme === "dark" ? "neutral-dark" : "neutral-light"].path;
  return (
    <>
    <section ref={root} id="studio-brief-model-picker" className={styles.picker} hidden={!open}
      aria-labelledby="studio-brief-model-title" aria-describedby={statusId}>
      <h2 id="studio-brief-model-title" className="sr-only">Choose a model</h2>
      <p id={statusId} className={showProgress ? styles.modeStatus : "sr-only"} role="status">
        {open ? showProblemCard ? cardTitle + ". " + accessibleIssue + (wait && showNames ? " " + cardText : "") : status : ""}
      </p>
      {selection && <button type="button" className={styles.privateOption} disabled={disabled} onClick={onPrivateBrief}>
        Private brief (no model)
      </button>}
      <div className={styles.groupList}>
        {listedGroups.map(group => {
          const provider = resolveProviderIdentity(group.id, theme);
          const headingMark = group.id === "google" || group.id === "groq" ? briefProviderBrandMarks[group.id].path : provider.mark;
          const providerId = "studio-brief-model-provider-" + group.id;
          return (
            <section key={group.id} className={styles.group} aria-labelledby={providerId}>
              <h3 id={providerId} className={styles.provider}>
                <Image className={styles.providerMark} src={headingMark} alt="" width={24} height={24} unoptimized />
                {group.displayName}
              </h3>
              <ul role="list" className={styles.models}>
                {group.models.map(({ entry, verified: selectable }, index) => {
                  const parsed = providerSelection.safeParse({ provider: group.id, model: entry.id });
                  if (!parsed.success) return null;
                  const route = parsed.data;
                  const selected = selectable && sameSelection(selection, route);
                  const mark = resolveInferenceIdentity(group.id, entry.id, theme).model.mark;
                  const modelMark = mark !== neutral && mark !== headingMark ? mark : null;
                  const rowId = providerId + "-" + index;
                  return (
                    <li key={entry.id}>
                      <button type="button" className={styles.row} aria-labelledby={rowId + "-label"}
                        aria-describedby={providerId + " " + rowId + "-route" + (!selectable ? " " + rowId + "-state" : "")} aria-pressed={selected}
                        disabled={disabled || !selectable}
                        onClick={() => {
                          if (!disabled && selectable) onSelect(route);
                        }}>
                        <span className={styles.identity}>
                          {modelMark && <Image className={styles.modelMark} src={modelMark} alt="" width={24} height={24} unoptimized />}
                          <span className={styles.identityText}>
                            <span className={styles.label} id={rowId + "-label"}>{entry.displayName}</span>
                            <span className={styles.routeLine}>
                              <code className={styles.route} id={rowId + "-route"}>{entry.id}</code>
                              {selected && <svg className={styles.selectedMark} aria-hidden="true" viewBox="0 0 16 16"
                                fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                                <path d="m3 8 3 3 7-7" />
                              </svg>}
                            </span>
                            {!selectable && <span className="sr-only"
                              id={rowId + "-state"}>{checking ? "Checking access" : "Unavailable"}</span>}
                          </span>
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </section>
          );
        })}
      </div>
      <fieldset className={styles.modeField}>
        <legend className="sr-only">Generation mode</legend>
        <div className={styles.modes}>
          <label className={styles.mode}>
            <input className="sr-only" type="radio" name="studio-brief-generation-mode" value="quick"
              defaultChecked disabled={disabled} />
            <span className={styles.modeFace}>
              <svg viewBox="0 0 16 16" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.5"
                strokeLinecap="round" strokeLinejoin="round"><path d="m3 8 3 3 7-7" /></svg>
              Quick
            </span>
          </label>
          <label className={styles.mode}>
            <input className="sr-only" type="radio" name="studio-brief-generation-mode" value="deep" disabled
              aria-labelledby="studio-brief-deep-label" aria-describedby="studio-brief-deep-status" />
            <span className={styles.modeFace}>
              <span id="studio-brief-deep-label">Deep</span>
              <span className="sr-only" id="studio-brief-deep-status">Not available yet</span>
            </span>
          </label>
        </div>
      </fieldset>
    </section>
    <aside id={studioModelAccessCardId} className={styles.accessCard} hidden={!showCard}
      aria-labelledby={studioModelAccessCardId + "-title"}>
      <h3 id={studioModelAccessCardId + "-title"} className={legacyCheck ? "sr-only" : undefined}>{cardTitle}</h3>
      {showNames && <dl className={styles.accessReasons}>
        {namedIssues.map(issue => <div key={issue.id}><dt>{issue.label}</dt><dd>{issue.text}</dd></div>)}
      </dl>}
      {showProblemCard && (!showNames || wait) && <p>{cardText}</p>}
      {(legacyCheck || showRetry || showSettings) && <div className={styles.accessActions}>
        {(legacyCheck || showRetry) && <button type="button" className={styles.accessAction} disabled={disabled}
          aria-label={legacyCheck ? "Check saved model access" : "Retry model check"} onClick={event => {
            if (disabled || !onCheckAccess) return;
            focusAfterCheck.current = document.activeElement === event.currentTarget;
            // Retry replaces the card with pending status. Keep Escape/Tab in the picker.
            if (focusAfterCheck.current && root.current) {
              root.current.tabIndex = -1;
              root.current.focus({ preventScroll: true });
            }
            onCheckAccess();
          }}>{legacyCheck ? "Check access" : "Retry"}</button>}
        {showSettings && <Link href="/settings" prefetch={false} className={styles.accessAction}
          onNavigate={onSettingsNavigate}>Settings</Link>}
      </div>}
    </aside>
    </>
  );
}
