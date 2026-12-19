"use client";

import Image from "next/image";
import Link from "next/link";
import type { RefObject } from "react";

import type { ModelAccess } from "@/app/settings/model-access";
import { providerCatalog, providerSelection, type NamedProviderSelection } from "@/services/generation/provider-catalog";
import { briefProviderBrandMarks, identityAssets } from "@/services/identity/asset-manifest";
import { resolveInferenceIdentity, resolveProviderIdentity, type IdentityTheme } from "@/services/identity/registry";

import styles from "./brief-model-picker.module.css";

type Props = {
  dialogRef: RefObject<HTMLDialogElement | null>;
  onClose: () => void;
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
  dialogRef, onClose, onSelect, selection, verifiedRoutes, state, statusMessage, mayCheckAccess,
  onCheckAccess, onProviderSettings, theme, disabled = false,
}: Props) {
  const checking = state === "checking";
  const neutral = identityAssets[theme === "dark" ? "neutral-dark" : "neutral-light"].path;
  return (
    <dialog ref={dialogRef} id="studio-brief-model-picker" className={styles.drawer}
      aria-labelledby="studio-brief-model-title" aria-describedby="studio-brief-model-description" onClose={onClose}>
      <div className={styles.header}>
        <h2 id="studio-brief-model-title" tabIndex={-1}>Choose a model</h2>
        <button type="button" className={styles.quiet} onClick={() => dialogRef.current?.close()}>Close</button>
      </div>
      <p id="studio-brief-model-description" className={styles.description}>
        Models listed here are not automatically available. Only routes verified for your account can be selected.
      </p>
      <p className={styles.status} role="status">{statusMessage}</p>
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
                  const modelMark = mark !== neutral ? mark : provider.official ? provider.mark : neutral;
                  const rowId = providerId + "-" + index;
                  return (
                    <li key={entry.id}>
                      <button type="button" className={styles.row} aria-labelledby={rowId + "-label"}
                        aria-describedby={rowId + "-route " + rowId + "-state"} aria-pressed={selected}
                        disabled={disabled || !selectable}
                        onClick={() => {
                          if (disabled || !selectable) return;
                          onSelect(route);
                          dialogRef.current?.close();
                        }}>
                        <Image className={styles.modelMark} src={modelMark} alt="" width={24} height={24} unoptimized />
                        <span>
                          <span className={styles.label} id={rowId + "-label"}>{entry.displayName}</span>
                          <code className={styles.route} id={rowId + "-route"}>{entry.id}</code>
                        </span>
                        <span className={styles.state} id={rowId + "-state"}>
                          {selected ? "Selected" : selectable ? "Verified" : checking ? "Checking access" : "Unavailable"}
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
      <div className={styles.actions}>
        {mayCheckAccess && (
          <>
            <button type="button" className={styles.quiet} disabled={disabled || checking}
              onClick={onCheckAccess}>Check account access</button>
            <button type="button" className={styles.quiet} disabled={disabled || checking}
              onClick={event => onProviderSettings(event.currentTarget)}>Provider settings</button>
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
    </dialog>
  );
}
