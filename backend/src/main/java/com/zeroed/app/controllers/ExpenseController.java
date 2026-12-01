package com.zeroed.app.controllers;

import java.net.URI;
import java.util.Map;
import java.util.List;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.security.authentication.AnonymousAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import jakarta.validation.Valid;

import com.zeroed.app.dto.ClassifyExpenseRequest;
import com.zeroed.app.dto.ClassifyExpenseResponse;
import com.zeroed.app.dto.ConversionQuote;
import com.zeroed.app.dto.ConversionQuoteRequest;
import com.zeroed.app.dto.CreateExpenseRequest;
import com.zeroed.app.dto.CreatePaymentRequest;
import com.zeroed.app.dto.ExpenseResponse;
import com.zeroed.app.dto.GroupBalanceResponse;
import com.zeroed.app.dto.GroupTransactionResponse;
import com.zeroed.app.dto.PaymentResponse;
import com.zeroed.app.dto.UpdateExpenseRequest;
import com.zeroed.app.exceptions.ExpenseRequestException;
import com.zeroed.app.models.User;
import com.zeroed.app.repositories.UserRepository;
import com.zeroed.app.services.BalanceService;
import com.zeroed.app.services.ExpenseCategoryService;
import com.zeroed.app.services.ExpenseService;
import com.zeroed.app.services.PaymentService;

import tools.jackson.databind.JsonNode;

@RestController
@RequestMapping("/api")
public class ExpenseController {
    private final ExpenseService expenses;
    private final PaymentService payments;
    private final BalanceService balances;
    private final UserRepository users;
    private final ExpenseCategoryService categories;

    public ExpenseController(ExpenseService expenses, PaymentService payments, BalanceService balances,
                             UserRepository users, ExpenseCategoryService categories) {
        this.expenses = expenses;
        this.payments = payments;
        this.balances = balances;
        this.users = users;
        this.categories = categories;
    }

    @PostMapping("/expenses/classify")
    public ResponseEntity<ClassifyExpenseResponse> classifyExpense(@Valid @RequestBody ClassifyExpenseRequest request,
                                                                    Authentication authentication) {
        if (authentication == null || !authentication.isAuthenticated()
                || authentication instanceof AnonymousAuthenticationToken) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        }
        return ResponseEntity.ok(new ClassifyExpenseResponse(categories.classify(request.title(), authentication.getName())));
    }

    @PostMapping("/groups/{groupId}/expenses")
    public ResponseEntity<ExpenseResponse> createExpense(@PathVariable Long groupId, @RequestBody JsonNode body,
                                                         Authentication authentication) {
        var creator = authenticatedUser(authentication);
        if (creator == null) return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();

        ExpenseResponse expense = expenses.createExpense(groupId, CreateExpenseRequest.from(body), creator);
        return ResponseEntity.created(URI.create("/api/expenses/" + expense.id())).body(expense);
    }

    @PostMapping("/groups/{groupId}/expenses/quote")
    public ResponseEntity<ConversionQuote> quoteExpense(@PathVariable Long groupId, @RequestBody JsonNode body,
                                                        Authentication authentication) {
        var requester = authenticatedUser(authentication);
        if (requester == null) return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        return ResponseEntity.ok(expenses.quoteExpense(groupId, ConversionQuoteRequest.from(body), requester));
    }

    @PostMapping("/expenses/{expenseId}/quote")
    public ResponseEntity<ConversionQuote> quoteUpdate(@PathVariable Long expenseId, @RequestBody JsonNode body,
                                                       Authentication authentication) {
        var requester = authenticatedUser(authentication);
        if (requester == null) return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        return ResponseEntity.ok(expenses.quoteUpdate(expenseId, ConversionQuoteRequest.from(body), requester));
    }
    
    @GetMapping("/groups/{groupId}/expenses")
    public ResponseEntity<List<ExpenseResponse>> listExpenses(@PathVariable Long groupId,
                                                              Authentication authentication) {
        var requester = authenticatedUser(authentication);
        if (requester == null) return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();

        return ResponseEntity.ok(expenses.listExpenses(groupId, requester));
    }

    @GetMapping("/groups/{groupId}/balances")
    public ResponseEntity<GroupBalanceResponse> getBalances(@PathVariable Long groupId,
                                                             Authentication authentication) {
        var requester = authenticatedUser(authentication);
        if (requester == null) return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        return ResponseEntity.ok(balances.getBalances(groupId, requester));
    }

    @PostMapping("/groups/{groupId}/payments")
    public ResponseEntity<PaymentResponse> createPayment(@PathVariable Long groupId, @RequestBody JsonNode body,
                                                         Authentication authentication) {
        var sender = authenticatedUser(authentication);
        if (sender == null) return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        PaymentResponse payment = payments.createPayment(groupId, CreatePaymentRequest.from(body), sender);
        return ResponseEntity.created(URI.create("/api/groups/" + groupId + "/payments/" + payment.id())).body(payment);
    }

    @GetMapping("/groups/{groupId}/payments/{paymentId}")
    public ResponseEntity<PaymentResponse> getPayment(@PathVariable Long groupId, @PathVariable Long paymentId,
                                                      Authentication authentication) {
        var requester = authenticatedUser(authentication);
        if (requester == null) return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        return ResponseEntity.ok(payments.getPayment(groupId, paymentId, requester));
    }

    @GetMapping("/groups/{groupId}/transactions")
    public ResponseEntity<List<GroupTransactionResponse>> listTransactions(@PathVariable Long groupId,
                                                                          Authentication authentication) {
        var requester = authenticatedUser(authentication);
        if (requester == null) return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        return ResponseEntity.ok(payments.listTransactions(groupId, requester));
    }

    @GetMapping("/expenses/{expenseId}")
    public ResponseEntity<ExpenseResponse> getExpense(@PathVariable Long expenseId,
                                                       Authentication authentication) {
        var requester = authenticatedUser(authentication);
        if (requester == null) return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        return ResponseEntity.ok(expenses.getExpense(expenseId, requester));
    }

    @PatchMapping("/expenses/{expenseId}")
    public ResponseEntity<ExpenseResponse> updateExpense(@PathVariable Long expenseId, @RequestBody JsonNode body,
                                                          Authentication authentication) {
        var requester = authenticatedUser(authentication);
        if (requester == null) return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        return ResponseEntity.ok(expenses.updateExpense(expenseId, UpdateExpenseRequest.from(body), requester));
    }

    @DeleteMapping("/expenses/{expenseId}")
    public ResponseEntity<Void> deleteExpense(@PathVariable Long expenseId, Authentication authentication) {
        var requester = authenticatedUser(authentication);
        if (requester == null) return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        expenses.deleteExpense(expenseId, requester);
        return ResponseEntity.noContent().build();
    }

    private User authenticatedUser(Authentication authentication) {
        if (authentication == null || !authentication.isAuthenticated()
                || authentication instanceof AnonymousAuthenticationToken) {
            return null;
        }
        return users.findByEmail(authentication.getName()).orElse(null);
    }

    public record RequestError(String error, String message, Map<String, String> fields) {}

    @ExceptionHandler(ExpenseRequestException.class)
    public ResponseEntity<RequestError> invalidRequest(ExpenseRequestException exception) {
        return ResponseEntity.badRequest().body(new RequestError(
                exception.getError(), exception.getMessage(), exception.getFields()));
    }

    @ExceptionHandler(HttpMessageNotReadableException.class)
    public ResponseEntity<RequestError> malformedJson(HttpMessageNotReadableException exception) {
        return ResponseEntity.badRequest().body(new RequestError("validation_failed", "Request body is invalid.",
                Map.of("body", "must be valid JSON")));
    }

    @ExceptionHandler(ResponseStatusException.class)
    public ResponseEntity<RequestError> statusError(ResponseStatusException exception) {
        return ResponseEntity.status(exception.getStatusCode()).body(new RequestError(
                exception.getStatusCode().value() == 503 ? "exchange_rate_unavailable" : "request_failed",
                exception.getReason(), Map.of()));
    }
}
