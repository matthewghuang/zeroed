import { useEffect, useState, type ReactNode, type Ref } from "react";
import { Link, useLocation } from "react-router-dom";

const DESKTOP_MEDIA_QUERY = "(min-width: 768px)";

interface MainHeaderProps {
  onSelectGroupsOverview?: () => void;
  onAddExpense?: () => void;
  addExpenseButtonRef?: Ref<HTMLButtonElement>;
  onAddPayment?: (trigger: HTMLButtonElement) => void;
  onSignOut?: () => void;
}

function getInitialIsDesktop() {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return true;
  }
  return window.matchMedia(DESKTOP_MEDIA_QUERY).matches;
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

function GroupsIcon() {
  return (
    <NavIcon>
      <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
      <circle cx="9" cy="7" r="4" />
      <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
      <path d="M16 3.13a4 4 0 0 1 0 7.75" />
    </NavIcon>
  );
}

function AddExpenseIcon() {
  return (
    <NavIcon>
      <circle cx="12" cy="12" r="9" />
      <line x1="12" y1="8" x2="12" y2="16" />
      <line x1="8" y1="12" x2="16" y2="12" />
    </NavIcon>
  );
}

function AddPaymentIcon() {
  return (
    <NavIcon>
      <path d="M7 7h12l-3-3" />
      <path d="M17 17H5l3 3" />
    </NavIcon>
  );
}

function MainHeader({ onSelectGroupsOverview, onAddExpense, addExpenseButtonRef, onAddPayment, onSignOut }: MainHeaderProps) {
  const location = useLocation();
  const isGroupsOverview = location.pathname === "/groups";
  const isGroupsSection = isGroupsOverview || location.pathname.startsWith("/groups/");
  const [isDesktop, setIsDesktop] = useState(getInitialIsDesktop);

  useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
      return;
    }
    const mediaQuery = window.matchMedia(DESKTOP_MEDIA_QUERY);
    const handleChange = (event: MediaQueryListEvent) => {
      setIsDesktop(event.matches);
    };
    mediaQuery.addEventListener("change", handleChange);
    return () => {
      mediaQuery.removeEventListener("change", handleChange);
    };
  }, []);

  return (
    <header className="main-header d-flex align-items-center gap-2 border-bottom border-black shadow-lg px-2 px-lg-3">
      <Link
        to="/groups"
        onClick={onSelectGroupsOverview}
        className="main-header-brand d-flex align-items-center flex-shrink-0"
      >
        <span className="zeroed-wordmark">ZEROED</span>
      </Link>

      {isDesktop && (
        <nav
          aria-label="Primary navigation"
          className="d-flex align-items-center gap-1 ms-3"
        >
          <Link
            to="/groups"
            onClick={onSelectGroupsOverview}
            aria-current={isGroupsOverview ? "page" : undefined}
            className={`main-header-nav-item ${isGroupsSection ? "is-active" : ""}`}
          >
            <GroupsIcon />
            <span>Groups</span>
          </Link>

          <button
            ref={addExpenseButtonRef}
            type="button"
            onClick={onAddExpense}
            className="main-header-nav-item"
          >
            <AddExpenseIcon />
            <span>Add Expense</span>
          </button>

          <button type="button" className="main-header-nav-item" onClick={(event) => onAddPayment?.(event.currentTarget)}>
            <AddPaymentIcon />
            <span>Add Payment</span>
          </button>
        </nav>
      )}

      <div className="main-header-actions d-flex align-items-center gap-1 ms-auto">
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
