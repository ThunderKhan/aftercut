import { useState } from "react";

import { appendBriefPublicCue, briefImageColorCue, briefReferenceExcerpt } from "@/services/generation/brief-public-cues";
import type { BriefReference } from "./brief-reference-files";
import styles from "./guest-project-create.module.css";

export function BriefPublicReferenceControls({ files, topic, onChange, disabled }: {
  files: readonly BriefReference[];
  topic: string;
  onChange: (value: string) => void;
  disabled: boolean;
}) {
  const [feedback, setFeedback] = useState("");
  if (!files.length) return null;

  const colorCue = briefImageColorCue(files.flatMap(file => file.kind === "image" ?
    file.prepared.artwork.palette.slice(0, 1).map(({ hex }) => hex) : []));
  const excerpts = files.flatMap(file => {
    if (file.kind !== "text" || file.prepared.kind !== "txt") return [];
    return [{ id: file.id, name: file.name, excerpt: briefReferenceExcerpt(file.prepared.text) }];
  });
  if (!colorCue && !excerpts.length) return null;

  function insert(cue: string) {
    const result = appendBriefPublicCue(topic, cue);
    if (result.ok) {
      onChange(result.topic);
      setFeedback("Added to the public topic. You can edit or remove it before sending.");
      return;
    }
    setFeedback({
      topic: "Enter a short public topic before adding a cue.",
      duplicate: "This cue is already in the public topic.",
      length: "There isn’t room for this cue. Shorten the public topic to 280 characters or fewer.",
      cue: "This cue can’t be added. Write a short public summary instead.",
    }[result.reason]);
  }

  return <details className={styles.publicReferences}>
    <summary>Use reference cues (optional)</summary>
    <p>Quick reads only the public topic. Add color cues or an excerpt you’re comfortable sharing. The files and filenames aren’t sent.</p>
    <ul role="list">
      {colorCue && <li>
        <p>{colorCue}</p>
        <button className={styles.quiet} type="button" disabled={disabled} onClick={() => insert(colorCue)}>Add colors to public topic</button>
      </li>}
      {excerpts.map(({ id, name, excerpt }) => <li key={id}>
        <p><bdi>{name}</bdi>{excerpt ? <>: <bdi>{excerpt}</bdi></> : ": No short excerpt available. You can write a public summary instead."}</p>
        {excerpt && <button className={styles.quiet} type="button" disabled={disabled}
          aria-label={"Add excerpt from " + name + " to public topic"}
          onClick={() => insert("Reference excerpt: " + excerpt)}>Add excerpt to public topic</button>}
      </li>)}
    </ul>
    {feedback && <p role="status">{feedback}</p>}
  </details>;
}
