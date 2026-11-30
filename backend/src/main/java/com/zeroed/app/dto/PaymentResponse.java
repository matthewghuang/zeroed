package com.zeroed.app.dto;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.Currency;

import com.zeroed.app.models.Payment;
import com.zeroed.app.models.User;

public record PaymentResponse(Long id, Long groupId, GroupMemberResponse sender, GroupMemberResponse recipient,
                              String amount, String currency, String baseCurrency, String convertedAmount,
                              String exchangeRate, LocalDate rateDate, LocalDate date, String note, Instant createdAt) {
    public static PaymentResponse from(Payment payment) {
        String base = payment.getGroup().getBaseCurrency();
        int baseExponent = Currency.getInstance(base).getDefaultFractionDigits();
        return new PaymentResponse(payment.getId(), payment.getGroup().getId(), profile(payment.getSender()),
                profile(payment.getRecipient()), format(payment.getAmountMinor(), payment.getCurrencyExponent()),
                payment.getCurrency(), base, format(payment.getConvertedAmountMinor(), baseExponent),
                payment.getExchangeRate().stripTrailingZeros().toPlainString(), payment.getRateDate(),
                payment.getDate(), payment.getNote(), payment.getCreatedAt());
    }

    private static GroupMemberResponse profile(User user) {
        return new GroupMemberResponse(user.getId(), user.getEmail());
    }

    private static String format(long amount, int exponent) {
        return BigDecimal.valueOf(amount, exponent).toPlainString();
    }
}
