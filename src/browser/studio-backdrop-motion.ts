"use client";

import { useSyncExternalStore } from "react";

const storageKey = "aftercut.studio.backdrop-motion.v1";
const changeEvent = "aftercut:studio-backdrop-motion";
let tabPreference: boolean | null = null;

function readPaused() {
  if (tabPreference !== null) return tabPreference;
  try {
    return window.localStorage.getItem(storageKey) === "paused";
  } catch {
    return false;
  }
}

function subscribe(notify: () => void) {
  function onStorage(event: StorageEvent) {
    if (event.key === storageKey || event.key === null) notify();
  }

  window.addEventListener(changeEvent, notify);
  window.addEventListener("storage", onStorage);
  window.addEventListener("pageshow", notify);
  return () => {
    window.removeEventListener(changeEvent, notify);
    window.removeEventListener("storage", onStorage);
    window.removeEventListener("pageshow", notify);
  };
}

const serverPaused = () => false;

export function useStudioBackdropPaused() {
  return useSyncExternalStore(subscribe, readPaused, serverPaused);
}

export function saveStudioBackdropPaused(paused: boolean): boolean {
  let persisted = true;
  try {
    if (paused) window.localStorage.setItem(storageKey, "paused");
    else window.localStorage.removeItem(storageKey);
    tabPreference = null;
  } catch {
    tabPreference = paused;
    persisted = false;
  }
  window.dispatchEvent(new Event(changeEvent));
  return persisted;
}
