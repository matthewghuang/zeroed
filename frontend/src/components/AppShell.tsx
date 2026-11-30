import { useEffect, useState, type ReactNode } from "react";
import MainHeader from "./MainHeader";

const DESKTOP_MEDIA_QUERY = "(min-width: 768px)";

interface AppShellProps {
  sidebar: ReactNode;
  bottomNav?: ReactNode;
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
  bottomNav,
  children,
  backgroundImage,
  inertBackground = false,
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
        <MainHeader />
      </div>

      <div className="app-shell-body d-flex flex-grow-1 min-w-0" inert={inertBackground}>
        {isDesktop && (
          <aside className="app-sidebar flex-shrink-0 border-end border-black">
            {sidebar}
          </aside>
        )}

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
