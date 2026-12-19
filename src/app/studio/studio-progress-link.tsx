"use client";

import type { ComponentProps } from "react";
import { createPortal } from "react-dom";
import Link, { useLinkStatus } from "next/link";
import styles from "./studio-progress-link.module.css";

function RouteProgress({ href }: { href: string }) {
  const { pending } = useLinkStatus();
  if (!pending || typeof document === "undefined") return null;
  const current = new URL(window.location.href);
  const destination = new URL(href, current);
  if (destination.origin !== current.origin ||
      (destination.pathname === current.pathname && destination.search === current.search)) return null;

  return createPortal(
    <div className={styles.progress} data-studio-route-progress="" aria-hidden="true" />,
    document.body,
  );
}

type StudioProgressLinkProps = Omit<ComponentProps<typeof Link>, "href"> & { href: string };

export function StudioProgressLink({ href, target, children, ...props }: StudioProgressLinkProps) {
  return <Link href={href} target={target} {...props}>
    {children}
    {(!target || target === "_self") && <RouteProgress href={href} />}
  </Link>;
}
