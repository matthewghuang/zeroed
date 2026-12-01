package com.zeroed.app.models;

import java.util.List;

public final class ExpenseCategory {
    public static final String OTHER = "Other";
    public static final List<String> VALUES = List.of(
            "Groceries", "Transportation", "Entertainment", "Utilities", "Dining", "Housing",
            "Travel", "Healthcare", "Shopping", "Education", "Personal", OTHER);

    private ExpenseCategory() {}

    public static boolean isSupported(String value) {
        return value != null && VALUES.contains(value);
    }
}
