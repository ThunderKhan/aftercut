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
