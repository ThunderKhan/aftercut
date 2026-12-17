import type { PreviousGuestKit } from "@/browser/guest-project-store";
import { releaseSectionLabels } from "@/services/generation/section-change";

import styles from "./guest-previous-kit-review.module.css";

type Props = {
  previous: PreviousGuestKit;
  hintId: string;
  confirmed: boolean;
  onConfirm: (confirmed: boolean) => void;
  busy: boolean;
};

export function GuestPreviousKitReview({ previous, hintId, confirmed, onConfirm, busy }: Props) {
  return (
    <div className={styles.previous}>
      <details>
        <summary>Read the previous saved kit</summary>
        <dl className={styles.fields}>
          <div><dt>Title ({previous.selectedTitle})</dt><dd dir="auto">{previous.titles[previous.selectedTitle] || "Not set"}</dd></div>
          <div><dt>Description</dt><dd dir="auto">{previous.description || "Not set"}</dd></div>
          <div><dt>Hashtags</dt><dd dir="auto">{previous.hashtags || "None"}</dd></div>
          <div><dt>YouTube tags</dt><dd dir="auto">{previous.tags || "None"}</dd></div>
        </dl>
        <details>
          <summary>Other saved title choices</summary>
          <dl className={styles.fields}>
            {Object.entries(previous.titles).filter(([strategy]) => strategy !== previous.selectedTitle)
              .map(([strategy, title]) => <div key={strategy}><dt>{strategy}</dt><dd dir="auto">{title || "Not set"}</dd></div>)}
          </dl>
        </details>
      </details>
      <p id={hintId}>
        The inputs changed, so this kit can’t be approved or exported.{" "}
        {previous.locks.length > 0
          ? "A replacement keeps your saved locked fields: " + previous.locks.map(section => releaseSectionLabels[section]).join(", ") + "."
          : "Keep any text you need before replacing it."}{" "}
        Only saved edits appear here. Approve the replacement separately.
      </p>
      <label>
        <input type="checkbox" checked={confirmed} disabled={busy} aria-describedby={hintId}
          onChange={event => onConfirm(event.currentTarget.checked)} />
        Replace the previous kit when the new sample saves
      </label>
    </div>
  );
}
