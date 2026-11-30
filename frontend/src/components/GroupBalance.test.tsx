import { render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import api from "../api";
import GroupBalance from "./GroupBalance";
import GroupView from "./GroupView";

vi.mock("../api", () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
  },
}));

const mockedApi = vi.mocked(api, true);

const balanceResponse = {
  groupId: 1,
  members: [
    { id: 10, email: "alice@example.com" },
    { id: 11, email: "bob@example.com" },
  ],
  currencies: [
    {
      currency: "CAD",
      members: [
        { userId: 10, paid: "60.00", owed: "30.00", net: "30.00" },
        { userId: 11, paid: "0.00", owed: "30.00", net: "-30.00" },
      ],
      transfers: [
        {
          from: { id: 11, email: "bob@example.com" },
          to: { id: 10, email: "alice@example.com" },
          amount: "30.00",
        },
      ],
    },
  ],
  generatedAt: "2026-11-29T00:00:00Z",
};

describe("GroupBalance and GroupView mobile layout", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockedApi.get.mockImplementation(async (url) => ({ data: url.endsWith("/balances") ? balanceResponse : [] }));
  });

  it("renders stacked mobile balance cards and a desktop balance table with transfers", async () => {
    render(<GroupBalance groupId={1} baseCurrency="CAD" refreshKey={0} />);

    const cardList = await screen.findByRole("list", { name: "Member balances" });
    const cards = within(cardList).getAllByRole("listitem");
    expect(cards).toHaveLength(2);
    expect(within(cards[0]).getByText("alice@example.com")).toBeInTheDocument();
    expect(within(cards[0]).getByText("60.00")).toBeInTheDocument();
    expect(within(cards[1]).getByText("-30.00")).toBeInTheDocument();

    const table = screen.getByRole("table");
    expect(within(table).getByRole("rowheader", { name: "alice@example.com" })).toBeInTheDocument();

    const transfers = screen.getByRole("list", { name: "Suggested transfers" });
    expect(within(transfers).getByText("bob@example.com pays alice@example.com")).toBeInTheDocument();
    expect(within(transfers).getByText("30.00")).toBeInTheDocument();
  });

  it("shows suggested settlements above members without the full balance view", async () => {
    render(
      <GroupView
        selectedGroup={{ id: 1, name: "Road Trip" }}
        members={balanceResponse.members}
        balance={balanceResponse}
        currentUserId={10}
        onPay={vi.fn()}
        onOpenExpenseForm={vi.fn()}
        onAddExpenseButtonMount={vi.fn()}
        onMemberAdded={vi.fn()}
        transactionRefreshKey={0}
      />,
    );

    const members = screen.getByRole("complementary", { name: "Members" });
    const settlements = screen.getByRole("region", { name: "Suggested settlements" });
    expect(settlements.compareDocumentPosition(members) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(await within(settlements).findByText("bob@example.com pays alice@example.com")).toBeVisible();
    expect(within(settlements).queryByRole("button", { name: /^Pay/ })).not.toBeInTheDocument();
    expect(within(within(settlements).getByRole("list")).getByText("30.00 CAD")).toBeVisible();
    expect(within(members).getByLabelText("Member email")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Add Expense" })).toBeInTheDocument();
    expect(screen.queryByText(/^Balances \(/)).not.toBeInTheDocument();
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
    expect(screen.queryByRole("list", { name: "Member balances" })).not.toBeInTheDocument();
  });
});
