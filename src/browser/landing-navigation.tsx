"use client";

import Link from "next/link";

const navigation = [
  { href: "#release-workflow", label: "How it works" },
  { href: "#release-example", label: "Release example" },
  { href: "/demo", label: "Offline sample" },
] as const;

export function LandingNavigation() {
  return (
    <header className="ac16-header">
      <div className="ac16-container ac16-header-inner">
        <Link href="/" prefetch={false} className="ac16-wordmark" aria-label="Aftercut home">
          <svg aria-hidden="true" width="25" height="24" viewBox="0 0 27 25">
            <path fill="var(--action)" d="M10 1h7L8 24H1zM19 1h7l-9 23h-7z" />
          </svg>
          Aftercut
        </Link>

        <nav className="ac16-nav-wide" aria-label="Primary navigation">
          {navigation.map(({ href, label }) => <Link key={href} href={href} prefetch={false}>{label}</Link>)}
        </nav>

        <div className="ac16-header-actions">
          <details
            className="ac16-nav-small"
            onKeyDown={(event) => {
              const menu = event.currentTarget;
              if (event.key !== "Escape" || !menu.open) return;
              event.preventDefault();
              menu.open = false;
              menu.querySelector("summary")?.focus();
            }}
            onBlur={(event) => {
              if (!event.currentTarget.contains(event.relatedTarget)) event.currentTarget.open = false;
            }}
          >
            <summary>
              Menu
              <svg aria-hidden="true" width="14" height="14" viewBox="0 0 16 16">
                <path d="M3 8h10M8 3v10" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
              </svg>
            </summary>
            <nav aria-label="Mobile navigation">
              {navigation.map(({ href, label }) => (
                <Link
                  href={href}
                  key={href}
                  prefetch={false}
                  onClick={(event) => {
                    const menu = event.currentTarget.closest("details");
                    if (!menu) return;
                    menu.open = false;
                    menu.querySelector("summary")?.focus();
                  }}
                >
                  {label}
                </Link>
              ))}
            </nav>
          </details>
          <Link className="ac16-button ac16-button--primary ac16-header-cta" href="/studio/new" prefetch={false}>
            Open studio
          </Link>
        </div>
      </div>
    </header>
  );
}
