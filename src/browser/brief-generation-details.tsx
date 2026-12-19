import Image from "next/image";

import { resolveInferenceIdentity, type IdentityTheme } from "@/services/identity/registry";
import type { ReleaseResult } from "@/services/release-contract";

import styles from "./brief-generation-details.module.css";

type Generation = Extract<ReleaseResult, { ok: true }>["generation"];
type Props = { receipt: Pick<Generation, "provider" | "model" | "latencyMs" | "usage">; theme: IdentityTheme };

export function BriefGenerationDetails({ receipt, theme }: Props) {
  const { provider, model } = resolveInferenceIdentity(receipt.provider, receipt.model, theme);
  return (
    <details className={styles.details}>
      <summary>Generation details</summary>
      <dl className={styles.facts}>
        <div>
          <dt>Inference host</dt>
          <dd className={styles.host}>
            {receipt.provider === "openrouter" && (
              <Image src={provider.mark} width={20} height={20} alt="" unoptimized className={styles.hostMark} />
            )}
            {provider.name}
          </dd>
        </div>
        <div><dt>Model</dt><dd>{model.name}</dd></div>
        {model.rawId && <div><dt>Model ID</dt><dd><code>{model.rawId}</code></dd></div>}
        {model.developer && <div><dt>Model developer</dt><dd>{model.developer}</dd></div>}
        {receipt.latencyMs !== undefined && <div><dt>Recorded duration</dt><dd>{receipt.latencyMs} ms</dd></div>}
        {receipt.usage !== undefined && <>
          <div><dt>Input tokens</dt><dd>{receipt.usage.inputTokens}</dd></div>
          <div><dt>Output tokens</dt><dd>{receipt.usage.outputTokens}</dd></div>
        </>}
      </dl>
      {receipt.provider === "openrouter" && <p>OpenRouter is the gateway. This result doesn’t identify the upstream operator.</p>}
    </details>
  );
}
