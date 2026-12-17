"use client";

import { useId, useState } from "react";

import { saveStudioAppearance, useStudioAppearance, type StudioAppearance } from "@/browser/studio-appearance";

import styles from "./appearance-settings.module.css";

const choices = [
  { value: "system", label: "System", detail: "Follow this device" },
  { value: "light", label: "Light", detail: "Warm paper" },
  { value: "dark", label: "Dark", detail: "Warm charcoal" },
] as const satisfies readonly { value: StudioAppearance; label: string; detail: string }[];

export function AppearanceSettings() {
  const name = useId();
  const appearance = useStudioAppearance();
  const [couldNotSave, setCouldNotSave] = useState(false);

  return (
    <fieldset className={styles.appearance} aria-describedby={name + "-help"}>
      <legend>Appearance</legend>
      <p id={name + "-help"}>Applies to Studio and Settings in this browser. The landing page stays light.</p>
      <div className={styles.options}>
        {choices.map(({ value, label, detail }) => (
          <label className={styles.option} key={value}>
            <input type="radio" name={name} value={value} checked={appearance === value}
              aria-labelledby={name + "-" + value + "-label"} aria-describedby={name + "-" + value + "-detail"}
              onChange={() => { setCouldNotSave(!saveStudioAppearance(value)); }} />
            <span><span id={name + "-" + value + "-label"}>{label}</span>
              <small id={name + "-" + value + "-detail"}>{detail}</small></span>
          </label>
        ))}
      </div>
      <p className={couldNotSave ? styles.notSaved : "sr-only"} role="status">
        {couldNotSave ? "The theme changed for this tab. This browser couldn’t remember the setting." : ""}
      </p>
    </fieldset>
  );
}
