import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createMemoryRouter, RouterProvider } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import api, { type Expense } from "../api";
import GroupPage, { type Group } from "./GroupPage";
import { mockViewportWidth } from "../test/setup";

vi.mock("../api", () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
    patch: vi.fn(),
  },
}));

const mockedApi = vi.mocked(api, true);

const sampleGroups: Group[] = [
  { id: 1, name: "Road Trip", baseCurrency: "CAD" },
  { id: 2, name: "Roommates", baseCurrency: "USD" },
];

const roadTripMembers = [
  { id: 11, email: "bob@example.com" },
  { id: 10, email: "alice@example.com" },
];

const roommatesMembers = [
  { id: 10, email: "alice@example.com" },
  { id: 12, email: "charlie@example.com" },
];

const latestExpense: Expense = {
  id: 21, groupId: 1, description: "Train tickets", date: "2026-11-29",
  amount: "60.00", currency: "CAD", baseCurrency: "CAD", convertedAmount: "60.00",
  exchangeRate: "1.00", rateDate: "2026-11-29", paidBy: roadTripMembers[1],
  createdBy: roadTripMembers[1],
  splits: [{ userId: 10, amount: "30.00" }, { userId: 11, amount: "30.00" }],
};
const roadTripExpenses = [
  latestExpense,
  { ...latestExpense, id: 22, description: "Hotel deposit", date: "2026-11-27" },
];

type Member = (typeof roadTripMembers)[number];

function balanceResponse(group: Group, transfers: { from: Member; to: Member; amount: string }[] = []) {
  return { data: {
    groupId: group.id,
    members: [],
    currencies: [{ currency: group.baseCurrency, members: [], transfers }],
    generatedAt: "2026-11-30T00:00:00Z",
  } };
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
    mockedApi.get.mockImplementation(async (url: string) => {
      if (url === "/api/auth/me") return { data: "alice@example.com" };
      if (url === "/api/groups") return { data: sampleGroups };
      if (url === "/api/groups/1/members") return { data: roadTripMembers };
      if (url === "/api/groups/2/members") return { data: roommatesMembers };
      if (url === "/api/groups/1/expenses") return { data: roadTripExpenses };
      if (url === "/api/expenses/21") return { data: latestExpense };
      const balanceGroup = sampleGroups.find(({ id }) => url === `/api/groups/${id}/balances`);
      if (balanceGroup) return balanceResponse(balanceGroup);
      return { data: [] };
    });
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
    const groupSelect = within(dialog).getByLabelText("Group") as HTMLSelectElement;
    expect(groupSelect.value).toBe("1");
    expect(await within(dialog).findByLabelText("bob@example.com")).toBeInTheDocument();
    const paidBy = within(dialog).getByLabelText("Paid by:");
    expect(paidBy).toHaveDisplayValue("alice@example.com");
    await user.selectOptions(paidBy, "11");
    expect(paidBy).toHaveDisplayValue("bob@example.com");

    await user.selectOptions(groupSelect, "2");

    expect(groupSelect.value).toBe("2");
    expect(await within(dialog).findByLabelText("charlie@example.com")).toBeInTheDocument();
    expect(within(dialog).queryByLabelText("bob@example.com")).not.toBeInTheDocument();
    expect(within(dialog).getByLabelText("Paid by:")).toHaveDisplayValue("alice@example.com");
    expect(within(dialog).getByRole("combobox", { name: "Currency:" })).toHaveValue("USD");

    await user.keyboard("{Escape}");
    expect(screen.queryByRole("dialog", { name: "Add expense" })).not.toBeInTheDocument();
  });

  it("keeps the expense draft visible while switching groups and submits it with the new group's members", async () => {
    const user = userEvent.setup();
    renderGroupRoute("/groups", 375);
    await screen.findByRole("heading", { name: "Groups" });
    const bottomNav = screen.getByRole("navigation", { name: "Mobile navigation" });
    await user.click(within(bottomNav).getByRole("button", { name: "Add Expense" }));

    const dialog = within(screen.getByRole("dialog", { name: "Add expense" }));
    await dialog.findByRole("option", { name: "bob@example.com" });
    const description = dialog.getByRole("textbox", { name: "Description:" });
    const currency = dialog.getByRole("combobox", { name: "Currency:" });
    const paidBy = dialog.getByRole("combobox", { name: "Paid by:" });
    const submit = dialog.getByRole("button", { name: "Create Expense" });
    await user.selectOptions(paidBy, "11");
    await user.click(dialog.getByRole("checkbox", { name: "alice@example.com" }));
    await user.type(description, "Train tickets");
    await user.selectOptions(currency, "EUR");

    mockedApi.post.mockImplementation(async (url: string) => ({
      data: url === "/api/groups/1/expenses/quote"
        ? { baseCurrency: "CAD", convertedAmount: "30.00" }
        : { baseCurrency: "USD", convertedAmount: "25.00" },
    }));
    await user.type(dialog.getByRole("spinbutton", { name: "Amount (EUR):" }), "20");
    await dialog.findByText("30.00 CAD");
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
    await dialog.findByText("25.00 USD");
    expect(submit).toBeDisabled();

    resolveMembers({ data: roommatesMembers });
    expect(await dialog.findByRole("checkbox", { name: "charlie@example.com" })).toBeChecked();
    expect(dialog.getByRole("checkbox", { name: "alice@example.com" })).toBeChecked();
    expect(dialog.queryByRole("checkbox", { name: "bob@example.com" })).not.toBeInTheDocument();
    expect(dialog.getByRole("combobox", { name: "Paid by:" })).toHaveDisplayValue("alice@example.com");
    await user.click(submit);
    expect(mockedApi.post).toHaveBeenCalledWith("/api/groups/2/expenses", expect.objectContaining({
      description: "Train tickets", amount: "20", currency: "EUR", paidByUserId: 10, participantIds: [10, 12],
    }));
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
    expect(await within(dialog).findByLabelText("charlie@example.com")).toBeInTheDocument();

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
    expect(within(roadTripLink).getByText("View expenses")).toBeVisible();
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
    const ledger = await screen.findByRole("list", { name: "Expenses" });
    const [latest, older] = within(ledger).getAllByRole("listitem");
    expect(latest).toHaveTextContent("Train tickets");
    expect(older).toHaveTextContent("Hotel deposit");
    const members = screen.getByRole("complementary", { name: "Members" });
    expect(within(members).getByRole("status")).toHaveTextContent("Loading group members");

    resolveMembers({ data: roadTripMembers });
    expect(await within(members).findByText("bob@example.com")).toBeVisible();
    await user.click(within(latest).getByRole("link", { name: /Train tickets/ }));
    expect(router.state.location.pathname).toBe("/groups/1/expenses/21");
    expect(await screen.findByRole("heading", { name: "Train tickets" })).toBeVisible();
    await user.click(await screen.findByRole("button", { name: "Edit Expense" }));
    expect(screen.getByRole("heading", { name: "Edit Expense" })).toBeVisible();

    await act(() => router.navigate(-1));
    expect(router.state.location.pathname).toBe("/groups/1");
    const restoredLedger = await screen.findByRole("list", { name: "Expenses" });
    expect(within(restoredLedger).getByRole("link", { name: /Train tickets/ })).toHaveAttribute("href", "/groups/1/expenses/21");

    await act(() => router.navigate(1));
    expect(await screen.findByRole("heading", { name: "Train tickets" })).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Back" }));
    expect(await screen.findByRole("list", { name: "Expenses" })).toBeVisible();
  });

  it("loads an expense from a direct URL and goes to its group when Back is clicked", async () => {
    const user = userEvent.setup();
    const router = renderGroupRoute("/groups/1/expenses/21", 1280);

    expect(await screen.findByRole("heading", { name: "Train tickets" })).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Back" }));
    expect(router.state.location.pathname).toBe("/groups/1");
    expect(await screen.findByRole("list", { name: "Expenses" })).toBeVisible();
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
      if (url === "/api/groups/1/expenses") return { data: expenses };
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

    const ledger = await screen.findByRole("list", { name: "Expenses" });
    const settlements = screen.getByRole("region", { name: "Suggested settlements" });
    expect(await within(settlements).findByText("Everyone is settled.")).toBeVisible();
    await user.click(within(screen.getByRole("main")).getByRole("button", { name: "Add Expense" }));
    const dialog = within(screen.getByRole("dialog", { name: "Add expense" }));
    await dialog.findByRole("option", { name: "alice@example.com" });
    await user.type(dialog.getByRole("textbox", { name: "Description:" }), "Dinner");
    await user.type(dialog.getByRole("spinbutton", { name: "Amount (CAD):" }), "60");
    await dialog.findByText("60.00 CAD");
    await user.click(dialog.getByRole("button", { name: "Create Expense" }));

    await within(ledger).findByRole("link", { name: /Dinner/ });
    expect(within(ledger).getAllByRole("listitem")[0]).toHaveTextContent("Dinner");
    expect(screen.queryByRole("dialog", { name: "Add expense" })).not.toBeInTheDocument();
    expect(await within(settlements).findByText("bob@example.com pays alice@example.com")).toBeVisible();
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
    const ledger = await screen.findByRole("list", { name: "Expenses" });
    const members = screen.getByRole("complementary", { name: "Members" });
    await within(members).findByText("bob@example.com");

    rejectBalances(new Error("Network error"));
    expect(await within(settlements).findByRole("alert")).toHaveTextContent("Failed to load suggested settlements.");
    expect(ledger).toBeVisible();
    expect(within(members).getByText("bob@example.com")).toBeVisible();
  });

  it("renders an empty state card when the user has no groups", async () => {
    const user = userEvent.setup();
    mockedApi.get.mockResolvedValueOnce({ data: [] });
    renderGroupRoute("/groups", 1280, []);

    const main = screen.getByRole("main");
    const emptyMessage = await within(main).findByText("No groups yet. Create a group to get started.");
    expect(emptyMessage).toBeInTheDocument();
    expect(within(main).queryAllByRole("article")).toHaveLength(0);

    const createGroupButton = within(main).getByRole("button", { name: "Create Group" });
    expect(emptyMessage.compareDocumentPosition(createGroupButton) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();

    await user.click(createGroupButton);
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
    expect(await within(dialog).findByLabelText("bob@example.com")).toBeInTheDocument();
    expect(within(dialog).getByLabelText("Paid by:")).toHaveDisplayValue("alice@example.com");

    await user.keyboard("{Escape}");
    expect(screen.queryByRole("dialog", { name: "Add expense" })).not.toBeInTheDocument();
    await waitFor(() => expect(addExpenseButton).toHaveFocus());
  });

  it("allows signing out from the header when viewing a group on desktop", async () => {
    const user = userEvent.setup();
    mockedApi.post.mockResolvedValue({ data: {} });
    const router = renderGroupRoute("/groups/1", 1280);

    expect(await screen.findByRole("heading", { name: "Road Trip" })).toBeInTheDocument();

    const banner = screen.getByRole("banner");
    await user.click(within(banner).getByRole("button", { name: "Logout" }));
    await waitFor(() => expect(router.state.location.pathname).toBe("/login"));

    expect(mockedApi.get).toHaveBeenCalledWith("/api/auth/csrf");
    expect(mockedApi.post).toHaveBeenCalledWith("/api/auth/logout");
  });
});
