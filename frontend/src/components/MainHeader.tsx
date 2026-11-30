import { Link } from "react-router-dom";

function MainHeader() {
  return (
    <header className="main-header d-flex align-items-center gap-2 border-bottom border-black shadow-lg px-2 px-md-3">
      <Link to="/groups" className="main-header-brand d-flex align-items-center flex-shrink-0">
        <span className="zeroed-wordmark">ZEROED</span>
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
