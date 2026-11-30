import type { ReactNode } from "react";
import { Link, useLocation } from "react-router-dom";

interface MainHeaderProps {
  onSelectGroupsOverview?: () => void;
  onSignOut?: () => void;
}

function NavIcon({ children }: { children: ReactNode }) {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      className="main-header-icon"
    >
      {children}
    </svg>
  );
}

function MainHeader({ onSelectGroupsOverview, onSignOut }: MainHeaderProps) {
  const location = useLocation();
  const isGroupsOverview = location.pathname === "/groups";
  const isGroupsSection = isGroupsOverview || location.pathname.startsWith("/groups/");

  return (
    <header className="main-header d-flex align-items-center gap-2 border-bottom border-black shadow-lg px-2 px-lg-3">
      <Link
        to="/groups"
        onClick={onSelectGroupsOverview}
        className="main-header-brand d-flex align-items-center flex-shrink-0"
      >
        <span className="zeroed-wordmark">ZEROED</span>
      </Link>

      <nav
        aria-label="Primary navigation"
        className="main-header-nav d-flex align-items-center gap-1 ms-auto ms-md-3"
      >
        <Link
          to="/groups"
          onClick={onSelectGroupsOverview}
          aria-current={isGroupsOverview ? "page" : undefined}
          className={`main-header-nav-item ${isGroupsSection ? "is-active" : ""}`}
        >
          <NavIcon>
            <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
            <circle cx="9" cy="7" r="4" />
            <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
            <path d="M16 3.13a4 4 0 0 1 0 7.75" />
          </NavIcon>
          <span>Groups</span>
        </Link>

        <button type="button" className="main-header-nav-item d-none d-md-inline-flex">
          <NavIcon>
            <path d="M4 2v20l2-1 2 1 2-1 2 1 2-1 2 1 2-1 2 1V2l-2 1-2-1-2 1-2-1-2 1-2-1-2 1Z" />
            <path d="M8 7h8" />
            <path d="M8 11h8" />
            <path d="M8 15h5" />
          </NavIcon>
          <span>Expenses</span>
        </button>

        <button type="button" className="main-header-nav-item d-none d-md-inline-flex">
          <NavIcon>
            <path d="M12 3v18" />
            <path d="M5 7h14" />
            <path d="M3 14h4l-2-7-2 7Z" />
            <path d="M17 14h4l-2-7-2 7Z" />
            <path d="M8 21h8" />
          </NavIcon>
          <span>Balance</span>
        </button>
      </nav>

      <div className="main-header-actions d-flex align-items-center gap-1 ms-md-auto">
        <button type="button" className="main-header-nav-item d-none d-md-inline-flex">
          <NavIcon>
            <path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9" />
            <path d="M13.73 21a2 2 0 0 1-3.46 0" />
          </NavIcon>
          <span>Notifs</span>
        </button>

        <button type="button" className="main-header-nav-item d-none d-md-inline-flex">
          <NavIcon>
            <circle cx="12" cy="8" r="4" />
            <path d="M20 21a8 8 0 1 0-16 0" />
          </NavIcon>
          <span>Profile</span>
        </button>

        {onSignOut && (
          <button
            type="button"
            onClick={onSignOut}
            className="main-header-nav-item main-header-logout"
          >
            <NavIcon>
              <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
              <polyline points="16 17 21 12 16 7" />
              <line x1="21" y1="12" x2="9" y2="12" />
            </NavIcon>
            <span>Logout</span>
          </button>
        )}
      </div>
    </header>
  );
}

export default MainHeader;
