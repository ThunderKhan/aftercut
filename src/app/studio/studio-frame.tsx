import type { ReactNode } from "react";
import Link from "next/link";

export function StudioFrame({
  title, lead, actionHref, actionLabel, children,
}: {
  title: string;
  lead: string;
  actionHref: string;
  actionLabel: string;
  children: ReactNode;
}) {
  return (
    <div className="studio-entry guest-studio">
      <a className="studio-skip" href="#studio-main">Skip to content</a>
      <header className="studio-header">
        <Link className="studio-wordmark" href="/" aria-label="Aftercut home">
          AFTERCUT<span aria-hidden="true">.</span>
        </Link>
        <Link className="studio-primary" href={actionHref}>
          {actionLabel}<span aria-hidden="true">↗</span>
        </Link>
      </header>
      <main className="studio-main" id="studio-main" tabIndex={-1} aria-labelledby="studio-title">
        <div className="studio-intro">
          <p className="studio-eyebrow"><span aria-hidden="true" /> Guest studio</p>
          <h1 className="studio-title" id="studio-title">{title}</h1>
          <p className="studio-lead">{lead}</p>
        </div>
        {children}
      </main>
    </div>
  );
}
