"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import type { ReactNode } from "react";

import styles from "./access.module.css";

type AccessPath = "/login" | "/signup";

let activeCover: ViewTransition | undefined;

export function AccessSwitchLink({ href, children }: { href: AccessPath; children: ReactNode }) {
  const router = useRouter();

  return (
    <Link className={styles.switchLink} href={href} prefetch={false} onNavigate={event => {
      const motion = window.matchMedia("(prefers-reduced-motion: no-preference)");
      const source = document.querySelector<HTMLElement>("[data-auth-page]");
      if (!source || !motion.matches || typeof document.startViewTransition !== "function" ||
          !CSS.supports("selector(:active-view-transition-type(aftercut-auth-cover))")) return;
      // Never retain a snapshot of entered credentials or personal details.
      const hasEnteredDetails = () => Array.from(source.querySelectorAll<HTMLInputElement>(
        "input[data-access-field]",
      )).some(input => input.value !== "");
      if (hasEnteredDetails()) return;

      event.preventDefault();
      if (activeCover) return;

      let release: (() => void) | undefined;
      let historyInterrupted = false;
      let coverSkipped = false;
      let cover: ViewTransition;
      try {
        cover = document.startViewTransition({
          types: ["aftercut-auth-cover"],
          update: () => new Promise<void>(resolve => {
            if (historyInterrupted) {
              resolve();
              return;
            }
            // A hidden tab, changed preference or late autofill can invalidate the capture.
            if (coverSkipped || hasEnteredDetails()) {
              cover.skipTransition();
              router.push(href);
              resolve();
              return;
            }
            const done = () => {
              observer.disconnect();
              release = undefined;
              resolve();
            };
            const observer = new MutationObserver(() => {
              const page = document.querySelector<HTMLElement>("[data-auth-page]");
              if (page?.dataset.authPage === href) done();
              else if (location.pathname !== href && location.pathname !== source.dataset.authPage) {
                done();
                cover.skipTransition();
              }
            });
            release = done;
            observer.observe(document.body, {
              childList: true,
              subtree: true,
              attributes: true,
              attributeFilter: ["data-auth-page"],
            });
            try {
              router.push(href);
            } catch {
              done();
              cover.skipTransition();
              location.assign(href);
            }
          }),
        });
      } catch {
        router.push(href);
        return;
      }
      activeCover = cover;

      const skip = () => {
        coverSkipped = true;
        release?.();
        cover.skipTransition();
      };
      const cancelForHistory = () => {
        historyInterrupted = true;
        skip();
      };
      const clean = () => {
        release?.();
        motion.removeEventListener("change", skip);
        window.removeEventListener("popstate", cancelForHistory);
        if (activeCover === cover) activeCover = undefined;
      };
      motion.addEventListener("change", skip);
      window.addEventListener("popstate", cancelForHistory);
      // Native interruption or timeout must not leave observers or navigation waiting.
      void cover.ready.catch(() => {
        coverSkipped = true;
        release?.();
      });
      void cover.finished.then(clean, clean);
    }}>
      {children}
    </Link>
  );
}
