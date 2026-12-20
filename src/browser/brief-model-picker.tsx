"use client";

import Image from "next/image";
import { useLayoutEffect, useRef } from "react";
import { useStudioAccountAccess } from "@/app/studio/studio-profile-menu";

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
  onCheckAccess?: (() => void) | undefined;
};

// This is the baseline catalog, never a list of upstream discovery candidates.
const groups = providerCatalog.filter(row =>
  row.billing === "review-required" || row.billing === "advertised-free-variant");

function sameSelection(left: NamedProviderSelection | undefined, right: NamedProviderSelection) {
  return left?.provider === right.provider && left.model === right.model;
}

export function BriefModelPicker({
  open, onSelect, selection, verifiedRoutes, state, theme, disabled = false,
  ordinaryAccess = false, accessMessage, onCheckAccess,
}: Props) {
  const account = useStudioAccountAccess();
  const root = useRef<HTMLElement>(null);
  const focusAfterCheck = useRef(false);
  const checking = state === "checking";
  const isVerified = (provider: string, model: string) => state === "ready" &&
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
  const canCheck = signedIn && Boolean(onCheckAccess) && !hasVerifiedRoutes && state !== "sign-in";
  const status = hasVerifiedRoutes ? `${availableCount} verified model${availableCount === 1 ? "" : "s"}` :
    checking ? "Checking model access…" :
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
  const neutral = identityAssets[theme === "dark" ? "neutral-dark" : "neutral-light"].path;
  return (
    <section ref={root} id="studio-brief-model-picker" className={styles.picker} hidden={!open}
      aria-labelledby="studio-brief-model-title" aria-describedby={statusId}>
      <h2 id="studio-brief-model-title" className="sr-only">Choose a model</h2>
      <p id={statusId} className={styles.status} role="status">{status}</p>
      {!hasVerifiedRoutes && !canCheck && !checking &&
        <p className={styles.status}>You can still write release copy manually.</p>}
      {canCheck && <button type="button" className={styles.checkAccess} aria-disabled={checking || disabled || undefined}
        onClick={event => {
          if (checking || disabled || !onCheckAccess) return;
          focusAfterCheck.current = document.activeElement === event.currentTarget;
          onCheckAccess();
        }}>Check saved model access</button>}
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
                        aria-describedby={rowId + "-route" + (!selectable ? " " + rowId + "-state" : "")} aria-pressed={selected}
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
