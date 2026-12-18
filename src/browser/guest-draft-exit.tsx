"use client";

import { useEffect, useId, useRef, type RefObject } from "react";
import { useRouter } from "next/navigation";

export function useGuestDraftExit({ dirty, heading, description, guardDocument = false }: {
  dirty: boolean;
  heading: RefObject<HTMLHeadingElement | null>;
  description: string;
  guardDocument?: boolean;
}) {
  const router = useRouter();
  const id = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const keepEditing = useRef<HTMLButtonElement>(null);
  const previousFocus = useRef<HTMLElement | null>(null);
  const pendingHref = useRef<string | null>(null);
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

  function guardExit(event: { preventDefault: () => void }, href: string) {
    const target = dialog.current;
    if (!dirty || !target) return;
    event.preventDefault();
    if (target.open) return;
    pendingHref.current = href;
    const active = document.activeElement;
    previousFocus.current = active instanceof HTMLElement && active !== document.body ? active : null;
    target.returnValue = "";
    target.showModal();
    keepEditing.current?.focus();
  }

  function allowExit() {
    allowDocumentExit.current = true;
  }

  function restoreFocus(target: HTMLDialogElement) {
    const active = previousFocus.current;
    previousFocus.current = null;
    pendingHref.current = null;
    if (target.returnValue === "discard") return;
    if (active?.isConnected) active.focus();
    // A mobile navigation disclosure can collapse while the dialog is open.
    if (document.activeElement !== active) heading.current?.focus();
  }

  const prompt = (
    <dialog ref={dialog} className="guest-dialog" aria-labelledby={id + "-title"} aria-describedby={id + "-help"}
      onClose={event => restoreFocus(event.currentTarget)}>
      <h2 id={id + "-title"}>Leave without saving?</h2>
      <p id={id + "-help"} className="guest-detail-meta">{description}</p>
      <div className="guest-actions">
        <button ref={keepEditing} type="button" className="studio-primary" onClick={() => dialog.current?.close()}>Keep editing</button>
        <button type="button" className="guest-quiet guest-delete-trigger" onClick={() => {
          const href = pendingHref.current;
          if (!href) return;
          allowExit();
          dialog.current?.close("discard");
          router.push(href);
        }}>Discard and leave</button>
      </div>
    </dialog>
  );

  return { guardExit, allowExit, prompt };
}
