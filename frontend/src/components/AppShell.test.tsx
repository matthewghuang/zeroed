import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import AppShell from "./AppShell";
import GroupNavigation from "./GroupNavigation";
import { mockViewportWidth } from "../test/setup";

const sampleGroups = [
  { id: 1, name: "Road Trip" },
  { id: 2, name: "Roommates" },
];

function renderShell(viewportWidth: number, onSelectGroup = vi.fn(), onCreateGroup = vi.fn()) {
  const viewport = mockViewportWidth(viewportWidth);
  const result = render(
    <MemoryRouter initialEntries={["/groups/1"]}>
      <AppShell
        sidebar={({ closeDrawer }) => (
          <GroupNavigation
            groups={sampleGroups}
            selectedGroupId={1}
            canCreateGroup={true}
            onSelectGroupsOverview={vi.fn()}
            onSelectGroup={onSelectGroup}
            onCreateGroup={onCreateGroup}
            onSignOut={vi.fn()}
            onNavigate={closeDrawer}
          />
        )}
      >
        <h1>Group Details</h1>
      </AppShell>
    </MemoryRouter>,
  );
  return { ...result, viewport, onSelectGroup, onCreateGroup };
}

describe("AppShell and GroupNavigation", () => {
  it("hides the persistent sidebar on mobile and opens/closes the drawer via the hamburger menu", async () => {
    const user = userEvent.setup();
    renderShell(375);

    expect(screen.getByRole("heading", { name: "Group Details" })).toBeInTheDocument();
    expect(screen.queryByRole("navigation", { name: "Groups navigation" })).not.toBeInTheDocument();

    const menuButton = screen.getByRole("button", { name: "Open navigation menu" });
    expect(menuButton).toHaveAttribute("aria-expanded", "false");

    await user.click(menuButton);

    const drawer = screen.getByRole("dialog", { name: "Navigation menu" });
    expect(drawer).toHaveAttribute("aria-modal", "true");
    expect(within(drawer).getByRole("link", { name: "Road Trip" })).toHaveAttribute("aria-current", "page");
    expect(menuButton).toHaveAttribute("aria-expanded", "true");

    await user.click(within(drawer).getByRole("button", { name: "Close navigation menu" }));

    expect(screen.queryByRole("dialog", { name: "Navigation menu" })).not.toBeInTheDocument();
    expect(menuButton).toHaveAttribute("aria-expanded", "false");
    expect(menuButton).toHaveFocus();
  });

  it("closes the mobile drawer when Escape is pressed and traps Tab focus inside the drawer", async () => {
    const user = userEvent.setup();
    renderShell(320);

    const menuButton = screen.getByRole("button", { name: "Open navigation menu" });
    await user.click(menuButton);

    const drawer = screen.getByRole("dialog", { name: "Navigation menu" });
    const closeButton = within(drawer).getByRole("button", { name: "Close navigation menu" });
    const logoutButton = within(drawer).getByRole("button", { name: "Logout" });

    closeButton.focus();
    await user.tab({ shift: true });
    expect(logoutButton).toHaveFocus();

    await user.tab();
    expect(closeButton).toHaveFocus();

    await user.keyboard("{Escape}");
    expect(screen.queryByRole("dialog", { name: "Navigation menu" })).not.toBeInTheDocument();
    expect(menuButton).toHaveFocus();
  });

  it("closes the mobile drawer automatically when a navigation item is selected", async () => {
    const user = userEvent.setup();
    const { onSelectGroup } = renderShell(375);

    await user.click(screen.getByRole("button", { name: "Open navigation menu" }));
    const drawer = screen.getByRole("dialog", { name: "Navigation menu" });

    await user.click(within(drawer).getByRole("link", { name: "Roommates" }));

    expect(onSelectGroup).toHaveBeenCalledWith(2);
    expect(screen.queryByRole("dialog", { name: "Navigation menu" })).not.toBeInTheDocument();
  });

  it("renders the persistent sidebar on tablet and desktop viewports and closes the drawer when resizing up", async () => {
    const user = userEvent.setup();
    const { viewport } = renderShell(375);

    await user.click(screen.getByRole("button", { name: "Open navigation menu" }));
    expect(screen.getByRole("dialog", { name: "Navigation menu" })).toBeInTheDocument();

    act(() => {
      viewport.resizeTo(768);
    });

    expect(screen.getByRole("navigation", { name: "Groups navigation" })).toBeInTheDocument();
    expect(screen.queryByRole("dialog", { name: "Navigation menu" })).not.toBeInTheDocument();
  });

  it.each([320, 375])("uses collapsible drawer layout at %ipx", (width) => {
    renderShell(width);

    expect(screen.getByRole("button", { name: "Open navigation menu" })).toBeInTheDocument();
    expect(screen.queryByRole("navigation", { name: "Groups navigation" })).not.toBeInTheDocument();
  });

  it.each([768, 1280])("shows the persistent sidebar by default at %ipx", (width) => {
    renderShell(width);

    const nav = screen.getByRole("navigation", { name: "Groups navigation" });
    expect(within(nav).getByRole("link", { name: "Road Trip" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Open navigation menu" })).not.toBeInTheDocument();
    expect(screen.queryByRole("dialog", { name: "Navigation menu" })).not.toBeInTheDocument();
  });
});
