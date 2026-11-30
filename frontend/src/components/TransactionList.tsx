import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api, { type Expense, type GroupTransaction, type Payment } from "../api";
import ErrorNotif from './ErrorNotif';
import memberLabel from '../memberLabel';

interface TransactionListProps {
    groupId: number;
    refreshKey: number;
    currentUserEmail: string | null;
}

function TransactionAmount({ transaction }: { transaction: Expense | Payment }) {
    const { amount, currency, baseCurrency, convertedAmount, exchangeRate, rateDate } = transaction;
    return (
        <span className="text-sm-end flex-shrink-0">
            <span className="fs-5 fw-bold d-block">{amount} {currency}</span>
            {currency !== baseCurrency && (
                <>
                    <small className="text-white-50 d-block">{convertedAmount} {baseCurrency}</small>
                    <small className="text-white-50 d-block">Rate {exchangeRate}, effective <time dateTime={rateDate} className="text-nowrap">{rateDate}</time></small>
                </>
            )}
        </span>
    );
}

function TransactionDate({ date }: { date: string }) {
    return <time dateTime={date} className="text-nowrap">{date}</time>;
}

function PaymentRow({ payment, currentUserEmail }: { payment: Payment; currentUserEmail: string | null }) {
    return (
        <li className="transaction-list-item p-3 d-flex flex-column flex-sm-row justify-content-sm-between align-items-sm-center gap-2">
            <span className="text-break">
                <span className="badge border border-secondary mb-1">Payment</span>
                <span className="d-block">{memberLabel(payment.sender.email, currentUserEmail)} paid {memberLabel(payment.recipient.email, currentUserEmail)}</span>
                <small className="text-white-50 d-block"><TransactionDate date={payment.date} /></small>
                {payment.note && <small className="text-white-50 d-block">{payment.note}</small>}
            </span>
            <TransactionAmount transaction={payment} />
        </li>
    );
}

function TransactionList({ groupId, refreshKey, currentUserEmail }: TransactionListProps) {
    const [transactions, setTransactions] = useState<GroupTransaction[] | 'error' | null>(null);

    useEffect(() => {
        const controller = new AbortController();
        api.get<GroupTransaction[]>(`/api/groups/${groupId}/transactions`, { signal: controller.signal })
            .then(({ data }) => {
                if (!controller.signal.aborted) setTransactions(data);
            }, () => {
                if (!controller.signal.aborted) setTransactions('error');
            });
        return () => controller.abort();
    }, [groupId, refreshKey]);

    return (
        <section aria-labelledby="group-transactions-heading" className="zeroed-card card border border-secondary text-white shadow-lg p-3 p-md-4">
            <h2 id="group-transactions-heading" className="h5 border-bottom border-secondary pb-2 mb-3">Transactions</h2>
            {transactions === null ? (
                <p className="text-white-50" role="status">Loading transactions…</p>
            ) : transactions === 'error' ? (
                <ErrorNotif message="Failed to load transactions." />
            ) : transactions.length === 0 ? (
                <p className="text-white-50 mb-0">No transactions recorded yet.</p>
            ) : (
                <ol role="list" aria-labelledby="group-transactions-heading" className="list-unstyled d-flex flex-column gap-2 mb-0">
                    {transactions.map((entry) => {
                        if (entry.type === 'payment') {
                            return <PaymentRow key={`payment-${entry.payment.id}`} payment={entry.payment} currentUserEmail={currentUserEmail} />;
                        }
                        const expense = entry.expense;
                        return (
                            <li key={`expense-${expense.id}`} className="transaction-list-item">
                                <Link
                                    to={`/groups/${groupId}/expenses/${expense.id}`}
                                    state={{ fromGroup: true }}
                                    className="btn expense-list-button text-start w-100 p-3 d-flex flex-column flex-sm-row justify-content-sm-between align-items-sm-center gap-2"
                                >
                                    <span className="text-break">
                                        <span className="fw-semibold d-block mb-1">{expense.description}</span>
                                        <small className="text-white-50 d-block">
                                            Paid by: {memberLabel(expense.paidBy.email, currentUserEmail)}
                                            {expense.date && <> on <TransactionDate date={expense.date} /></>}
                                        </small>
                                    </span>
                                    <TransactionAmount transaction={expense} />
                                </Link>
                            </li>
                        );
                    })}
                </ol>
            )}
        </section>
    );
}

export default TransactionList;
