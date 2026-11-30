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

  it("invokes overview and sign-out callbacks from MainHeader actions", async () => {
    const user = userEvent.setup();
    const onSelectGroupsOverview = vi.fn();
    const onSignOut = vi.fn();

    render(
      <MemoryRouter>
        <MainHeader
          onSelectGroupsOverview={onSelectGroupsOverview}
          onSignOut={onSignOut}
        />
      </MemoryRouter>,
    );

    const banner = screen.getByRole("banner");
    await user.click(within(banner).getByRole("link", { name: "ZEROED" }));
    expect(onSelectGroupsOverview).toHaveBeenCalledTimes(1);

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
