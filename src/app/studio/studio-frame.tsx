import type { ReactNode, Ref } from "react";
import Link from "next/link";

export function StudioGuideLink({ children }: { children: ReactNode }) {
  // Open help separately so following it cannot unmount an unsaved draft.
  return (
    <Link className="guest-text-link" href="/docs" prefetch={false} target="_blank" rel="noopener noreferrer">
      {children}<span className="sr-only"> (opens in a new tab)</span>
    </Link>
  );
}

export function StudioFrame({
  title, lead, actionHref, actionLabel, children, compact = false, hideSettings = false, headingRef,
}: {
  title: string;
  lead: string;
  actionHref: string;
  actionLabel: string;
  children: ReactNode;
  compact?: boolean;
  hideSettings?: boolean;
  headingRef?: Ref<HTMLHeadingElement>;
}) {
  return (
    <div className="studio-entry guest-studio" data-compact={compact || undefined}>
      <a className="studio-skip" href="#studio-main">Skip to content</a>
      <header className="studio-header">
        <Link className="studio-wordmark" href="/" aria-label="Aftercut home">
          AFTERCUT<span aria-hidden="true">.</span>
        </Link>
        <nav aria-label="Studio" className="flex min-w-0 flex-wrap items-center justify-end gap-x-2 gap-y-1">
          <StudioGuideLink>Help</StudioGuideLink>
          {!hideSettings && (
            <Link className="guest-text-link" href="/settings" prefetch={false} target="_blank" rel="noopener noreferrer">
              Settings<span className="sr-only"> (opens in a new tab)</span>
            </Link>
          )}
          <Link className={compact ? "guest-quiet" : "studio-primary"} href={actionHref}>
            {actionLabel}
          </Link>
        </nav>
      </header>
      <main className="studio-main" id="studio-main" tabIndex={-1} aria-labelledby="studio-title">
        <div className="studio-intro">
          {!compact && <p className="studio-eyebrow"><span aria-hidden="true" /> Guest studio</p>}
          <h1 className="studio-title" id="studio-title" ref={headingRef} tabIndex={compact ? -1 : undefined}>{title}</h1>
          <p className="studio-lead">{lead}</p>
        </div>
        {children}
      </main>
    </div>
  );
}
