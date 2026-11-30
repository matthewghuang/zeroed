import { Link } from "react-router-dom";

export interface NavGroup {
  id: number;
  name: string;
}

interface GroupNavigationProps {
  groups: NavGroup[] | null;
  selectedGroupId: number | null;
  canCreateGroup: boolean;
  onSelectGroupsOverview: () => void;
  onSelectGroup: (groupId: number) => void;
  onCreateGroup: () => void;
  onSignOut: () => void;
  onNavigate?: () => void;
}

function GroupNavigation({
  groups,
  selectedGroupId,
  canCreateGroup,
  onSelectGroupsOverview,
  onSelectGroup,
  onCreateGroup,
  onSignOut,
  onNavigate,
}: GroupNavigationProps) {
  return (
    <nav aria-label="Groups navigation" className="group-nav d-flex flex-column h-100">
      <Link
        to="/groups"
        onClick={() => {
          onSelectGroupsOverview();
          onNavigate?.();
        }}
        className="group-nav-header d-flex align-items-center flex-shrink-0 px-3 py-2 text-white text-decoration-none border-bottom border-black"
      >
        <span className="fs-5 fw-semibold">Groups</span>
      </Link>

      <div className="group-nav-list flex-grow-1 overflow-y-auto p-3 border-bottom border-black">
        {groups?.length === 0 ? (
          <p className="text-center text-secondary-light mb-3">No groups yet</p>
        ) : (
          <ul className="list-unstyled d-flex flex-column gap-2 mb-3">
            {groups?.map((group) => {
              const isSelected = selectedGroupId === group.id;
              return (
                <li key={group.id}>
                  <Link
                    to={`/groups/${group.id}`}
                    onClick={() => {
                      onSelectGroup(group.id);
                      onNavigate?.();
                    }}
                    aria-current={isSelected ? "page" : undefined}
                    className={`group-nav-item d-flex align-items-center justify-content-center text-center text-break text-white text-decoration-none rounded border border-secondary px-3 py-2 ${isSelected ? "is-active" : ""}`}
                  >
                    {group.name}
                  </Link>
                </li>
              );
            })}
          </ul>
        )}

        {canCreateGroup && (
          <div className="d-grid">
            <button
              type="button"
              onClick={() => {
                onCreateGroup();
                onNavigate?.();
              }}
              className="btn btn-outline-light touch-target-btn"
            >
              Create Group
            </button>
          </div>
        )}
      </div>

      <div className="group-nav-footer p-2 border-top border-black">
        <button
          type="button"
          onClick={() => {
            onNavigate?.();
            onSignOut();
          }}
          className="btn btn-link text-white text-decoration-none w-100 text-start touch-target-btn"
        >
          Logout
        </button>
      </div>
    </nav>
  );
}

export default GroupNavigation;
