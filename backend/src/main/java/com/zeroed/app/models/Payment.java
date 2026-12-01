package com.zeroed.app.models;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.Currency;

import org.hibernate.annotations.Check;
import org.hibernate.annotations.OnDelete;
import org.hibernate.annotations.OnDeleteAction;

import com.zeroed.app.dto.ConversionQuote;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Index;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.PrePersist;
import jakarta.persistence.Table;

@Entity
@Table(name = "payments", indexes = @Index(name = "payments_group_idx", columnList = "group_id"))
@Check(constraints = "sender_user_id <> recipient_user_id and amount_minor > 0 and currency_exponent between 0 and 4 and converted_amount_minor > 0 and exchange_rate > 0")
public class Payment {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "group_id", nullable = false)
    @OnDelete(action = OnDeleteAction.CASCADE)
    private Group group;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "sender_user_id", nullable = false)
    private User sender;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "recipient_user_id", nullable = false)
    private User recipient;

    @Column(name = "amount_minor", nullable = false)
    private long amountMinor;

    @Column(nullable = false, length = 3)
    private String currency;

    @Column(name = "currency_exponent", nullable = false)
    private int currencyExponent;

    @Column(name = "converted_amount_minor", nullable = false)
    private long convertedAmountMinor;

    @Column(name = "exchange_rate", nullable = false, precision = 38, scale = 18)
    private BigDecimal exchangeRate;

    @Column(name = "rate_date", nullable = false)
    private LocalDate rateDate;

    @Column(name = "payment_date", nullable = false)
    private LocalDate date;

    @Column(length = 200)
    private String note;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    protected Payment() {}

    public Payment(Group group, User sender, User recipient, long amountMinor, Currency currency,
                   LocalDate date, String note, ConversionQuote conversion) {
        this.group = group;
        this.sender = sender;
        this.recipient = recipient;
        this.amountMinor = amountMinor;
        this.currency = currency.getCurrencyCode();
        this.currencyExponent = currency.getDefaultFractionDigits();
        this.convertedAmountMinor = conversion.convertedAmountMinor();
        this.exchangeRate = new BigDecimal(conversion.exchangeRate());
        this.rateDate = conversion.rateDate();
        this.date = date;
        this.note = note;
    }

    @PrePersist
    protected void onCreate() {
        createdAt = Instant.now().truncatedTo(ChronoUnit.MICROS);
    }

    public Long getId() { return id; }
    public Group getGroup() { return group; }
    public User getSender() { return sender; }
    public User getRecipient() { return recipient; }
    public long getAmountMinor() { return amountMinor; }
    public String getCurrency() { return currency; }
    public int getCurrencyExponent() { return currencyExponent; }
    public long getConvertedAmountMinor() { return convertedAmountMinor; }
    public BigDecimal getExchangeRate() { return exchangeRate; }
    public LocalDate getRateDate() { return rateDate; }
    public LocalDate getDate() { return date; }
    public String getNote() { return note; }
    public Instant getCreatedAt() { return createdAt; }
}
