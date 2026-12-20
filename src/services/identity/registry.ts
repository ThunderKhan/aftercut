import { identityAssets, type IdentityAssetId } from "./asset-manifest";

export type IdentityTheme = "light" | "dark";
type Marks = Readonly<Record<IdentityTheme, IdentityAssetId>>;
type Name = { name: string; marks?: Marks };
const neutral = { light: "neutral-light", dark: "neutral-dark" } as const;

const hosts = {
  // Keep the older identity-preview alias. New provider selections use google.
  gemini: { name: "Google Gemini" },
  google: { name: "Google Gemini" },
  xai: { name: "xAI / Grok" },
  openai: { name: "OpenAI" },
  anthropic: { name: "Anthropic" },
  nvidia: { name: "NVIDIA" },
  custom: { name: "Custom provider" },
  groq: { name: "Groq" },
  openrouter: {
    name: "OpenRouter",
    marks: { light: "openrouter-grape", dark: "openrouter-volt" },
  },
} as const satisfies Record<string, Name>;

const developers = {
  google: { name: "Google" },
  xai: { name: "xAI" },
  openai: { name: "OpenAI" },
  liquid: { name: "Liquid AI" },
  "z-ai": { name: "Z.ai" },
} as const satisfies Record<string, Name>;

const families = {
  "gemini-flash-lite": { developer: "google" },
  "gemini-flash": { developer: "google" },
  grok: { developer: "xai" },
  "gpt-oss": { developer: "openai" },
  "lfm3": { developer: "liquid" },
  glm: { developer: "z-ai" },
} as const satisfies Record<string, { developer: keyof typeof developers; marks?: Marks }>;

type HostId = keyof typeof hosts;
type FamilyId = keyof typeof families;
type Model = { name: string; family: FamilyId };

// Identity-only: presence does not mean credentials, capability or rollout verified.
const models: Readonly<Record<HostId, Readonly<Record<string, Model>>>> = {
  gemini: {
    "gemini-3.1-flash-lite": { name: "Gemini 3.1 Flash-Lite", family: "gemini-flash-lite" },
  },
  google: {
    "gemini-3.1-flash-lite": { name: "Gemini 3.1 Flash-Lite", family: "gemini-flash-lite" },
    "gemini-3.8-flash": { name: "Gemini 3.8 Flash", family: "gemini-flash" },
  },
  xai: {
    "grok-4.7": { name: "Grok 4.7", family: "grok" },
  },
  openai: {},
  anthropic: {},
  nvidia: {},
  custom: {},
  groq: {
    "openai/gpt-oss-20b": { name: "GPT-OSS 20B", family: "gpt-oss" },
  },
  openrouter: {
    "openai/gpt-oss-20b": { name: "OpenAI: gpt-oss-20b", family: "gpt-oss" },
    "openai/gpt-oss-20b:free": { name: "OpenAI: gpt-oss-20b", family: "gpt-oss" },
    "liquid/lfm-3-1.7b:free": { name: "LiquidAI: LFM3-1.7B (free)", family: "lfm3" },
    "z-ai/glm-5.3:free": { name: "GLM 5.3 (free)", family: "glm" },
  },
};

function lookup<T>(record: Readonly<Record<string, T>>, key: string): T | undefined {
  return Object.hasOwn(record, key) ? record[key] : undefined;
}

function markPath(marks: Marks | undefined, theme: IdentityTheme) {
  return identityAssets[(marks ?? neutral)[theme]].path;
}

export function resolveProviderIdentity(hostId: string, theme: IdentityTheme) {
  const host = lookup<Name>(hosts, hostId);
  return {
    name: host?.name ?? "Unknown inference provider",
    mark: markPath(host?.marks, theme),
    official: host?.marks !== undefined,
  };
}

export function resolveInferenceIdentity(hostId: string, rawModelId: string, theme: IdentityTheme) {
  const knownHost = Object.hasOwn(hosts, hostId) ? hostId as HostId : undefined;
  const { name, mark } = resolveProviderIdentity(hostId, theme);
  const model = knownHost ? lookup(models[knownHost], rawModelId) : undefined;
  const family: { developer: keyof typeof developers; marks?: Marks } | undefined =
    model ? families[model.family] : undefined;
  const developer: Name | undefined = family ? developers[family.developer] : undefined;
  // Unknown upstream values remain data. Never use them to create a URL.
  const safeRawModelId = /^[a-z0-9][a-z0-9._:/@+-]{0,127}$/iu.test(rawModelId) && !rawModelId.includes("://")
    ? rawModelId : undefined;
  return {
    provider: { name, mark },
    model: {
      name: model?.name ?? "Unknown model",
      rawId: safeRawModelId,
      developer: developer?.name,
      mark: markPath(family?.marks ?? developer?.marks, theme),
    },
  };
}
