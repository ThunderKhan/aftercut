import { z } from "zod";

export const providerIds = ["xai", "google", "groq", "openrouter", "openai", "anthropic", "nvidia", "custom"] as const;
export type ProviderId = (typeof providerIds)[number];

const quick = "quick-text-json";
export const reviewedOpenRouterRoute = {
  model: "z-ai/glm-5.3:free", endpoint: "decart/fp4", reportedProvider: "Decart",
} as const;
export const namedModels = {
  xai: { id: "grok-4.7", displayName: "Grok 4.7", developer: "xai", capability: quick },
  google: { id: "gemini-3.8-flash", displayName: "Gemini 3.8 Flash", developer: "google", capability: quick },
  groq: { id: "openai/gpt-oss-20b", displayName: "GPT-OSS 20B", developer: "openai", capability: quick },
  openrouter: { id: reviewedOpenRouterRoute.model, displayName: "GLM 5.3 (free)", developer: "z-ai", capability: quick },
} as const;

export const providerSelection = z.discriminatedUnion("provider", [
  z.strictObject({ provider: z.literal("xai"), model: z.literal(namedModels.xai.id) }),
  z.strictObject({ provider: z.literal("google"), model: z.literal(namedModels.google.id) }),
  z.strictObject({ provider: z.literal("groq"), model: z.literal(namedModels.groq.id) }),
  z.strictObject({ provider: z.literal("openrouter"), model: z.literal(namedModels.openrouter.id) }),
]);

export type NamedProviderSelection = z.infer<typeof providerSelection>;
type ModelEntry = (typeof namedModels)[keyof typeof namedModels];
type ProviderEntry = Readonly<{
  id: ProviderId;
  displayName: string;
  credentialMode: "byok" | "unavailable";
  billing: "review-required" | "priced" | "advertised-free-variant" | "unavailable";
  models: readonly ModelEntry[];
}>;

// Public metadata only. Neither a capability listing nor key presence
// establishes activation, retention, billing eligibility, or account access.
export const providerCatalog: readonly ProviderEntry[] = [
  { id: "xai", displayName: "xAI", credentialMode: "byok", billing: "priced", models: [namedModels.xai] },
  { id: "google", displayName: "Google Gemini", credentialMode: "byok", billing: "review-required", models: [namedModels.google] },
  { id: "groq", displayName: "Groq", credentialMode: "byok", billing: "review-required", models: [namedModels.groq] },
  { id: "openrouter", displayName: "OpenRouter", credentialMode: "byok", billing: "advertised-free-variant", models: [namedModels.openrouter] },
  { id: "openai", displayName: "OpenAI", credentialMode: "unavailable", billing: "unavailable", models: [] },
  { id: "anthropic", displayName: "Anthropic", credentialMode: "unavailable", billing: "unavailable", models: [] },
  { id: "nvidia", displayName: "NVIDIA", credentialMode: "unavailable", billing: "unavailable", models: [] },
  { id: "custom", displayName: "Custom API", credentialMode: "unavailable", billing: "unavailable", models: [] },
];

export function getProviderCapability(selection: unknown): ModelEntry | null {
  const parsed = providerSelection.safeParse(selection);
  return parsed.success ? namedModels[parsed.data.provider] : null;
}
