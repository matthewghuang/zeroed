package com.zeroed.app.models;

import java.math.BigDecimal;

import org.hibernate.annotations.Check;
import org.hibernate.annotations.OnDelete;
import org.hibernate.annotations.OnDeleteAction;

import jakarta.persistence.Column;
import jakarta.persistence.EmbeddedId;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.MapsId;
import jakarta.persistence.Table;

@Entity
@Table(name = "expense_splits")
@Check(constraints = "amount_minor >= 0")
public class ExpenseSplit {
    @EmbeddedId
    private ExpenseSplitId id;

    @MapsId("expenseId")
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "expense_id", nullable = false)
    @OnDelete(action = OnDeleteAction.CASCADE)
    private Expense expense;

    @MapsId("userId")
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id", nullable = false)
    @OnDelete(action = OnDeleteAction.RESTRICT)
    private User user;

    @Column(name = "amount_minor", nullable = false)
    private long amountMinor;

    @Column(name = "split_value", precision = 13, scale = 4)
    private BigDecimal value;

    protected ExpenseSplit() {}

    ExpenseSplit(Expense expense, Expense.Share share) {
        this.expense = expense;
        this.user = share.user();
        this.id = new ExpenseSplitId(expense.getId(), user.getId());
        update(share);
    }

    public User getUser() { return user; }
    public long getAmountMinor() { return amountMinor; }
    public BigDecimal getValue() { return value; }

    void update(Expense.Share share) {
        amountMinor = share.amountMinor();
        value = share.value();
    }
}
