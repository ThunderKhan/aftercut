"use client";

import Image from "next/image";
import { useEffect, useLayoutEffect, useRef } from "react";
import { useStudioAccountAccess } from "@/app/studio/studio-profile-menu";
import { subscribeStudioProviderKeyChanges } from "@/browser/studio-provider-key-changes";

import type { ModelAccess } from "@/app/settings/model-access";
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
  accessExpired?: boolean;
  onCheckAccess?: (() => void) | undefined;
  onOpenAccess?: (() => void) | undefined;
  onInvalidateAccess?: ((reason?: "session" | "keys") => void) | undefined;
  onPrivateBrief: () => void;
};

// This is the baseline catalog, never a list of upstream discovery candidates.
const groups = providerCatalog.filter(row =>
  row.billing === "review-required" || row.billing === "advertised-free-variant");

function sameSelection(left: NamedProviderSelection | undefined, right: NamedProviderSelection) {
  return left?.provider === right.provider && left.model === right.model;
}

export function BriefModelPicker({
  open, onSelect, selection, verifiedRoutes, state, theme, disabled = false,
  ordinaryAccess = false, accessMessage, canRetryAccess = false, accessExpired = false, onCheckAccess, onOpenAccess,
  onInvalidateAccess, onPrivateBrief,
}: Props) {
  const { access: account, checking: checkingAccount } = useStudioAccountAccess();
  const root = useRef<HTMLElement>(null);
  const focusAfterCheck = useRef(false);
  const openingObserved = useRef(false);
  const hadStudioViewer = useRef(false);

  // The picker is inside StudioFrame's existing verified-session context. No
  // new session query or auto-check is needed before the person opens it.
  useEffect(() => {
    if (!open) {
      openingObserved.current = false;
      return;
    }
    if (openingObserved.current || (ordinaryAccess && checkingAccount)) return;
    openingObserved.current = true;
    if (ordinaryAccess && account === "studio") onOpenAccess?.();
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
  const mayCheck = signedIn && Boolean(onCheckAccess) && !hasVerifiedRoutes && state !== "sign-in";
  const canCheck = mayCheck && (!ordinaryAccess || canRetryAccess);
  const status = hasVerifiedRoutes ? `${availableCount} verified model${availableCount === 1 ? "" : "s"}` :
    checking ? "Checking model access…" :
    ordinaryAccess && checkingAccount ? "Checking sign-in…" :
    accessExpired ? "Saved model access expired." :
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
  const statusId = "studio-brief-model-status";
  const shareId = "studio-brief-model-sharing";
  const showSharing = hasVerifiedRoutes || (signedIn && Boolean(onCheckAccess));
  const neutral = identityAssets[theme === "dark" ? "neutral-dark" : "neutral-light"].path;
  return (
    <section ref={root} id="studio-brief-model-picker" className={styles.picker} hidden={!open}
      aria-labelledby="studio-brief-model-title" aria-describedby={showSharing ? statusId + " " + shareId : statusId}>
      <h2 id="studio-brief-model-title" className="sr-only">Choose a model</h2>
      <p id={statusId} className={styles.status} role="status">{status}</p>
      {!hasVerifiedRoutes && !canCheck && !checking && !(ordinaryAccess && checkingAccount) &&
        <p className={styles.status}>You can still write release copy manually.</p>}
      {showSharing && <p id={shareId} className={styles.sharing}>
        Send shares only your public topic and output language with the selected provider.
        {" "}Your private brief and files stay here. Check pricing and data terms; failed attempts count.
      </p>}
      {selection && <button type="button" className={styles.privateOption} disabled={disabled} onClick={onPrivateBrief}>
        Private brief (no model)
      </button>}
      {canCheck && <button type="button" className={styles.checkAccess} aria-disabled={checking || disabled || undefined}
        onClick={event => {
          if (checking || disabled || !onCheckAccess) return;
          focusAfterCheck.current = document.activeElement === event.currentTarget;
          // The retry button may disappear while checking. Keep keyboard
          // focus inside the picker so Escape and Tab still work.
          if (ordinaryAccess && focusAfterCheck.current && root.current) {
            root.current.tabIndex = -1;
            root.current.focus({ preventScroll: true });
          }
          onCheckAccess();
        }}>{ordinaryAccess ? "Retry model check" : "Check saved model access"}</button>}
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
                  const showUnavailable = hasVerifiedRoutes && !selectable;
                  return (
                    <li key={entry.id}>
                      <button type="button" className={styles.row} aria-labelledby={rowId + "-label"}
                        aria-describedby={providerId + " " + rowId + "-route" + (!selectable ? " " + rowId + "-state" : " " + shareId)} aria-pressed={selected}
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
                            {!selectable && <span className={showUnavailable ? styles.state : "sr-only"}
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
              <span className={styles.modeStatus} id="studio-brief-deep-status">Not available yet</span>
            </span>
          </label>
        </div>
      </fieldset>
    </section>
  );
}
