import { useEffect, useRef, useState, type ReactNode, type Ref } from "react";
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

function ExpensesIcon() {
  return (
    <NavIcon>
      <path d="M4 2v20l2-1 2 1 2-1 2 1 2-1 2 1 2-1 2 1V2l-2 1-2-1-2 1-2-1-2 1-2-1-2 1Z" />
      <path d="M8 7h8" />
      <path d="M8 11h8" />
      <path d="M8 15h5" />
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

function BalanceIcon() {
  return (
    <NavIcon>
      <path d="M12 3v18" />
      <path d="M5 7h14" />
      <path d="M3 14h4l-2-7-2 7Z" />
      <path d="M17 14h4l-2-7-2 7Z" />
      <path d="M8 21h8" />
    </NavIcon>
  );
}

function MainHeader({ onSelectGroupsOverview, onAddExpense, addExpenseButtonRef, onAddPayment, onSignOut }: MainHeaderProps) {
  const location = useLocation();
  const isGroupsOverview = location.pathname === "/groups";
  const isGroupsSection = isGroupsOverview || location.pathname.startsWith("/groups/");
  const [isDesktop, setIsDesktop] = useState(getInitialIsDesktop);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const groupsTriggerRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
      return;
    }
    const mediaQuery = window.matchMedia(DESKTOP_MEDIA_QUERY);
    const handleChange = (event: MediaQueryListEvent) => {
      setIsDesktop(event.matches);
      if (event.matches) {
        setIsMobileMenuOpen(false);
      }
    };
    mediaQuery.addEventListener("change", handleChange);
    return () => {
      mediaQuery.removeEventListener("change", handleChange);
    };
  }, []);

  useEffect(() => {
    if (!isMobileMenuOpen) {
      return;
    }

    const handlePointerDown = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsMobileMenuOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setIsMobileMenuOpen(false);
        groupsTriggerRef.current?.focus();
      }
    };

    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isMobileMenuOpen]);

  return (
    <header className="main-header d-flex align-items-center gap-2 border-bottom border-black shadow-lg px-2 px-lg-3">
      <Link
        to="/groups"
        onClick={() => {
          setIsMobileMenuOpen(false);
          onSelectGroupsOverview?.();
        }}
        className="main-header-brand d-flex align-items-center flex-shrink-0"
      >
        <span className="zeroed-wordmark">ZEROED</span>
      </Link>

      <nav
        aria-label="Primary navigation"
        className="main-header-nav d-flex align-items-center gap-1 ms-auto ms-md-3"
      >
        {isDesktop ? (
          <>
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
            <button type="button" className="main-header-nav-item">
              <BalanceIcon />
              <span>Balance</span>
            </button>
          </>
        ) : (
          <div ref={dropdownRef} className="main-header-dropdown">
            <button
              ref={groupsTriggerRef}
              type="button"
              aria-expanded={isMobileMenuOpen}
              aria-haspopup="true"
              aria-controls="mobile-groups-menu"
              onClick={() => setIsMobileMenuOpen((open) => !open)}
              className={`main-header-nav-item ${isGroupsSection || isMobileMenuOpen ? "is-active" : ""}`}
            >
              <GroupsIcon />
              <span>Groups</span>
              <svg
                width="14"
                height="14"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
                focusable="false"
                className={`main-header-chevron ${isMobileMenuOpen ? "is-open" : ""}`}
              >
                <polyline points="6 9 12 15 18 9" />
              </svg>
            </button>

            {isMobileMenuOpen && (
              <div id="mobile-groups-menu" className="main-header-dropdown-menu shadow-lg">
                <Link
                  to="/groups"
                  onClick={() => {
                    setIsMobileMenuOpen(false);
                    onSelectGroupsOverview?.();
                  }}
                  aria-current={isGroupsOverview ? "page" : undefined}
                  className={`main-header-nav-item main-header-dropdown-item ${isGroupsOverview ? "is-active" : ""}`}
                >
                  <GroupsIcon />
                  <span>Groups</span>
                </Link>

                <button
                  type="button"
                  onClick={() => setIsMobileMenuOpen(false)}
                  className="main-header-nav-item main-header-dropdown-item"
                >
                  <ExpensesIcon />
                  <span>Expenses</span>
                </button>

                <button
                  type="button"
                  onClick={() => setIsMobileMenuOpen(false)}
                  className="main-header-nav-item main-header-dropdown-item"
                >
                  <BalanceIcon />
                  <span>Balance</span>
                </button>
              </div>
            )}
          </div>
        )}
      </nav>

      <div className="main-header-actions d-flex align-items-center gap-1 ms-md-auto">
        {isDesktop && (
          <>
            <button type="button" className="main-header-nav-item">
              <NavIcon>
                <path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9" />
                <path d="M13.73 21a2 2 0 0 1-3.46 0" />
              </NavIcon>
              <span>Notifs</span>
            </button>

            <button type="button" className="main-header-nav-item">
              <NavIcon>
                <circle cx="12" cy="8" r="4" />
                <path d="M20 21a8 8 0 1 0-16 0" />
              </NavIcon>
              <span>Profile</span>
            </button>
          </>
        )}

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
