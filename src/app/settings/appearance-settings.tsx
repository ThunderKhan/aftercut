"use client";

import { useId, useState } from "react";

import { saveStudioAppearance, useStudioAppearance, type StudioAppearance } from "@/browser/studio-appearance";

import styles from "./appearance-settings.module.css";

const choices = [
  { value: "system", label: "System" },
  { value: "light", label: "Light" },
  { value: "dark", label: "Dark" },
] as const satisfies readonly { value: StudioAppearance; label: string }[];

export function AppearanceSettings() {
  const name = useId();
  const appearance = useStudioAppearance();
  const [couldNotSave, setCouldNotSave] = useState(false);

  return (
    <fieldset className={styles.appearance} aria-describedby={name + "-help"}>
      <legend>Appearance</legend>
      <p id={name + "-help"}>Your theme is saved in this browser.</p>
      <div className={styles.options}>
        <div className={styles.segments}>
          {choices.map(({ value, label }) => (
            <label className={styles.option} key={value}>
              <input type="radio" name={name} value={value} checked={appearance === value}
                onChange={() => { setCouldNotSave(!saveStudioAppearance(value)); }} />
              <span>{label}</span>
            </label>
          ))}
        </div>
      </div>
      <p className={couldNotSave ? styles.notSaved : "sr-only"} role="status">
        {couldNotSave ? "The theme changed for this tab. This browser couldn’t remember the setting." : ""}
      </p>
    </fieldset>
  );
}
