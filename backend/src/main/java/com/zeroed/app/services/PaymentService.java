package com.zeroed.app.services;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.Currency;
import java.util.List;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import com.zeroed.app.dto.CreatePaymentRequest;
import com.zeroed.app.dto.GroupTransactionResponse;
import com.zeroed.app.dto.PaymentResponse;
import com.zeroed.app.exceptions.ExpenseRequestException;
import com.zeroed.app.models.GroupMembershipId;
import com.zeroed.app.models.Payment;
import com.zeroed.app.models.User;
import com.zeroed.app.models.UserRole;
import com.zeroed.app.repositories.GroupMembershipRepository;
import com.zeroed.app.repositories.GroupRepository;
import com.zeroed.app.repositories.PaymentRepository;

@Service
public class PaymentService {
    private static final Comparator<GroupTransactionResponse> NEWEST_FIRST = Comparator
            .comparing(GroupTransactionResponse::date)
            .thenComparing(GroupTransactionResponse::createdAt)
            .thenComparing(GroupTransactionResponse::id).reversed()
            .thenComparing(GroupTransactionResponse::getType);

    private final PaymentRepository payments;
    private final GroupMembershipRepository memberships;
    private final GroupRepository groups;
    private final CurrencyConversionService conversions;
    private final ExpenseService expenses;

    public PaymentService(PaymentRepository payments, GroupMembershipRepository memberships, GroupRepository groups,
                          CurrencyConversionService conversions, ExpenseService expenses) {
        this.payments = payments;
        this.memberships = memberships;
        this.groups = groups;
        this.conversions = conversions;
        this.expenses = expenses;
    }

    @Transactional
    public PaymentResponse createPayment(Long groupId, CreatePaymentRequest request, User sender) {
        requireMembership(groupId, sender);
        var group = groups.findById(groupId).orElseThrow(PaymentService::groupNotFound);
        if (sender.getId().equals(request.recipientUserId())) {
            throw ExpenseRequestException.invalid("recipientUserId", "must reference another member of the group");
        }
        User recipient = memberships.findMember(new GroupMembershipId(request.recipientUserId(), groupId))
                .orElseThrow(() -> ExpenseRequestException.invalid(
                        "recipientUserId", "must reference a current member of the group"));
        var conversion = conversions.quote(request.amountMinor(), request.currency(), Currency.getInstance(group.getBaseCurrency()));
        if (conversion.convertedAmountMinor() == 0) {
            throw ExpenseRequestException.invalid("amount", "must convert to at least one base-currency minor unit");
        }
        var payment = new Payment(group, sender, recipient, request.amountMinor(), request.currency(), request.date(),
                request.note(), conversion);
        return PaymentResponse.from(payments.save(payment));
    }

    @Transactional(readOnly = true)
    public PaymentResponse getPayment(Long groupId, Long paymentId, User requester) {
        if (requester.getRole() != UserRole.ADMIN) requireMembership(groupId, requester);
        return payments.findByIdAndGroupId(paymentId, groupId).map(PaymentResponse::from)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Payment not found"));
    }

    @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
    public List<GroupTransactionResponse> listTransactions(Long groupId, User requester) {
        var groupExpenses = expenses.listExpenses(groupId, requester);
        var groupPayments = payments.findByGroupId(groupId);
        List<GroupTransactionResponse> entries = new ArrayList<>(groupExpenses.size() + groupPayments.size());
        for (var expense : groupExpenses) entries.add(new GroupTransactionResponse.ExpenseEntry(expense));
        for (var payment : groupPayments) entries.add(new GroupTransactionResponse.PaymentEntry(PaymentResponse.from(payment)));
        entries.sort(NEWEST_FIRST);
        return entries;
    }

    private void requireMembership(Long groupId, User requester) {
        if (!memberships.existsById(new GroupMembershipId(requester.getId(), groupId))) {
            throw groupNotFound();
        }
    }

    private static ResponseStatusException groupNotFound() {
        return new ResponseStatusException(HttpStatus.NOT_FOUND, "Group not found");
    }
}
