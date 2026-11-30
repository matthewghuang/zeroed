import { act, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import api from "../api";
import ErrorNotif from "./ErrorNotif";
import ExpenseForm from "./ExpenseForm";
import GroupForm from "./GroupForm";

vi.mock("../api", () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
  },
}));

describe("Responsive forms and notifications", () => {
  it("uses today's local date for a new expense", () => {
    vi.setSystemTime(new Date(2026, 10, 30, 23, 45));
    try {
      render(
        <ExpenseForm groupId={1} baseCurrency="CAD" members={[]} currentUserEmail={null} expense={null} onExpenseCreated={vi.fn()} />,
      );

      expect(screen.getByLabelText("Expense date:")).toHaveValue("2026-11-30");
    } finally {
      vi.useRealTimers();
    }
  });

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

describe("Automatic expense categorization", () => {
  const post = vi.mocked(api.post);
  const classifyPath = "/api/expenses/classify";
  const savePath = "/api/groups/1/expenses";
  const advance = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));
  const title = (value: string) => fireEvent.change(screen.getByRole("textbox", { name: "Description:" }), { target: { value } });
  const category = () => screen.getByRole("combobox", { name: "Category:" });
  const categorizing = () => screen.queryByText("Categorizing…");

  function renderNewExpense() {
    const user = { id: 1, email: "alice@example.com" };
    render(<ExpenseForm groupId={1} baseCurrency="CAD" members={[user]} currentUserEmail={user.email}
      expense={null} onExpenseCreated={vi.fn()} />);
  }

  async function submitExpense() {
    fireEvent.change(screen.getByRole("spinbutton", { name: "Amount (CAD):" }), { target: { value: "10" } });
    await advance(250);
    const submit = screen.getByRole("button", { name: "Create Expense" });
    expect(submit).toBeEnabled();
    await act(async () => { fireEvent.click(submit); });
  }

  function pendingSuggestion() {
    let resolve!: (response: { data: { category: string } }) => void;
    post.mockReturnValueOnce(new Promise((finish) => { resolve = finish; }));
    return (value: string) => act(async () => { resolve({ data: { category: value } }); });
  }

  beforeEach(() => {
    vi.useFakeTimers();
    post.mockReset().mockResolvedValue({ data: { baseCurrency: "CAD", convertedAmount: "10.00" } });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("debounces eligible titles, fills the picker, and submits the suggestion", async () => {
    const finish = pendingSuggestion();
    renderNewExpense();
    title("  Ub  ");
    await advance(1000);
    expect(post).not.toHaveBeenCalled();

    title("Uber");
    await advance(400);
    title("  Bus  ");
    await advance(899);
    expect(post).not.toHaveBeenCalled();
    expect(categorizing()).not.toBeInTheDocument();
    await advance(1);
    expect(post).toHaveBeenCalledExactlyOnceWith(classifyPath, { title: "Bus" }, expect.anything());
    expect(categorizing()).toBeVisible();
    expect(category()).toBeEnabled();
    await finish("Transportation");
    expect(categorizing()).not.toBeInTheDocument();
    expect(category()).toHaveValue("Transportation");

    await submitExpense();
    expect(post).toHaveBeenCalledWith(savePath, expect.objectContaining({ category: "Transportation" }));
  });

  it("keeps the newest suggestion when responses arrive out of order", async () => {
    const finishOld = pendingSuggestion();
    const finishNew = pendingSuggestion();
    renderNewExpense();
    title("Netflix");
    await advance(900);
    title("Costco groceries");
    expect(categorizing()).not.toBeInTheDocument();
    await advance(900);
    expect(categorizing()).toBeVisible();
    await finishNew("Groceries");
    expect(category()).toHaveValue("Groceries");
    await finishOld("Entertainment");
    expect(category()).toHaveValue("Groceries");

    title("Hi");
    expect(category()).not.toHaveValue("Groceries");
  });

  it("keeps a manual Other selection through late responses and title changes", async () => {
    const finish = pendingSuggestion();
    renderNewExpense();
    title("Netflix");
    await advance(900);
    fireEvent.change(category(), { target: { value: "Other" } });
    expect(categorizing()).not.toBeInTheDocument();
    await finish("Entertainment");
    title("Costco groceries");
    await advance(900);
    expect(post).toHaveBeenCalledTimes(1);
    expect(category()).toHaveValue("Other");
    await submitExpense();
    expect(post).toHaveBeenCalledWith(savePath, expect.objectContaining({ category: "Other" }));
  });

  it.each(["Other", "Unsupported"])("uses Other when classification returns %s", async (suggestion) => {
    post.mockResolvedValueOnce({ data: { category: suggestion } });
    renderNewExpense();
    title("Unclear expense");
    await advance(900);
    expect(category()).toHaveValue("Other");
  });

  it("submits with Other while classification is still pending", async () => {
    pendingSuggestion();
    renderNewExpense();
    title("Costco groceries");
    await advance(900);
    expect(post).toHaveBeenCalledWith(classifyPath, { title: "Costco groceries" }, expect.anything());
    await submitExpense();
    expect(post).toHaveBeenCalledWith(savePath, expect.objectContaining({ category: "Other" }));
  });

  it.each([new Error("Network error"), { response: { status: 429 } }])(
    "lets the user categorize and submit after classification fails (%j)", async (error) => {
      post.mockRejectedValueOnce(error);
      renderNewExpense();
      title("Restaurant");
      await advance(900);
      expect(categorizing()).not.toBeInTheDocument();
      fireEvent.change(category(), { target: { value: "Dining" } });
      await submitExpense();
      expect(post).toHaveBeenCalledWith(savePath, expect.objectContaining({ category: "Dining" }));
    },
  );
});
