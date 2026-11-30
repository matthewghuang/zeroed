import { render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";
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
  });

  it("renders the Zeroed text wordmark without a raster image in LoginHeader", () => {
    render(<LoginHeader />);

    const banner = screen.getByRole("banner");

    expect(within(banner).getByText("ZEROED")).toBeInTheDocument();
    expect(within(banner).queryByRole("img")).not.toBeInTheDocument();
  });
});
