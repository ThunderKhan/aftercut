"use client";

import { useId, useMemo, useRef, useState } from "react";

import type { GuestProject } from "@/services/guest-project";
import {
  buildLocalEvidenceInventory, localEvidenceScope, localEvidenceScopeKey, resolveLocalEvidence,
} from "@/services/local-evidence";

const previewLimit = 1600;

export function GuestEvidenceLens({ project }: { project: GuestProject }) {
  const [open, setOpen] = useState(false);
  return (
    <details className="guest-evidence-lens studio-brief" onToggle={(event) => setOpen(event.currentTarget.open)}>
      <summary><strong>Evidence lens</strong><span>Local only</span></summary>
      {open && <EvidenceInventory key={localEvidenceScopeKey(localEvidenceScope(project))} project={project} />}
    </details>
  );
}

function EvidenceInventory({ project }: { project: GuestProject }) {
  // The keyed component is scoped to one owner, project, input revision and
  // local capability. Closing it releases the in-memory projection.
  const report = useMemo(() => buildLocalEvidenceInventory(project), [project]);
  const [selected, setSelected] = useState<string | null>(null);
  const [expanded, setExpanded] = useState(false);
  const inspector = useRef<HTMLElement>(null);
  const inspectorId = useId();
  function choose(id: string, focus: boolean) {
    setSelected(id);
    setExpanded(false);
    if (focus) inspector.current?.focus();
  }

  if (!report.ok) return <p className="guest-error" role="alert">Two sources share an identifier. The evidence cannot be resolved safely; nothing was changed.</p>;
  const { inventory } = report;
  const scope = localEvidenceScope(project);
  const resolved = selected ? resolveLocalEvidence(inventory, scope, selected) : null;
  const record = resolved?.ok ? resolved.record : null;
  const group = inventory.texts.find(({ assetId }) => record?.kind === "local-text" && assetId === record.assetId);
  const position = group && record ? group.spanIds.indexOf(record.id) : -1;

  return (
    <div className="evidence-lens-body">
      <p className="guest-context-note">Review what you supplied and what the browser measured. This inventory does not interpret sources, run Deep analysis, read links, or send anything to a model.</p>
      <section className="evidence-lens-row">
        <h2>Creator-supplied context</h2>
        <p>These are your inputs, not independently verified facts.</p>
        <ul className="evidence-lens-index">
          {inventory.supplied.map(({ id, label }) => (
            <li key={id}><button type="button" onClick={() => choose(id, true)} aria-controls={inspectorId}>{label}</button></li>
          ))}
        </ul>
      </section>

      <section className="evidence-lens-row">
        <h2>Local observations</h2>
        {inventory.texts.length === 0 && !inventory.paletteId && <p>Attach TXT, SRT or artwork to inspect measured information. A topic alone is still enough for the Quick sample.</p>}
        {(inventory.texts.length > 0 || inventory.paletteId) && (
          <ul className="evidence-lens-index">
            {inventory.texts.map((item) => (
              <li key={item.assetId}>
                <span>{item.format} · {item.spanIds.length} {item.format === "SRT" ? "parsed cues" : "passages"}</span>
                <button type="button" onClick={() => choose(item.spanIds[0] ?? item.assetId, true)} aria-controls={inspectorId}>
                  {item.label}
                </button>
              </li>
            ))}
            {inventory.paletteId && (
              <li><button type="button" onClick={() => choose(inventory.paletteId ?? "", true)} aria-controls={inspectorId}>Measured artwork palette</button></li>
            )}
          </ul>
        )}
      </section>

      <section className="evidence-lens-inspector" ref={inspector} id={inspectorId} tabIndex={-1} aria-label="Source inspector">
        <div aria-live="polite">
          <h2>Source inspector</h2>
          {!resolved && <p>Choose an item above to inspect its exact local source.</p>}
          {resolved && !resolved.ok && <p role="status">This source is not available for the current draft revision.</p>}
          {record && (
            <>
              <p className="evidence-lens-source-title">{record.label}</p>
              <p className="evidence-lens-source-key">Source reference <code>{record.id}</code></p>
              {(record.kind === "supplied" || record.kind === "local-text") && (
                <>
                  {record.kind === "local-text" && (
                    <p className="evidence-lens-source-key">
                      Text span {record.start}–{record.end}
                      {record.timing && " · Cue " + record.timing.cue + " · " + (record.timing.fromMs / 1000).toFixed(3) + "–" + (record.timing.toMs / 1000).toFixed(3) + " s"}
                    </p>
                  )}
                  <blockquote>{expanded ? record.text : record.text.slice(0, previewLimit)}</blockquote>
                </>
              )}
              {record.kind === "text-asset" && <p>{record.spanCount} passages stored from this file.</p>}
              {record.kind === "local-palette" && (
                <>
                  <p>Colors measured from normalized {record.artwork.width} × {record.artwork.height} artwork. This does not identify subjects or mood.</p>
                  <ul className="evidence-lens-palette">
                    {record.artwork.palette.map(({ hex, percent }) => (
                      <li key={hex}>
                        <span aria-hidden="true" style={{ backgroundColor: hex }} />
                        <code>{hex}</code> · {percent.toFixed(1)}% of measured color weight
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </>
          )}
        </div>
        {record && (record.kind === "supplied" || record.kind === "local-text") && record.text.length > previewLimit && (
          <button type="button" className="guest-quiet" onClick={() => setExpanded((value) => !value)}>
            {expanded ? "Show shorter excerpt" : "Show full passage"}
          </button>
        )}
        {group && position >= 0 && (
          <div className="guest-actions evidence-lens-pager">
            <button type="button" className="guest-quiet" disabled={position === 0} onClick={() => {
              const id = group.spanIds[position - 1]; if (id) choose(id, false);
            }}>Previous</button>
            <p>{position + 1} of {group.spanIds.length}</p>
            <button type="button" className="guest-quiet" disabled={position + 1 === group.spanIds.length} onClick={() => {
              const id = group.spanIds[position + 1]; if (id) choose(id, false);
            }}>Next</button>
          </div>
        )}
      </section>

      {inventory.unvisitedReferences.length > 0 && (
        <section className="evidence-lens-row">
          <h2>Reference links</h2>
          <p>Saved as you entered them. Aftercut has not opened them or used them as evidence.</p>
          <ul>{inventory.unvisitedReferences.map(({ id, url }) => <li key={id}><code>{url}</code></li>)}</ul>
        </section>
      )}

      <section className="evidence-lens-row">
        <h2>Protected facts</h2>
        {inventory.constraints.length
          ? <ul className="evidence-lens-unknowns">{inventory.constraints.map((item, index) => <li key={index}>{item}</li>)}</ul>
          : <p>No protected facts are saved in this draft. Nothing is inferred from an empty field.</p>}
      </section>

      <section className="evidence-lens-row">
        <h2>Still unknown</h2>
        <ul className="evidence-lens-unknowns">{inventory.unknowns.map((item) => <li key={item}>{item}</li>)}</ul>
      </section>
    </div>
  );
}
