import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import LoginHeader from "./LoginHeader";
import MainHeader from "./MainHeader";
import { mockViewportWidth } from "../test/setup";

describe("Header CSS wordmark", () => {
  beforeEach(() => {
    mockViewportWidth(1280);
  });

  it("renders the Zeroed text wordmark link without a raster image in MainHeader", () => {
    render(
      <MemoryRouter>
        <MainHeader />
      </MemoryRouter>,
    );

    const banner = screen.getByRole("banner");
    const brandLink = within(banner).getByRole("link", { name: "ZEROED" });

    expect(brandLink).toHaveAttribute("href", "/groups");
    expect(within(banner).queryByRole("img")).not.toBeInTheDocument();
    expect(within(banner).queryByRole("button", { name: "Logout" })).not.toBeInTheDocument();
  });

  it("renders implemented navigation controls and invokes their callbacks", async () => {
    const user = userEvent.setup();
    const onSelectGroupsOverview = vi.fn();
    const onAddExpense = vi.fn();
    const onSignOut = vi.fn();

    render(
      <MemoryRouter initialEntries={["/groups"]}>
        <MainHeader
          onSelectGroupsOverview={onSelectGroupsOverview}
          onAddExpense={onAddExpense}
          onSignOut={onSignOut}
        />
      </MemoryRouter>,
    );

    const banner = screen.getByRole("banner");
    const primaryNav = within(banner).getByRole("navigation", { name: "Primary navigation" });
    const groupsLinks = within(banner).getAllByRole("link", { name: "Groups" });
    expect(groupsLinks).toHaveLength(1);
    expect(groupsLinks[0]).toHaveAttribute("href", "/groups");
    expect(groupsLinks[0]).toHaveAttribute("aria-current", "page");
    expect(within(primaryNav).queryByRole("button", { name: "Expenses" })).not.toBeInTheDocument();

    const addExpenseButton = within(primaryNav).getByRole("button", { name: "Add Expense" });
    const navControls = [
      within(primaryNav).getByRole("link", { name: "Groups" }),
      addExpenseButton,
      within(primaryNav).getByRole("button", { name: "Add Payment" }),
      within(banner).getByRole("button", { name: "Logout" }),
    ];

    expect(within(primaryNav).queryByRole("button", { name: "Balance" })).not.toBeInTheDocument();
    expect(within(banner).queryByRole("button", { name: "Notifs" })).not.toBeInTheDocument();
    expect(within(banner).queryByRole("button", { name: "Profile" })).not.toBeInTheDocument();

    for (const control of navControls) {
      const icon = control.querySelector("svg");
      expect(icon).not.toBeNull();
      expect(icon).toHaveAttribute("aria-hidden", "true");
    }

    await user.click(within(banner).getByRole("link", { name: "ZEROED" }));
    await user.click(groupsLinks[0]);
    expect(onSelectGroupsOverview).toHaveBeenCalledTimes(2);

    await user.click(addExpenseButton);
    expect(onAddExpense).toHaveBeenCalledTimes(1);

    await user.click(within(banner).getByRole("button", { name: "Logout" }));
    expect(onSignOut).toHaveBeenCalledTimes(1);
  });

  it("opens a mobile dropdown from Groups for Expenses and Balance while keeping Logout visible", async () => {
    const user = userEvent.setup();
    const viewport = mockViewportWidth(375);
    const onSelectGroupsOverview = vi.fn();
    const onSignOut = vi.fn();

    render(
      <MemoryRouter initialEntries={["/groups/1"]}>
        <MainHeader
          onSelectGroupsOverview={onSelectGroupsOverview}
          onSignOut={onSignOut}
        />
        <main>
          <button type="button">Outside target</button>
        </main>
      </MemoryRouter>,
    );

    const banner = screen.getByRole("banner");
    const primaryNav = within(banner).getByRole("navigation", { name: "Primary navigation" });
    const groupsTrigger = within(primaryNav).getByRole("button", { name: "Groups" });
    const logoutButton = within(banner).getByRole("button", { name: "Logout" });

    expect(groupsTrigger).toHaveAttribute("aria-expanded", "false");
    expect(groupsTrigger.querySelector("svg")).toHaveAttribute("aria-hidden", "true");
    expect(logoutButton.querySelector("svg")).toHaveAttribute("aria-hidden", "true");
    expect(within(banner).queryByRole("button", { name: "Expenses" })).not.toBeInTheDocument();
    expect(within(banner).queryByRole("button", { name: "Balance" })).not.toBeInTheDocument();
    expect(within(banner).queryByRole("button", { name: "Notifs" })).not.toBeInTheDocument();
    expect(within(banner).queryByRole("button", { name: "Profile" })).not.toBeInTheDocument();

    await user.click(groupsTrigger);
    expect(groupsTrigger).toHaveAttribute("aria-expanded", "true");

    const groupsOption = within(primaryNav).getByRole("link", { name: "Groups" });
    const expensesOption = within(primaryNav).getByRole("button", { name: "Expenses" });
    const balanceOption = within(primaryNav).getByRole("button", { name: "Balance" });

    for (const option of [groupsOption, expensesOption, balanceOption]) {
      const icon = option.querySelector("svg");
      expect(icon).not.toBeNull();
      expect(icon).toHaveAttribute("aria-hidden", "true");
    }

    await user.click(expensesOption);
    expect(groupsTrigger).toHaveAttribute("aria-expanded", "false");
    expect(within(banner).queryByRole("button", { name: "Expenses" })).not.toBeInTheDocument();

    await user.click(groupsTrigger);
    await user.keyboard("{Escape}");
    expect(groupsTrigger).toHaveAttribute("aria-expanded", "false");
    expect(groupsTrigger).toHaveFocus();

    await user.click(groupsTrigger);
    await user.click(screen.getByRole("button", { name: "Outside target" }));
    expect(groupsTrigger).toHaveAttribute("aria-expanded", "false");

    await user.click(groupsTrigger);
    await user.click(within(primaryNav).getByRole("link", { name: "Groups" }));
    expect(onSelectGroupsOverview).toHaveBeenCalledTimes(1);
    expect(groupsTrigger).toHaveAttribute("aria-expanded", "false");

    await user.click(logoutButton);
    expect(onSignOut).toHaveBeenCalledTimes(1);

    act(() => {
      viewport.resizeTo(768);
    });
    expect(within(primaryNav).getByRole("button", { name: "Add Expense" })).toBeInTheDocument();
    expect(within(primaryNav).getByRole("button", { name: "Add Payment" })).toBeInTheDocument();
    expect(within(primaryNav).queryByRole("button", { name: "Balance" })).not.toBeInTheDocument();
    expect(within(primaryNav).queryByRole("button", { name: "Expenses" })).not.toBeInTheDocument();
  });

  it("renders the Zeroed text wordmark without a raster image in LoginHeader", () => {
    render(<LoginHeader />);

    const banner = screen.getByRole("banner");

    expect(within(banner).getByText("ZEROED")).toBeInTheDocument();
    expect(within(banner).queryByRole("img")).not.toBeInTheDocument();
  });
});
