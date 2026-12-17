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
      {/* The preview inputs are deliberately unnamed; native submission cannot serialize them. */}
      <form className={styles.signupFields} aria-label={signup ? "Email signup preview" : "Email sign-in preview"}
        aria-describedby={`${prefix}-note`} autoComplete="off" method="post"
        onSubmit={event => event.preventDefault()}>
        <p id={`${prefix}-note`} className={styles.controlNote}>
          Preview only. Use sample details; nothing is sent.
        </p>
        {signup && <div className={styles.signupNames}>
          <label htmlFor="signup-preview-first">First name
            <input id="signup-preview-first" type="text" maxLength={160} />
          </label>
          <label htmlFor="signup-preview-last">Last name
            <input id="signup-preview-last" type="text" maxLength={160} />
          </label>
        </div>}
        <label htmlFor={`${prefix}-email`}>Email
          <input id={`${prefix}-email`} type="email" maxLength={254} />
        </label>
        <div className={styles.signupPassword}>
          <label htmlFor={`${prefix}-password`}>Password</label>
          <div className={styles.signupPasswordRow}>
            <input id={`${prefix}-password`} type={showPassword ? "text" : "password"} maxLength={256} />
            <button type="button" aria-controls={`${prefix}-password`}
              onClick={() => setShowPassword(visible => !visible)}>
              {showPassword ? "Hide password" : "Show password"}
            </button>
          </div>
        </div>
        <button type="submit" className={styles.primary} disabled
          aria-describedby={`${prefix}-note`}>{signup ? "Create account" : "Sign in"}</button>
      </form>
    </>
  );
}
