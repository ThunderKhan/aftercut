"use client";

import { useRef, useState } from "react";
import { editorialStorageLimits } from "@/services/editorial-kit";
import copySurface from "./release-copy-surface.module.css";

export function MetadataChips({ field, value, guidance, onEdit }: {
  field: "hashtags" | "tags"; value: string; onEdit: (text: string) => void;
  guidance: { id: string; "aria-invalid": boolean | undefined; "aria-describedby": string | undefined };
}) {
  const input = useRef<HTMLTextAreaElement>(null);
  const [editing, setEditing] = useState(false);
  const hash = field === "hashtags";
  const items = value.split(hash ? /\s+/u : /\r?\n/u).map(item => item.trim()).filter(Boolean);
  const expanded = editing || guidance["aria-invalid"] || !items.length;
  return <div className={copySurface.tokens}>
    {!expanded && <>
      {items.map((item, index) => <button key={index} type="button" className={copySurface.token}
        data-hash={hash} aria-label={"Remove " + item} onClick={() => {
          const next = items.filter((_, i) => i !== index);
          onEdit(next.join(hash ? " " : "\n"));
          if (!next.length) input.current?.focus();
          else if (index === next.length) input.current?.parentElement?.querySelectorAll("button")[index - 1]?.focus();
        }}>{item}<span aria-hidden="true">×</span></button>)}
      <button type="button" className={copySurface.add} onClick={() => {
        input.current?.focus();
        input.current?.setSelectionRange(value.length, value.length);
      }} aria-label={hash ? "Edit hashtags" : "Edit YouTube tags"}>+ Edit</button>
    </>}
    <textarea ref={input} {...guidance} dir="auto" placeholder={hash ? "#Hashtag" : "One tag per line"} rows={2} value={value}
      className={expanded ? copySurface.raw : "sr-only"} maxLength={editorialStorageLimits[field]}
      onFocus={() => setEditing(true)} onBlur={() => setEditing(false)}
      onChange={event => onEdit(event.currentTarget.value)}
      onPaste={event => {
        const text = event.clipboardData.getData("text/plain");
        if (!text.includes(",")) return;
        event.preventDefault();
        const target = event.currentTarget;
        const insertion = text.split(",").map(item => item.trim()).join(hash ? " " : "\n");
        const next = value.slice(0, target.selectionStart) + insertion + value.slice(target.selectionEnd);
        if (next.length <= editorialStorageLimits[field]) onEdit(next);
      }} />
  </div>;
}
