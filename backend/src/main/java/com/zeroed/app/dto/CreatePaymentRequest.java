package com.zeroed.app.dto;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.Currency;
import java.util.Map;
import java.util.Set;
import java.util.regex.Pattern;

import com.zeroed.app.exceptions.ExpenseRequestException;

import tools.jackson.databind.JsonNode;

public record CreatePaymentRequest(Long recipientUserId, long amountMinor, Currency currency, LocalDate date,
                                   String note) {
    private static final Set<String> FIELDS = Set.of("recipientUserId", "amount", "currency", "date", "note");
    private static final Pattern AMOUNT = Pattern.compile("[0-9]{1,19}(?:\\.[0-9]{1,4})?");

    public static CreatePaymentRequest from(JsonNode body) {
        if (body == null || !body.isObject()) {
            throw ExpenseRequestException.invalid("body", "must be a JSON object");
        }
        Map<String, String> errors = ExpenseRequestValidation.supportedFields(body, FIELDS);
        Long recipient = ExpenseRequestValidation.userId(body.get("recipientUserId"));
        if (recipient == null || recipient <= 0) errors.put("recipientUserId", "must be a positive integer user ID");
        Currency currency = ExpenseRequestValidation.currency(body.get("currency"), errors);
        String amount = ExpenseRequestValidation.amount(body.get("amount"), errors);
        long minor = amountMinor(amount, currency, errors);
        LocalDate date = ExpenseRequestValidation.date(body.get("date"), errors);
        String note = note(body.get("note"), errors);
        ExpenseRequestValidation.throwIfInvalid(errors);
        return new CreatePaymentRequest(recipient, minor, currency, date, note);
    }

    private static long amountMinor(String amount, Currency currency, Map<String, String> errors) {
        if (amount == null || currency == null) return 0;
        if (!AMOUNT.matcher(amount).matches()) {
            errors.put("amount", "must be a positive decimal string in the supported minor-unit range");
            return 0;
        }
        BigDecimal value = new BigDecimal(amount);
        int exponent = currency.getDefaultFractionDigits();
        if (value.scale() > exponent) {
            errors.put("amount", "must have at most " + exponent + " fractional digits");
        } else if (value.signum() == 0) {
            errors.put("amount", "must be greater than zero");
        } else {
            try {
                return value.movePointRight(exponent).longValueExact();
            } catch (ArithmeticException exception) {
                errors.put("amount", "is outside the supported minor-unit range");
            }
        }
        return 0;
    }

    private static String note(JsonNode node, Map<String, String> errors) {
        if (node == null || node.isNull()) return null;
        if (!node.isString()) {
            errors.put("note", "must be a string");
            return null;
        }
        String note = node.asString().strip();
        if (note.length() > 200 || note.indexOf('\0') >= 0) {
            errors.put("note", "must contain at most 200 characters after trimming and no NUL characters");
        }
        return note.isEmpty() ? null : note;
    }
}
