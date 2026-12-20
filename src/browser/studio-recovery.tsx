"use client";

import { useEffect, useImperativeHandle, useRef, useState, type Ref } from "react";
import { z } from "zod";
import { manualCopyFields } from "@/services/editorial-kit";
import { guestTopicLimit } from "@/services/guest-project";
import { byokTopicLength } from "@/services/generation/byok-quick";
import { contextScalarFields } from "@/services/release-context";

const key = "aftercut:studio:tab-text:v1";
const snapshot = z.strictObject({
  brief: z.string().max(contextScalarFields[0][2]),
  topic: z.string().max(byokTopicLength),
  name: z.string().max(guestTopicLimit),
  manual: manualCopyFields,
  generated: manualCopyFields.nullable(),
});
type Snapshot = z.infer<typeof snapshot>;

export function StudioRecovery({ value, onRestore, blocked, ref }: {
  ref: Ref<(includePrevious?: boolean) => void>;
  value: Snapshot; onRestore: (saved: Snapshot) => void; blocked: boolean;
}) {
  const [mode, setMode] = useState<"off" | "offer" | "on" | "error">("off");
  const generation = useRef(0);
  const [saved, setSaved] = useState("");
  const serialized = JSON.stringify(value);
  const occupied = Boolean(value.brief || value.topic || value.name || value.generated || Object.values(value.manual).some(Boolean));
  useEffect(() => {
    function check() {
      try { if (sessionStorage.getItem(key)) setMode("offer"); }
      catch { setMode("error"); }
    }
    check();
  }, []);
  useEffect(() => {
    if (mode !== "on") return;
    const writer = generation.current;
    function save() {
      if (writer !== generation.current) return;
      try {
        if (occupied) sessionStorage.setItem(key, serialized);
        else sessionStorage.removeItem(key);
        setSaved(serialized);
      } catch { setMode("error"); }
    }
    const timer = window.setTimeout(save, 400);
    window.addEventListener("pagehide", save);
    return () => {
      generation.current++;
      window.clearTimeout(timer);
      window.removeEventListener("pagehide", save);
    };
  }, [mode, occupied, serialized]);
  useImperativeHandle(ref, () => (includePrevious = false) => {
    if (includePrevious || mode === "on") clear();
  });
  function clear() {
    generation.current++;
    try { sessionStorage.removeItem(key); setSaved(""); setMode("off"); }
    catch { setMode("error"); }
  }
  function restore() {
    try {
      const data = snapshot.parse(JSON.parse(sessionStorage.getItem(key) ?? "null"));
      onRestore(data);
      setMode("on");
    } catch { setMode("error"); }
  }
  return <div>
    {mode === "off" && <button type="button" onClick={() => setMode("on")}>Enable tab autosave</button>}
    {mode === "offer" && <button type="button" disabled={blocked || occupied} onClick={restore}>Restore previous text</button>}
    {mode === "offer" && occupied && <span> Start with an empty draft to restore.</span>}
    {mode === "on" && <span aria-live="polite">{!occupied ? "Tab autosave on" : saved === serialized ? "Text saved in this tab" : "Saving text…"}</span>}
    {mode === "error" && <span role="alert">Recovery unavailable. Save your draft manually.</span>}
    {mode !== "off" && <button type="button" onClick={clear}>Clear tab backup</button>}
    <p>Optional recovery after reload. Stores the brief, topic and copy in this browser tab, including across account changes. Files and approvals stay out. Clear before sharing this device.</p>
  </div>;
}
