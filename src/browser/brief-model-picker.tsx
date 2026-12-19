"use client";

import Image from "next/image";
import Link from "next/link";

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
  statusMessage: string;
  mayCheckAccess: boolean;
  onCheckAccess: () => void;
  onProviderSettings: (opener: HTMLButtonElement) => void;
  theme: IdentityTheme;
  disabled?: boolean;
};

// This is the baseline catalog, never a list of upstream discovery candidates.
const groups = providerCatalog.filter(row =>
  row.billing === "review-required" || row.billing === "advertised-free-variant");

function sameSelection(left: NamedProviderSelection | undefined, right: NamedProviderSelection) {
  return left?.provider === right.provider && left.model === right.model;
}

export function BriefModelPicker({
  open, onSelect, selection, verifiedRoutes, state, statusMessage, mayCheckAccess,
  onCheckAccess, onProviderSettings, theme, disabled = false,
}: Props) {
  const checking = state === "checking";
  const hasVerifiedRoutes = state === "ready" && verifiedRoutes.length > 0;
  const status = hasVerifiedRoutes ? "" :
    checking ? "Checking model access…" :
    state === "sign-in" ? "Sign in to check which models you can use." :
    state === "closed" && !mayCheckAccess ? "Live generation isn’t available here. You can still save a draft." :
    state === "spent" ? "Generation isn’t available for this account right now." :
    state === "unchecked" ? "Check which models you can use." : statusMessage;
  const statusId = "studio-brief-model-status";
  const neutral = identityAssets[theme === "dark" ? "neutral-dark" : "neutral-light"].path;
  return (
    <section id="studio-brief-model-picker" className={styles.picker} hidden={!open}
      aria-labelledby="studio-brief-model-title" aria-describedby={status ? statusId : undefined}>
      <h2 id="studio-brief-model-title" className="sr-only">Choose a model</h2>
      {status && <p id={statusId} className={styles.status} role="status">{status}</p>}
      <div className={styles.groupList}>
        {groups.map(group => {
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
                {group.models.map((entry, index) => {
                  const parsed = providerSelection.safeParse({ provider: group.id, model: entry.id });
                  if (!parsed.success) return null;
                  const route = parsed.data;
                  const selectable = state === "ready" && verifiedRoutes.some(pair => sameSelection(pair, route));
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
                            <code className={styles.route} id={rowId + "-route"}>{entry.id}</code>
                          </span>
                        </span>
                        {selected && <svg className={styles.selectedMark} aria-hidden="true" viewBox="0 0 16 16"
                          fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                          <path d="m3 8 3 3 7-7" />
                        </svg>}
                        {!selectable && <span className={showUnavailable ? styles.state : "sr-only"}
                          id={rowId + "-state"}>{checking ? "Checking access" : "Unavailable"}</span>}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </section>
          );
        })}
      </div>
      <div className={styles.actions}>
        {mayCheckAccess && (
          <>
            <button type="button" className={styles.quiet} disabled={disabled} aria-disabled={checking || undefined}
              onClick={() => { if (!disabled && !checking) onCheckAccess(); }}>Check account access</button>
            <button type="button" className={styles.quiet} disabled={disabled || checking}
              aria-haspopup="dialog" onClick={event => onProviderSettings(event.currentTarget)}>Provider settings</button>
          </>
        )}
        {(!mayCheckAccess || state === "sign-in") && (
          <Link className={styles.quiet} href="/login" prefetch={false} target="_blank" rel="noopener noreferrer"
            aria-describedby="studio-brief-model-new-tab">Sign in</Link>
        )}
        <Link className={styles.quiet} href="/docs" prefetch={false} target="_blank" rel="noopener noreferrer"
          aria-describedby="studio-brief-model-new-tab">Help and docs</Link>
        <span className="sr-only" id="studio-brief-model-new-tab">Opens in a new tab</span>
      </div>
      <p className={styles.attribution}>Groq is a trademark of Groq LLC and its affiliates. Aftercut is not endorsed by or affiliated with Groq LLC.</p>
    </section>
  );
}
