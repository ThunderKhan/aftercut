import { describe, expect, it } from "vitest";

import { requestedOutputLanguage } from "@/services/generation/quick-language";

describe("Quick output language", () => {
  it.each([
    ["A railway film. Write the copy in Hindi.", "hi"],
    ["Generate in Hindi", "hi"],
    ["A Hindi song mixed in Mumbai", "en"],
    ["Write the copy in French", "en"],
    ["Write in Hindi. Respond in English.", "en"],
    ["A trailer by a French director.", "en"],
  ])("handles %s", (prompt, expected) => {
    expect(requestedOutputLanguage(prompt)).toBe(expected);
  });
});
