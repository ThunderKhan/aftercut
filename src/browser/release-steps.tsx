import styles from "./release-workbench.module.css";

const sections = {
  brief: ["Brief & artwork", "M5 2h7l4 4v12H5zM11 2v5h5M8 11h5M8 14h3"],
  titles: ["Titles", "M3 6V4h14v2M10 4v12M7 16h6"],
  copy: ["Release copy", "M3 17l1-4L14 3l3 3L7 16zM12 5l3 3M10 17h7"],
  preview: ["Preview", "M1 10s3-6 9-6 9 6 9 6-3 6-9 6-9-6-9-6zM13 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0"],
  review: ["Review & export", "M18 10a8 8 0 1 1-16 0 8 8 0 1 1 16 0M6 10l3 3 5-6"],
} as const;

export type GuestStage = Exclude<keyof typeof sections, "titles">;
export type KitStage = Exclude<keyof typeof sections, "brief">;

export function ReleaseSteps<T extends keyof typeof sections>({ steps, current, onChange, disabled }: {
  steps: readonly T[];
  current: T;
  onChange: (value: T) => void;
  disabled?: boolean;
}) {
  return (
    <nav aria-label="This release" className={styles.steps}>
      {steps.map(step => {
        const [label, path] = sections[step];
        return (
          <button key={step} type="button" aria-current={step === current ? "step" : undefined}
            disabled={disabled} onClick={() => onChange(step)}>
            <svg width="18" height="18" viewBox="0 0 20 20" fill="none" stroke="currentColor"
              strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={path} /></svg>
            {label}
          </button>
        );
      })}
    </nav>
  );
}
