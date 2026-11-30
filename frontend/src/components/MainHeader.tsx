import type { Ref } from "react";
import { Link } from "react-router-dom";
import logoImage from "../assets/zeroedIconLeft.png";

interface MainHeaderProps {
  showMenuButton?: boolean;
  isMenuOpen?: boolean;
  menuControlsId?: string;
  onToggleMenu?: () => void;
  menuButtonRef?: Ref<HTMLButtonElement>;
}

function MainHeader({
  showMenuButton = false,
  isMenuOpen = false,
  menuControlsId,
  onToggleMenu,
  menuButtonRef,
}: MainHeaderProps) {
  return (
    <header className="main-header d-flex align-items-center gap-2 border-bottom border-black shadow-lg px-2 px-md-3">
      {showMenuButton && (
        <button
          ref={menuButtonRef}
          type="button"
          className="btn btn-outline-light main-header-menu-btn d-md-none"
          aria-label={isMenuOpen ? "Close navigation menu" : "Open navigation menu"}
          aria-expanded={isMenuOpen}
          aria-controls={menuControlsId}
          onClick={onToggleMenu}
        >
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
            <line x1="3" y1="6" x2="21" y2="6" />
            <line x1="3" y1="12" x2="21" y2="12" />
            <line x1="3" y1="18" x2="21" y2="18" />
          </svg>
        </button>
      )}

      <Link to="/groups" className="main-header-brand d-flex align-items-center flex-shrink-0">
        <img
          src={logoImage}
          alt="Zeroed Logo"
          className="main-header-logo"
        />
      </Link>

      <div className="d-none d-md-flex align-items-center gap-2 ms-auto">
        <button type="button" className="btn btn-outline-light btn-sm touch-target-btn">Expenses</button>
        <Link to="/groups" className="btn btn-outline-light btn-sm touch-target-btn">Groups</Link>
      </div>

      <div className="d-none d-md-flex align-items-center gap-2 ms-auto">
        <button type="button" className="btn btn-outline-light btn-sm touch-target-btn">Balance</button>
        <button type="button" className="btn btn-outline-light btn-sm touch-target-btn">Notifs</button>
        <button type="button" className="btn btn-outline-light btn-sm touch-target-btn">Profile</button>
      </div>

      <div className="d-flex d-md-none align-items-center ms-auto">
        <Link to="/groups" className="btn btn-outline-light btn-sm touch-target-btn">Groups</Link>
      </div>
    </header>
  );
}

export default MainHeader;
