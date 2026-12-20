/** Quick supports only English and Hindi. Guessing from a film's title,
 * script or subject is unsafe; honor an unambiguous output instruction. */
export function requestedOutputLanguage(prompt: string): "en" | "hi" {
  const requested = new Set(Array.from(prompt.matchAll(
    /\b(?:write|reply|respond|generate|deliver|output)\b[^.!?\n]{0,32}?\bin\s+(hindi|english)\b/giu,
  ), match => match[1]?.toLowerCase()));
  return requested.size === 1 && requested.has("hindi") ? "hi" : "en";
}
