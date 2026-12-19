import { z } from "zod";

// A local stored preference, not translation or a provider capability.
export const guestLanguage = z.enum(["en", "hi"]);
export const guestLanguageInput = guestLanguage.default("en");
export const guestLanguageName = { en: "English", hi: "Hindi" } as const satisfies Record<z.infer<typeof guestLanguage>, string>;
