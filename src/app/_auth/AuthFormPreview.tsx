"use client";

import { useState } from "react";

import styles from "./auth-shell.module.css";

export function AuthFormPreview({ intent }: { intent: "signup" | "login" }) {
  const signup = intent === "signup";
  const prefix = `${intent}-preview`;
  const [showPassword, setShowPassword] = useState(false);

  return (
    <>
      <div className={styles.signupDivider} aria-hidden="true">Form preview</div>
      {/* The preview has no form owner or named fields, so it cannot submit. */}
      <section className={styles.signupFields} aria-label={signup ? "Email signup preview" : "Email sign-in preview"}
        aria-describedby={`${prefix}-note`}>
        <p id={`${prefix}-note`} className={styles.controlNote}>
          Use sample details. Nothing is sent or saved.
        </p>
        {signup && <div className={styles.signupNames}>
          <label htmlFor="signup-preview-first">First name
            <input id="signup-preview-first" type="text" maxLength={160} autoComplete="off" />
          </label>
          <label htmlFor="signup-preview-last">Last name
            <input id="signup-preview-last" type="text" maxLength={160} autoComplete="off" />
          </label>
        </div>}
        <label htmlFor={`${prefix}-email`}>Email
          <input id={`${prefix}-email`} type="email" maxLength={254} autoComplete="off" />
        </label>
        <div className={styles.signupPassword}>
          <label htmlFor={`${prefix}-password`}>Password</label>
          <div className={styles.signupPasswordRow}>
            <input id={`${prefix}-password`} type={showPassword ? "text" : "password"} maxLength={256} autoComplete="off" />
            <button type="button" aria-controls={`${prefix}-password`}
              onClick={() => setShowPassword(visible => !visible)}>
              {showPassword ? "Hide password" : "Show password"}
            </button>
          </div>
        </div>
        <button type="button" className={styles.primary} disabled
          aria-describedby={`${prefix}-note`}>{signup ? "Create account" : "Sign in"}</button>
      </section>
    </>
  );
}
