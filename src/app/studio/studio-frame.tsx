import type { ComponentProps, ReactNode, Ref } from "react";
import Link from "next/link";
import Image from "next/image";
import { ThemeSwitch } from "./theme-switch";
import { StudioRailToggle } from "./studio-rail-toggle";
import { StudioRailLucidePaths, type StudioRailLucideIcon } from "./studio-rail-icons";

import styles from "./studio-workspace.module.css";

type Surface = "projects" | "new" | "project" | "account" | "generate" | "settings";
type Destination = "projects" | "account" | "generate" | "settings" | "help" | "login";
type NavigationEvent = Parameters<NonNullable<ComponentProps<typeof Link>["onNavigate"]>>[0];
type ProjectExit = (event: NavigationEvent, href: string) => void;

const destinations = {
  projects: { label: "Projects", href: "/studio/projects", icon: "M3 5.5h4.5l1.7 2H17v8H3z" },
  account: { label: "Account projects", href: "/studio/account", icon: "M6.5 9V7a3.5 3.5 0 0 1 7 0v2M5 9h10v7.5H5z" },
  generate: { label: "Generation", href: "/studio/generate", icon: "M4 6h12M4 10h7M4 14h4m5-2 2 2-2 2" },
  settings: { label: "Settings", href: "/settings", icon: "M3 6h14M3 10h14M3 14h14M7 4v4m6 0v4m-4 0v4" },
  help: { label: "Help and docs", href: "/docs", icon: "M4 4.5h5.5l1 2H16v9H4zm3.5 5h5m-5 3h5" },
  login: { label: "Sign in", href: "/login", icon: "M11.5 4.5H16v11h-4.5m-8-5.5h8m-3-3 3 3-3 3" },
} satisfies Record<Destination, { label: string; href: string; icon: string }>;

const collapsedRailIcons: Record<Destination, StudioRailLucideIcon> = {
  projects: "folder",
  account: "lock-keyhole",
  generate: "sparkles",
  settings: "sliders-horizontal",
  help: "file-text",
  login: "log-in",
};

function WorkspaceIcon({ path, collapsedIcon }: { path: string; collapsedIcon: StudioRailLucideIcon | undefined }) {
  return (
    <svg className={collapsedIcon ? styles.composerRailIcon : undefined}
      aria-hidden="true" width="18" height="18" viewBox="0 0 20 20" fill="none" stroke="currentColor"
      strokeWidth="1.45" strokeLinecap="round" strokeLinejoin="round">
      <path d={path} />
      {collapsedIcon && <StudioRailLucidePaths icon={collapsedIcon} />}
    </svg>
  );
}

const labels: Record<Surface, string> = {
  projects: "This browser",
  new: "New draft",
  project: "Release draft",
  account: "Account projects",
  generate: "Account generation",
  settings: "Settings",
};

export function StudioGuideLink({ children }: { children: ReactNode }) {
  // Open help separately so following it cannot unmount an unsaved draft.
  return (
    <Link className="guest-text-link" href="/docs" prefetch={false} target="_blank" rel="noopener noreferrer">
      {children}<span className="sr-only"> (opens in a new tab)</span>
    </Link>
  );
}

function WorkspaceNavigation({ surface, hideSettings, onProjectExit, newRail = false, recentDrafts }: {
  surface: Surface;
  hideSettings: boolean;
  onProjectExit: ProjectExit | undefined;
  newRail?: boolean;
  recentDrafts?: ReactNode;
}) {
  function entry(key: Destination) {
    if (hideSettings && surface !== "settings" && key === "settings") return null;
    const target = destinations[key];
    const current = key === surface ? "page" : key === "projects" && surface === "project" ? "location" : undefined;
    const keepDraftOpen = (surface === "new" || surface === "project") && (key === "account" || key === "generate");
    const separate = !current && (keepDraftOpen || key === "settings" || key === "help" || key === "login");
    return (
      <li key={key}>
        <Link
          href={target.href}
          className={key === "login" ? styles.signIn : styles.navigationLink}
          aria-current={current}
          aria-label={newRail ? target.label + (separate ? " (opens in a new tab)" : "") : undefined}
          title={newRail ? target.label : undefined}
          prefetch={false}
          {...(key === "projects" && onProjectExit ? { onNavigate: event => onProjectExit(event, target.href) } : {})}
          target={separate ? "_blank" : undefined}
          rel={separate ? "noopener noreferrer" : undefined}
        >
          <WorkspaceIcon path={target.icon} collapsedIcon={newRail ? collapsedRailIcons[key] : undefined} />
          <span className={newRail ? styles.railLabel : undefined}>
            {target.label}{separate && !newRail && <span className="sr-only"> (opens in a new tab)</span>}
          </span>
        </Link>
      </li>
    );
  }

  if (newRail) {
    return (
      <nav className={`${styles.navigation} ${styles.newNavigation}`} aria-label="Workspace">
        <div className={styles.newNavigationTop}>
          <div className={styles.navigationGroup}>
            <ul role="list">
              <li>
                <span className={styles.navigationLink} aria-current="page">
                  <WorkspaceIcon path="M10 4.5v11M4.5 10h11" collapsedIcon="square-pen" />
                  <span className={styles.railLabel}>New release</span>
                </span>
              </li>
              {entry("projects")}
            </ul>
          </div>
          {recentDrafts && <div className={styles.recentSection}>{recentDrafts}</div>}
        </div>
        <div className={styles.newNavigationBottom}>
          <ul role="list">{(["account", "generate", "settings", "help"] as const).map(entry)}</ul>
          <div className={styles.guestFoot}>
            <span aria-hidden="true" className={styles.guestMark}>G</span>
            <div className={styles.guestLabel}><p>Guest Studio</p><p className={styles.guestFootNote}>Browser drafts</p></div>
          </div>
          <ul role="list">{entry("login")}</ul>
        </div>
      </nav>
    );
  }

  return (
    <nav className={styles.navigation} aria-label="Workspace">
      <div className={styles.navigationGroup}>
        <p aria-hidden="true" className={styles.navigationLabel}>Workspace</p>
        <ul role="list">{(["projects", "account", "generate"] as const).map(entry)}</ul>
      </div>
      <div className={styles.navigationGroup}>
        <p aria-hidden="true" className={styles.navigationLabel}>Studio</p>
        <ul role="list">{(["settings", "help", "login"] as const).map(entry)}</ul>
      </div>
    </nav>
  );
}

export function StudioFrame({
  title, lead, actionHref, actionLabel, children, compact = false, hideSettings = false, headingRef, surface = "project", onProjectExit,
  beforeIntro, recentDrafts,
}: {
  title: string;
  lead?: string;
  actionHref?: string;
  actionLabel?: string;
  children: ReactNode;
  compact?: boolean;
  hideSettings?: boolean;
  headingRef?: Ref<HTMLHeadingElement>;
  surface?: Surface;
  onProjectExit?: ProjectExit;
  beforeIntro?: ReactNode;
  recentDrafts?: ReactNode;
}) {
  const isComposer = surface === "new";
  const brand = (
    <Link className={styles.brand} href="/studio" aria-label="Aftercut Studio home" prefetch={false}
      {...(surface === "project" && onProjectExit ? { onNavigate: event => onProjectExit(event, "/studio") } : {})}>
      <Image src="/landing-tempo/aftercut-icon.svg" alt="" width={32} height={32} unoptimized />
      {isComposer
        ? <span className={styles.newBrandLabel}>Aftercut<span className={styles.newBrandSubtitle}>Studio</span></span>
        : <span>Aftercut</span>}
    </Link>
  );
  const mobileNavigation = (
    <details className={styles.mobileNavigation}>
      <summary>
        <svg aria-hidden="true" width="18" height="18" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5"
          strokeLinecap="round"><path d="M4 6h12M4 10h12M4 14h12" /></svg>
        Workspace
        <svg className={styles.disclosureChevron} aria-hidden="true" width="16" height="16" viewBox="0 0 16 16"
          fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"><path d="m4 6 4 4 4-4" /></svg>
      </summary>
      <WorkspaceNavigation surface={surface} hideSettings={hideSettings} onProjectExit={onProjectExit} />
    </details>
  );

  return (
    <div className={`studio-entry guest-studio ${styles.shell}`} data-compact={compact || undefined} data-studio-surface={surface}>
      <a className="studio-skip" href="#studio-main">Skip to content</a>
      {isComposer ? (
        <div className={styles.composerMobileNav}>{brand}{mobileNavigation}</div>
      ) : (
        <header className={styles.appBar} aria-label="Studio toolbar">
          {brand}
          <div className={styles.toolbar}>
            <div className={styles.breadcrumbs}>
              <ol role="list" aria-label="Current workspace location">
                <li><span>Studio</span></li>
                <li><span aria-hidden="true">›</span><span aria-current="page">{labels[surface]}</span></li>
              </ol>
            </div>
            {surface !== "projects" && actionHref && actionLabel && (
              <Link className={`guest-quiet ${styles.secondaryAction}`} href={actionHref} prefetch={false}
                {...(actionHref === destinations.projects.href && onProjectExit ? { onNavigate: event => onProjectExit(event, actionHref) } : {})}>
                <span aria-hidden="true">←</span> {actionLabel}
              </Link>
            )}
            <ThemeSwitch />
          </div>
          {mobileNavigation}
        </header>
      )}
      <aside className={styles.rail}>
        {isComposer ? (
          <div className={styles.newRailContent}>
            <div className={styles.composerRailHeader}>
              <StudioRailToggle controls="studio-primary-rail" />
              {brand}
            </div>
            <div id="studio-primary-rail">
              <WorkspaceNavigation surface={surface} hideSettings={hideSettings} onProjectExit={onProjectExit}
                newRail recentDrafts={recentDrafts} />
            </div>
          </div>
        ) : <WorkspaceNavigation surface={surface} hideSettings={hideSettings} onProjectExit={onProjectExit} />}
      </aside>
      <main className={`studio-main ${styles.canvas}`} id="studio-main" tabIndex={-1} aria-labelledby="studio-title">
        {beforeIntro}
        <div className={`studio-intro ${styles.intro}`}>
          <h1 dir="auto" className={`studio-title ${styles.title}`} id="studio-title" ref={headingRef} tabIndex={-1}>{title}</h1>
          {surface === "projects" && actionHref && actionLabel && <Link className="studio-primary" href={actionHref} prefetch={false}>
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
              <path d="M8 2v12M2 8h12" />
            </svg>
            {actionLabel}
          </Link>}
          {lead && <p className={`studio-lead ${styles.lead}`}>{lead}</p>}
        </div>
        {children}
      </main>
    </div>
  );
}
