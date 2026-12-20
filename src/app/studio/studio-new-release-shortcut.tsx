"use client";

import { useEffect } from "react";

const nativePicker = "select, input[list], input:is([type='file'], [type='date'], [type='datetime-local'], [type='month'], [type='week'], [type='time'], [type='color'])";
const markedLink = "a[data-studio-new-release]";
const openModal = "dialog[open], [aria-modal='true']";

function visible(element: Element) {
  return element.getClientRects().length > 0 && getComputedStyle(element).visibility === "visible";
}

export function StudioNewReleaseShortcut({ onNewRelease }: { onNewRelease: (() => boolean) | undefined }) {
  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.defaultPrevented || event.repeat || event.isComposing || event.keyCode === 229 ||
        !event.ctrlKey || !event.shiftKey || event.altKey || event.metaKey || event.key.toLowerCase() !== "o") return;

      const path = window.location.pathname;
      if ((path !== "/studio" && !path.startsWith("/studio/")) || !document.hasFocus() ||
        document.activeElement?.closest(nativePicker) ||
        (event.target instanceof Element && event.target.closest(nativePicker)) ||
        [...document.querySelectorAll(openModal)].some(visible)) return;

      if (onNewRelease) {
        if (onNewRelease()) event.preventDefault();
        return;
      }

      const links = [...document.querySelectorAll<HTMLAnchorElement>(markedLink)];
      const link = links.find(visible) ?? links.find(candidate => {
        // The normal route link still exists in the closed mobile Workspace disclosure.
        const disclosure = candidate.closest("details");
        return disclosure && visible(disclosure);
      });
      if (!link) return;

      event.preventDefault();
      link.click();
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onNewRelease]);

  return null;
}
