"use client";

import { useSyncExternalStore, type ReactNode } from "react";

const storageKey = "aftercut.studio.appearance.v1";
const changeEvent = "aftercut:studio-appearance";
const darkQuery = "(prefers-color-scheme: dark)";

export type StudioAppearance = "system" | "light" | "dark";
type StudioScheme = Exclude<StudioAppearance, "system">;

let tabAppearance: StudioAppearance | null = null;

function selectedAppearance(): StudioAppearance {
  if (tabAppearance !== null) return tabAppearance;
  try {
    const value = window.localStorage.getItem(storageKey);
    if (value === "light" || value === "dark" || value === "system") return value;
  } catch {
    // In browsers that disable storage, System is still a usable default.
  }
  return "system";
}

function subscribeAppearance(notify: () => void) {
  function onStorage(event: StorageEvent) {
    if (event.key === storageKey || event.key === null) notify();
  }
  window.addEventListener("storage", onStorage);
  window.addEventListener(changeEvent, notify);
  window.addEventListener("pageshow", notify);
  window.addEventListener("focus", notify);
  return () => {
    window.removeEventListener("storage", onStorage);
    window.removeEventListener(changeEvent, notify);
    window.removeEventListener("pageshow", notify);
    window.removeEventListener("focus", notify);
  };
}

const serverAppearance = (): StudioAppearance => "system";
const serverScheme = (): StudioScheme => "light";

export function useStudioAppearance() {
  return useSyncExternalStore(subscribeAppearance, selectedAppearance, serverAppearance);
}

export function saveStudioAppearance(value: StudioAppearance): boolean {
  let saved = true;
  try {
    window.localStorage.setItem(storageKey, value);
    tabAppearance = null;
  } catch {
    // Keep the choice usable for this tab without pretending it survives reload.
    tabAppearance = value;
    saved = false;
  }
  window.dispatchEvent(new Event(changeEvent));
  return saved;
}

function subscribeSystem(notify: () => void) {
  const system = window.matchMedia(darkQuery);
  system.addEventListener("change", notify);
  return () => system.removeEventListener("change", notify);
}

function systemScheme(): StudioScheme {
  return window.matchMedia(darkQuery).matches ? "dark" : "light";
}

/** Resolve presentation variants for marks only. CSS controls the workspace's first paint. */
export function useStudioScheme(): StudioScheme {
  const appearance = useStudioAppearance();
  const system = useSyncExternalStore(subscribeSystem, systemScheme, serverScheme);
  return appearance === "system" ? system : appearance;
}

function applyOnMount(node: HTMLDivElement | null) {
  // Correct an explicit choice during hydration/route commit; do not mutate
  // the document root or install an inline blocking script for public pages.
  if (node) node.dataset.studioAppearance = selectedAppearance();
}

export function StudioAppearanceScope({ children, palette }: { children: ReactNode; palette?: "studio" }) {
  const appearance = useStudioAppearance();
  return <div className={palette === "studio" ? "studio-appearance studio-palette" : "studio-appearance"} data-studio-appearance={appearance} ref={applyOnMount}>{children}</div>;
}
