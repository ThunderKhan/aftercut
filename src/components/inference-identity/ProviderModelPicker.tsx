"use client";

import Image from "next/image";
import { useId, useRef } from "react";

import { resolveInferenceIdentity, resolveProviderIdentity, type IdentityTheme } from "@/services/identity/registry";

import styles from "./provider-model-picker.module.css";

export type ProviderPickerSelection = Readonly<{ providerId: string; modelId: string }>;
export type ProviderPickerModel = Readonly<{
  id: string;
  label?: string;
  availability: "selectable" | "setup-required" | "unavailable";
}>;
export type ProviderPickerGroup = Readonly<{
  id: string;
  label?: string;
  note?: string;
  candidates?: readonly string[];
  candidateLabel?: string;
  models: readonly ProviderPickerModel[];
}>;

type PickerProps = Readonly<{
  providers: readonly ProviderPickerGroup[];
  selection: ProviderPickerSelection | null;
  onChange: (selection: ProviderPickerSelection) => void;
  disabled?: boolean;
  theme?: IdentityTheme;
}>;

const initials: Readonly<Record<string, string>> = {
  xai: "xA", groq: "Gq", google: "G", gemini: "G", openai: "O", anthropic: "A", nvidia: "N",
};

function isCustomGroup(id: string) {
  return id === "custom" || /^custom:[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/iu.test(id);
}

function safeCustomLabel(name: string | undefined) {
  return name?.replace(/\p{Bidi_Control}/gu, "").trim().slice(0, 64) || "Custom provider";
}

function customProviderMonogram(label: string) {
  const letters = label.trim().match(/[\p{L}\p{N}]/gu)?.slice(0, 2);
  return letters?.length ? letters.join("").toUpperCase() : "CP";
}

export function InferenceProviderMark({ hostId, label, theme = "light" }: {
  hostId: string;
  label?: string;
  theme?: IdentityTheme;
}) {
  const custom = isCustomGroup(hostId);
  const mark = resolveProviderIdentity(custom ? "custom" : hostId, theme);
  const providerInitials = Object.hasOwn(initials, hostId) ? initials[hostId] : undefined;
  if (mark.official) {
    return <Image className={styles.mark} src={mark.mark} alt="" width={28} height={28} unoptimized />;
  }
  if (!custom && !providerInitials) {
    return <Image className={styles.mark} src={mark.mark} alt="" width={28} height={28} unoptimized />;
  }
  return (
    <span className={styles.monogram} aria-hidden="true">
      {providerInitials ?? customProviderMonogram(safeCustomLabel(label))}
    </span>
  );
}

export function ProviderModelPicker({ providers, selection, onChange, disabled, theme = "light" }: PickerProps) {
  const base = useId();
  const disclosure = useRef<HTMLDetailsElement>(null);
  const trigger = useRef<HTMLElement>(null);
  const chosen = selection
    ? providers.find(group => group.id === selection.providerId)?.models.find(model => model.id === selection.modelId)
    : undefined;
  const chosenIdentity = selection ? resolveInferenceIdentity(selection.providerId, selection.modelId, theme).model : null;
  const triggerLabel = chosenIdentity && chosenIdentity.name !== "Unknown model" ? chosenIdentity.name : chosen?.label ?? "Choose a model";
  return (
    <fieldset className={styles.picker} disabled={disabled} aria-describedby={base + "-help"} data-identity-theme={theme}>
      <legend>Provider and model</legend>
      <p className={styles.help} id={base + "-help"}>
        Choose a model for this request. A listing doesn’t confirm your access, quota or price.
      </p>
      {selection && (isCustomGroup(selection.providerId) || chosen?.availability !== "selectable") && (
        <p className={styles.help}>The selected model can’t be used here. Choose another before generating.</p>
      )}
      {providers.length === 0 && <p className={styles.help}>No models are configured here.</p>}
      <details ref={disclosure} className={styles.disclosure} onKeyDown={event => {
        if (event.key !== "Escape" || !disclosure.current?.open) return;
        event.stopPropagation();
        disclosure.current.open = false;
        trigger.current?.focus();
      }}>
        <summary ref={trigger} className={styles.trigger}>
          {chosenIdentity && <Image className={styles.rowMark} src={chosenIdentity.mark} alt="" width={22} height={22} unoptimized />}
          <span>{triggerLabel}</span><span className={styles.chevron} aria-hidden="true" />
        </summary>
        <div className={styles.groups}>
        {providers.map((group, groupIndex) => {
          const custom = isCustomGroup(group.id);
          const identity = resolveProviderIdentity(custom ? "custom" : group.id, theme);
          const label = custom ? safeCustomLabel(group.label) : identity.name;
          const groupLabel = base + "-provider-" + groupIndex;
          return (
            <div className={styles.group} role="group" aria-labelledby={groupLabel} key={group.id}>
              <div className={styles.provider}>
                <InferenceProviderMark hostId={group.id} label={label} theme={theme} />
                <span id={groupLabel} dir="auto">{label}{custom && label !== "Custom provider" && <small className={styles.customLabel}>Custom provider</small>}</span>
              </div>
              {group.note && <p className={styles.help}>{group.note}</p>}
              {group.models.length === 0 && <p className={styles.help}>No integrated model</p>}
              {group.candidates && group.candidates.length > 0 && (
                <details>
                  <summary className={styles.help}>{group.candidateLabel ?? "Found in catalog, not verified for your account"} ({group.candidates.length})</summary>
                  <ul className={styles.models} role="list">
                    {group.candidates.map(id => <li key={id}><code className={styles.modelId} dir="ltr">{id}</code></li>)}
                  </ul>
                </details>
              )}
              {group.models.length > 0 && (
                <ul className={styles.models} role="list">
                  {group.models.map((model, modelIndex) => {
                    const detail = resolveInferenceIdentity(custom ? "custom" : group.id, model.id, theme).model;
                    const label = detail.name === "Unknown model" ? model.label?.trim() || detail.rawId || detail.name : detail.name;
                    const availability = custom ? "unavailable" : model.availability;
                    const selectable = availability === "selectable";
                    const checked = selection?.providerId === group.id && selection.modelId === model.id;
                    const nameId = groupLabel + "-model-" + modelIndex;
                    const showRawId = detail.rawId && label !== detail.rawId;
                    const showDetails = detail.developer || showRawId || !selectable;
                    return (
                      <li key={model.id}>
                        <label className={styles.model} data-available={selectable}>
                          <input type="radio" name={base} value={model.id} checked={checked} disabled={disabled || !selectable}
                            aria-labelledby={groupLabel + " " + nameId} aria-describedby={showDetails ? nameId + "-details" : undefined}
                            onChange={() => { if (!disabled && selectable) onChange({ providerId: group.id, modelId: model.id }); }} />
                          <Image className={styles.rowMark} src={detail.mark} alt="" width={22} height={22} unoptimized />
                          <span className={styles.modelDetails}>
                            <span className={styles.modelName} id={nameId} dir="auto">{label}</span>
                            {showDetails && <span id={nameId + "-details"}>
                              {detail.developer && <span className={styles.help}>Model by {detail.developer}</span>}
                              {showRawId && <code className={styles.modelId} dir="ltr">{detail.rawId}</code>}
                              {!selectable && <span className={styles.help}>
                                {availability === "setup-required" ? "Setup required" : "Not available"}
                              </span>}
                            </span>}
                          </span>
                          <span className={styles.check} aria-hidden="true" />
                        </label>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          );
        })}
        </div>
      </details>
      <p className={styles.help}>Provider names identify services, not partnerships. Groq is a trademark of Groq LLC and its affiliates. Aftercut is not endorsed by or affiliated with Groq LLC.</p>
    </fieldset>
  );
}
