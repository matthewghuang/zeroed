import { useEffect, useState } from 'react';
import api, { type Expense } from '../api';
import ErrorNotif from './ErrorNotif';

interface Member {
    id: number;
    email: string;
}

interface ExpenseViewProps {
    selectedGroup: { id: number; name: string } | null;
    selectedExpense: Expense | null;
    members: Member[] | null;
    membersError?: string;
    onOpenExpenseEdit: (expense: Expense) => void;
    onBackToList: () => void;
}

function ExpenseView({ selectedGroup, selectedExpense, members, membersError, onOpenExpenseEdit, onBackToList }: ExpenseViewProps) {
    const [expense, setExpense] = useState<Expense | null>(null);
    const [errorMessage, setErrorMessage] = useState('');

    useEffect(() => {
        if (!selectedExpense) {
            setExpense(null);
            return;
        }
        let active = true;
        setExpense(null);
        setErrorMessage('');
        api.get<Expense>(`/api/expenses/${selectedExpense.id}`)
            .then((response) => {
                if (active) setExpense(response.data);
            })
            .catch(() => {
                if (active) setErrorMessage('Unable to load expense details. Please try again.');
            });
        return () => { active = false; };
    }, [selectedExpense?.id]);

    return (
        <div className="zeroed-card card border border-secondary text-white mb-3 shadow-lg p-3 p-md-4 overflow-auto">
            <h1 className="h2 text-center text-break mb-3 mb-md-4">{selectedGroup?.name}</h1>

            <div className="d-flex flex-column flex-sm-row gap-2 mb-3">
                <button
                    type="button"
                    className="btn btn-outline-light touch-target-btn flex-sm-fill"
                    onClick={() => expense && onOpenExpenseEdit(expense)}
                    disabled={!expense}
                >
                    Edit Expense
                </button>
                <button
                    type="button"
                    className="btn btn-outline-light touch-target-btn flex-sm-fill"
                    onClick={onBackToList}
                >
                    Back
                </button>
            </div>

            {errorMessage && <ErrorNotif message={errorMessage} />}
            {!expense && selectedExpense && !errorMessage && <p className="text-white-50" role="status">Loading expense…</p>}
            {expense ? (
                <div className="zeroed-subcard text-white p-3 p-md-4">
                    <h3 className="mb-2 text-break">{expense.description}</h3>
                    <p className="fs-4 fw-bold text-success mb-1">{expense.amount} {expense.currency}</p>
                    <p className="fs-5 fw-semibold mb-2">{expense.convertedAmount} {expense.baseCurrency}</p>
                    {expense.currency !== expense.baseCurrency && (
                        <p className="text-white-50 mb-3">Exchange rate: {expense.exchangeRate} ({expense.currency} to {expense.baseCurrency}), effective {expense.rateDate}</p>
                    )}
                    <p className="text-white-50 text-break mb-4">
                        Paid by: <span>{expense.paidBy.email}</span> on {expense.date}
                    </p>
                    <h4 className="h5 border-bottom border-secondary pb-2 mb-3">Split Breakdown ({expense.baseCurrency})</h4>
                    {membersError ? (
                        <ErrorNotif message={membersError} />
                    ) : members === null ? (
                        <p className="text-white-50" role="status">Loading group members…</p>
                    ) : (
                        <ul className="list-unstyled d-flex flex-column gap-2 mb-0">
                            {expense.splits?.map((split) => (
                                <li key={split.userId} className="d-flex flex-column flex-sm-row justify-content-sm-between gap-1 border-bottom border-secondary pb-2">
                                    <span className="text-break">{members.find((member) => member.id === split.userId)?.email ?? 'Unknown Member'}</span>
                                    <strong className="flex-shrink-0">{split.amount} {expense.baseCurrency}</strong>
                                </li>
                            ))}
                        </ul>
                    )}
                </div>
            ) : !selectedExpense ? (
                <div className="text-center p-4 text-white-50">No expense selected</div>
            ) : null}
        </div>
    );
}

export default ExpenseView;
