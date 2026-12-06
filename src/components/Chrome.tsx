import { boardApi, boardOf } from "@/store/leaderboard";
import type { ReactNode } from "react";
import { Link, NavLink, useHref, useLocation } from "react-router";
import { reportUrl, type ReportAbout } from "@/report";
import { useDocumentTitle } from "@/ui/hooks/useDocumentTitle";
import { useFocusHeading } from "@/ui/hooks/useFocusHeading";
import { Picture } from "@/ui/pictures/Picture";
import { LevelBadge } from "@/components/LevelBadge";
import { useMemoryOnly, useSaved } from "@/store/store";
import { downloadBackup } from "@/ui/lib/downloadBackup";
import { t } from "@/strings";

// The header, the same on every screen: the brand, which leads to the index
// page, the tagline, links to courses and events, the
// learner's level, and their picture and nickname, which lead to the profile.
export function SiteHeader() {
  const { profile } = useSaved();
  const memoryOnly = useMemoryOnly();
  const { pathname } = useLocation();
  const onEventPage = pathname === "/homestead" || (boardApi && pathname === "/leaderboard");
  const name = profile.name || t.guest;
  return (
    <>
      <header className="site-header">
        <Link className="brand" to="/" id="brand" aria-label={t.brandLabel}>
          <svg viewBox="0 0 40 40" width="36" height="36" aria-hidden="true">
            <path d="M20 15C8 10 6 22 12 28l8 8 8-8c6-6 4-18-8-13Z" fill="currentColor" />
            <path d="M20 16C10 14 11 4 11 4s10-1 9 12ZM21 14C19 3 29 2 29 2s4 10-8 12Z" fill="currentColor" />
          </svg>
          <span>
            {t.brand}
            <span className="brand-dot">.</span>
          </span>
        </Link>
        <div className="header-side">
          <span className="header-note">{t.brandNote}</span>
          <NavLink className="header-link" to="/courses" id="nav-courses">
            {t.navCourses}
          </NavLink>
          <NavLink className="header-link" to="/events" id="nav-events" data-active={onEventPage || undefined}>
            {t.navEvents}
          </NavLink>
          <LevelBadge />
          <Link className="header-profile" to="/profile" id="nav-profile" aria-label={t.profileLabel(name)}>
            <span className="header-user" aria-hidden="true">
              {name}
            </span>
            <span className="avatar-button">
              <Picture of={profile} size={40} />
            </span>
          </Link>
        </div>
      </header>
      {memoryOnly && <p role="status" className="storage-notice">
        {__PROGRESS_URL__ ? t.fileUnavailable : t.memoryOnly} <button type="button" onClick={downloadBackup}>{t.backupExport}</button>
      </p>}
    </>
  );
}

/** A link with this state changes the page in place, as a filter does, and keeps the scroll. */
export const KEEP_SCROLL = { keepScroll: true } as const;

// The course content is CC BY-NC-SA 4.0 (courses/LICENSE.md), the code MIT (LICENSE).
const CONTENT_LICENSE = "https://creativecommons.org/licenses/by-nc-sa/4.0/deed.ru";
const CODE_LICENSE = "https://github.com/repka-school/repka-light/blob/main/LICENSE";

/** The footer of every screen. On a task, `task` puts its number and id into the report. */
export function SiteFooter({ task }: { task?: ReportAbout["task"] }) {
  const { pathname, search } = useLocation();
  const page = new URL(useHref({ pathname, search }), window.location.origin).href;
  const left = boardOf(useSaved())?.left;
  return (
    <footer className="site-footer">
      <span>{__PROGRESS_URL__ ? t.footerFileNote : boardApi && !left ? t.footerBoardNote : t.footerNote}</span>
      <a id="report-mistake" href={reportUrl({ page, task })} target="_blank" rel="noopener">
        {t.report.link}
        <span className="sr-only"> ({t.report.linkNote})</span>
      </a>
      {__ANALYTICS__ && <span id="footer-analytics">{t.footerAnalytics}</span>}
      <span className="footer-license">
        {t.footerContent}:{" "}
        <a rel="license" href={CONTENT_LICENSE}>
          CC BY-NC-SA 4.0
        </a>{" "}
        · {t.footerCode}:{" "}
        <a rel="license" href={CODE_LICENSE}>
          MIT
        </a>
      </span>
    </footer>
  );
}

export function Eyebrow({ children, className }: { children: string; className?: string }) {
  return <p className={className ? `eyebrow ${className}` : "eyebrow"}>{children}</p>;
}

/** The chrome of every screen but a running lesson; focus moves to the heading when `focusKey` changes. `title` names the screen in the tab once the screen knows it. */
export function Page({ children, busy = false, focusKey, focusSelector, className, title }: { children: ReactNode; busy?: boolean; focusKey: string; focusSelector?: string; className?: string; title?: string }) {
  useFocusHeading(focusKey, { selector: focusSelector });
  useDocumentTitle(title);
  return (
    <>
      <SiteHeader />
      <main id="app" className={className} aria-busy={busy}>
        {children}
      </main>
      <SiteFooter />
    </>
  );
}
