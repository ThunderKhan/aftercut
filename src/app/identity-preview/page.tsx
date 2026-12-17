import type { Metadata } from "next";
import Link from "next/link";
import { InferenceIdentity } from "@/components/inference-identity/InferenceIdentity";
import styles from "./preview.module.css";

export const metadata: Metadata = {
  title: "AI identity preview",
  robots: { index: false, follow: false },
};

export default function IdentityPreview() {
  return (
    <main className={styles.preview}>
      <h1>AI identity preview</h1>
      <p>Offline identity examples. No provider is called or enabled by this preview.</p>
      <section aria-labelledby="light-example" className={styles.light}>
        <h2 id="light-example">Light theme</h2>
        <InferenceIdentity hostId="openrouter" rawModelId="liquid/lfm-3-1.7b:free" theme="light" />
      </section>
      <section aria-labelledby="dark-example" className={styles.dark}>
        <h2 id="dark-example">Dark theme</h2>
        <InferenceIdentity hostId="openrouter" rawModelId="liquid/lfm-3-1.7b:free" theme="dark" />
      </section>
      <section aria-labelledby="fallback-example" className={styles.light}>
        <h2 id="fallback-example">Neutral fallback</h2>
        <InferenceIdentity hostId="groq" rawModelId="openai/gpt-oss-20b" theme="light" />
        <InferenceIdentity hostId="groq" rawModelId="catalog/example-preview" theme="light" />
      </section>
      <Link href="/" prefetch={false}>Back to start</Link>
    </main>
  );
}
