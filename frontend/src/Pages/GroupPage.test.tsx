import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createMemoryRouter, RouterProvider } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import api, { type Expense, type GroupTransaction, type Payment } from "../api";
import GroupPage, { type Group } from "./GroupPage";
import { mockViewportWidth } from "../test/setup";

vi.mock("../api", () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
    patch: vi.fn(),
    delete: vi.fn(),
  },
}));

const mockedApi = vi.mocked(api, true);

const sampleGroups: Group[] = [
  { id: 1, name: "Road Trip", baseCurrency: "CAD" },
  { id: 2, name: "Roommates", baseCurrency: "USD" },
];

const roadTripMembers = [
  { id: 11, username: "bob" },
  { id: 10, username: "alice" },
];

const roommatesMembers = [
  { id: 10, username: "alice" },
  { id: 12, username: "charlie" },
];

const latestExpense: Expense = {
  id: 21, groupId: 1, description: "Train tickets", date: "2026-11-29",
  category: "Transportation",
  amount: "60.00", currency: "CAD", baseCurrency: "CAD", convertedAmount: "60.00",
  exchangeRate: "1.00", rateDate: "2026-11-29", paidBy: roadTripMembers[1],
  createdBy: roadTripMembers[1],
  splitType: "equal",
  splits: [{ userId: 10, amount: "30.00" }, { userId: 11, amount: "30.00" }],
};
const roadTripExpenses: Expense[] = [
  latestExpense,
  { ...latestExpense, id: 22, description: "Hotel deposit", date: "2026-11-27", category: "Travel" },
];
const expenseTransactions = (expenses: Expense[]) => expenses.map((expense) => ({ type: "expense", expense }));

type Member = (typeof roadTripMembers)[number];

function balanceResponse(
  group: Group,
  transfers: { from: Member; to: Member; amount: string }[] = [],
  balances: { userId: number; paid: string; owed: string; net: string }[] = [],
) {
  return { data: {
    groupId: group.id,
    members: [],
    currencies: [{ currency: group.baseCurrency, members: balances, transfers }],
    generatedAt: "2026-11-30T00:00:00Z",
  } };
}

function cardBalanceResponse(group: Group, members: Member[], nets: string[]) {
  const { data } = balanceResponse(group, [], members.map(({ id }, index) => ({
    userId: id, paid: "0", owed: "0", net: nets[index],
  })));
  return { data: { ...data, members } };
}

function renderGroupRoute(initialPath: string, viewportWidth: number, groups: Group[] = sampleGroups) {
  mockViewportWidth(viewportWidth);
  const router = createMemoryRouter([
    { path: "/groups/:groupId/*", element: <GroupPage groups={groups} onGroupsLoaded={vi.fn()} /> },
    { path: "/groups", element: <GroupPage groups={groups} onGroupsLoaded={vi.fn()} /> },
    { path: "/login", element: <></> },
  ], { initialEntries: [initialPath] });
  render(<RouterProvider router={router} />);
  return router;
}

describe("GroupPage responsive layout", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockedApi.post.mockReset();
    mockedApi.delete.mockReset();
    mockedApi.get.mockImplementation(async (url: string) => {
      if (url === "/api/auth/me") return { data: roadTripMembers[1] };
      if (url === "/api/groups") return { data: sampleGroups };
      if (url === "/api/groups/1/members") return { data: roadTripMembers };
      if (url === "/api/groups/2/members") return { data: roommatesMembers };
      if (url === "/api/groups/1/transactions") return { data: expenseTransactions(roadTripExpenses) };
      if (url === "/api/expenses/21") return { data: latestExpense };
      const balanceGroup = sampleGroups.find(({ id }) => url === `/api/groups/${id}/balances`);
      if (balanceGroup) return balanceResponse(balanceGroup);
      return { data: [] };
    });
  });

  it("adds a member by username and refreshes the member list", async () => {
    const user = userEvent.setup();
    const invited = { id: 13, username: "dana" };
    const get = mockedApi.get.getMockImplementation()!;
    let added = false;
    mockedApi.get.mockImplementation(async (url) =>
      url === "/api/groups/1/members" && added ? { data: [...roadTripMembers, invited] } : get(url),
    );
    mockedApi.post.mockImplementationOnce(async () => {
      added = true;
      return { data: invited };
    });
    renderGroupRoute("/groups/1", 1280);

    const roster = within(await screen.findByRole("complementary", { name: "Members" }));
    await user.type(roster.getByRole("textbox", { name: "Member username" }), "Dana");
    await user.click(roster.getByRole("button", { name: "Add Member" }));

    expect(mockedApi.post).toHaveBeenCalledWith("/api/groups/1/members", { username: "Dana" });
    expect(await roster.findByText("dana")).toBeVisible();
  });

  it("opens Add Payment on mobile, defaults the amount for the chosen recipient, and clears it for a different currency or group", async () => {
    const user = userEvent.setup();
    const get = mockedApi.get.getMockImplementation()!;
    mockedApi.get.mockImplementation(async (url) =>
      url === "/api/groups/1/balances"
        ? balanceResponse(sampleGroups[0], [{ from: roadTripMembers[1], to: roadTripMembers[0], amount: "30.00" }])
        : get(url),
    );
    renderGroupRoute("/groups", 375);
    await screen.findByRole("heading", { name: "Groups" });
    const nav = screen.getByRole("navigation", { name: "Mobile navigation" });
    const trigger = within(nav).getByRole("button", { name: "Add Payment" });
    await user.click(trigger);

    const dialog = within(screen.getByRole("dialog", { name: "Add payment" }));
    const group = dialog.getByRole("combobox", { name: "Group" });
    const recipient = dialog.getByRole("combobox", { name: "Recipient" });
    const currency = dialog.getByRole("combobox", { name: "Currency" });
    const save = dialog.getByRole("button", { name: "Record Payment" });
    expect(group).toHaveDisplayValue("Road Trip (CAD)");
    await dialog.findByRole("option", { name: "bob" });
    expect(within(recipient).queryByRole("option", { name: /^(You|alice)$/ })).not.toBeInTheDocument();
    expect(save).toBeDisabled();

    await user.selectOptions(recipient, "11");
    await waitFor(() => expect(dialog.getByRole("textbox", { name: "Amount (CAD)" })).toHaveValue("30.00"));
    await user.selectOptions(currency, "JPY");
    const yen = dialog.getByRole("textbox", { name: "Amount (JPY)" });
    expect(yen).toHaveValue("");
    await user.type(yen, "2.50");
    expect(save).toBeDisabled();
    await user.clear(yen);
    await user.type(yen, "9223372036854775808");
    expect(save).toBeDisabled();
    await user.clear(yen);
    await user.type(yen, "250");
    expect(save).toBeEnabled();

    await user.selectOptions(group, "2");
    await dialog.findByRole("option", { name: "charlie" });
    expect(dialog.queryByRole("option", { name: "bob" })).not.toBeInTheDocument();
    await user.selectOptions(dialog.getByRole("combobox", { name: "Recipient" }), "12");
    expect(dialog.getByRole("combobox", { name: "Currency" })).toHaveValue("USD");
    expect(dialog.getByRole("textbox", { name: "Amount (USD)" })).toHaveValue("");
    expect(dialog.getByRole("button", { name: "Record Payment" })).toBeDisabled();
    await user.keyboard("{Escape}");
    await waitFor(() => expect(trigger).toHaveFocus());
    expect(mockedApi.post).not.toHaveBeenCalled();
  });

  it("opens and cancels Add Payment from the desktop header with the active group selected", async () => {
    const user = userEvent.setup();
    renderGroupRoute("/groups/2", 1280);
    await screen.findByRole("heading", { name: "Roommates" });
    const trigger = within(screen.getByRole("banner")).getByRole("button", { name: "Add Payment" });
    await user.click(trigger);

    const dialog = within(screen.getByRole("dialog", { name: "Add payment" }));
    expect(dialog.getByRole("combobox", { name: "Group" })).toHaveDisplayValue("Roommates (USD)");
    expect(await dialog.findByRole("option", { name: "charlie" })).toBeVisible();
    await user.click(dialog.getByRole("button", { name: "Cancel" }));
    await waitFor(() => expect(trigger).toHaveFocus());
  });

  it("records partial and full payments from outgoing suggestions and shows the saved payments in the ledger", async () => {
    const user = userEvent.setup();
    const get = mockedApi.get.getMockImplementation()!;
    let remaining = "30.00";
    let payments: GroupTransaction[] = [];
    const incomingPayment: GroupTransaction = {
      type: "payment",
      payment: {
        id: 8, sender: roadTripMembers[0], recipient: roadTripMembers[1],
        amount: "5.00", currency: "CAD", baseCurrency: "CAD", convertedAmount: "5.00",
        exchangeRate: "1", date: "2026-11-26", rateDate: "2026-11-26", note: null,
      },
    };
    mockedApi.get.mockImplementation(async (url) => {
      if (url === "/api/groups/1/balances") {
        return balanceResponse(sampleGroups[0], remaining === "0.00" ? [] : [
          { from: roadTripMembers[1], to: roadTripMembers[0], amount: remaining },
        ], [
          { userId: 10, paid: "0.00", owed: "30.00", net: remaining === "0.00" ? remaining : `-${remaining}` },
          { userId: 11, paid: "60.00", owed: "30.00", net: remaining },
        ]);
      }
      if (url === "/api/groups/1/transactions") return { data: [...payments, ...expenseTransactions(roadTripExpenses), incomingPayment] };
      return get(url);
    });
    mockedApi.post.mockRejectedValueOnce(new Error("Network error")).mockImplementation(async (_, body) => {
      const payload = body as Pick<Payment, "amount" | "currency" | "date" | "note">;
      const payment = {
        id: payments.length + 1, sender: roadTripMembers[1], recipient: roadTripMembers[0],
        amount: payload.amount, currency: payload.currency, baseCurrency: "CAD",
        convertedAmount: payload.amount, exchangeRate: "1", rateDate: payload.date,
        date: payload.date, note: payload.note ?? null,
      };
      remaining = payments.length === 0 ? "20.00" : "0.00";
      payments = [{ type: "payment", payment }, ...payments];
      return { data: payment };
    });
    renderGroupRoute("/groups/1", 1280);

    const settlements = await screen.findByRole("region", { name: "Suggested settlements" });
    const pay = await within(settlements).findByRole("button", { name: "Pay bob" });
    expect(within(settlements).getByText("You owe bob")).toBeVisible();
    const ledger = await screen.findByRole("list", { name: "Transactions" });
    expect(await within(ledger).findByText("bob paid You")).toBeVisible();
    await user.click(pay);
    expect(mockedApi.post).not.toHaveBeenCalled();

    let dialog = within(screen.getByRole("dialog", { name: "Add payment" }));
    expect(dialog.getByRole("combobox", { name: "Recipient" })).toHaveDisplayValue("bob");
    const amount = dialog.getByRole("textbox", { name: "Amount (CAD)" });
    expect(amount).toHaveValue("30.00");
    await user.clear(amount);
    await user.type(amount, "0");
    const save = dialog.getByRole("button", { name: "Record Payment" });
    expect(save).toBeDisabled();
    await user.clear(amount);
    await user.type(amount, "10.00");
    const date = dialog.getByLabelText("Payment date");
    await user.clear(date);
    await user.type(date, "2026-11-30");
    const note = dialog.getByRole("textbox", { name: "Note (optional)" });
    await user.type(note, "First installment");
    await user.click(save);
    expect(await dialog.findByRole("alert")).toHaveTextContent("Payment could not be recorded");
    expect(amount).toHaveValue("10.00");
    expect(note).toHaveValue("First installment");
    await user.click(save);
    expect(mockedApi.get).toHaveBeenCalledWith("/api/auth/csrf");
    expect(mockedApi.post).toHaveBeenLastCalledWith("/api/groups/1/payments", {
      recipientUserId: 11, amount: "10.00", currency: "CAD", date: "2026-11-30", note: "First installment",
    });
    expect(await screen.findByText("Payment recorded.")).toBeVisible();
    expect(screen.queryByRole("dialog", { name: "Add payment" })).not.toBeInTheDocument();
    expect(await within(settlements).findByText("20.00 CAD")).toBeVisible();
    const [payment, expense] = within(ledger).getAllByRole("listitem");
    expect(payment).toHaveTextContent("Payment");
    expect(payment).toHaveTextContent("You paid bob");
    expect(payment).toHaveTextContent("First installment");
    expect(payment).toHaveTextContent("10.00 CAD");
    expect(expense).toHaveTextContent("Train tickets");

    await user.click(within(settlements).getByRole("button", { name: "Pay bob" }));
    dialog = within(screen.getByRole("dialog", { name: "Add payment" }));
    expect(dialog.getByRole("textbox", { name: "Amount (CAD)" })).toHaveValue("20.00");
    await user.click(dialog.getByRole("button", { name: "Record Payment" }));
    expect(mockedApi.post).toHaveBeenLastCalledWith("/api/groups/1/payments", expect.objectContaining({
      recipientUserId: 11, amount: "20.00", currency: "CAD",
    }));
    expect(await within(settlements).findByText("Everyone is settled.")).toBeVisible();
    expect(within(settlements).getByText("0.00 CAD")).toBeVisible();
    await waitFor(() => expect(within(ledger).getAllByRole("listitem")[0]).toHaveTextContent("20.00 CAD"));
    expect(within(settlements).queryByRole("button", { name: /^Pay/ })).not.toBeInTheDocument();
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
    expect(within(dialog).queryByRole("button", { name: "Delete Expense" })).not.toBeInTheDocument();
    const groupSelect = within(dialog).getByLabelText("Group") as HTMLSelectElement;
    expect(groupSelect.value).toBe("1");
    expect(await within(dialog).findByLabelText("bob")).toBeInTheDocument();
    const paidBy = within(dialog).getByLabelText("Paid by:");
    expect(paidBy).toHaveDisplayValue("You");
    await user.selectOptions(paidBy, "11");
    expect(paidBy).toHaveDisplayValue("bob");

    await user.selectOptions(groupSelect, "2");

    expect(groupSelect.value).toBe("2");
    expect(await within(dialog).findByLabelText("charlie")).toBeInTheDocument();
    expect(within(dialog).queryByLabelText("bob")).not.toBeInTheDocument();
    expect(within(dialog).getByLabelText("Paid by:")).toHaveDisplayValue("You");
    expect(within(dialog).getByRole("combobox", { name: "Currency:" })).toHaveValue("USD");

    await user.keyboard("{Escape}");
    expect(screen.queryByRole("dialog", { name: "Add expense" })).not.toBeInTheDocument();
  });

  it("keeps the expense draft visible while switching groups and submits it with the new group's members", async () => {
    const user = userEvent.setup();
    const get = mockedApi.get.getMockImplementation()!;
    let roommatesNet = "0.00";
    let releaseBalance!: () => void;
    const refreshedBalance = new Promise<void>((resolve) => { releaseBalance = resolve; });
    mockedApi.get.mockImplementation(async (url: string) => {
      if (url !== "/api/groups/2/balances") return get(url);
      if (roommatesNet !== "0.00") await refreshedBalance;
      return cardBalanceResponse(sampleGroups[1], roommatesMembers, [roommatesNet, "0.00"]);
    });
    renderGroupRoute("/groups", 375);
    await screen.findByRole("heading", { name: "Groups" });
    const roommatesCard = within(screen.getByRole("link", { name: /Roommates/ }));
    expect(await roommatesCard.findByText("Settled up!")).toBeVisible();
    const bottomNav = screen.getByRole("navigation", { name: "Mobile navigation" });
    await user.click(within(bottomNav).getByRole("button", { name: "Add Expense" }));

    const dialog = within(screen.getByRole("dialog", { name: "Add expense" }));
    await dialog.findByRole("option", { name: "bob" });
    const description = dialog.getByRole("textbox", { name: "Description:" });
    const currency = dialog.getByRole("combobox", { name: "Currency:" });
    const paidBy = dialog.getByRole("combobox", { name: "Paid by:" });
    const submit = dialog.getByRole("button", { name: "Create Expense" });
    await user.selectOptions(paidBy, "11");
    await user.click(dialog.getByRole("checkbox", { name: "You" }));
    await user.type(description, "Train tickets");
    await user.selectOptions(currency, "EUR");

    mockedApi.post.mockImplementation(async (url: string) => {
      if (url === "/api/groups/2/expenses") roommatesNet = "12.50";
      return { data: url === "/api/groups/1/expenses/quote"
        ? { baseCurrency: "CAD", convertedAmount: "30.00" }
        : { baseCurrency: "USD", convertedAmount: "25.00" } };
    });
    await user.type(dialog.getByRole("spinbutton", { name: "Amount (EUR):" }), "20");
    expect(await dialog.findByText("Converted total:")).toHaveTextContent("30.00 CAD");
    expect(submit).toBeEnabled();

    let resolveMembers!: (response: { data: typeof roommatesMembers }) => void;
    mockedApi.get.mockReturnValueOnce(new Promise((resolve) => { resolveMembers = resolve; }));
    await user.selectOptions(dialog.getByRole("combobox", { name: "Group" }), "2");

    expect(dialog.getByText("Loading group members…")).toBeVisible();
    expect(dialog.getByRole("textbox", { name: "Description:" })).toBe(description);
    expect(description).toHaveValue("Train tickets");
    expect(currency).toHaveValue("EUR");
    expect(dialog.getByRole("spinbutton", { name: "Amount (EUR):" })).toHaveValue(20);
    expect(dialog.queryByText("30.00 CAD")).not.toBeInTheDocument();
    expect(await dialog.findByText("Converted total:")).toHaveTextContent("25.00 USD");
    expect(submit).toBeDisabled();

    resolveMembers({ data: roommatesMembers });
    expect(await dialog.findByRole("checkbox", { name: "charlie" })).toBeChecked();
    expect(dialog.getByRole("checkbox", { name: "You" })).toBeChecked();
    expect(dialog.queryByRole("checkbox", { name: "bob" })).not.toBeInTheDocument();
    expect(dialog.getByRole("combobox", { name: "Paid by:" })).toHaveDisplayValue("You");
    await user.click(submit);
    expect(mockedApi.post).toHaveBeenCalledWith("/api/groups/2/expenses", expect.objectContaining({
      description: "Train tickets", amount: "20", currency: "EUR", paidByUserId: 10, participantIds: [10, 12],
    }));
    await waitFor(() => expect(screen.queryByRole("dialog", { name: "Add expense" })).not.toBeInTheDocument());
    expect(roommatesCard.getByText("Settled up!")).toBeVisible();
    expect(roommatesCard.queryByRole("progressbar")).not.toBeInTheDocument();
    releaseBalance();
    expect(await roommatesCard.findByText("You're owed 12.50 USD")).toBeVisible();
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
    expect(await within(dialog).findByLabelText("charlie")).toBeInTheDocument();

    await user.click(within(dialog).getByRole("button", { name: "Cancel" }));
    expect(screen.queryByRole("dialog", { name: "Add expense" })).not.toBeInTheDocument();

    await user.click(within(bottomNav).getByRole("link", { name: "Home" }));
    expect(await screen.findByRole("heading", { name: "Groups" })).toBeInTheDocument();
  });

  it("renders each group in its own card without a sidebar or bottom navigation on desktop", async () => {
    const user = userEvent.setup();
    renderGroupRoute("/groups", 1280);

    const main = screen.getByRole("main");
    expect(await within(main).findByRole("heading", { level: 1, name: "Groups" })).toBeInTheDocument();

    const groupsList = within(main).getByRole("list", { name: "Groups" });
    const cards = within(groupsList).getAllByRole("article");
    expect(cards).toHaveLength(2);

    const roadTripLink = within(cards[0]).getByRole("link", { name: /Road Trip/ });
    expect(roadTripLink).toHaveAttribute("href", "/groups/1");
    expect(within(roadTripLink).getByRole("heading", { level: 2, name: "Road Trip" })).toBeInTheDocument();
    expect(within(roadTripLink).getByText("View transactions")).toBeVisible();
    expect(within(roadTripLink).getByText("CAD")).toBeInTheDocument();

    const roommatesLink = within(cards[1]).getByRole("link", { name: /Roommates/ });
    expect(roommatesLink).toHaveAttribute("href", "/groups/2");
    expect(within(roommatesLink).getByRole("heading", { level: 2, name: "Roommates" })).toBeInTheDocument();
    expect(within(roommatesLink).getByText("USD")).toBeInTheDocument();

    const createGroupButton = within(main).getByRole("button", { name: "Create Group" });
    expect(groupsList.compareDocumentPosition(createGroupButton) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();

    expect(screen.queryByRole("complementary")).not.toBeInTheDocument();
    expect(screen.queryByRole("navigation", { name: "Groups navigation" })).not.toBeInTheDocument();
    expect(screen.queryByRole("navigation", { name: "Mobile navigation" })).not.toBeInTheDocument();

    await user.click(roadTripLink);
    expect(await within(main).findByRole("heading", { level: 1, name: "Road Trip" })).toBeInTheDocument();
  });

  it("shows the signed-in member's own balance on each group card", async () => {
    const [roadTrip, roommates] = sampleGroups;
    const lunch = { id: 3, name: "Lunch Club", baseCurrency: "JPY" };
    const weekend = { id: 4, name: "Weekend", baseCurrency: "EUR" };
    const bookClub = { id: 5, name: "Book Club", baseCurrency: "USD" };
    const groups = [...sampleGroups, lunch, weekend, bookClub];
    const get = mockedApi.get.getMockImplementation()!;
    let releaseBalance!: () => void;
    const pendingBalance = new Promise<void>((resolve) => { releaseBalance = resolve; });
    mockedApi.get.mockImplementation(async (url: string) => {
      switch (url) {
        case "/api/groups": return { data: groups };
        case "/api/groups/1/balances":
          await pendingBalance;
          return cardBalanceResponse(roadTrip, roadTripMembers, ["18.75", "-18.75"]);
        case "/api/groups/2/balances": return cardBalanceResponse(roommates, roommatesMembers, ["9.20", "-9.20"]);
        case "/api/groups/3/balances":
          return cardBalanceResponse(lunch, [...roadTripMembers, roommatesMembers[1]], ["500", "0", "-500"]);
        case "/api/groups/4/balances": throw new Error("Network error");
        case "/api/groups/5/balances":
          return cardBalanceResponse(bookClub, [roadTripMembers[0], roommatesMembers[1]], ["8.00", "-8.00"]);
        default: return get(url);
      }
    });
    renderGroupRoute("/groups", 375, groups);

    const list = within(await screen.findByRole("list", { name: "Groups" }));
    const card = (name: RegExp) => within(list.getByRole("link", { name }));
    const roadTripCard = card(/Road Trip/);
    expect(roadTripCard.getByRole("progressbar", { name: "Loading balance" })).toBeInTheDocument();
    expect(roadTripCard.queryByText(/Loading balance/)).not.toBeInTheDocument();
    releaseBalance();
    expect(await roadTripCard.findByText("You owe 18.75 CAD")).toBeVisible();
    expect(roadTripCard.queryByRole("progressbar")).not.toBeInTheDocument();
    expect(await card(/Roommates/).findByText("You're owed 9.20 USD")).toBeVisible();
    expect(await card(/Lunch Club/).findByText("Settled up!")).toBeVisible();
    expect(await card(/Weekend/).findByText("Balance unavailable")).toBeVisible();
    expect(card(/Weekend/).queryByText("Settled up!")).not.toBeInTheDocument();
    expect(await card(/Book Club/).findByText("No personal balance")).toBeVisible();
  });

  it("opens the newest-first ledger without waiting for members and returns to it from an expense", async () => {
    const user = userEvent.setup();
    let resolveMembers!: (response: { data: typeof roadTripMembers }) => void;
    const membersResponse = new Promise((resolve) => { resolveMembers = resolve; });
    const get = mockedApi.get.getMockImplementation()!;
    mockedApi.get.mockImplementation((url) =>
      url === "/api/groups/1/members" ? membersResponse : get(url),
    );
    const router = renderGroupRoute("/groups", 1280);

    await user.click(await screen.findByRole("link", { name: /Road Trip/ }));
    const ledger = await screen.findByRole("list", { name: "Transactions" });
    expect(document.title).toBe("Road Trip | Zeroed");
    const [latest, older] = within(ledger).getAllByRole("listitem");
    expect(latest).toHaveTextContent("Train tickets");
    expect(older).toHaveTextContent("Hotel deposit");
    const members = screen.getByRole("complementary", { name: "Members" });
    expect(within(members).getByRole("status")).toHaveTextContent("Loading group members");
    expect(await within(latest).findByRole("link", { name: /Train tickets.*Paid by: You/ })).toBeVisible();

    resolveMembers({ data: roadTripMembers });
    expect(await within(members).findByText("bob")).toBeVisible();
    expect(within(members).getByText("You")).toBeVisible();
    expect(within(members).queryByText("alice")).not.toBeInTheDocument();
    await user.click(within(latest).getByRole("link", { name: /Train tickets/ }));
    expect(router.state.location.pathname).toBe("/groups/1/expenses/21");
    expect(await screen.findByRole("heading", { name: "Train tickets" })).toBeVisible();
    expect(document.title).toBe("Road Trip | Zeroed");
    await user.click(await screen.findByRole("button", { name: "Edit Expense" }));
    expect(screen.getByRole("heading", { name: "Edit Expense" })).toBeVisible();
    expect(screen.getByRole("combobox", { name: "Paid by:" })).toHaveDisplayValue("You");
    expect(screen.getByRole("checkbox", { name: "You" })).toBeChecked();

    await act(() => router.navigate(-1));
    expect(router.state.location.pathname).toBe("/groups/1");
    const restoredLedger = await screen.findByRole("list", { name: "Transactions" });
    expect(within(restoredLedger).getByRole("link", { name: /Train tickets/ })).toHaveAttribute("href", "/groups/1/expenses/21");

    await act(() => router.navigate(1));
    expect(await screen.findByRole("heading", { name: "Train tickets" })).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Back" }));
    expect(await screen.findByRole("list", { name: "Transactions" })).toBeVisible();
  });

  it("loads an expense from a direct URL and goes to its group when Back is clicked", async () => {
    const user = userEvent.setup();
    const router = renderGroupRoute("/groups/1/expenses/21", 1280);

    expect(await screen.findByRole("heading", { name: "Train tickets" })).toBeVisible();
    expect(await screen.findByText(/^Paid by: You on /)).toBeVisible();
    expect(await screen.findByText("You")).toBeVisible();
    expect(screen.getByText("bob")).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Back" }));
    expect(router.state.location.pathname).toBe("/groups/1");
    expect(await screen.findByRole("list", { name: "Transactions" })).toBeVisible();
  });

  it("shows a former payer's username and does not expose email for a member without one", async () => {
    const user = userEvent.setup();
    const get = mockedApi.get.getMockImplementation()!;
    const formerPayer = { id: 13, username: "dana" };
    mockedApi.get.mockImplementation(async (url) => {
      if (url === "/api/auth/me") return { data: { id: 10, username: null } };
      if (url === "/api/expenses/21") return { data: { ...latestExpense, paidBy: formerPayer } };
      if (url === "/api/groups/1/members") return { data: [{ id: 11, username: null }, roadTripMembers[1]] };
      return get(url);
    });
    renderGroupRoute("/groups/1/expenses/21", 1280);

    expect(await screen.findByText(/^Paid by: dana on /)).toBeVisible();
    const breakdown = within(await screen.findByRole("list", { name: "Split breakdown" }));
    expect(breakdown.getByText("Member #11")).toBeVisible();
    await user.click(await screen.findByRole("button", { name: "Edit Expense" }));
    expect(screen.getByRole("combobox", { name: "Paid by:" })).toHaveDisplayValue("dana (former member)");
  });

  it("shows saved percentages alongside cash shares in the expense breakdown", async () => {
    const get = mockedApi.get.getMockImplementation()!;
    const expense: Expense = { ...latestExpense, splitType: "percentage", splits: [
      { userId: 10, value: "25", amount: "15.00" },
      { userId: 11, value: "75", amount: "45.00" },
    ] };
    mockedApi.get.mockImplementation(async (url) => url === "/api/expenses/21" ? { data: expense } : get(url));
    renderGroupRoute("/groups/1/expenses/21", 1280);

    const breakdown = within(await screen.findByRole("list", { name: "Split breakdown" }));
    const [yours, bobs] = breakdown.getAllByRole("listitem");
    expect(yours).toHaveTextContent(/You.*25%.*15\.00 CAD/);
    expect(bobs).toHaveTextContent(/bob.*75%.*45\.00 CAD/);
  });

  it("shows the saved category and lets the creator change it", async () => {
    const user = userEvent.setup();
    mockedApi.patch.mockResolvedValueOnce({ data: { ...latestExpense, category: "Travel" } });
    renderGroupRoute("/groups/1/expenses/21", 1280);

    expect(await screen.findByText("Category: Transportation")).toBeVisible();
    await user.click(await screen.findByRole("button", { name: "Edit Expense" }));
    const category = screen.getByRole("combobox", { name: "Category:" });
    expect(category).toHaveValue("Transportation");
    await user.selectOptions(category, "Travel");
    await user.click(screen.getByRole("button", { name: "Save Changes" }));

    expect(mockedApi.patch).toHaveBeenCalledWith("/api/expenses/21", expect.objectContaining({ category: "Travel" }));
    expect(await screen.findByText("Category: Travel")).toBeVisible();
  });

  it("deletes only after confirmation and refreshes the ledger and settlements on return", async () => {
    const user = userEvent.setup();
    let releaseCsrf!: () => void;
    const csrf = new Promise<void>((resolve) => { releaseCsrf = resolve; });
    let expenses = roadTripExpenses;
    const get = mockedApi.get.getMockImplementation()!;
    mockedApi.get.mockImplementation(async (url) => {
      if (url === "/api/auth/csrf") {
        await csrf;
        return { data: null };
      }
      if (url === "/api/groups/1/transactions") return { data: expenseTransactions(expenses) };
      if (url === "/api/groups/1/balances" && expenses.includes(latestExpense)) {
        return balanceResponse(sampleGroups[0], [
          { from: roadTripMembers[0], to: roadTripMembers[1], amount: "30.00" },
        ]);
      }
      return get(url);
    });
    mockedApi.delete.mockImplementationOnce(async (url) => {
      expenses = expenses.filter(({ id }) => url !== `/api/expenses/${id}`);
      return { status: 204 };
    });
    const router = renderGroupRoute("/groups/1", 1280);

    const ledger = await screen.findByRole("list", { name: "Transactions" });
    const settlements = screen.getByRole("region", { name: "Suggested settlements" });
    expect(await within(settlements).findByText("bob pays You")).toBeVisible();
    await user.click(await within(ledger).findByRole("link", { name: /Train tickets/ }));
    await user.click(await screen.findByRole("button", { name: "Edit Expense" }));

    await user.click(screen.getByRole("button", { name: "Delete Expense" }));
    expect(screen.getByRole("button", { name: "Confirm Delete" })).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    expect(screen.queryByRole("button", { name: "Confirm Delete" })).not.toBeInTheDocument();
    expect(mockedApi.get).not.toHaveBeenCalledWith("/api/auth/csrf");
    expect(mockedApi.delete).not.toHaveBeenCalled();

    await user.click(screen.getByRole("button", { name: "Delete Expense" }));
    await user.click(screen.getByRole("button", { name: "Confirm Delete" }));
    const pendingDelete = screen.getByRole("button", { name: "Deleting..." });
    expect(pendingDelete).toBeDisabled();
    expect(screen.getByRole("button", { name: "Cancel" })).toBeDisabled();
    await user.click(pendingDelete);
    expect(mockedApi.get.mock.calls.filter(([url]) => url === "/api/auth/csrf")).toEqual([["/api/auth/csrf"]]);
    expect(mockedApi.delete).not.toHaveBeenCalled();
    expect(router.state.location.pathname).toBe("/groups/1/expenses/21");

    await act(() => { releaseCsrf(); });
    expect(mockedApi.delete).toHaveBeenCalledExactlyOnceWith("/api/expenses/21");
    const updatedLedger = await screen.findByRole("list", { name: "Transactions" });
    expect(router.state.location.pathname).toBe("/groups/1");
    expect(await within(updatedLedger).findByRole("link", { name: /Hotel deposit/ })).toBeVisible();
    expect(within(updatedLedger).queryByRole("link", { name: /Train tickets/ })).not.toBeInTheDocument();
    expect(await within(screen.getByRole("region", { name: "Suggested settlements" }))
      .findByText("Everyone is settled.")).toBeVisible();
  });

  it("keeps the expense draft after a failed deletion and allows a retry from a direct URL", async () => {
    const user = userEvent.setup();
    mockedApi.delete.mockRejectedValueOnce(new Error("Network unavailable")).mockResolvedValueOnce({ status: 204 });
    const router = renderGroupRoute("/groups/1/expenses/21", 1280);

    await user.click(await screen.findByRole("button", { name: "Edit Expense" }));
    const description = screen.getByRole("textbox", { name: "Description:" });
    await user.type(description, " (draft)");
    await user.click(screen.getByRole("button", { name: "Delete Expense" }));
    await user.click(screen.getByRole("button", { name: "Confirm Delete" }));

    expect(await screen.findByText("Expense could not be deleted.")).toBeVisible();
    expect(router.state.location.pathname).toBe("/groups/1/expenses/21");
    expect(description).toHaveValue("Train tickets (draft)");
    expect(screen.queryByRole("button", { name: "Confirm Delete" })).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Delete Expense" }));
    await user.click(screen.getByRole("button", { name: "Confirm Delete" }));
    expect(await screen.findByRole("list", { name: "Transactions" })).toBeVisible();
    expect(router.state.location.pathname).toBe("/groups/1");
    expect(mockedApi.delete).toHaveBeenCalledTimes(2);
  });

  it("hides Edit Expense from the payer when another member created the expense", async () => {
    const get = mockedApi.get.getMockImplementation()!;
    const expense = { ...latestExpense, createdBy: roadTripMembers[0] };
    mockedApi.get.mockImplementation(async (url) =>
      url === "/api/expenses/21" ? { data: expense } : get(url),
    );
    renderGroupRoute("/groups/1/expenses/21", 1280);

    expect(await screen.findByRole("heading", { name: "Train tickets" })).toBeVisible();
    expect(screen.queryByRole("button", { name: "Edit Expense" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Delete Expense" })).not.toBeInTheDocument();
  });

  it("does not show an expense under a different group", async () => {
    renderGroupRoute("/groups/2/expenses/21", 1280);

    expect(await screen.findByRole("alert")).toHaveTextContent("Expense not found in this group.");
    expect(screen.queryByRole("heading", { name: "Train tickets" })).not.toBeInTheDocument();
  });

  it("refreshes the open ledger and suggested settlements after saving an expense", async () => {
    const user = userEvent.setup();
    const newExpense = { ...latestExpense, id: 23, description: "Dinner", date: "2026-11-30" };
    let expenses = roadTripExpenses;
    const get = mockedApi.get.getMockImplementation()!;
    mockedApi.get.mockImplementation(async (url) => {
      if (url === "/api/groups/1/transactions") return { data: expenseTransactions(expenses) };
      if (url === "/api/groups/1/balances" && expenses !== roadTripExpenses) {
        return balanceResponse(sampleGroups[0], [
          { from: roadTripMembers[0], to: roadTripMembers[1], amount: "30.00" },
        ]);
      }
      return get(url);
    });
    mockedApi.post.mockImplementation(async (url) => {
      if (url === "/api/groups/1/expenses") expenses = [newExpense, ...expenses];
      return { data: newExpense };
    });
    renderGroupRoute("/groups/1", 1280);

    const ledger = await screen.findByRole("list", { name: "Transactions" });
    const settlements = screen.getByRole("region", { name: "Suggested settlements" });
    expect(await within(settlements).findByText("Everyone is settled.")).toBeVisible();
    await user.click(within(screen.getByRole("main")).getByRole("button", { name: "Add Expense" }));
    const dialog = within(screen.getByRole("dialog", { name: "Add expense" }));
    await dialog.findByRole("option", { name: "You" });
    await user.type(dialog.getByRole("textbox", { name: "Description:" }), "Dinner");
    await user.type(dialog.getByRole("spinbutton", { name: "Amount (CAD):" }), "60");
    await dialog.findByText("60.00 CAD");
    await user.click(dialog.getByRole("button", { name: "Create Expense" }));

    await within(ledger).findByRole("link", { name: /Dinner/ });
    expect(within(ledger).getAllByRole("listitem")[0]).toHaveTextContent("Dinner");
    expect(screen.queryByRole("dialog", { name: "Add expense" })).not.toBeInTheDocument();
    expect(await within(settlements).findByText("bob pays You")).toBeVisible();
    expect(within(settlements).getByText("30.00 CAD")).toBeVisible();
  });

  it("keeps settlement loading and errors separate from the ledger and members", async () => {
    let rejectBalances!: (error: Error) => void;
    const balancesResponse = new Promise<never>((_, reject) => { rejectBalances = reject; });
    const get = mockedApi.get.getMockImplementation()!;
    mockedApi.get.mockImplementation((url) =>
      url === "/api/groups/1/balances" ? balancesResponse : get(url),
    );
    renderGroupRoute("/groups/1", 375);

    const settlements = await screen.findByRole("region", { name: "Suggested settlements" });
    expect(within(settlements).getByRole("status")).toHaveTextContent("Loading suggested settlements");
    const ledger = await screen.findByRole("list", { name: "Transactions" });
    const members = screen.getByRole("complementary", { name: "Members" });
    await within(members).findByText("bob");

    rejectBalances(new Error("Network error"));
    expect(await within(settlements).findByRole("alert")).toHaveTextContent("Failed to load suggested settlements.");
    expect(ledger).toBeVisible();
    expect(within(members).getByText("bob")).toBeVisible();
  });

  it("offers to create a group before recording a payment when the user has no groups", async () => {
    const user = userEvent.setup();
    mockedApi.get.mockResolvedValueOnce({ data: [] });
    renderGroupRoute("/groups", 1280, []);

    const main = screen.getByRole("main");
    const emptyMessage = await within(main).findByText("No groups yet. Create a group to get started.");
    expect(emptyMessage).toBeInTheDocument();
    expect(within(main).queryAllByRole("article")).toHaveLength(0);

    const createGroupButton = within(main).getByRole("button", { name: "Create Group" });
    expect(emptyMessage.compareDocumentPosition(createGroupButton) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();

    await user.click(within(screen.getByRole("banner")).getByRole("button", { name: "Add Payment" }));
    const dialog = within(screen.getByRole("dialog", { name: "Add payment" }));
    expect(dialog.getByText("Create a group before adding a payment.")).toBeVisible();
    await user.click(dialog.getByRole("button", { name: "Create Group" }));
    expect(within(main).getByRole("heading", { level: 1, name: "Create Group" })).toBeInTheDocument();
  });

  it("opens the Add Expense modal from the desktop top bar and restores focus on close", async () => {
    const user = userEvent.setup();
    renderGroupRoute("/groups", 1280);

    expect(await screen.findByRole("heading", { level: 1, name: "Groups" })).toBeInTheDocument();

    const banner = screen.getByRole("banner");
    const addExpenseButton = within(banner).getByRole("button", { name: "Add Expense" });
    expect(within(banner).getByRole("button", { name: "Add Payment" })).toBeInTheDocument();

    await user.click(addExpenseButton);

    const dialog = screen.getByRole("dialog", { name: "Add expense" });
    const groupSelect = within(dialog).getByLabelText("Group") as HTMLSelectElement;
    expect(groupSelect.value).toBe("1");
    expect(await within(dialog).findByLabelText("bob")).toBeInTheDocument();
    expect(within(dialog).getByLabelText("Paid by:")).toHaveDisplayValue("You");

    await user.keyboard("{Escape}");
    expect(screen.queryByRole("dialog", { name: "Add expense" })).not.toBeInTheDocument();
    await waitFor(() => expect(addExpenseButton).toHaveFocus());
  });

  it("allows signing out from the header when viewing a group on desktop", async () => {
    const user = userEvent.setup();
    mockedApi.post.mockResolvedValue({ data: {} });
    const defaultTitle = document.title;
    const router = renderGroupRoute("/groups/1", 1280);

    expect(await screen.findByRole("heading", { name: "Road Trip" })).toBeInTheDocument();
    expect(document.title).toBe("Road Trip | Zeroed");

    const banner = screen.getByRole("banner");
    await user.click(within(banner).getByRole("button", { name: "Logout" }));
    await waitFor(() => expect(router.state.location.pathname).toBe("/login"));
    expect(document.title).toBe(defaultTitle);

    expect(mockedApi.get).toHaveBeenCalledWith("/api/auth/csrf");
    expect(mockedApi.post).toHaveBeenCalledWith("/api/auth/logout");
  });
});
