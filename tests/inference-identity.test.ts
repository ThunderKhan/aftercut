import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { briefProviderBrandMarks, identityAssets } from "@/services/identity/asset-manifest";
import { resolveInferenceIdentity } from "@/services/identity/registry";
import { validateIdentitySvg } from "@/services/identity/validate-svg";

describe("inference identity", () => {
  it("identifies the host, developer and model separately without enabling a provider", () => {
    const raw = "liquid/lfm-3-1.7b:free";
    const light = resolveInferenceIdentity("openrouter", raw, "light");
    const dark = resolveInferenceIdentity("openrouter", raw, "dark");

    expect(light.provider.name).toBe("OpenRouter");
    expect(light.model.name).toBe("LiquidAI: LFM3-1.7B (free)");
    expect(light.model.developer).toBe("Liquid AI");
    expect(light.model.rawId).toBe(raw);
    expect(light.provider.mark).toBe("/ai-identity/openrouter-grape.svg");
    expect(dark.provider.mark).toBe("/ai-identity/openrouter-volt.svg");
    expect(light.model.mark).toBe("/ai-identity/neutral-light.svg");
    expect(dark.model.mark).toBe("/ai-identity/neutral-dark.svg");
    expect(Object.keys(light)).toEqual(["provider", "model"]);
  });

  it("uses neutral marks for unapproved assets and exact labels for known models", () => {
    const { provider, model } = resolveInferenceIdentity("groq", "openai/gpt-oss-20b", "dark");
    expect(provider).toEqual({ name: "Groq", mark: "/ai-identity/neutral-dark.svg" });
    expect(model).toEqual({
      name: "GPT-OSS 20B", developer: "OpenAI", rawId: "openai/gpt-oss-20b",
      mark: "/ai-identity/neutral-dark.svg",
    });
  });

  it("does not recognize inherited keys, arbitrary models, URLs or unsafe text", () => {
    const prototype = resolveInferenceIdentity("__proto__", "__proto__", "light");
    expect(prototype.provider.name).toBe("Unknown inference provider");
    expect(prototype.model.name).toBe("Unknown model");

    const unknown = resolveInferenceIdentity("groq", "new/model-preview", "light");
    expect(unknown.model).toEqual({
      name: "Unknown model", developer: undefined, rawId: "new/model-preview",
      mark: "/ai-identity/neutral-light.svg",
    });

    for (const raw of ["https://example.invalid/mark.svg", "x\u202Eevil", "<unsafe>", "x".repeat(129)]) {
      const result = resolveInferenceIdentity(raw, raw, "dark");
      expect(result.provider.mark).toBe("/ai-identity/neutral-dark.svg");
      expect(result.model.mark).toBe("/ai-identity/neutral-dark.svg");
      expect(result.model.rawId).toBeUndefined();
    }
  });
});

describe("SVG ingestion boundary", () => {
  it("pins the Brief-only vendor provider marks without broadening SVG intake", () => {
    expect(Object.keys(briefProviderBrandMarks)).toEqual(["google", "groq"]);
    for (const asset of Object.values(briefProviderBrandMarks)) {
      expect(asset.path).toMatch(/^\/ai-identity\/brief-[a-z-]+\.svg$/u);
      const bytes = readFileSync(new URL("../public" + asset.path, import.meta.url));
      const content = bytes.toString("utf8");
      expect(createHash("sha256").update(bytes).digest("hex")).toBe(asset.sha256);
      expect(content).toContain(`viewBox="0 0 ${asset.width} ${asset.height}"`);
      expect(content).not.toMatch(/<(?:image|script|foreignObject)\b|data:|\bon\w+\s*=|\shref\s*=/iu);
      expect(validateIdentitySvg(content)).toBeUndefined();
    }
  });

  it("accepts only pinned local .svg files in the renderable asset manifest", () => {
    for (const asset of Object.values(identityAssets)) {
      expect(asset.path).toMatch(/^\/ai-identity\/[a-z-]+\.svg$/u);
      const bytes = readFileSync(new URL("../public" + asset.path, import.meta.url));
      expect(createHash("sha256").update(bytes).digest("hex")).toBe(asset.sha256);
      expect(validateIdentitySvg(bytes.toString("utf8"))).toEqual({
        width: asset.width,
        height: asset.height,
      });
    }
  });

  it("rejects active, external, raster and malformed shapes instead of rewriting them", () => {
    const doc = (inner: string, extra = "") =>
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"' + extra + '>' +
      inner + "</svg>";
    const allowed = '<path d="M0 0L24 24" fill="#112233"/>';
    expect(validateIdentitySvg(doc(allowed))).toEqual({ width: 24, height: 24 });

    for (const input of [
      doc("<script/>"),
      doc('<path d="M0 0" href="https://example.invalid/asset"/>'),
      doc('<path d="M0 0" style="fill:red"/>'),
      doc('<path d="M0 0" fill="url(https://example.invalid/paint)"/>'),
      doc('<image href="rose.png"/>'),
      doc('<use href="#shape"/>'),
      doc(allowed, ' onload="unknown"'),
      doc(allowed, ' viewBox="0 0 24 24"'),
      doc(allowed, ' width="0"'),
      doc(allowed.replace("#112233", "&#35;112233")),
      "<!DOCTYPE svg>" + doc(allowed),
      " ".repeat(16_384) + doc(allowed),
      "not-an-svg",
    ]) {
      expect(validateIdentitySvg(input)).toBeUndefined();
    }
  });
});
