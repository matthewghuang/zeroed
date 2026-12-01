import axios from "axios"
import type { ExpenseCategory } from "./expenseCategories"

export interface MemberProfile {
  id: number;
  username: string | null;
}

export type ExpenseSplitType = "equal" | "percentage" | "exact";

export interface Expense {
  id: number;
  groupId: number;
  description: string;
  category: ExpenseCategory;
  amount: string;
  currency: string;
  baseCurrency: string;
  convertedAmount: string;
  exchangeRate: string;
  rateDate: string;
  date: string;
  paidBy: MemberProfile;
  createdBy: MemberProfile;
  splitType: ExpenseSplitType;
  splits: { userId: number; amount: string; value?: string }[];
}

export interface Payment {
  id: number;
  sender: MemberProfile;
  recipient: MemberProfile;
  amount: string;
  currency: string;
  baseCurrency: string;
  convertedAmount: string;
  exchangeRate: string;
  rateDate: string;
  date: string;
  note: string | null;
}

export type GroupTransaction = { type: "expense"; expense: Expense } | { type: "payment"; payment: Payment };

export default axios.create({
  withCredentials:true,
  xsrfCookieName: "XSRF-TOKEN",
  xsrfHeaderName: "X-XSRF-TOKEN"
});