import { z } from "zod";

// A local draft preference, not translation or provider capability.
export const sampleLanguage = z.enum(["en", "hi"]);
export const sampleLanguageInput = sampleLanguage.default("en");
export const sampleLanguageName = { en: "English", hi: "Hindi" } as const satisfies Record<z.infer<typeof sampleLanguage>, string>;
