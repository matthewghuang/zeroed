package com.zeroed.app.services;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;

import com.zeroed.app.exceptions.ExpenseRequestException;
import com.zeroed.app.models.Expense;
import com.zeroed.app.models.ExpenseSplitType;
import com.zeroed.app.models.User;

final class ExpenseAllocation {
    private static final BigDecimal ONE_HUNDRED = BigDecimal.valueOf(100);

    record Participant(User user, BigDecimal value) {}
    private record Remainder(int index, BigDecimal value, long userId) {}

    private ExpenseAllocation() {}

    static void validate(ExpenseSplitType type, List<Participant> participants, long amountMinor, int exponent) {
        BigDecimal sum = BigDecimal.ZERO;
        if (type == ExpenseSplitType.EQUAL) return;
        for (Participant participant : participants) {
            BigDecimal value = participant.value();
            if (type == ExpenseSplitType.EXACT && value.scale() > exponent) {
                throw ExpenseRequestException.invalid("splits", "exact values must use the expense currency's precision");
            }
            sum = sum.add(value);
        }
        switch (type) {
            case PERCENTAGE -> {
                if (sum.compareTo(ONE_HUNDRED) != 0) {
                    throw ExpenseRequestException.invalid("splits", "percentage values must sum to 100");
                }
            }
            case EXACT -> {
                if (sum.compareTo(BigDecimal.valueOf(amountMinor, exponent)) != 0) {
                    throw ExpenseRequestException.invalid("splits", "exact values must sum to the expense amount");
                }
            }
            default -> throw new IllegalStateException("Expected a custom split type");
        }
    }

    static void apply(Expense expense, ExpenseSplitType type, List<Participant> participants) {
        long total = expense.getConvertedAmountMinor();
        int count = participants.size();
        List<Expense.Share> shares = new ArrayList<>(count);
        if (type == ExpenseSplitType.EQUAL || total == 0) {
            // Equal participants are ordered by user ID.
            long share = total / count;
            long remainder = total % count;
            for (int index = 0; index < count; index++) {
                Participant participant = participants.get(index);
                shares.add(new Expense.Share(participant.user(), share + (index < remainder ? 1 : 0), participant.value()));
            }
        } else {
            BigDecimal multiplier = switch (type) {
                case PERCENTAGE -> BigDecimal.valueOf(total, 2);
                case EXACT -> expense.getExchangeRate().movePointRight(expense.getBaseCurrencyExponent());
                default -> throw new IllegalStateException("Expected a custom split type");
            };
            long[] amounts = new long[count];
            List<Remainder> remainders = new ArrayList<>(count);
            long remaining = total;
            for (int index = 0; index < count; index++) {
                Participant participant = participants.get(index);
                BigDecimal weighted = participant.value().multiply(multiplier);
                BigDecimal floor = weighted.setScale(0, RoundingMode.DOWN);
                BigDecimal remainder = weighted.subtract(floor);
                amounts[index] = floor.longValueExact();
                remaining -= amounts[index];
                remainders.add(new Remainder(index, remainder, participant.user().getId()));
            }
            if (remaining > 0) {
                remainders.sort(Comparator.comparing(Remainder::value).reversed().thenComparingLong(Remainder::userId));
                for (int index = 0; index < remaining; index++) amounts[remainders.get(index).index()]++;
            }
            for (int index = 0; index < count; index++) {
                Participant participant = participants.get(index);
                shares.add(new Expense.Share(participant.user(), amounts[index], participant.value()));
            }
        }
        expense.replaceSplits(type, shares);
    }
}
