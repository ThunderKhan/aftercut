import "server-only";

export const previewOrigin = "http://localhost:3002";
const hostedProject = /^https:\/\/[a-z0-9]{20}\.supabase\.co$/;
const publishableKey = /^sb_publishable_[A-Za-z0-9_-]{16,160}$/;
const emailPattern = /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9-]+(?:\.[a-z0-9-]+)+$/i;

export type PreviewAuth = Readonly<{
  origin: typeof previewOrigin;
  supabaseUrl: string;
  key: string;
  google: boolean;
  emailRecipient: string | undefined;
}>;

export function normalizeEmail(value: string | undefined) {
  const email = value?.trim().toLowerCase();
  return email && email.length <= 254 && emailPattern.test(email) ? email : undefined;
}

export function getPreviewAuth(): PreviewAuth | null {
  // This source slice intentionally has no production capability.
  if (process.env.NODE_ENV !== "development" || process.env.AFTERCUT_AUTH_PREVIEW !== "local" ||
      process.env.AFTERCUT_AUTH_ORIGIN !== previewOrigin) return null;

  const google = process.env.AFTERCUT_AUTH_GOOGLE ?? "off";
  const email = process.env.AFTERCUT_AUTH_EMAIL ?? "off";
  if ((google !== "on" && google !== "off") || (email !== "on" && email !== "off") ||
      (google === "off" && email === "off")) return null;

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "";
  if (!hostedProject.test(supabaseUrl) || !publishableKey.test(key)) return null;

  const emailRecipient = email === "on" ? normalizeEmail(process.env.AFTERCUT_AUTH_EMAIL_RECIPIENT) : undefined;
  if (email === "on" && !emailRecipient) return null;
  return { origin: previewOrigin, supabaseUrl, key, google: google === "on", emailRecipient };
}

export type RestrictedGoogleAuth = PreviewAuth & Readonly<{
  restricted: Readonly<{ subject: string; email: string }>;
}>;

// Separate from the owner preview. The explicit mode and project binding record
// the operator's attestation that the upstream pre-create policy is active.
export function getRestrictedGoogleAuth(): RestrictedGoogleAuth | null {
  const env = process.env;
  const url = env.NEXT_PUBLIC_SUPABASE_URL ?? "";
  const key = env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "";
  const subject = env.AFTERCUT_RESTRICTED_GOOGLE_SUBJECT ?? "";
  const email = normalizeEmail(env.AFTERCUT_RESTRICTED_GOOGLE_EMAIL);
  if (env.NODE_ENV !== "development" || env.AFTERCUT_AUTH_PREVIEW !== "restricted-google-v1" ||
      env.AFTERCUT_AUTH_ORIGIN !== previewOrigin || env.AFTERCUT_AUTH_GOOGLE !== "on" ||
      (env.AFTERCUT_AUTH_EMAIL ?? "off") !== "off" ||
      !hostedProject.test(url) || env.AFTERCUT_RESTRICTED_GOOGLE_PROJECT !== url ||
      !publishableKey.test(key) || !email || !/^[0-9]{6,64}$/u.test(subject)) return null;

  return { origin: previewOrigin, supabaseUrl: url, key, google: true, emailRecipient: undefined,
    restricted: { subject, email } };
}

// Registration can create an identity before a callback. Require a separate,
// explicitly approved email-only project with email confirmation enabled.
export function getPasswordAuth() {
  const auth = getPreviewAuth();
  if (!auth?.emailRecipient || auth.google ||
      process.env.AFTERCUT_PASSWORD_AUTH_PREVIEW !== "approved-email-only-v1" ||
      process.env.AFTERCUT_PASSWORD_AUTH_PROJECT !== auth.supabaseUrl ||
      process.env.AFTERCUT_GOOGLE_SIGNUP_PROJECT === auth.supabaseUrl) return null;
  return { ...auth, emailRecipient: auth.emailRecipient };
}
