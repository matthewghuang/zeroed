import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import ErrorNotif from "./ErrorNotif";
import GroupForm from "./GroupForm";

vi.mock("../api", () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
  },
}));

describe("Responsive forms and notifications", () => {
  it("allows cancelling GroupForm via a Cancel button", async () => {
    const user = userEvent.setup();
    const onSwitchToView = vi.fn();

    render(<GroupForm onSwitchToView={onSwitchToView} />);

    await user.click(screen.getByRole("button", { name: "Cancel" }));
    expect(onSwitchToView).toHaveBeenCalledTimes(1);
  });

  it("announces errors with role alert and success messages with role status", () => {
    const { rerender } = render(<ErrorNotif message="Something went wrong" />);
    expect(screen.getByRole("alert")).toHaveTextContent("Something went wrong");

    rerender(<ErrorNotif message="Saved" type="success" />);
    expect(screen.getByRole("status")).toHaveTextContent("Saved");
  });
});
