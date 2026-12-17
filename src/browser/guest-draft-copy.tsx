"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";

import { StudioFrame } from "@/app/studio/studio-frame";
import { getGuestProject } from "@/browser/guest-project-store";
import { accountProjectError } from "@/services/account-projects";
import { sampleLanguage, sampleLanguageName } from "@/services/generation/sample-language";
import { previewGuestImport, sameGuestImportReview, type GuestImportPreview } from "@/services/guest-import-plan";
import { guestImportReadiness, guestImportReply, type GuestImportTransportReceipt } from "@/services/guest-import-transport";
import { guestFormatLabel, guestProjectId } from "@/services/guest-project";

import styles from "./guest-draft-copy.module.css";

type Draft =
  | { kind: "loading" | "missing" | "unreadable" }
  | { kind: "review"; preview: GuestImportPreview };

type Account =
  | { kind: "ready"; accountStamp: string }
  | { kind: "unavailable" | "sign-in" | "forbidden" };

type Copy =
  | Account
  | { kind: "idle" | "checking" | "copying" | "source-changed" | "account-changed" | "conflict" | "unconfirmed" }
  | { kind: "confirmed"; receipt: GuestImportTransportReceipt; sameLocalRevision: boolean };

async function readDraft(id: string): Promise<Draft> {
  try {
    // This read checks the row and the active guest together in one readonly
    // transaction. The verified local owner never enters the network request.
    const project = await getGuestProject(id);
    if (!project) return { kind: "missing" };
    const result = previewGuestImport(project, project.owner.id);
    return result.state === "review" ? { kind: "review", preview: result.preview } : { kind: "unreadable" };
  } catch {
    return { kind: "unreadable" };
  }
}

async function readReply(response: Response): Promise<unknown> {
  if (response.headers.get("Content-Type")?.split(";")[0]?.trim().toLowerCase() !== "application/json") return null;
  try { return await response.json(); } catch { return null; }
}

function importRequest(signal: AbortSignal, timeoutMs: number): RequestInit {
  return {
    cache: "no-store",
    mode: "same-origin",
    credentials: "same-origin",
    redirect: "error",
    // Send only the loopback origin. The server rejects a missing or null POST Origin.
    referrerPolicy: "strict-origin",
    signal: AbortSignal.any([signal, AbortSignal.timeout(timeoutMs)]),
  };
}

async function checkAccount(signal: AbortSignal): Promise<Account> {
  try {
    const response = await fetch("/api/import", importRequest(signal, 15_000));
    const body = await readReply(response);
    if (response.status === 200) {
      const parsed = guestImportReadiness.safeParse(body);
      if (parsed.success && parsed.data.available) {
        return { kind: "ready", accountStamp: parsed.data.accountStamp };
      }
    } else {
      const error = accountProjectError.safeParse(body);
      if (response.status === 401 && error.success && error.data.code === "UNAUTHENTICATED") return { kind: "sign-in" };
      if (response.status === 403 && error.success && error.data.code === "FORBIDDEN") return { kind: "forbidden" };
    }
    return { kind: "unavailable" };
  } catch {
    return { kind: "unavailable" };
  }
}

const notices: Record<Copy["kind"], string> = {
  idle: "Check your signed-in account before copying. Account copy is off by default.",
  checking: "Checking whether your signed-in account can receive a draft…",
  ready: "Destination: your signed-in account, verified with two-step authentication.",
  unavailable: "Account copy isn’t available here. Keep working in your browser draft.",
  "sign-in": "Sign in with a verified account and complete its second factor, then check again.",
  forbidden: "Account copy isn’t available from this address. Nothing was uploaded.",
  copying: "Requesting the copy. Leaving this page will not undo a copy that already reached your account.",
  "source-changed": "The browser draft changed. Review the current details and check your account again. Nothing was uploaded.",
  "account-changed": "The account or session changed before the copy could start. Check your account again.",
  conflict: "This guest draft already has an account copy from a different revision. Neither draft was overwritten.",
  unconfirmed: "This copy couldn’t be confirmed. Check drafts in the account you used before trying again.",
  confirmed: "Account copy confirmed.",
};

function DraftDetails({ preview }: { preview: GuestImportPreview }) {
  const draft = preview.parcel.draft;
  const template = sampleLanguage.safeParse(draft.language);
  return (
    <>
      <section aria-labelledby="guest-copy-fields">
        <h2 id="guest-copy-fields">What will be copied</h2>
        <dl className={styles.fields}>
          <div><dt>Topic</dt><dd dir="auto">{draft.topic}</dd></div>
          <div><dt>Format</dt><dd>{guestFormatLabel(draft.type)}</dd></div>
          <div><dt>Language</dt><dd>{template.success ? sampleLanguageName[template.data] : draft.language}</dd></div>
        </dl>
        <p>Only copy the topic if you’re comfortable saving it in your account. Nothing is published.</p>
      </section>
      <section className={styles.omissions} aria-labelledby="guest-copy-omissions">
        <h2 id="guest-copy-omissions">What stays here</h2>
        <p>Private notes, pasted or attached text, artwork, credits and links, source references, preferences, and any kit, edits or approvals aren’t copied.</p>
      </section>
    </>
  );
}

export function GuestDraftCopy({ id }: { id: string }) {
  const [draft, setDraft] = useState<Draft>({ kind: "loading" });
  const [copy, setCopy] = useState<Copy>({ kind: "idle" });
  const operation = useRef<AbortController | null>(null);
  const mayHaveCopied = useRef(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const completion = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    let mounted = true;
    void readDraft(id).then((current) => { if (mounted) setDraft(current); });
    if (document.activeElement === document.body) heading.current?.focus();
    function clearAccess() {
      const pending = operation.current;
      operation.current = null;
      pending?.abort();
      setCopy({ kind: mayHaveCopied.current ? "unconfirmed" : "idle" });
    }
    window.addEventListener("pagehide", clearAccess);
    return () => {
      mounted = false;
      window.removeEventListener("pagehide", clearAccess);
      operation.current?.abort();
      operation.current = null;
    };
  }, [id]);

  useEffect(() => {
    if (copy.kind === "confirmed" && document.activeElement === document.body) completion.current?.focus();
  }, [copy.kind]);

  function anchorDraft(current: Draft, previous: GuestImportPreview): GuestImportPreview | null {
    if (current.kind === "review" && sameGuestImportReview(previous, current.preview)) return current.preview;
    setDraft(current);
    setCopy({ kind: "source-changed" });
    return null;
  }

  async function reviewDestination() {
    if (draft.kind !== "review" || operation.current) return;
    const controller = new AbortController();
    operation.current = controller;
    setCopy({ kind: "checking" });
    try {
      const current = await readDraft(id);
      if (controller.signal.aborted || !anchorDraft(current, draft.preview)) return;
      const destination = await checkAccount(controller.signal);
      if (!controller.signal.aborted) setCopy(destination);
    } finally {
      if (operation.current === controller) operation.current = null;
    }
  }

  async function copyReviewed() {
    if (draft.kind !== "review" || copy.kind !== "ready" || operation.current) return;
    const controller = new AbortController();
    operation.current = controller;
    setCopy({ kind: "copying" });
    let dispatched = false;
    try {
      const destination = await checkAccount(controller.signal);
      if (controller.signal.aborted) return;
      if (destination.kind !== "ready" || destination.accountStamp !== copy.accountStamp) {
        setCopy(destination.kind === "unavailable" ? destination : { kind: "account-changed" });
        return;
      }
      const current = await readDraft(id);
      if (controller.signal.aborted) return;
      const reviewed = anchorDraft(current, draft.preview);
      if (!reviewed) return;

      // The reviewed parcel has only topic/format/language and the exact source
      // revision. The server verifies the authenticated session before any write.
      dispatched = true;
      mayHaveCopied.current = true;
      const response = await fetch("/api/import", {
        ...importRequest(controller.signal, 20_000),
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          schemaVersion: 1, action: "copy-reviewed-draft", accountStamp: copy.accountStamp, parcel: reviewed.parcel,
        }),
      });
      const body = await readReply(response);
      if (controller.signal.aborted) return;

      if (response.status === 409 || response.status === 401 || response.status === 403) {
        const parsed = accountProjectError.safeParse(body);
        if (parsed.success) {
          if (response.status === 409 && parsed.data.code === "IMPORT_CONFLICT") {
            setCopy({ kind: "conflict" });
            return;
          }
          if ((response.status === 409 && parsed.data.code === "STALE") ||
              (response.status === 401 && parsed.data.code === "UNAUTHENTICATED") ||
              (response.status === 403 && parsed.data.code === "FORBIDDEN")) {
            setCopy({ kind: "account-changed" });
            return;
          }
        }
      }
      const accepted = guestImportReply.safeParse(body);
      if ((response.status !== 201 && response.status !== 200) || !accepted.success) {
        setCopy({ kind: "unconfirmed" });
        return;
      }
      const { accountStamp, receipt } = accepted.data;
      const { source } = reviewed.parcel;
      if (accountStamp !== copy.accountStamp || receipt.source.projectId !== source.projectId ||
          receipt.source.revision !== source.revision ||
          (response.status === 201) !== (receipt.disposition === "created")) {
        setCopy({ kind: "unconfirmed" });
        return;
      }

      // A late copy names only the exact reviewed revision; never change local
      // data or show an account link after the verified destination changes.
      const sameAccount = await checkAccount(controller.signal);
      if (controller.signal.aborted) return;
      if (sameAccount.kind !== "ready" || sameAccount.accountStamp !== accountStamp) {
        setCopy({ kind: "unconfirmed" });
        return;
      }
      const latest = await readDraft(id);
      if (controller.signal.aborted) return;
      setCopy({
        kind: "confirmed", receipt,
        sameLocalRevision: latest.kind === "review" && sameGuestImportReview(reviewed, latest.preview),
      });
    } catch {
      if (!controller.signal.aborted) setCopy({ kind: dispatched ? "unconfirmed" : "unavailable" });
    } finally {
      if (operation.current === controller) operation.current = null;
    }
  }

  const canReturnToDraft = draft.kind !== "missing" && guestProjectId.safeParse(id).success;
  const back = canReturnToDraft ? "/studio/project/" + id : "/studio";
  const busy = copy.kind === "checking" || copy.kind === "copying";

  return (
    <StudioFrame title="Copy a guest draft" lead="Review what would leave this browser. The original stays here."
      actionHref={back} actionLabel={canReturnToDraft ? "Back to the draft" : "All projects"} headingRef={heading} compact>
      <article className={styles.review} aria-label="Guest draft copy review">
        {draft.kind === "loading" ? <p className={styles.status} role="status">Opening this browser’s draft…</p>
          : draft.kind !== "review" ? (
            <p className={styles.status} role="status">{draft.kind === "missing"
              ? "This browser no longer has that draft. Return to your guest projects."
              : "This browser’s draft could not be read. Nothing was uploaded."}</p>
          ) : copy.kind === "confirmed" ? (
            <section aria-labelledby="guest-copy-result">
              <h2 id="guest-copy-result" tabIndex={-1} ref={completion} className={styles.resultHeading}>
                {copy.receipt.disposition === "created" ? "Draft copied" : "Draft already copied"}
              </h2>
              <p>{copy.receipt.disposition === "created"
                ? "A new account draft was created from the reviewed details."
                : "That reviewed revision already has an account copy. The account copy was not overwritten."}</p>
              <p>{copy.sameLocalRevision
                ? "This browser’s copy was not changed."
                : "The current browser draft could not be matched to the reviewed revision. This action changed nothing in the browser."}</p>
              <div className={styles.actions}>
                <Link className="studio-primary" href={"/studio/account?project=" + copy.receipt.cloudProjectId}
                  prefetch={false} target="_blank" rel="noopener noreferrer">
                  Open account draft<span className="sr-only"> (opens in a new tab)</span>
                </Link>
              </div>
            </section>
          ) : (
            <>
              <DraftDetails preview={draft.preview} />
              <p id="guest-copy-status" className={styles.status} role="status">{notices[copy.kind]}</p>
              <div className={styles.actions}>
                {(copy.kind === "ready" || copy.kind === "copying") && (
                  <button type="button" className="studio-primary" aria-disabled={busy}
                    aria-describedby="guest-copy-status" onClick={() => { void copyReviewed(); }}>Copy reviewed draft</button>
                )}
                <button type="button" className={copy.kind === "idle" ? "studio-primary" : "guest-quiet"}
                  aria-disabled={busy} aria-describedby="guest-copy-status" onClick={() => { void reviewDestination(); }}>
                  {copy.kind === "idle" || copy.kind === "checking" ? "Check account" : "Check account again"}
                </button>
                {copy.kind === "sign-in" && (
                  <Link className={styles.signIn} href="/login" prefetch={false} target="_blank" rel="noopener noreferrer">
                    Open sign-in<span className="sr-only"> (opens in a new tab)</span>
                  </Link>
                )}
                {(copy.kind === "conflict" || copy.kind === "unconfirmed") && (
                  <Link className="guest-quiet" href="/studio/account" prefetch={false} target="_blank" rel="noopener noreferrer">
                    Check account drafts<span className="sr-only"> (opens in a new tab)</span>
                  </Link>
                )}
              </div>
            </>
          )}
      </article>
    </StudioFrame>
  );
}
