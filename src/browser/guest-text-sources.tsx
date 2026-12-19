"use client";

import { useRef, useState, type ChangeEvent, type FormEvent } from "react";

import {
  preparePrivateTextSource, privateTextByteLimit, privateTextBytes, privateTextSourceLimit, privateTextTotalByteLimit,
  readPrivateTextEvidence, textRetention, TextSourceError,
  type PreparedTextSource, type PrivateTextSource, type TextRetention,
} from "@/services/private-text";

type MutationReply = { ok: true } | { ok: false; message: string };
type Snippet = {
  key: string;
  text: string;
  evidenceId?: string;
  timing?: NonNullable<PreparedTextSource["spans"][number]["timing"]>;
};

function cueTime(ms: number) {
  const hours = Math.floor(ms / 3_600_000);
  const minutes = Math.floor(ms / 60_000) % 60;
  const seconds = Math.floor(ms / 1000) % 60;
  const part = (value: number) => String(value).padStart(2, "0");
  return part(hours) + ":" + part(minutes) + ":" + part(seconds) + "," + String(ms % 1000).padStart(3, "0");
}

function TextPassages({ passages }: { passages: Snippet[] }) {
  const [expanded, setExpanded] = useState(false);
  return (
    <>
      <ol className="private-text-passages">
        {(expanded ? passages : passages.slice(0, 3)).map(({ key, timing, text, evidenceId }) => (
          <li key={key}>
            {timing && <p className="private-text-timing">Cue {timing.cue} · {cueTime(timing.fromMs)} to {cueTime(timing.toMs)}</p>}
            <p className="private-text-excerpt">{text}</p>
            {evidenceId && <p className="private-text-id">Source <code>{evidenceId}</code></p>}
          </li>
        ))}
      </ol>
      {passages.length > 3 && <button type="button" className="guest-quiet" aria-expanded={expanded} onClick={() => setExpanded((value) => !value)}>
        {expanded ? "Show fewer passages" : "Show all " + passages.length + " passages"}
      </button>}
    </>
  );
}

export function GuestTextSources({
  sources, attach, remove,
}: {
  sources: readonly PrivateTextSource[];
  attach: (prepared: PreparedTextSource, retention: TextRetention) => Promise<MutationReply>;
  remove: (id: string) => Promise<MutationReply>;
}) {
  const [candidate, setCandidate] = useState<PreparedTextSource | null>(null);
  const [retention, setRetention] = useState("");
  const [confirm, setConfirm] = useState<string | null>(null);
  const [pending, setPending] = useState<"reading" | "attaching" | "removing" | null>(null);
  const [notice, setNotice] = useState<{ ok: boolean; message: string } | null>(null);
  const busy = useRef(false);

  async function pick(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = "";
    if (!file || busy.current) return;
    // A rejected replacement must not leave the previous file queued to attach.
    setCandidate(null);
    setRetention("");
    setConfirm(null);
    setNotice(null);
    if (file.size > privateTextByteLimit || !file.size) {
      setNotice({ ok: false, message: file.size ? "This note is too large. Try splitting it into smaller text files." : "Choose a file with some text in it." });
      return;
    }

    if (privateTextBytes(sources) + file.size > privateTextTotalByteLimit) {
      setNotice({ ok: false, message: "These notes are too large together. Remove one or attach a shorter note." });
      return;
    }

    busy.current = true;
    setPending("reading");
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      const prepared = preparePrivateTextSource(file.name, file.type, bytes);
      setCandidate(prepared);
    } catch (error) {
      setNotice({ ok: false, message: error instanceof TextSourceError ? error.message : "Could not read this file." });
    } finally {
      busy.current = false;
      setPending(null);
    }
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!candidate || busy.current) return;
    const choice = textRetention.safeParse(retention);
    if (!choice.success) {
      setNotice({ ok: false, message: "Choose a local retention option before attaching this copy." });
      return;
    }
    busy.current = true;
    setPending("attaching");
    try {
      const result = await attach(candidate, choice.data);
      setNotice(result.ok ? { ok: true, message: "Text attached privately in this browser." } : result);
      if (result.ok) { setCandidate(null); setRetention(""); }
    } catch {
      setNotice({ ok: false, message: "Could not attach this file. Your existing sources were not changed." });
    } finally {
      busy.current = false;
      setPending(null);
    }
  }

  async function detach(id: string) {
    if (confirm !== id || busy.current) return;
    busy.current = true;
    setPending("removing");
    try {
      const result = await remove(id);
      setNotice(result.ok ? { ok: true, message: "The saved text and its references were removed." } : result);
      if (result.ok) setConfirm(null);
    } catch {
      setNotice({ ok: false, message: "Could not remove this source. Your saved copy was not changed." });
    } finally {
      busy.current = false;
      setPending(null);
    }
  }

  return (
    <details className="guest-context private-text studio-brief">
      <summary>
        <span className="studio-marker">Optional / Files</span>
        <strong>Private text sources</strong>
      </summary>
      <p className="guest-context-note" id="private-text-terms">Files are read on this device. Only normalized text and source spans are kept after you attach a copy. No provider receives anything here; review the actual provider’s terms and explicitly approve any separate transfer in the future.</p>
      <div className="studio-field">
        <label htmlFor="private-text-file">Choose a UTF-8 TXT or SRT file</label>
        <input id="private-text-file" type="file" accept=".txt,.srt,text/plain,application/x-subrip"
          onChange={pick} disabled={Boolean(pending) || sources.length >= privateTextSourceLimit || privateTextBytes(sources) >= privateTextTotalByteLimit}
          aria-describedby="private-text-limits private-text-terms" />
        <p id="private-text-limits">Up to 256 KB per note and 2 MB total. {sources.length} of {privateTextSourceLimit} local text sources attached.</p>
      </div>
      {pending === "reading" && <p className="guest-message" role="status">Reading and checking the file on this device…</p>}
      {candidate && (
        <form className="private-text-candidate" onSubmit={save} aria-busy={pending === "attaching"}>
          <p className="studio-marker">Preview / Not attached</p>
          <h3>{candidate.name}</h3>
          <TextPassages key={candidate.name + ":" + candidate.bytes} passages={candidate.spans.map(({ start, end, timing }) => ({
            key: String(start), text: candidate.text.slice(start, end), ...(timing ? { timing } : {}),
          }))} />
          <div className="studio-field">
            <label htmlFor="private-text-retention">When should the saved copy be removed?</label>
            <select id="private-text-retention" required value={retention} disabled={Boolean(pending)} onChange={(event) => setRetention(event.target.value)}
              aria-describedby="private-text-retention-help">
              <option value="">Choose a retention option</option>
              <option value="after-analysis">After a separately approved analysis</option>
              <option value="until-removed">When I remove it or delete the project</option>
            </select>
            <p id="private-text-retention-help">This flow does not analyze files. You can remove any saved copy here before analysis.</p>
          </div>
          <div className="guest-actions">
            <button className="studio-primary" type="submit" disabled={Boolean(pending)}>{pending === "attaching" ? "Attaching…" : "Attach private copy"}</button>
            <button className="guest-quiet" type="button" disabled={Boolean(pending)} onClick={() => { setCandidate(null); setRetention(""); setNotice(null); }}>Discard preview</button>
          </div>
        </form>
      )}
      {notice && <p className={notice.ok ? "guest-message" : "guest-error"} role={notice.ok ? "status" : "alert"}>{notice.message}</p>}
      {sources.length > 0 && (
        <ul className="private-text-saved">
          {sources.map((source) => (
            <li key={source.id}>
              <details>
                <summary><strong>{source.name}</strong> · {source.spans.length} {source.kind === "srt" ? "cues" : "passages"}</summary>
                <p className="guest-context-note">{source.retention === "after-analysis" ? "Retention: remove after approved analysis." : "Retention: keep until you remove it."}</p>
                <TextPassages passages={readPrivateTextEvidence(source).map(({ id, text, timing }) => ({
                  key: id, evidenceId: id, text, ...(timing ? { timing } : {}),
                }))} />
              </details>
              {confirm === source.id ? (
                <div className="private-text-confirm">
                  <p>Remove this saved copy and its source references from this browser?</p>
                  <div className="guest-actions">
                    <button className="guest-quiet" type="button" disabled={Boolean(pending)} onClick={() => setConfirm(null)}>Cancel</button>
                    <button className="guest-danger" type="button" disabled={Boolean(pending)} onClick={() => void detach(source.id)}>
                      {pending === "removing" ? "Removing…" : "Remove saved source"}
                    </button>
                  </div>
                </div>
              ) : (
                <button className="guest-quiet" type="button" disabled={Boolean(pending)} onClick={() => setConfirm(source.id)} aria-label={"Remove " + source.name}>Remove</button>
              )}
            </li>
          ))}
        </ul>
      )}
    </details>
  );
}
