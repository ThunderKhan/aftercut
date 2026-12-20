import styles from "./brief-crew-preview.module.css";

export type BriefCrewState = "idle" | "still" | "dismissed";

export function BriefCrewPreview({ state }: { state: BriefCrewState }) {
  return (
    <div className={styles.track} aria-hidden="true" data-brief-crew-preview={state}>
      <svg className={styles.art} data-brief-crew-art="" viewBox="0 0 344 104"
        preserveAspectRatio="xMaxYMid meet" focusable="false" aria-hidden="true">
        <path className={styles.floor} d="M16 95h312m-294 3h40m68 0h34m81 0h35" />
        <g data-crew-role="camera" className={styles.figure}>
          <path className={styles.light} d="m22 92 9-5 8 1 2 4zm39 0 8-4 9 1 1 3z"/>
          <path className={styles.coat} d="M34 56h22l1 14 13 18-8 2-14-16-7-4-6 20h-8l4-23z" />
          <path className={styles.cream} d="m43 35 13-1 12 9 13 1v6l-15 1-10-5-2 14-24-2 5-15z" />
          <path className={styles.coat} d="m54 42 9 3-3 5-9-5-5 13-7-1 4-14m8-18 3-4 13 1 5 4h-6l-1 6-5 3-8-4z" />
          <path className={styles.cream} d="m54 19 5-4 9 1 3 5 6 2v2H50l1-3z" />
          <path className={styles.mark} d="M78 38h12v11H78z" />
          <path className={styles.coat} d="M85 31h20l4 4v16H86l-4-4V35zm24 6 10-3v14l-10-3z" />
          <path className={styles.cream} d="M91 26h11v5H91z" />
          <path className={styles.tally} d="M98 36h6v3h-6z" />
          <path className={styles.detail} d="M89 46h9m1 6v6m-5 0h11m-7 1-12 33m13-32v32m1-33 15 33" />
        </g>
        <g data-crew-role="sound" className={styles.figure}>
          <path className={styles.detail} d="m114 17 88 25m-70-21-7 7" />
          <path className={styles.coat} d="m105 12 13 3c3 2 2 5-1 6l-13-4c-2-1-2-4 1-5z" />
          <path className={styles.light} d="m151 92 7-5 9 1v4zm30 0 7-4h8v4z" />
          <path className={styles.coat} d="m157 56 26-1 1 16 10 18h-9l-11-14-5-7-3 21h-9l2-19z" />
          <path className={styles.cream} d="m159 33 12-1 5 4 9 10 8-7 6 3-10 13-8-2-2 9h-24l-1-16-7-5 6-6z" />
          <path className={styles.cream} d="m162 38-5-10-11-3 1-5 15 2 9 15z" />
          <path className={styles.coat} d="m156 46 18 1 1 10-18-1z" />
          <path className={styles.light} d="m167 25 4-7 8 1 5 5-2 7-6 3-8-4z" />
          <path className={styles.coat} d="m166 22 3-6 11 1 6 6-3 3-7-3-5 4z" />
          <path className={styles.detail} d="M159 46h10m3 3h3m-19 9h18" />
        </g>
        <g data-crew-role="edit" className={styles.figure}>
          <path className={styles.light} d="m219 92 8-5 8 2v3zm27 0 8-4h8v4z" />
          <path className={styles.coat} d="m225 67 19-2 10 10 6 13h-8l-9-11-13 2 3 10h-8l-7-15z" />
          <path className={styles.cream} d="m223 44 14-1 10 7 12 1-1 6-15 1-7-4-1 15-19-1 1-15z" />
          <path className={styles.light} d="m230 36 3-7 8-3 8 6-2 7-6 5-8-3z" />
          <path className={styles.coat} d="m229 32 2-6 8-4 9 4 4 4-5 4-6-4-7 5z" />
          <path className={styles.detail} d="M215 73h22m-7 1v14m-9 4h17m22-32h64m-59 1-2 30m54-30 2 30" />
          <path className={styles.coat} d="M270 36h21v16h-21z" />
          <path className={styles.detail} d="M271 37h19v14h-19zm8 15v6m-4 0h9" />
          <path className={styles.screenMark} d="M276 43h7m-7 3h11" />
          <circle className={styles.coat} cx="307" cy="49" r="10" />
          <circle className={styles.detail} cx="307" cy="49" r="7" />
          <path className={styles.detail} d="M307 46v6m-3-3h6m7 9h4" />
        </g>
      </svg>
    </div>
  );
}
