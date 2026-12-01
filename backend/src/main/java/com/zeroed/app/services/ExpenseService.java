package com.zeroed.app.services;

import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.Comparator;
import java.util.Currency;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

import org.springframework.http.HttpStatus;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;


import com.zeroed.app.dto.ConversionQuote;
import com.zeroed.app.dto.ConversionQuoteRequest;
import com.zeroed.app.dto.CreateExpenseRequest;
import com.zeroed.app.dto.ExpenseResponse;
import com.zeroed.app.dto.ExpenseSplitRequest;
import com.zeroed.app.dto.UpdateExpenseRequest;
import com.zeroed.app.exceptions.ExpenseRequestException;
import com.zeroed.app.models.Expense;
import com.zeroed.app.models.ExpenseSplit;
import com.zeroed.app.models.ExpenseSplitType;
import com.zeroed.app.models.GroupMembershipId;
import com.zeroed.app.models.User;
import com.zeroed.app.models.UserRole;
import com.zeroed.app.repositories.ExpenseRepository;
import com.zeroed.app.repositories.GroupMembershipRepository;
import com.zeroed.app.repositories.GroupRepository;
import com.zeroed.app.services.ExpenseAllocation.Participant;

@Service
public class ExpenseService {
    private static final Sort NEWEST_FIRST = Sort.by(
          Sort.Order.desc("date"),
          Sort.Order.desc("createdAt"),
          Sort.Order.desc("id"));
    private final ExpenseRepository expenses;
    private final GroupRepository groups;
    private final GroupMembershipRepository memberships;
    private final CurrencyConversionService conversions;

    public ExpenseService(ExpenseRepository expenses, GroupRepository groups,
                          GroupMembershipRepository memberships, CurrencyConversionService conversions) {
        this.expenses = expenses;
        this.groups = groups;
        this.memberships = memberships;
        this.conversions = conversions;
    }

    @Transactional
    public ExpenseResponse createExpense(Long groupId, CreateExpenseRequest request, User creator) {
        // Unlike member listing, expense creation gives admins no membership bypass.
        if (!memberships.existsById(new GroupMembershipId(creator.getId(), groupId))) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Group not found");
        }
        var group = groups.findById(groupId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Group not found"));
        Map<Long, User> members = findMembers(groupId);
        ExpenseSplitRequest split = request.split();
        ExpenseSplitType type = split.type() == null ? ExpenseSplitType.EQUAL : split.type();

        Long payerId = request.paidByUserId() == null ? creator.getId() : request.paidByUserId();
        Map<String, String> errors = new LinkedHashMap<>();
        if (!members.containsKey(payerId)) {
            errors.put("paidByUserId", "must reference a current member of the group");
        }
        validateSplitSelection(split, type, true, members, errors);
        List<Participant> participants = resolveParticipants(split, type, members, null);
        ExpenseAllocation.validate(type, participants, request.amountMinor(),
                request.currency().getDefaultFractionDigits());

        LocalDate date = request.date() == null ? LocalDate.now(ZoneOffset.UTC) : request.date();
        ConversionQuote conversion = conversions.quote(request.amountMinor(), request.currency(),
                Currency.getInstance(group.getBaseCurrency()));
        Expense expense = new Expense(group, request.description(), request.category(), request.amountMinor(), request.currency(),
                members.get(payerId), creator, date, conversion);
        ExpenseAllocation.apply(expense, type, participants);
        return ExpenseResponse.from(expenses.saveAndFlush(expense));
    }

    @Transactional(readOnly = true)
    public ConversionQuote quoteExpense(Long groupId, ConversionQuoteRequest request, User requester) {
        if (!memberships.existsById(new GroupMembershipId(requester.getId(), groupId))) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Group not found");
        }
        var group = groups.findById(groupId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Group not found"));
        return conversions.quote(request.amountMinor(), request.currency(), Currency.getInstance(group.getBaseCurrency()));
    }

    @Transactional
    public ConversionQuote quoteUpdate(Long expenseId, ConversionQuoteRequest request, User requester) {
        Expense expense = findForMutation(expenseId, requester);
        return conversionForUpdate(expense, request.amountMinor(), request.currency());
    }

    private ConversionQuote conversionForUpdate(Expense expense, long amountMinor, Currency currency) {
        Currency target = Currency.getInstance(expense.getGroup().getBaseCurrency());
        if (!currency.getCurrencyCode().equals(expense.getCurrency())) {
            return conversions.quote(amountMinor, currency, target);
        }
        return conversions.convert(amountMinor, currency, target, expense.getExchangeRate(), expense.getRateDate());
    }

    @Transactional(readOnly = true)
    public List<ExpenseResponse> listExpenses(Long groupId, User requester) {
        boolean canView = requester.getRole() == UserRole.ADMIN
                ? groups.existsById(groupId)
                : memberships.existsById(new GroupMembershipId(requester.getId(), groupId));
        if (!canView) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Group not found");
        }
        return expenses.findByGroupId(groupId, NEWEST_FIRST).stream()
              .map(ExpenseResponse::from)
              .toList();
    }

    @Transactional(readOnly = true)
    public ExpenseResponse getExpense(Long expenseId, User requester) {
        Expense expense = expenses.findById(expenseId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Expense not found"));
        if (requester.getRole() != UserRole.ADMIN) requireMembership(expense, requester);
        return ExpenseResponse.from(expense);
    }

    @Transactional
    public ExpenseResponse updateExpense(Long expenseId, UpdateExpenseRequest request, User requester) {
        Expense expense = findForMutation(expenseId, requester);
        ExpenseSplitRequest split = request.split();
        ExpenseSplitType previousType = expense.getSplitType();
        ExpenseSplitType type = split.type() == null ? previousType : split.type();
        Map<Long, User> members = request.paidByUserId() != null || split.participantIds() != null || split.values() != null
                ? findMembers(expense.getGroup().getId()) : Map.of();
        Map<String, String> errors = new LinkedHashMap<>();
        if (request.paidByUserId() != null && !members.containsKey(request.paidByUserId())) {
            errors.put("paidByUserId", "must reference a current member of the group");
        }
        validateSplitSelection(split, type, type != previousType, members, errors);

        Currency currency = request.currency() == null
                ? Currency.getInstance(expense.getCurrency()) : request.currency();
        long amountMinor = request.amountMinor(expense.getAmountMinor(), expense.getCurrencyExponent(), currency);
        User payer = request.paidByUserId() == null ? expense.getPaidBy() : members.get(request.paidByUserId());
        boolean updateConversion = request.amount() != null || request.currency() != null;
        if (updateConversion || type != previousType || split.participantIds() != null || split.values() != null) {
            List<Participant> participants = resolveParticipants(split, type, members, expense);
            ExpenseAllocation.validate(type, participants, amountMinor, currency.getDefaultFractionDigits());
            if (updateConversion) expense.applyConversion(conversionForUpdate(expense, amountMinor, currency));
            ExpenseAllocation.apply(expense, type, participants);
        }
        expense.update(request.description() == null ? expense.getDescription() : request.description(),
                request.category() == null ? expense.getCategory() : request.category(),
                amountMinor, currency, payer, request.date() == null ? expense.getDate() : request.date());

        expenses.flush();
        return ExpenseResponse.from(expense);
    }

    private Map<Long, User> findMembers(Long groupId) {
        Map<Long, User> members = new HashMap<>();
        for (User user : memberships.findMembersByGroupId(groupId)) members.put(user.getId(), user);
        return members;
    }

    private static void validateSplitSelection(ExpenseSplitRequest split, ExpenseSplitType type, boolean newType,
                                               Map<Long, User> members, Map<String, String> errors) {
        if (type == ExpenseSplitType.EQUAL) {
            if (split.values() != null) errors.put("splits", "is only supported for custom splits");
            if (split.participantIds() != null && !split.participantIds().stream().allMatch(members::containsKey)) {
                errors.put("participantIds", "must contain only current group members");
            }
        } else {
            if (split.participantIds() != null) errors.put("participantIds", "is only supported for equal splits");
            if (split.values() == null && newType) {
                errors.put("splits", "is required when selecting a new custom split type");
            } else if (split.values() != null && !split.values().keySet().stream().allMatch(members::containsKey)) {
                errors.put("splits", "must contain only current group members");
            }
        }
        if (!errors.isEmpty()) throw new ExpenseRequestException("validation_failed", errors);
    }

    private static List<Participant> resolveParticipants(ExpenseSplitRequest split, ExpenseSplitType type,
                                                         Map<Long, User> members, Expense existing) {
        if (split.values() != null) {
            return split.values().entrySet().stream()
                    .map(entry -> new Participant(members.get(entry.getKey()), entry.getValue())).toList();
        }
        if (split.participantIds() != null) {
            return split.participantIds().stream().map(id -> new Participant(members.get(id), null)).toList();
        }
        if (existing == null) {
            return members.keySet().stream().sorted().map(id -> new Participant(members.get(id), null)).toList();
        }
        // Omitted participants remain valid historical entries even after leaving the group.
        if (type == ExpenseSplitType.EQUAL) {
            return existing.getSplits().stream().map(ExpenseSplit::getUser).sorted(Comparator.comparing(User::getId))
                    .map(user -> new Participant(user, null)).toList();
        }
        return existing.getSplits().stream()
                .map(row -> new Participant(row.getUser(), row.getValue().stripTrailingZeros())).toList();
    }

    @Transactional
    public void deleteExpense(Long expenseId, User requester) {
        Expense expense = findForMutation(expenseId, requester);
        expenses.delete(expense);
        expenses.flush();
    }

    private Expense findForMutation(Long expenseId, User requester) {
        // PATCH and DELETE serialize on the same parent row before accessing its splits.
        Expense expense = expenses.findByIdForUpdate(expenseId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Expense not found"));
        requireMembership(expense, requester);
        if (!expense.getCreatedBy().getId().equals(requester.getId())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Only the expense creator may modify it");
        }
        return expense;
    }

    private void requireMembership(Expense expense, User requester) {
        if (!memberships.existsById(new GroupMembershipId(requester.getId(), expense.getGroup().getId()))) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Expense not found");
        }
    }
}
