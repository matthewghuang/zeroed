import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { AxiosError } from "axios";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import api, { type Expense, type ExpenseSplitType } from "../api";
import ExpenseForm from "./ExpenseForm";

vi.mock("../api", () => ({ default: { get: vi.fn(), post: vi.fn(), patch: vi.fn() } }));

const members = [
  { id: 10, email: "alice@example.com" },
  { id: 20, email: "bob@example.com" },
  { id: 30, email: "charlie@example.com" },
];
const existing: Expense = {
  id: 7, groupId: 1, description: "Museum", category: "Entertainment", date: "2026-11-30",
  amount: "10.00", currency: "USD", baseCurrency: "CAD", convertedAmount: "15.00",
  exchangeRate: "1.5", rateDate: "2026-11-30", paidBy: members[0], createdBy: members[0],
  splitType: "equal", splits: [{ userId: 10, amount: "7.50" }, { userId: 20, amount: "7.50" }],
};
const post = vi.mocked(api.post);
const patch = vi.mocked(api.patch);
const createPath = "/api/groups/1/expenses";
const editPath = "/api/expenses/7";
const splitLabels: Record<ExpenseSplitType, string> = { equal: "Equal", percentage: "Percentage", exact: "Exact amount" };
const splitPicker = () => within(screen.getByRole("group", { name: "Split type" }));
const splitType = (type: ExpenseSplitType) => fireEvent.click(splitPicker().getByRole("button", { name: splitLabels[type] }));
const share = (name: string) => screen.getByRole("textbox", { name });
const enter = (field: HTMLElement, value: string) => fireEvent.change(field, { target: { value } });
const quote = () => act(() => vi.advanceTimersByTimeAsync(250));
const submit = (name: string) => act(async () => { fireEvent.click(screen.getByRole("button", { name })); });
const memberRow = (name: string) => within(screen.getAllByRole("listitem").find((item) =>
  within(item).queryByRole("checkbox", { name }))!);

let measure: (width: number) => void;

function open(expense: Expense | null = null, groupMembers = members) {
  render(<ExpenseForm groupId={1} baseCurrency="CAD" members={groupMembers} currentUserEmail={members[0].email}
    expense={expense} onExpenseCreated={vi.fn()} />);
}

function saved(splitType: ExpenseSplitType, values: readonly [string, string]): Expense {
  return { ...existing, splitType, splits: existing.splits.map((split, index) => ({ ...split, value: values[index] })) };
}

describe("Expense splits", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    post.mockReset().mockImplementation(async (_url, body) => {
      if (!body || typeof body !== "object" || !("amount" in body) || typeof body.amount !== "string") {
        throw new Error("Expected an expense amount");
      }
      return { data: { baseCurrency: "CAD", convertedAmount: Number(body.amount).toFixed(2), exchangeRate: "1" } };
    });
    patch.mockReset().mockResolvedValue({ data: existing });
    vi.stubGlobal("ResizeObserver", class {
      constructor(callback: ResizeObserverCallback) {
        measure = (width) => act(() => callback([{ contentRect: { width } } as ResizeObserverEntry], this as unknown as ResizeObserver));
      }
      observe() {}
      disconnect() {}
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it("creates an equal split without custom values and keeps the payer independent", async () => {
    open();
    const picker = splitPicker();
    expect(picker.getByRole("button", { name: "Equal", pressed: true })).toBeVisible();
    expect(picker.getByRole("button", { name: "Percentage", pressed: false })).toBeVisible();
    expect(picker.getByRole("button", { name: "Exact amount", pressed: false })).toBeVisible();
    fireEvent.click(screen.getByRole("checkbox", { name: "You" }));
    enter(screen.getByRole("spinbutton", { name: "Amount (CAD):" }), "10");
    await quote();
    await submit("Create Expense");
    const payload = post.mock.calls.find(([path]) => path === createPath)?.[1];
    expect(payload).toMatchObject({ paidByUserId: 10, participantIds: [20, 30] });
    expect(payload).not.toHaveProperty("splits");
  });

  it("shows equal cash shares immediately and assigns the spare cent by user ID", () => {
    open(null, [...members].reverse());
    const amount = screen.getByRole("spinbutton", { name: "Amount (CAD):" });
    enter(amount, "0.05");
    expect(memberRow("You").getByText("0.02 CAD")).toBeVisible();
    expect(memberRow("bob@example.com").getByText("0.02 CAD")).toBeVisible();
    expect(memberRow("charlie@example.com").getByText("0.01 CAD")).toBeVisible();

    fireEvent.click(screen.getByRole("checkbox", { name: "bob@example.com" }));
    expect(memberRow("bob@example.com").queryByText(/CAD/)).not.toBeInTheDocument();
    expect(memberRow("You").getByText("0.03 CAD")).toBeVisible();
    expect(memberRow("charlie@example.com").getByText("0.02 CAD")).toBeVisible();
  });

  it("shows rounded percentage cash shares from the current conversion quote", async () => {
    post.mockResolvedValueOnce({ data: { baseCurrency: "CAD", convertedAmount: "0.05", exchangeRate: "1.25" } })
      .mockResolvedValueOnce({ data: { baseCurrency: "CAD", convertedAmount: "0.10", exchangeRate: "1.25" } });
    open(null, [...members].reverse());
    enter(screen.getByRole("combobox", { name: "Currency:" }), "USD");
    const amount = screen.getByRole("spinbutton", { name: "Amount (USD):" });
    enter(amount, "0.04");
    splitType("percentage");
    enter(share("Share for You (%)"), "33.3333");
    enter(share("Share for bob@example.com (%)"), "33.3333");
    enter(share("Share for charlie@example.com (%)"), "33.3334");
    await quote();
    expect(memberRow("You").getByText("0.02 CAD")).toBeVisible();
    expect(memberRow("bob@example.com").getByText("0.01 CAD")).toBeVisible();
    expect(memberRow("charlie@example.com").getByText("0.02 CAD")).toBeVisible();

    enter(amount, "0.08");
    expect(memberRow("You").queryByText("0.02 CAD")).not.toBeInTheDocument();
    expect(memberRow("You").getByText("0.03 USD")).toBeVisible();
    await quote();
    expect(memberRow("You").getByText("0.03 CAD")).toBeVisible();
    expect(memberRow("charlie@example.com").getByText("0.04 CAD")).toBeVisible();
    enter(share("Share for You (%)"), "50");
    expect(memberRow("You").getByText("≈ 0.05 CAD")).toBeVisible();
  });

  it.each([
    ["percentage", "%", ["60.1250", "39.8750", "0"]],
    ["exact", "CAD", ["1.25", "8.75", "0"]],
  ] as const)("creates a %s split with the entered decimal strings", async (type, unit, values) => {
    open();
    enter(screen.getByRole("spinbutton", { name: "Amount (CAD):" }), "10");
    splitType(type);
    expect(splitPicker().getByRole("button", { pressed: true })).toHaveAccessibleName(splitLabels[type]);
    ["You", "bob@example.com", "charlie@example.com"].forEach((name, index) => enter(share(`Share for ${name} (${unit})`), values[index]));
    await quote();
    await submit("Create Expense");
    const payload = post.mock.calls.find(([path]) => path === createPath)?.[1];
    expect(payload).toMatchObject({ splitType: type, splits: members.map(({ id }, index) => ({ userId: id, value: values[index] })) });
    expect(payload).not.toHaveProperty("participantIds");
  });

  it("suggests and saves the remaining exact amount for blank shares", async () => {
    open(null, members.slice(0, 2));
    enter(screen.getByRole("spinbutton", { name: "Amount (CAD):" }), "100");
    splitType("exact");
    const yours = share("Share for You (CAD)");
    const bobs = share("Share for bob@example.com (CAD)");
    expect(yours).toHaveValue("");
    expect(bobs).toHaveValue("");
    expect(yours).toHaveAttribute("placeholder", "50.00");
    expect(bobs).toHaveAttribute("placeholder", "50.00");

    enter(yours, "25");
    expect(yours).toHaveValue("25");
    expect(bobs).toHaveValue("");
    expect(bobs).toHaveAttribute("placeholder", "75.00");
    enter(yours, "");
    expect(bobs).toHaveAttribute("placeholder", "50.00");

    enter(yours, "125");
    await quote();
    expect(bobs).not.toHaveAttribute("placeholder");
    expect(screen.getByRole("button", { name: "Create Expense" })).toBeDisabled();
    enter(yours, "25");
    await submit("Create Expense");
    expect(post).toHaveBeenCalledWith(createPath, expect.objectContaining({
      splitType: "exact", splits: [{ userId: 10, value: "25" }, { userId: 20, value: "75.00" }],
    }));
  });

  it.each([
    ["percentage", "%", ["60.125", "39.875"], ["25.0001", "74.9999"], ["3.75 CAD", "11.25 CAD"]],
    ["exact", "USD", ["2.50", "7.50"], ["6.25", "3.75"], ["9.38 CAD", "5.62 CAD"]],
  ] as const)("loads saved %s values and recalculates the cash shares on edit", async (type, unit, before, after, cash) => {
    open(saved(type, before));
    expect(splitPicker().getByRole("button", { pressed: true })).toHaveAccessibleName(splitLabels[type]);
    const yours = share(`Share for You (${unit})`);
    const bobs = share(`Share for bob@example.com (${unit})`);
    expect(yours).toHaveValue(before[0]);
    expect(bobs).toHaveValue(before[1]);
    expect(screen.getAllByText("7.50 CAD")).toHaveLength(2);
    enter(yours, after[0]);
    enter(bobs, after[1]);
    expect(memberRow("You").getByText(cash[0])).toBeVisible();
    expect(memberRow("bob@example.com").getByText(cash[1])).toBeVisible();
    await submit("Save Changes");
    const payload = patch.mock.calls[0]?.[1];
    expect(payload).toEqual({ description: "Museum", splits: [{ userId: 10, value: after[0] }, { userId: 20, value: after[1] }] });
  });

  it("switches a custom split to equal without replacing its former participant", async () => {
    open(saved("percentage", ["25", "75"]), [members[0], members[2]]);
    splitType("equal");
    await submit("Save Changes");
    expect(patch).toHaveBeenCalledWith(editPath, { description: "Museum", splitType: "equal" });
    expect(screen.getByRole("checkbox", { name: "Former member #20" })).toBeChecked();
  });

  it("keeps saved values on a bad amount or currency change and keeps the replacement on server error", async () => {
    open(saved("exact", ["2.50", "7.50"]));
    enter(screen.getByRole("spinbutton", { name: "Amount (USD):" }), "12");
    await quote();
    expect(screen.getByRole("alert")).toHaveTextContent(/replace the shares/);
    expect(share("Share for You (USD)")).toHaveValue("2.50");
    expect(screen.getByRole("button", { name: "Save Changes" })).toBeDisabled();

    enter(screen.getByRole("combobox", { name: "Currency:" }), "JPY");
    await quote();
    expect(share("Share for You (JPY)")).toHaveValue("2.50");
    expect(screen.getByRole("button", { name: "Save Changes" })).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: "Split evenly" }));
    const yours = share("Share for You (JPY)");
    expect(yours).toHaveValue("");
    expect(yours).toHaveAttribute("placeholder", "6");
    expect(share("Share for bob@example.com (JPY)")).toHaveAttribute("placeholder", "6");
    patch.mockRejectedValueOnce(new AxiosError("Bad split", undefined, undefined, undefined, {
      data: { fields: { splits: "Unable to use these participants" } },
    } as never));
    await submit("Save Changes");
    expect(screen.getByRole("alert")).toHaveTextContent("splits: Unable to use these participants");
    expect(yours).toHaveValue("");
    expect(yours).toHaveAttribute("placeholder", "6");
    expect(patch).toHaveBeenCalledWith(editPath, { description: "Museum", amount: "12", currency: "JPY",
      splits: [{ userId: 10, value: "6" }, { userId: 20, value: "6" }] });
  });

  it("retains an unchanged exact split across a compatible currency change", async () => {
    open(saved("exact", ["2.00", "8.00"]), [members[0], members[2]]);
    enter(screen.getByRole("combobox", { name: "Currency:" }), "JPY");
    expect(screen.getByRole("spinbutton", { name: "Amount (JPY):" })).toHaveValue(10);
    await quote();
    expect(post).toHaveBeenCalledWith(`${editPath}/quote`, { currency: "JPY", amount: "10" });
    expect(share("Share for Former member #20 (JPY)")).toHaveValue("8");
    await submit("Save Changes");
    expect(patch).toHaveBeenCalledWith(editPath, { description: "Museum", currency: "JPY" });
  });

  it("moves only neighboring shares and falls back to manual entry when the bar gets crowded", async () => {
    open();
    enter(screen.getByRole("spinbutton", { name: "Amount (CAD):" }), "100");
    splitType("percentage");
    enter(share("Share for You (%)"), "25");
    enter(share("Share for bob@example.com (%)"), "40");
    enter(share("Share for charlie@example.com (%)"), "35");
    measure(300);
    const divider = screen.getByRole("slider", { name: "Adjust You and bob@example.com" });
    fireEvent.keyDown(divider, { key: "ArrowRight" });
    expect(share("Share for You (%)")).toHaveValue("26");
    expect(share("Share for bob@example.com (%)")).toHaveValue("39");
    expect(share("Share for charlie@example.com (%)")).toHaveValue("35");
    expect(memberRow("You").getByText("26.00 CAD")).toBeVisible();
    expect(memberRow("bob@example.com").getByText("39.00 CAD")).toBeVisible();

    measure(120);
    expect(screen.queryByRole("slider")).not.toBeInTheDocument();
    expect(screen.getByText(/not enough room/)).toBeVisible();
    enter(share("Share for You (%)"), "27");
    enter(share("Share for bob@example.com (%)"), "38");
    expect(memberRow("You").getByText("27.00 CAD")).toBeVisible();
    measure(300);
    expect(screen.getByRole("slider", { name: "Adjust You and bob@example.com" })).toHaveAttribute("aria-valuenow", "27");
  });

  it("snaps percentage drags to whole percents and preserves the adjacent total", () => {
    open(saved("percentage", ["50", "50"]));
    measure(300);
    const divider = screen.getByRole("slider", { name: "Adjust You and bob@example.com" });
    Object.assign(divider, { setPointerCapture: vi.fn() });
    fireEvent.pointerDown(divider, { button: 0, pointerId: 1, clientX: 150 });

    for (const [clientX, left, right] of [[148, "49", "51"], [151, "50", "50"], [154, "51", "49"]] as const) {
      fireEvent.pointerMove(divider, { pointerId: 1, clientX });
      expect(share("Share for You (%)")).toHaveValue(left);
      expect(share("Share for bob@example.com (%)")).toHaveValue(right);
    }
  });

  it("steps from a fractional percentage to the next whole percent in the key direction", () => {
    open();
    splitType("percentage");
    enter(share("Share for You (%)"), "49.75");
    enter(share("Share for bob@example.com (%)"), "15.5");
    enter(share("Share for charlie@example.com (%)"), "34.75");
    measure(300);
    const divider = screen.getByRole("slider", { name: "Adjust You and bob@example.com" });

    fireEvent.keyDown(divider, { key: "ArrowRight" });
    expect(share("Share for You (%)")).toHaveValue("50");
    expect(share("Share for bob@example.com (%)")).toHaveValue("15.25");

    fireEvent.keyDown(divider, { key: "End" });
    expect(share("Share for You (%)")).toHaveValue("65");
    expect(share("Share for bob@example.com (%)")).toHaveValue("0.25");
    expect(share("Share for charlie@example.com (%)")).toHaveValue("34.75");
  });

  it("uses manual entry for too few minor units and accepts ISO 4217 three-place exact shares", async () => {
    open();
    splitType("exact");
    measure(300);
    enter(screen.getByRole("combobox", { name: "Currency:" }), "JPY");
    enter(screen.getByRole("spinbutton", { name: "Amount (JPY):" }), "2");
    expect(screen.queryByRole("slider")).not.toBeInTheDocument();
    expect(screen.getByText(/not enough whole units/)).toBeVisible();
    expect(share("Share for You (JPY)")).toHaveAttribute("placeholder", "1");
    expect(share("Share for charlie@example.com (JPY)")).toHaveAttribute("placeholder", "0");

    enter(screen.getByRole("combobox", { name: "Currency:" }), "IQD");
    enter(screen.getByRole("spinbutton", { name: "Amount (IQD):" }), "0.003");
    expect(share("Share for charlie@example.com (IQD)")).toHaveValue("");
    expect(share("Share for charlie@example.com (IQD)")).toHaveAttribute("placeholder", "0.001");
    expect(screen.getAllByRole("slider")).toHaveLength(2);
    await quote();
    await submit("Create Expense");
    expect(post).toHaveBeenCalledWith(createPath, expect.objectContaining({ splitType: "exact",
      splits: members.map(({ id }) => ({ userId: id, value: "0.001" })) }));
  });
});
