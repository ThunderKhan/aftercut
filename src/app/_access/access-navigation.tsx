"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import type { ReactNode } from "react";

import styles from "./access.module.css";

type AccessPath = "/login" | "/signup";
type LinkProps = { href: AccessPath; children: ReactNode; className?: string | undefined };

let activeTransition: ViewTransition | undefined;

export function AccessSwitchLink(props: LinkProps) {
  return <AccessTransitionLink {...props} className={styles.switchLink} from="access" />;
}

export function LandingAccessLink(props: LinkProps) {
  return <AccessTransitionLink {...props} from="landing" />;
}

function AccessTransitionLink({ href, children, className, from }: LinkProps & { from: "access" | "landing" }) {
  const router = useRouter();
  const transitionType = from === "landing" ? "aftercut-landing-dissolve" : "aftercut-auth-cover";

  return (
    <Link className={className} href={href} prefetch={false} onNavigate={event => {
      const motion = window.matchMedia("(prefers-reduced-motion: no-preference)");
      const sourcePath = location.pathname;
      const source = from === "landing"
        ? document.querySelector<HTMLElement>(".tempo-landing")
        : document.querySelector<HTMLElement>("[data-auth-page]");
      if (!source || !motion.matches || typeof document.startViewTransition !== "function" ||
          !CSS.supports(`selector(:active-view-transition-type(${transitionType}))`)) return;
      // Don't snapshot typed account details or edited guest-preview text.
      const skipSnapshot = () => from === "landing"
        ? source.dataset.paused !== "false" || Boolean(source.querySelector("[data-private-preview]"))
        : Array.from(source.querySelectorAll<HTMLInputElement>("input[data-access-field]"))
          .some(input => input.value !== "");
      if (skipSnapshot()) return;

      event.preventDefault();
      if (activeTransition) return;

      let release: (() => void) | undefined;
      let historyInterrupted = false;
      let coverSkipped = false;
      let cover: ViewTransition;
      try {
        cover = document.startViewTransition({
          types: [transitionType],
          update: () => new Promise<void>(resolve => {
            if (historyInterrupted) {
              resolve();
              return;
            }
            // A hidden tab, changed preference or late autofill can invalidate the capture.
            if (coverSkipped || skipSnapshot()) {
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
              else if (location.pathname !== href && location.pathname !== sourcePath) {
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
      activeTransition = cover;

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
        if (activeTransition === cover) activeTransition = undefined;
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
