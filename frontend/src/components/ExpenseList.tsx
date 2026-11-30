import { useEffect, useState } from 'react';
import api, { type Expense } from "../api";
import ErrorNotif from './ErrorNotif';

interface ExpenseListProps {
    groupId: number;
    refreshKey: number;
    onSelectExpense: (expense: Expense) => void;
}

function ExpenseList({ groupId, refreshKey, onSelectExpense }: ExpenseListProps) {
    const [expenses, setExpenses] = useState<Expense[] | 'error' | null>(null);

    useEffect(() => {
        const controller = new AbortController();
        // The endpoint returns expenses newest first, including ties on the expense date.
        api.get<Expense[]>(`/api/groups/${groupId}/expenses`, { signal: controller.signal })
            .then(({ data }) => {
                if (!controller.signal.aborted) setExpenses(data);
            }, () => {
                if (!controller.signal.aborted) setExpenses('error');
            });
        return () => controller.abort();
    }, [groupId, refreshKey]);

    return (
        <section aria-labelledby="group-expenses-heading" className="zeroed-card card border border-secondary text-white shadow-lg p-3 p-md-4">
            <h2 id="group-expenses-heading" className="h5 border-bottom border-secondary pb-2 mb-3">Expenses</h2>
            {expenses === null ? (
                <p className="text-white-50" role="status">Loading expenses…</p>
            ) : expenses === 'error' ? (
                <ErrorNotif message="Failed to load expenses." />
            ) : expenses.length === 0 ? (
                <p className="text-white-50 mb-0">No expenses recorded yet.</p>
            ) : (
                <ol role="list" aria-labelledby="group-expenses-heading" className="list-unstyled d-flex flex-column gap-2 mb-0">
                    {expenses.map((expense) => (
                        <li key={expense.id} className="expense-list-item">
                            <button
                                type="button"
                                className="btn expense-list-button text-start w-100 p-3 d-flex flex-column flex-sm-row justify-content-sm-between align-items-sm-center gap-2"
                                onClick={() => onSelectExpense(expense)}
                            >
                                <span className="text-break">
                                    <span className="fw-semibold d-block mb-1">{expense.description}</span>
                                    <small className="text-white-50 d-block">
                                        Paid by: {expense.paidBy.email}
                                        {expense.date && <> on <time dateTime={expense.date} className="text-nowrap">{expense.date}</time></>}
                                    </small>
                                </span>
                                <span className="text-sm-end flex-shrink-0">
                                    <span className="fs-5 fw-bold d-block">{expense.amount} {expense.currency}</span>
                                    {expense.currency !== expense.baseCurrency && (
                                        <>
                                            <small className="text-white-50 d-block">{expense.convertedAmount} {expense.baseCurrency}</small>
                                            <small className="text-white-50 d-block">Rate {expense.exchangeRate}, effective <time dateTime={expense.rateDate} className="text-nowrap">{expense.rateDate}</time></small>
                                        </>
                                    )}
                                </span>
                            </button>
                        </li>
                    ))}
                </ol>
            )}
        </section>
    );
}

export default ExpenseList;
