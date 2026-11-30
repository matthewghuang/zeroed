import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import api from "../api";
import GroupPage, { type Group } from "./GroupPage";
import { mockViewportWidth } from "../test/setup";

vi.mock("../api", () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
    patch: vi.fn(),
  },
}));

const mockedApi = vi.mocked(api, true);

const sampleGroups: Group[] = [
  { id: 1, name: "Road Trip", baseCurrency: "CAD" },
  { id: 2, name: "Roommates", baseCurrency: "USD" },
];

const sampleMembers = [
  { id: 10, email: "alice@example.com" },
  { id: 11, email: "bob@example.com" },
];

function renderGroupRoute(initialPath: string, viewportWidth: number) {
  mockViewportWidth(viewportWidth);
  return render(
    <MemoryRouter initialEntries={[initialPath]}>
      <Routes>
        <Route
          path="/groups/:groupId/*"
          element={<GroupPage groups={sampleGroups} onGroupsLoaded={vi.fn()} />}
        />
        <Route
          path="/groups"
          element={<GroupPage groups={sampleGroups} onGroupsLoaded={vi.fn()} />}
        />
      </Routes>
    </MemoryRouter>,
  );
}

describe("GroupPage responsive layout", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockedApi.get.mockImplementation(async (url: string) => {
      if (url === "/api/groups") return { data: sampleGroups };
      if (url.endsWith("/members")) return { data: sampleMembers };
      if (url.endsWith("/balances")) {
        return { data: { groupId: 1, members: sampleMembers, currencies: [], generatedAt: "2026-11-29T00:00:00Z" } };
      }
      return { data: [] };
    });
  });

  it("hides the sidebar on mobile and closes the drawer when selecting Create Group", async () => {
    const user = userEvent.setup();
    renderGroupRoute("/groups", 375);

    expect(await screen.findByRole("heading", { name: "Groups" })).toBeInTheDocument();
    expect(screen.queryByRole("navigation", { name: "Groups navigation" })).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Open navigation menu" }));
    const drawer = screen.getByRole("dialog", { name: "Navigation menu" });

    await user.click(within(drawer).getByRole("button", { name: "Create Group" }));

    expect(screen.queryByRole("dialog", { name: "Navigation menu" })).not.toBeInTheDocument();
    expect(screen.getByLabelText("Group Name:")).toBeInTheDocument();
  });

  it("preserves persistent sidebar navigation on desktop", async () => {
    renderGroupRoute("/groups/1", 1280);

    const nav = await screen.findByRole("navigation", { name: "Groups navigation" });
    expect(within(nav).getByRole("link", { name: "Road Trip" })).toHaveAttribute("aria-current", "page");
    expect(within(nav).getByRole("link", { name: "Roommates" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Open navigation menu" })).not.toBeInTheDocument();
  });
});
