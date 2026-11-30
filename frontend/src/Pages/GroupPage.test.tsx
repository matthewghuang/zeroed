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

const roadTripMembers = [
  { id: 10, email: "alice@example.com" },
  { id: 11, email: "bob@example.com" },
];

const roommatesMembers = [
  { id: 10, email: "alice@example.com" },
  { id: 12, email: "charlie@example.com" },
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
      if (url === "/api/groups/1/members") return { data: roadTripMembers };
      if (url === "/api/groups/2/members") return { data: roommatesMembers };
      if (url.endsWith("/balances")) {
        return { data: { groupId: 1, members: roadTripMembers, currencies: [], generatedAt: "2026-11-29T00:00:00Z" } };
      }
      return { data: [] };
    });
  });

  it("shows bottom navigation on mobile and opens an Add Expense modal with a group picker", async () => {
    const user = userEvent.setup();
    renderGroupRoute("/groups", 375);

    expect(await screen.findByRole("heading", { name: "Groups" })).toBeInTheDocument();
    expect(screen.queryByRole("navigation", { name: "Groups navigation" })).not.toBeInTheDocument();

    const bottomNav = screen.getByRole("navigation", { name: "Mobile navigation" });
    expect(within(bottomNav).getByRole("link", { name: "Home" })).toHaveAttribute("aria-current", "page");
    expect(within(bottomNav).getByRole("button", { name: "Add Payment" })).toBeInTheDocument();

    await user.click(within(bottomNav).getByRole("button", { name: "Add Expense" }));

    const dialog = screen.getByRole("dialog", { name: "Add expense" });
    const groupSelect = within(dialog).getByLabelText("Group") as HTMLSelectElement;
    expect(groupSelect.value).toBe("1");
    expect(await within(dialog).findByLabelText("bob@example.com")).toBeInTheDocument();

    await user.selectOptions(groupSelect, "2");

    expect(groupSelect.value).toBe("2");
    expect(await within(dialog).findByLabelText("charlie@example.com")).toBeInTheDocument();
    expect(within(dialog).queryByLabelText("bob@example.com")).not.toBeInTheDocument();

    await user.keyboard("{Escape}");
    expect(screen.queryByRole("dialog", { name: "Add expense" })).not.toBeInTheDocument();
  });

  it("pre-selects the active group in Add Expense modal and navigates home via bottom navigation on mobile", async () => {
    const user = userEvent.setup();
    renderGroupRoute("/groups/2", 375);

    expect(await screen.findByRole("heading", { name: "Roommates" })).toBeInTheDocument();

    const bottomNav = screen.getByRole("navigation", { name: "Mobile navigation" });
    await user.click(within(bottomNav).getByRole("button", { name: "Add Expense" }));

    const dialog = screen.getByRole("dialog", { name: "Add expense" });
    const groupSelect = within(dialog).getByLabelText("Group") as HTMLSelectElement;
    expect(groupSelect.value).toBe("2");
    expect(await within(dialog).findByLabelText("charlie@example.com")).toBeInTheDocument();

    await user.click(within(dialog).getByRole("button", { name: "Cancel" }));
    expect(screen.queryByRole("dialog", { name: "Add expense" })).not.toBeInTheDocument();

    await user.click(within(bottomNav).getByRole("link", { name: "Home" }));
    expect(await screen.findByRole("heading", { name: "Groups" })).toBeInTheDocument();
  });

  it("renders groups only in main content without a sidebar or bottom navigation on desktop", async () => {
    renderGroupRoute("/groups", 1280);

    const main = screen.getByRole("main");
    expect(await within(main).findByRole("heading", { name: "Groups" })).toBeInTheDocument();
    expect(within(main).getByRole("link", { name: /Road Trip/ })).toBeInTheDocument();
    expect(within(main).getByRole("link", { name: /Roommates/ })).toBeInTheDocument();
    expect(screen.queryByRole("complementary")).not.toBeInTheDocument();
    expect(screen.queryByRole("navigation", { name: "Groups navigation" })).not.toBeInTheDocument();
    expect(screen.queryByRole("navigation", { name: "Mobile navigation" })).not.toBeInTheDocument();
  });

  it("allows signing out from the header when viewing a group on desktop", async () => {
    const user = userEvent.setup();
    mockedApi.post.mockResolvedValue({ data: {} });
    renderGroupRoute("/groups/1", 1280);

    expect(await screen.findByRole("heading", { name: "Road Trip" })).toBeInTheDocument();
    expect(screen.queryByRole("complementary")).not.toBeInTheDocument();

    const banner = screen.getByRole("banner");
    await user.click(within(banner).getByRole("button", { name: "Logout" }));

    expect(mockedApi.get).toHaveBeenCalledWith("/api/auth/csrf");
    expect(mockedApi.post).toHaveBeenCalledWith("/api/auth/logout");
  });
});
