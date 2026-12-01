export const DEFAULT_EXPENSE_CATEGORY = "Other";

// Keep these names in sync with the expense API's supported categories.
export const expenseCategories = [
  "Groceries", "Transportation", "Entertainment", "Utilities", "Dining", "Housing",
  "Travel", "Healthcare", "Shopping", "Education", "Personal", DEFAULT_EXPENSE_CATEGORY,
] as const;

export type ExpenseCategory = (typeof expenseCategories)[number];
