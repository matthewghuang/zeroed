import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import MainHeader from "./MainHeader";

const DESKTOP_MEDIA_QUERY = "(min-width: 768px)";
const FOCUSABLE_SELECTOR =
  'button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])';

interface AppShellProps {
  sidebar: (controls: { closeDrawer: () => void }) => ReactNode;
  children: ReactNode;
  backgroundImage?: string;
  inertBackground?: boolean;
}

function getInitialIsDesktop() {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return true;
  }
  return window.matchMedia(DESKTOP_MEDIA_QUERY).matches;
}

function AppShell({
  sidebar,
  children,
  backgroundImage,
  inertBackground = false,
}: AppShellProps) {
  const [isDesktop, setIsDesktop] = useState(getInitialIsDesktop);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const drawerRef = useRef<HTMLDivElement>(null);
  const drawerOpenOnMobile = !isDesktop && isDrawerOpen;

  const closeDrawer = useCallback(() => {
    setIsDrawerOpen(false);
  }, []);

  useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
      return;
    }
    const mediaQuery = window.matchMedia(DESKTOP_MEDIA_QUERY);
    const handleChange = (event: MediaQueryListEvent) => {
      setIsDesktop(event.matches);
      if (event.matches) {
        setIsDrawerOpen(false);
      }
    };
    mediaQuery.addEventListener("change", handleChange);
    return () => {
      mediaQuery.removeEventListener("change", handleChange);
    };
  }, []);

  useEffect(() => {
    if (!drawerOpenOnMobile) return;

    const previousOverflow = document.body.style.overflow;
    const menuButton = menuButtonRef.current;
    document.body.style.overflow = "hidden";
    drawerRef.current?.focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        setIsDrawerOpen(false);
        return;
      }
      if (event.key !== "Tab" || !drawerRef.current) return;
      const focusable = drawerRef.current.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR);
      if (!focusable.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && (document.activeElement === first || document.activeElement === drawerRef.current)) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", handleKeyDown);
      menuButton?.focus();
    };
  }, [drawerOpenOnMobile]);

  const isMainInert = inertBackground || drawerOpenOnMobile;

  return (
    <div
      className="app-shell d-flex flex-column"
      style={
        backgroundImage
          ? {
              backgroundImage: `url(${backgroundImage})`,
              backgroundSize: "cover",
              backgroundPosition: "center",
              backgroundRepeat: "no-repeat",
            }
          : undefined
      }
    >
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>

      <div className="flex-shrink-0" inert={isMainInert}>
        <MainHeader
          showMenuButton={!isDesktop}
          isMenuOpen={drawerOpenOnMobile}
          menuControlsId="mobile-nav-drawer"
          onToggleMenu={() => setIsDrawerOpen((open) => !open)}
          menuButtonRef={menuButtonRef}
        />
      </div>

      <div className="app-shell-body d-flex flex-grow-1 min-w-0" inert={isMainInert}>
        {isDesktop && (
          <aside className="app-sidebar flex-shrink-0 border-end border-black">
            {sidebar({ closeDrawer })}
          </aside>
        )}

        <main id="main-content" className="app-main flex-grow-1 min-w-0">
          {children}
        </main>
      </div>

      {drawerOpenOnMobile && (
        <div
          className="nav-drawer-backdrop"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              closeDrawer();
            }
          }}
        >
          <div
            id="mobile-nav-drawer"
            ref={drawerRef}
            className="nav-drawer-panel d-flex flex-column"
            role="dialog"
            aria-modal="true"
            aria-label="Navigation menu"
            tabIndex={-1}
          >
            <div className="nav-drawer-top d-flex align-items-center justify-content-between px-3 py-2 border-bottom border-black">
              <span className="fw-semibold text-white">Menu</span>
              <button
                type="button"
                className="btn-close btn-close-white nav-drawer-close-btn"
                aria-label="Close navigation menu"
                onClick={closeDrawer}
              />
            </div>
            <div className="flex-grow-1 overflow-hidden">
              {sidebar({ closeDrawer })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default AppShell;
