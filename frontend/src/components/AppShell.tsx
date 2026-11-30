import { useEffect, useState, type ReactNode, type Ref } from "react";
import MainHeader from "./MainHeader";

const DESKTOP_MEDIA_QUERY = "(min-width: 768px)";

interface AppShellProps {
  bottomNav?: ReactNode;
  children: ReactNode;
  backgroundImage?: string;
  inertBackground?: boolean;
  onSelectGroupsOverview?: () => void;
  onAddExpense?: () => void;
  addExpenseButtonRef?: Ref<HTMLButtonElement>;
  onSignOut?: () => void;
}

function getInitialIsDesktop() {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return true;
  }
  return window.matchMedia(DESKTOP_MEDIA_QUERY).matches;
}

function AppShell({
  bottomNav,
  children,
  backgroundImage,
  inertBackground = false,
  onSelectGroupsOverview,
  onAddExpense,
  addExpenseButtonRef,
  onSignOut,
}: AppShellProps) {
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

      <div className="flex-shrink-0" inert={inertBackground}>
        <MainHeader
          onSelectGroupsOverview={onSelectGroupsOverview}
          onAddExpense={onAddExpense}
          addExpenseButtonRef={addExpenseButtonRef}
          onSignOut={onSignOut}
        />
      </div>

      <div className="app-shell-body d-flex flex-grow-1 min-w-0" inert={inertBackground}>
        <main id="main-content" className="app-main flex-grow-1 min-w-0">
          {children}
        </main>
      </div>

      {!isDesktop && bottomNav && (
        <div inert={inertBackground}>
          {bottomNav}
        </div>
      )}
    </div>
  );
}

export default AppShell;
