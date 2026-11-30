import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import LoginHeader from "./LoginHeader";
import MainHeader from "./MainHeader";

describe("Header CSS wordmark", () => {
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

  it("renders an icon and text label for every top navigation control and invokes callbacks", async () => {
    const user = userEvent.setup();
    const onSelectGroupsOverview = vi.fn();
    const onSignOut = vi.fn();

    render(
      <MemoryRouter initialEntries={["/groups"]}>
        <MainHeader
          onSelectGroupsOverview={onSelectGroupsOverview}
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

    const navControls = [
      within(primaryNav).getByRole("link", { name: "Groups" }),
      within(primaryNav).getByRole("button", { name: "Expenses" }),
      within(primaryNav).getByRole("button", { name: "Balance" }),
      within(banner).getByRole("button", { name: "Notifs" }),
      within(banner).getByRole("button", { name: "Profile" }),
      within(banner).getByRole("button", { name: "Logout" }),
    ];

    for (const control of navControls) {
      const icon = control.querySelector("svg");
      expect(icon).not.toBeNull();
      expect(icon).toHaveAttribute("aria-hidden", "true");
    }

    await user.click(within(banner).getByRole("link", { name: "ZEROED" }));
    await user.click(groupsLinks[0]);
    expect(onSelectGroupsOverview).toHaveBeenCalledTimes(2);

    await user.click(within(banner).getByRole("button", { name: "Logout" }));
    expect(onSignOut).toHaveBeenCalledTimes(1);
  });

  it("renders the Zeroed text wordmark without a raster image in LoginHeader", () => {
    render(<LoginHeader />);

    const banner = screen.getByRole("banner");

    expect(within(banner).getByText("ZEROED")).toBeInTheDocument();
    expect(within(banner).queryByRole("img")).not.toBeInTheDocument();
  });
});
