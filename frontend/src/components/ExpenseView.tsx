import { useEffect, useState } from 'react';
import api, { type Expense } from '../api';
import ErrorNotif from './ErrorNotif';
import ExpenseForm from './ExpenseForm';
import memberLabel from '../memberLabel';

interface Member {
    id: number;
    email: string;
}

interface ExpenseViewProps {
    selectedGroup: { id: number; name: string; baseCurrency: string };
    expenseId: string;
    members: Member[] | null;
    membersError?: string;
    currentUserEmail: string | null;
    onBackToList: () => void;
}

function ExpenseView({ selectedGroup, expenseId, members, membersError, currentUserEmail, onBackToList }: ExpenseViewProps) {
    const { id: groupId, name, baseCurrency } = selectedGroup;
    const [expense, setExpense] = useState<Expense | null>(null);
    const [errorMessage, setErrorMessage] = useState('');
    const [isEditing, setIsEditing] = useState(false);

    useEffect(() => {
        const controller = new AbortController();
        api.get<Expense>(`/api/expenses/${encodeURIComponent(expenseId)}`, { signal: controller.signal })
            .then(({ data }) => {
                if (controller.signal.aborted) return;
                if (data.groupId === groupId) {
                    setExpense(data);
                } else {
                    setErrorMessage('Expense not found in this group.');
                }
            }, () => {
                if (!controller.signal.aborted) setErrorMessage('Unable to load expense details. Please try again.');
            });
        return () => controller.abort();
    }, [expenseId, groupId]);

    const canEdit = expense !== null && expense.createdBy.email === currentUserEmail;

    if (isEditing && canEdit) {
        return (
            <ExpenseForm
                groupId={groupId}
                baseCurrency={baseCurrency}
                members={members}
                membersError={membersError}
                currentUserEmail={currentUserEmail}
                expense={expense}
                onExpenseCreated={(updatedExpense) => {
                    if (updatedExpense) setExpense(updatedExpense);
                    setIsEditing(false);
                }}
                onExpenseDeleted={onBackToList}
            />
        );
    }

    return (
        <div className="zeroed-card card border border-secondary text-white mb-3 shadow-lg p-3 p-md-4 overflow-auto">
            <h1 className="h2 text-center text-break mb-3 mb-md-4">{name}</h1>

            <div className="d-flex flex-column flex-sm-row gap-2 mb-3">
                {canEdit && (
                    <button
                        type="button"
                        className="btn btn-outline-light touch-target-btn flex-sm-fill"
                        onClick={() => setIsEditing(true)}
                    >
                        Edit Expense
                    </button>
                )}
                <button
                    type="button"
                    className="btn btn-outline-light touch-target-btn flex-sm-fill"
                    onClick={onBackToList}
                >
                    Back
                </button>
            </div>

            {errorMessage && <ErrorNotif message={errorMessage} />}
            {!expense && !errorMessage && <p className="text-white-50" role="status">Loading expense…</p>}
            {expense ? (
                <div className="zeroed-subcard text-white p-3 p-md-4">
                    <h3 className="mb-2 text-break">{expense.description}</h3>
                    <p className="text-white-50 mb-2">Category: {expense.category}</p>
                    <p className="fs-4 fw-bold text-success mb-1">{expense.amount} {expense.currency}</p>
                    <p className="fs-5 fw-semibold mb-2">{expense.convertedAmount} {expense.baseCurrency}</p>
                    {expense.currency !== expense.baseCurrency && (
                        <p className="text-white-50 mb-3">Exchange rate: {expense.exchangeRate} ({expense.currency} to {expense.baseCurrency}), effective {expense.rateDate}</p>
                    )}
                    <p className="text-white-50 text-break mb-4">
                        Paid by: {memberLabel(expense.paidBy.email, currentUserEmail)} on {expense.date}
                    </p>
                    <h4 className="h5 border-bottom border-secondary pb-2 mb-3">Split Breakdown ({expense.baseCurrency})</h4>
                    {membersError ? (
                        <ErrorNotif message={membersError} />
                    ) : members === null ? (
                        <p className="text-white-50" role="status">Loading group members…</p>
                    ) : (
                        <ul aria-label="Split breakdown" role="list" className="list-unstyled d-flex flex-column gap-2 mb-0">
                            {expense.splits?.map((split) => {
                                const member = members.find((member) => member.id === split.userId);
                                return (
                                    <li key={split.userId} className="d-flex flex-column flex-sm-row justify-content-sm-between gap-1 border-bottom border-secondary pb-2">
                                        <span className="text-break">{member ? memberLabel(member.email, currentUserEmail) : 'Unknown Member'}</span>
                                        <span className="d-flex align-items-baseline gap-2 flex-shrink-0">
                                            {expense.splitType === 'percentage' && <span className="text-white-50">{split.value}%</span>}
                                            <strong>{split.amount} {expense.baseCurrency}</strong>
                                        </span>
                                    </li>
                                );
                            })}
                        </ul>
                    )}
                </div>
            ) : null}
        </div>
    );
}

export default ExpenseView;
