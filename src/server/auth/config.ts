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

// This connection can only be used in one explicitly selected local mode.
function localConnection(mode: "local" | "restricted-google-v1") {
  const env = process.env;
  if (env.NODE_ENV !== "development" || env.AFTERCUT_AUTH_PREVIEW !== mode ||
      env.AFTERCUT_AUTH_ORIGIN !== previewOrigin) return null;
  const { NEXT_PUBLIC_SUPABASE_URL: supabaseUrl = "", NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: key = "" } = env;
  return hostedProject.test(supabaseUrl) && publishableKey.test(key) ? { origin: previewOrigin, supabaseUrl, key } as const : null;
}

export function getPreviewAuth(): PreviewAuth | null {
  const connection = localConnection("local");
  if (!connection) return null;
  const google = process.env.AFTERCUT_AUTH_GOOGLE ?? "off";
  const email = process.env.AFTERCUT_AUTH_EMAIL ?? "off";
  if ((google !== "on" && google !== "off") || (email !== "on" && email !== "off") ||
      (google === "off" && email === "off")) return null;
  const emailRecipient = email === "on" ? normalizeEmail(process.env.AFTERCUT_AUTH_EMAIL_RECIPIENT) : undefined;
  return email === "on" && !emailRecipient ? null : { ...connection, google: google === "on", emailRecipient };
}

export type RestrictedGoogleAuth = PreviewAuth & Readonly<{
  restricted: Readonly<{ subject: string; email: string }>;
}>;

// Separate from the owner preview. The explicit mode and project binding record
// the operator's attestation that the upstream pre-create policy is active.
export function getRestrictedGoogleAuth(): RestrictedGoogleAuth | null {
  const connection = localConnection("restricted-google-v1");
  const env = process.env;
  if (!connection || env.AFTERCUT_RESTRICTED_GOOGLE_PROJECT !== connection.supabaseUrl ||
      env.AFTERCUT_AUTH_GOOGLE !== "on" || (env.AFTERCUT_AUTH_EMAIL ?? "off") !== "off") return null;
  const subject = env.AFTERCUT_RESTRICTED_GOOGLE_SUBJECT ?? "";
  const email = normalizeEmail(env.AFTERCUT_RESTRICTED_GOOGLE_EMAIL);
  return email && /^[0-9]{6,64}$/u.test(subject)
    ? { ...connection, google: true, emailRecipient: undefined, restricted: { subject, email } }
    : null;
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
