"use client";

import { MotionConfig, motion } from "motion/react";

export function KitOutline() {
  return (
    <details className="kit">
      <summary>
        What’s in a release kit?
        <MotionConfig reducedMotion="user">
          <motion.svg
            aria-hidden="true"
            viewBox="0 0 24 24"
            width="20"
            height="20"
            whileHover={{ scale: 1.1 }}
          >
            <path d="M5 12h14M12 5v14" fill="none" stroke="currentColor" strokeWidth="2" />
          </motion.svg>
        </MotionConfig>
      </summary>
      <p>Five title options, a description, hashtags and video tags to review before publishing.</p>
    </details>
  );
}
