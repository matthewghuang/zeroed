package com.zeroed.app.dto;

import java.time.Instant;
import java.time.LocalDate;

public sealed interface GroupTransactionResponse {
    String getType();
    LocalDate date();
    Instant createdAt();
    Long id();

    record ExpenseEntry(ExpenseResponse expense) implements GroupTransactionResponse {
        @Override public String getType() { return "expense"; }
        @Override public LocalDate date() { return expense.date(); }
        @Override public Instant createdAt() { return expense.createdAt(); }
        @Override public Long id() { return expense.id(); }
    }

    record PaymentEntry(PaymentResponse payment) implements GroupTransactionResponse {
        @Override public String getType() { return "payment"; }
        @Override public LocalDate date() { return payment.date(); }
        @Override public Instant createdAt() { return payment.createdAt(); }
        @Override public Long id() { return payment.id(); }
    }
}
