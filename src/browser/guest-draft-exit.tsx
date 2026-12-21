"use client";

import { useEffect, useId, useRef, type RefObject } from "react";
import { useRouter } from "next/navigation";

export function useGuestDraftExit({ dirty, heading, description, onDiscard, guardDocument = false }: {
  dirty: boolean;
  heading: RefObject<HTMLHeadingElement | null>;
  description: string;
  onDiscard?: () => void;
  guardDocument?: boolean;
}) {
  const router = useRouter();
  const id = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const keepEditing = useRef<HTMLButtonElement>(null);
  const previousFocus = useRef<HTMLElement | null>(null);
  const pendingExit = useRef<(() => void) | null>(null);
  const allowDocumentExit = useRef(false);

  useEffect(() => {
    if (!dirty || !guardDocument) return;
    function beforeUnload(event: BeforeUnloadEvent) {
      if (allowDocumentExit.current) return;
      event.preventDefault();
      event.returnValue = "";
    }
    window.addEventListener("beforeunload", beforeUnload);
    return () => window.removeEventListener("beforeunload", beforeUnload);
  }, [dirty, guardDocument]);

  function guardAction(action: () => void) {
    const target = dialog.current;
    if (!dirty || !target) return false;
    if (target.open) return true;
    pendingExit.current = action;
    const active = document.activeElement;
    previousFocus.current = active instanceof HTMLElement && active !== document.body ? active : null;
    target.returnValue = "";
    target.showModal();
    keepEditing.current?.focus();
    return true;
  }

  function guardExit(event: { preventDefault: () => void }, href: string) {
    if (guardAction(() => router.push(href))) event.preventDefault();
  }

  function allowExit() {
    allowDocumentExit.current = true;
  }

  function restoreFocus(target: HTMLDialogElement) {
    // A queued close from a previous interaction must not clear a new exit.
    if (target.open) return;
    const active = previousFocus.current;
    previousFocus.current = null;
    pendingExit.current = null;
    if (target.returnValue === "discard") return;
    // Native close can restore focus before the queued close event. Respect
    // a subsequent keyboard move, but recover if the opener became hidden.
    const focused = document.activeElement;
    if (focused && focused !== document.body && focused !== active && !target.contains(focused)) return;
    if (active?.isConnected && focused !== active) active.focus();
    // A mobile navigation disclosure can collapse while the dialog is open.
    if (!active || document.activeElement !== active) heading.current?.focus();
  }

  const prompt = (
    <dialog ref={dialog} className="guest-dialog" aria-labelledby={id + "-title"} aria-describedby={id + "-help"}
      onClose={event => restoreFocus(event.currentTarget)}>
      <h2 id={id + "-title"}>Leave without saving?</h2>
      <p id={id + "-help"} className="guest-detail-meta">{description}</p>
      <div className="guest-actions">
        <button ref={keepEditing} type="button" className="studio-primary" onClick={() => dialog.current?.close()}>Keep editing</button>
        <button type="button" className="guest-quiet guest-delete-trigger" onClick={() => {
          const exit = pendingExit.current;
          if (!exit) return;
          onDiscard?.();
          allowExit();
          dialog.current?.close("discard");
          exit();
        }}>Discard and leave</button>
      </div>
    </dialog>
  );

  return { guardExit, guardAction, allowExit, prompt };
}
