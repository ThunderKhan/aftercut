"use client";

import { useId, useState } from "react";

import { saveStudioAppearance, useStudioAppearance, type StudioAppearance } from "@/browser/studio-appearance";
import { saveStudioBackdropPaused, useStudioBackdropPaused } from "@/browser/studio-backdrop-motion";

import styles from "./appearance-settings.module.css";

const choices = [
  { value: "system", label: "System", detail: "Follow your device" },
  { value: "light", label: "Light", detail: "Always use light colors" },
  { value: "dark", label: "Dark", detail: "Always use dark colors" },
] as const satisfies readonly { value: StudioAppearance; label: string; detail: string }[];

export function AppearanceSettings() {
  const name = useId();
  const appearance = useStudioAppearance();
  const paused = useStudioBackdropPaused();
  const [couldNotSave, setCouldNotSave] = useState(false);
  const [couldNotSaveMotion, setCouldNotSaveMotion] = useState(false);

  return (
    <fieldset className={styles.appearance} aria-describedby={name + "-help"}>
      <legend>Appearance</legend>
      <h2>Color mode</h2>
      <p id={name + "-help"}>Your choice is saved in this browser.</p>
      <div className={styles.options}>
        <div className={styles.segments}>
          {choices.map(({ value, label, detail }) => (
            <label className={styles.option} key={value}>
              <input type="radio" name={name} value={value} checked={appearance === value}
                aria-label={label} aria-describedby={name + "-" + value}
                onChange={() => { setCouldNotSave(!saveStudioAppearance(value)); }} />
              <span className={styles.preview} data-preview={value} aria-hidden="true">
                <span className={styles.sampleRail} /><span className={styles.sampleComposer}><i /><i /></span>
              </span>
              <span className={styles.optionName}>{label}</span>
              <span className={styles.optionDetail} id={name + "-" + value}>{detail}</span>
            </label>
          ))}
        </div>
      </div>
      <p className={couldNotSave ? styles.notSaved : "sr-only"} role="status">
        {couldNotSave ? "The theme changed for this tab. This browser couldn’t remember the setting." : ""}
      </p>
      <section className={styles.motion} aria-labelledby={name + "-motion"}>
        <h3 id={name + "-motion"}>Motion</h3>
        <label className={styles.motionOption}>
          <input type="checkbox" checked={paused} aria-describedby={name + "-motion-help"}
            onChange={event => setCouldNotSaveMotion(!saveStudioBackdropPaused(event.currentTarget.checked))} />
          <span>Pause Studio background motion</span>
        </label>
        <p id={name + "-motion-help"}>Reduced Motion still applies.</p>
        <p className={couldNotSaveMotion ? styles.notSaved : "sr-only"} role="status">
          {couldNotSaveMotion ? "Motion changed in this tab only. This browser couldn’t remember the setting." : ""}
        </p>
      </section>
    </fieldset>
  );
}
