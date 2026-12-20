"use client";

import { useId, useState, type FormEvent } from "react";
import { flushSync } from "react-dom";

import styles from "./access.module.css";

const signupAutofillHint = "new-password";
const signinAutofillHint = "current-password";
const signupNames = [
  ["firstName", "First name", "given-name"],
  ["lastName", "Last name", "family-name"],
] as const;

type AccessFormProps = {
  mode: "signup" | "login";
  google: boolean;
  password: boolean;
  emailLink?: boolean;
  studioPassword?: boolean;
};

// Keep native required/type checks until React hydrates the form.
function enableInlineValidation(form: HTMLFormElement | null) {
  if (form) form.noValidate = true;
}

function fieldError(input: HTMLInputElement) {
  switch (input.dataset.accessField) {
    case "firstName": return input.value.trim() ? "" : "Enter your first name.";
    case "lastName": return input.value.trim() ? "" : "Enter your last name.";
    case "email": return !input.value ? "Enter your email address."
      : input.validity.typeMismatch ? "Enter a valid email address." : "";
    case "password": return !input.value ? "Enter your password."
      : input.value.length < input.minLength ? `Use at least ${input.minLength} characters.`
      : input.dataset.byteLimit && new TextEncoder().encode(input.value).length > Number(input.dataset.byteLimit)
        ? "Use a shorter password." : "";
    default: return "";
  }
}

export function StudioGoogleForm({ publicSignup }: { publicSignup: boolean }) {
  const hint = useId();
  return (
    <div className={styles.actions}>
      <GoogleForm action="/auth/google" label="Continue with Google" description={hint} />
      <p id={hint} className={styles.notice}>
        {publicSignup ? "Use your Google account to sign in or create an account."
          : "Use an approved Google account to sign in or create an account."}
      </p>
    </div>
  );
}

export function AccessForm({ mode, google, password, emailLink, studioPassword }: AccessFormProps) {
  const [visible, setVisible] = useState(false);
  const [useLink, setUseLink] = useState(false);
  const [message, setMessage] = useState("");
  const [announcement, setAnnouncement] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const prefix = useId();
  const signUp = mode === "signup";
  const action = signUp ? "Sign up" : "Sign in";
  const linkOnly = !signUp && emailLink && useLink;
  const destination = studioPassword ? "/auth/studio-password"
    : linkOnly ? "/auth/email" : password ? "/auth/password" : undefined;

  function errorId(field: string) {
    return prefix + "-" + field + "-error";
  }

  function fieldState(field: string) {
    return {
      "data-access-field": field,
      "aria-invalid": errors[field] ? true : undefined,
      "aria-describedby": errors[field] ? errorId(field) : undefined,
    };
  }

  function renderError(field: string) {
    return errors[field] && <p id={errorId(field)} className={styles.fieldError}>{errors[field]}</p>;
  }

  function handleInput(event: FormEvent<HTMLFormElement>) {
    setMessage("");
    setAnnouncement("");
    const input = event.target;
    if (!(input instanceof HTMLInputElement)) return;
    const field = input.dataset.accessField;
    if (!field || !errors[field]) return;
    const issue = fieldError(input);
    setErrors(current => ({ ...current, [field]: issue }));
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    const next: Record<string, string> = {};
    let first: HTMLInputElement | undefined;
    for (const input of event.currentTarget.querySelectorAll<HTMLInputElement>("input[data-access-field]")) {
      const issue = fieldError(input);
      const field = input.dataset.accessField;
      if (!issue || !field) continue;
      next[field] = issue;
      first ??= input;
    }
    if (first) {
      event.preventDefault();
      const alreadyFocused = document.activeElement === first;
      const firstIssue = fieldError(first);
      // Associate the inline description before moving focus.
      flushSync(() => {
        setErrors(next);
        setMessage("");
        setAnnouncement(alreadyFocused ? firstIssue : "");
      });
      first.focus();
      return;
    }
    setErrors({});
    setAnnouncement("");
    if (destination) return;
    event.preventDefault();
    setMessage(google ? "Use Google to continue." : emailLink
      ? "Request a sign-in link to continue."
      : "No details were sent. You can continue as a guest.");
  }

  return (
    <div className={styles.actions}>
      <GoogleForm action={signUp && !studioPassword ? "/auth/signup" : "/auth/google"}
        label={action + " with Google"}
        fallback={google ? undefined : () => setMessage(password || emailLink
          ? "Use your email to continue."
          : "Continue as a guest to open Studio.")} />

      <div className={styles.divider}>or</div>

      {/* An unconfigured form stays local, including before hydration. Only
          the password endpoint receives named password or profile fields. */}
      <form className={styles.fields} method={destination ? "post" : "dialog"} action={destination}
        ref={enableInlineValidation} onInput={handleInput} onSubmit={handleSubmit}>
        {password && !linkOnly && <input name="mode" type="hidden" value={mode} />}
        {signUp && (
          <div className={styles.names}>
            {signupNames.map(([field, label, autoComplete]) => (
              <div key={field}>
                <label className={styles.field}>
                  <input {...fieldState(field)} name={password ? field : undefined} autoComplete={autoComplete}
                    type="text" placeholder=" " required maxLength={80} pattern=".*\S.*" />
                  <span>{label}</span>
                </label>
                {renderError(field)}
              </div>
            ))}
          </div>
        )}
        <div>
          <label className={styles.field}>
            <input {...fieldState("email")} name={destination ? "email" : undefined} type="email" autoComplete="email"
              autoCapitalize="none" spellCheck={false} placeholder=" " required maxLength={254} />
            <span>Email</span>
          </label>
          {renderError("email")}
        </div>
        {linkOnly ? (
          <p className={styles.hint}>Open the link in this browser within 20 minutes.</p>
        ) : (
          <div>
            <div className={styles.password}>
              <label className={styles.field}>
                <input {...fieldState("password")} name={password ? "password" : undefined} type={visible ? "text" : "password"}
                  autoComplete={signUp ? signupAutofillHint : signinAutofillHint} autoCapitalize="none"
                  spellCheck={false} placeholder=" " required minLength={signUp ? (studioPassword ? 12 : 8) : 1}
                  maxLength={256} data-byte-limit={studioPassword ? 72 : undefined} />
                <span>Password</span>
              </label>
              <button type="button" className={styles.reveal} aria-label={visible ? "Hide password" : "Show password"}
                onClick={() => setVisible(!visible)}>
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                  strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z" />
                  <circle cx="12" cy="12" r="3" />
                  {visible && <path d="M3 3l18 18" />}
                </svg>
              </button>
            </div>
            {renderError("password")}
          </div>
        )}
        <div className={styles.visuallyHidden} role="status">{message || announcement}</div>
        {message && <p className={styles.hint}>{message}</p>}
        <button type="submit" className={styles.primary}>
          {linkOnly ? "Request sign-in link" : action}
        </button>
      </form>
      {emailLink && !signUp && (
        <button type="button" className={styles.toggle} onClick={() => {
          setMessage("");
          setVisible(false);
          setAnnouncement("");
          setErrors({});
          setUseLink(!useLink);
        }}>
          {linkOnly ? "Use a password" : "Email me a sign-in link"}
        </button>
      )}
    </div>
  );
}

function GoogleForm({ action, label, description, fallback }: {
  action: "/auth/google" | "/auth/signup";
  label: string;
  description?: string;
  fallback?: (() => void) | undefined;
}) {
  return (
    <form method="post" action={action}>
      <button className={styles.google} type={fallback ? "button" : "submit"}
        aria-describedby={description} onClick={fallback}>
        <GoogleIcon />
        {label}
      </button>
    </form>
  );
}

// Google sign-in mark from the supplied component. Keep the original colors.
function GoogleIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
      <path
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09Z"
        fill="#4285F4"
      />
      <path
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23Z"
        fill="#34A853"
      />
      <path
        d="M5.84 14.1c-.22-.66-.35-1.36-.35-2.1s.13-1.44.35-2.1V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l3.66-2.84Z"
        fill="#FBBC05"
      />
      <path
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84C6.71 7.3 9.14 5.38 12 5.38Z"
        fill="#EB4335"
      />
    </svg>
  );
}
