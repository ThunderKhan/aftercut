import type { ComponentProps, ReactNode, Ref } from "react";
import Link from "next/link";
import Image from "next/image";
import { ThemeSwitch } from "./theme-switch";
import { StudioRailToggle } from "./studio-rail-toggle";
import { StudioNewReleaseShortcut } from "./studio-new-release-shortcut";
import { StudioAccountProvider, StudioProfileMenu } from "./studio-profile-menu";
import { StudioRailLucidePaths, type StudioRailLucideIcon } from "./studio-rail-icons";

import styles from "./studio-workspace.module.css";

type Surface = "projects" | "new" | "project" | "account" | "generate" | "settings" | "profile";
type NavigationEvent = Parameters<NonNullable<ComponentProps<typeof Link>["onNavigate"]>>[0];
type ProjectExit = (event: NavigationEvent, href: string) => void;

type WorkspaceLinks = {
  label: string;
  items: readonly { href: string; label: string; icon: string; current?: boolean }[];
};

const projectsHref = "/studio/projects";
const projectsLabel = "Saved releases";

function WorkspaceIcon({ path, railIcon }: { path: string; railIcon?: StudioRailLucideIcon | undefined }) {
  return (
    <svg aria-hidden="true" width="18" height="18" viewBox="0 0 20 20" fill="none" stroke="currentColor"
      strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      {railIcon ? <StudioRailLucidePaths icon={railIcon} /> : <path d={path} />}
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
  profile: "Profile",
};

export function StudioGuideLink({ children }: { children: ReactNode }) {
  // Open help separately so following it cannot unmount an unsaved draft.
  return (
    <Link className="guest-text-link" href="/docs" prefetch={false} target="_blank" rel="noopener noreferrer">
      {children}<span className="sr-only"> (opens in a new tab)</span>
    </Link>
  );
}

function WorkspaceNavigation({ surface, onProjectExit, onSettingsExit, onSignOutConfirmed, newRail = false, recentDrafts, navigation }: {
  surface: Surface;
  onProjectExit: ProjectExit | undefined;
  onSettingsExit: ProjectExit | undefined;
  onSignOutConfirmed: (() => void) | undefined;
  newRail?: boolean;
  recentDrafts?: ReactNode;
  navigation?: WorkspaceLinks | undefined;
}) {
  const newRelease = <>
    <svg data-studio-pencil="" aria-hidden="true" width="18" height="18" viewBox="0 0 20 20" fill="none"
      stroke="currentColor" strokeLinecap="round" strokeLinejoin="round">
      <StudioRailLucidePaths icon="square-pen" />
    </svg>
    <span className={newRail ? styles.railLabel : undefined}>New release</span>
  </>;

  return (
    <nav className={`${styles.navigation}${newRail ? " " + styles.newNavigation : ""}`} aria-label={navigation?.label ?? "Workspace"}>
      <div className={newRail ? styles.newNavigationTop : undefined}>
        <div className={styles.navigationGroup}>
          {!newRail && !navigation && <p aria-hidden="true" className={styles.navigationLabel}>Workspace</p>}
          <ul role="list">
            {navigation ? navigation.items.map(item => (
              <li key={item.href}>
                <Link href={item.href} className={styles.navigationLink} prefetch={false}
                  aria-current={item.current ? "page" : undefined}
                  aria-label={newRail ? item.label : undefined} title={newRail ? item.label : undefined}
                  onNavigate={event => {
                    if (item.current) event.preventDefault();
                    else onProjectExit?.(event, item.href);
                  }}>
                  <WorkspaceIcon path={item.icon} />
                  <span className={newRail ? styles.railLabel : undefined}>{item.label}</span>
                </Link>
              </li>
            )) : <>
              <li>
                {surface === "new"
                  ? <span className={styles.navigationLink} aria-current="page">{newRelease}</span>
                  : <Link className={styles.navigationLink} href="/studio" prefetch={false} data-studio-new-release=""
                    {...(onProjectExit ? { onNavigate: event => onProjectExit(event, "/studio") } : {})}>
                    {newRelease}
                  </Link>}
              </li>
              <li>
                <Link href={projectsHref} className={styles.navigationLink} prefetch={false}
                  aria-current={surface === "projects" ? "page" : surface === "project" ? "location" : undefined}
                  aria-label={newRail ? projectsLabel : undefined} title={newRail ? projectsLabel : undefined}
                  {...(onProjectExit ? { onNavigate: event => onProjectExit(event, projectsHref) } : {})}>
                  <WorkspaceIcon path="M3 5.5h4.5l1.7 2H17v8H3z" railIcon={newRail ? "folder" : undefined} />
                  <span className={newRail ? styles.railLabel : undefined}>{projectsLabel}</span>
                </Link>
              </li>
            </>}
          </ul>
        </div>
        {!navigation && newRail && recentDrafts && <div className={styles.recentSection}>{recentDrafts}</div>}
      </div>
      {!navigation && <StudioProfileMenu currentSettings={surface === "settings"} currentProfile={surface === "profile"}
        onSignOutConfirmed={onSignOutConfirmed}
        {...(onSettingsExit ? { onUtilityNavigate: onSettingsExit } : {})} />}
    </nav>
  );
}

export function StudioFrame({
  title, lead, actionHref, actionLabel, children, compact = false, headingRef, surface = "project", onProjectExit, onSettingsExit = onProjectExit,
  beforeIntro, afterIntro, canvasBackdrop, contentClassName, recentDrafts, onSignOutConfirmed, onNewReleaseShortcut, navigation,
}: {
  title: string;
  lead?: string;
  actionHref?: string;
  actionLabel?: string;
  children: ReactNode;
  compact?: boolean;
  headingRef?: Ref<HTMLHeadingElement>;
  surface?: Surface;
  onProjectExit?: ProjectExit;
  onSettingsExit?: ProjectExit;
  beforeIntro?: ReactNode;
  afterIntro?: ReactNode;
  canvasBackdrop?: ReactNode;
  contentClassName?: string | undefined;
  recentDrafts?: ReactNode;
  onSignOutConfirmed?: () => void;
  onNewReleaseShortcut?: () => boolean;
  navigation?: WorkspaceLinks;
}) {
  const usesBriefRail = surface === "new" || surface === "projects" || surface === "settings" || surface === "profile";
  const brand = (
    <Link className={styles.brand} href="/studio" aria-label="Aftercut Studio home" prefetch={false}
      {...((surface === "project" || surface === "profile" || navigation) && onProjectExit ? { onNavigate: event => onProjectExit(event, "/studio") } : {})}>
      <Image src="/landing-tempo/aftercut-icon.svg" alt="" width={32} height={32} unoptimized />
      {usesBriefRail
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
      <WorkspaceNavigation surface={surface} navigation={navigation} onProjectExit={onProjectExit} onSettingsExit={onSettingsExit} onSignOutConfirmed={onSignOutConfirmed} />
    </details>
  );

  const mainContent = (
    <>
    {beforeIntro}
    {surface === "projects" ? (
      <h1 dir="auto" className="sr-only" id="studio-title" ref={headingRef} tabIndex={-1}>{title}</h1>
    ) : (
      <div className={`studio-intro ${styles.intro}`}>
        <h1 dir="auto" className={`studio-title ${styles.title}`} id="studio-title" ref={headingRef} tabIndex={-1}>{title}</h1>
        {lead && <p className={`studio-lead ${styles.lead}`}>{lead}</p>}
      </div>
    )}
    {afterIntro}
    {children}
    </>
  );

  const chrome = (
    <>
      {!navigation && <StudioNewReleaseShortcut onNewRelease={onNewReleaseShortcut} />}
      <a className="studio-skip" href="#studio-main">Skip to content</a>
      {usesBriefRail ? (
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
            {actionHref && actionLabel && (
              <Link className={`guest-quiet ${styles.secondaryAction}`} href={actionHref} prefetch={false}
                {...(actionHref === projectsHref && onProjectExit ? { onNavigate: event => onProjectExit(event, actionHref) } : {})}>
                <span aria-hidden="true">←</span> {actionLabel}
              </Link>
            )}
            <ThemeSwitch />
          </div>
          {mobileNavigation}
        </header>
      )}
      <aside className={styles.rail}>
        {usesBriefRail ? (
          <div className={styles.newRailContent}>
            <div className={styles.composerRailHeader}>
              {brand}
              <StudioRailToggle controls="studio-primary-rail" initiallyExpanded={surface !== "new"} />
            </div>
            <div id="studio-primary-rail">
              <WorkspaceNavigation surface={surface} navigation={navigation} onProjectExit={onProjectExit} onSettingsExit={onSettingsExit}
                newRail recentDrafts={recentDrafts} onSignOutConfirmed={onSignOutConfirmed} />
            </div>
          </div>
        ) : <WorkspaceNavigation surface={surface} navigation={navigation} onProjectExit={onProjectExit} onSettingsExit={onSettingsExit} onSignOutConfirmed={onSignOutConfirmed} />}
      </aside>
      {canvasBackdrop}
      <main className={`studio-main ${styles.canvas}`} id="studio-main" tabIndex={-1} aria-labelledby="studio-title">
        {contentClassName ? <div className={contentClassName}>{mainContent}</div> : mainContent}
      </main>
    </>
  );

  return (
    <div className={`studio-entry guest-studio ${styles.shell}`} data-compact={compact || undefined}
      data-studio-surface={surface} data-studio-chrome={usesBriefRail ? "brief-rail" : undefined}>
      {navigation ? chrome : <StudioAccountProvider>{chrome}</StudioAccountProvider>}
    </div>
  );
}
