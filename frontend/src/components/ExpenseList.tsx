import { useEffect, useState } from 'react';
import api, { type Expense } from "../api";
import ErrorNotif from './ErrorNotif';

interface ExpenseListProps {
    groupId: number;
    groupName: string;
    onSelectExpense: (expense: Expense) => void;
}

function ExpenseList({ groupId, groupName, onSelectExpense }: ExpenseListProps) {
    const [expenses, setExpenses] = useState<Expense[]>([]);
    const [errorMessage, setErrorMessage] = useState("");

    useEffect(() => {
        const fetchExpenses = async () => {
            if (!groupId) {
                setExpenses([]);
                return;
            }
            try {
                setErrorMessage("");
                const response = await api.get(`/api/groups/${groupId}/expenses`);
                setExpenses(response.data);
            } catch {
                console.error("Failed to load expenses.");
                setErrorMessage("Failed to load expenses.");
                setExpenses([]);
            }
        };

        fetchExpenses();
    }, [groupId]);

    return (
        <div className="zeroed-card card border border-secondary text-white mb-3 shadow-lg p-3 p-md-4 overflow-auto">
            <h1 className="h2 text-center text-break mb-3 mb-md-4">{groupName}</h1>
            <h4 className="border-bottom border-secondary pb-2 mb-3">Expenses</h4>
            {errorMessage && <ErrorNotif message={errorMessage} />}

            {/* Expense List of the group */}
            {expenses.length === 0 ? (
                <div className="text-center text-secondary-light p-4">No expenses recorded yet</div>
            ) : (
                <ul className="list-unstyled d-flex flex-column gap-2 mb-0">
                    {expenses.map((expense) => (
                        <li key={expense.id} className="expense-list-item">
                            <button
                                type="button"
                                className="btn btn-link expense-list-button text-start text-decoration-none w-100 p-3 d-flex flex-column flex-sm-row justify-content-sm-between align-items-sm-center gap-2"
                                onClick={() => onSelectExpense(expense)}
                            >
                                <div className="min-w-0">
                                    <h5 className="mb-1 text-break">{expense.description}</h5>
                                    <small className="text-secondary-light text-break d-block">
                                        Paid by: {expense.paidBy.email} {expense.date ? `on ${expense.date}` : ''}
                                    </small>
                                </div>
                                <div className="text-sm-end flex-shrink-0">
                                    <span className="fs-5 fw-bold d-block">{expense.amount} {expense.currency}</span>
                                    <div className="small text-secondary-light">{expense.convertedAmount} {expense.baseCurrency}</div>
                                    {expense.currency !== expense.baseCurrency && (
                                        <small className="text-secondary-light d-block">Rate {expense.exchangeRate}, effective {expense.rateDate}</small>
                                    )}
                                </div>
                            </button>
                        </li>
                    ))}
                </ul>
            )}
        </div>
    );
}

export default ExpenseList;
