import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import AppShell from "./AppShell";
import MobileBottomNav from "./MobileBottomNav";
import { mockViewportWidth } from "../test/setup";

function renderShell(viewportWidth: number, onGoHome = vi.fn(), onAddExpense = vi.fn(), onSignOut = vi.fn()) {
  const viewport = mockViewportWidth(viewportWidth);
  const result = render(
    <MemoryRouter initialEntries={["/groups/1"]}>
      <AppShell
        onSelectGroupsOverview={onGoHome}
        onSignOut={onSignOut}
        bottomNav={
          <MobileBottomNav
            isHomeActive={false}
            onGoHome={onGoHome}
            onAddExpense={onAddExpense}
          />
        }
      >
        <h1>Group Details</h1>
      </AppShell>
    </MemoryRouter>,
  );
  return { ...result, viewport, onGoHome, onAddExpense, onSignOut };
}

describe("AppShell responsive navigation", () => {
  it.each([320, 375])("shows bottom navigation without a sidebar at %ipx", async (width) => {
    const user = userEvent.setup();
    const { onGoHome, onAddExpense } = renderShell(width);

    expect(screen.getByRole("heading", { name: "Group Details" })).toBeInTheDocument();
    expect(screen.queryByRole("complementary")).not.toBeInTheDocument();
    expect(screen.queryByRole("navigation", { name: "Groups navigation" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Open navigation menu" })).not.toBeInTheDocument();

    const bottomNav = screen.getByRole("navigation", { name: "Mobile navigation" });
    const homeLink = within(bottomNav).getByRole("link", { name: "Home" });
    const addExpenseBtn = within(bottomNav).getByRole("button", { name: "Add Expense" });
    const addPaymentBtn = within(bottomNav).getByRole("button", { name: "Add Payment" });

    expect(homeLink).toHaveAttribute("href", "/groups");
    expect(addPaymentBtn).toBeInTheDocument();

    await user.click(homeLink);
    expect(onGoHome).toHaveBeenCalledTimes(1);

    await user.click(addExpenseBtn);
    expect(onAddExpense).toHaveBeenCalledTimes(1);
  });

  it("hides mobile bottom navigation without rendering a sidebar on resize to desktop", () => {
    const { viewport } = renderShell(375);

    expect(screen.getByRole("navigation", { name: "Mobile navigation" })).toBeInTheDocument();
    expect(screen.queryByRole("complementary")).not.toBeInTheDocument();

    act(() => {
      viewport.resizeTo(768);
    });

    expect(screen.queryByRole("navigation", { name: "Mobile navigation" })).not.toBeInTheDocument();
    expect(screen.queryByRole("complementary")).not.toBeInTheDocument();
    expect(screen.queryByRole("navigation", { name: "Groups navigation" })).not.toBeInTheDocument();
  });

  it.each([768, 1280])("renders main content without a sidebar or bottom navigation at %ipx", (width) => {
    renderShell(width);

    expect(screen.getByRole("heading", { name: "Group Details" })).toBeInTheDocument();
    expect(screen.queryByRole("complementary")).not.toBeInTheDocument();
    expect(screen.queryByRole("navigation", { name: "Groups navigation" })).not.toBeInTheDocument();
    expect(screen.queryByRole("navigation", { name: "Mobile navigation" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Open navigation menu" })).not.toBeInTheDocument();
  });
});
