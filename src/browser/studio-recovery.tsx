// Earlier Studio versions let creators opt into a text backup in this tab.
// Normal editing leaves any existing backup untouched; explicit sign-out clears it.
export function clearLegacyStudioRecovery() {
  try { window.sessionStorage.removeItem("aftercut:studio:tab-text:v1"); }
  catch { /* Storage can be unavailable; do not block sign-out. */ }
}
