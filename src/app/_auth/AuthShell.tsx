import type { ReactNode } from "react";

import styles from "./auth-shell.module.css";

export function AuthShell({ id, labelledBy, children }: {
  id?: string;
  labelledBy: string;
  children: ReactNode;
}) {
  const storyTitle = `${labelledBy}-story`;
  return (
    <main className={styles.shell} id={id} aria-labelledby={labelledBy}>
      <div className={styles.formPanel}>
        <div className={styles.card}>{children}</div>
      </div>
      <aside className={styles.story} aria-labelledby={storyTitle}>
        <div>
          <h2 id={storyTitle}>From brief to release.</h2>
          <p>Write, review and export the copy for your next film or track.</p>
        </div>
      </aside>
    </main>
  );
}
