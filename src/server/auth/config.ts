import "server-only";

export const previewOrigin = "http://localhost:3002";
export const productionOrigin = "https://tryaftercut.vercel.app";
const hostedProject = /^https:\/\/[a-z0-9]{20}\.supabase\.co$/;
const publishableKey = /^sb_publishable_[A-Za-z0-9_-]{16,160}$/;
const emailPattern = /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9-]+(?:\.[a-z0-9-]+)+$/i;

export type PreviewAuth = Readonly<{
  origin: typeof previewOrigin | typeof productionOrigin;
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
type StudioGoogleMode = "restricted-google-v1" | "public-google-v1" | "public-google-password-v1";

function localConnection(mode: "local" | StudioGoogleMode) {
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

export type PublicGoogleAuth = PreviewAuth & Readonly<{ publicGoogle: true }>;
export type PublicGooglePasswordAuth = PublicGoogleAuth & Readonly<{ publicPassword: true }>;
export type StudioGoogleAuth = RestrictedGoogleAuth | PublicGoogleAuth | PublicGooglePasswordAuth;

function studioGoogleConnection(mode: Exclude<StudioGoogleMode, "public-google-password-v1">) {
  const connection = localConnection(mode);
  const env = process.env;
  // An explicit URL binding records operator qualification; the publishable
  // key cannot read the hosted enrollment policy. The app is not that policy.
  const project = mode === "public-google-v1" ? env.AFTERCUT_PUBLIC_GOOGLE_PROJECT : env.AFTERCUT_RESTRICTED_GOOGLE_PROJECT;
  return connection && project === connection.supabaseUrl &&
      env.AFTERCUT_AUTH_GOOGLE === "on" && (env.AFTERCUT_AUTH_EMAIL ?? "off") === "off"
    ? { ...connection, google: true, emailRecipient: undefined }
    : null;
}

export function getRestrictedGoogleAuth(): RestrictedGoogleAuth | null {
  const connection = studioGoogleConnection("restricted-google-v1");
  if (!connection) return null;
  const subject = process.env.AFTERCUT_RESTRICTED_GOOGLE_SUBJECT ?? "";
  const email = normalizeEmail(process.env.AFTERCUT_RESTRICTED_GOOGLE_EMAIL);
  return email && /^[0-9]{6,64}$/u.test(subject) ? { ...connection, restricted: { subject, email } } : null;
}

export function getPublicGoogleAuth(): PublicGoogleAuth | null {
  const connection = studioGoogleConnection("public-google-v1");
  return connection ? { ...connection, publicGoogle: true } : null;
}

export function getPublicGooglePasswordAuth(): PublicGooglePasswordAuth | null {
  const env = process.env;
  const mode = "public-google-password-v1";
  const supabaseUrl = env.NEXT_PUBLIC_SUPABASE_URL ?? "";
  const key = env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "";
  const connection = env.NODE_ENV === "production" && env.VERCEL_ENV === "production" &&
      env.AFTERCUT_AUTH_PREVIEW === mode && env.AFTERCUT_AUTH_ORIGIN === productionOrigin &&
      hostedProject.test(supabaseUrl) && publishableKey.test(key)
    ? { origin: productionOrigin, supabaseUrl, key } as const
    : localConnection(mode);
  if (!connection || env.AFTERCUT_PUBLIC_GOOGLE_PASSWORD_PROJECT !== connection.supabaseUrl ||
      env.AFTERCUT_AUTH_GOOGLE !== "on" || env.AFTERCUT_AUTH_EMAIL !== "on") return null;
  return { ...connection, google: true, emailRecipient: undefined, publicGoogle: true, publicPassword: true };
}

export function getStudioGoogleAuth(): StudioGoogleAuth | null {
  return getPublicGooglePasswordAuth() ?? getPublicGoogleAuth() ?? getRestrictedGoogleAuth();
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
