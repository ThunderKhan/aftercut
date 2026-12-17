"use client";

import { useState } from "react";

import styles from "./auth-shell.module.css";

export function AuthFormPreview({ intent }: { intent: "signup" | "login" }) {
  const signup = intent === "signup";
  const prefix = `${intent}-preview`;
  const [showPassword, setShowPassword] = useState(false);

  return (
    <>
      <div className={styles.signupDivider} aria-hidden="true">or</div>
      {/* The preview has no form owner or named fields, so it cannot submit. */}
      <section className={styles.signupFields} aria-label={signup ? "Email signup preview" : "Email sign-in preview"}
        aria-describedby={`${prefix}-note`}>
        <p id={`${prefix}-note`} className={styles.srOnly}>
          Use sample details. Nothing is sent or saved.
        </p>
        {signup && <div className={styles.signupNames}>
          <label htmlFor="signup-preview-first">First name
            <input id="signup-preview-first" placeholder="John" type="text" maxLength={160} autoComplete="off" />
          </label>
          <label htmlFor="signup-preview-last">Last name
            <input id="signup-preview-last" placeholder="Doe" type="text" maxLength={160} autoComplete="off" />
          </label>
        </div>}
        <label htmlFor={`${prefix}-email`}>Email
          <input id={`${prefix}-email`} type="email" spellCheck={false} placeholder="john.doe@example.com" maxLength={254} autoComplete="off" />
        </label>
        <div className={styles.signupPassword}>
          <label htmlFor={`${prefix}-password`}>Password</label>
          <div className={styles.signupPasswordRow}>
            <input id={`${prefix}-password`} type={showPassword ? "text" : "password"} maxLength={256} autoComplete="off" />
            <button type="button" aria-label="Show password" aria-pressed={showPassword}
              aria-controls={`${prefix}-password`} title={showPassword ? "Hide password" : "Show password"}
              onClick={() => setShowPassword(visible => !visible)}>
              <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor"
                strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M2 12c2.6-4.2 6-6.4 10-6.4s7.4 2.2 10 6.4c-2.6 4.2-6 6.4-10 6.4S4.6 16.2 2 12Z" />
                <circle cx="12" cy="12" r="2.8" />
                {showPassword && <path d="m3 3 18 18" />}
              </svg>
            </button>
          </div>
        </div>
        <button type="button" className={styles.primary} disabled
          aria-describedby={`${prefix}-note`}>{signup ? "Create account" : "Sign in"}</button>
      </section>
    </>
  );
}
