import Image from "next/image";
import { resolveInferenceIdentity, type IdentityTheme } from "@/services/identity/registry";
import styles from "./identity.module.css";

type IdentityProps = { hostId: string; rawModelId: string; theme: IdentityTheme };

export function InferenceIdentity({ hostId, rawModelId, theme }: IdentityProps) {
  const { provider, model } = resolveInferenceIdentity(hostId, rawModelId, theme);
  return (
    <dl className={styles.identity}>
      <div className={styles.row}>
        <dt>Inference provider</dt>
        <dd>
          <Image src={provider.mark} width={24} height={24} unoptimized alt="" />
          <strong>{provider.name}</strong>
        </dd>
      </div>
      <div className={styles.row}>
        <dt>Model</dt>
        <dd>
          <Image src={model.mark} width={24} height={24} unoptimized alt="" />
          <div>
            <strong>{model.name}</strong>
            {model.developer && <div className={styles.detail}>Developer: {model.developer}</div>}
            {model.rawId && <code className={styles.detail}>{model.rawId}</code>}
          </div>
        </dd>
      </div>
    </dl>
  );
}
