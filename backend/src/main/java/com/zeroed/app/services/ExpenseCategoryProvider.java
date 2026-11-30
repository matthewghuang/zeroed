package com.zeroed.app.services;

public interface ExpenseCategoryProvider {
    boolean isConfigured();

    String classify(String title);
}
