import { useState, type FormEvent } from 'react';
import api, { type Expense } from "../api";
import ErrorNotif from './ErrorNotif';
import ExpenseList from './ExpenseList';
import { SuggestedSettlements } from './GroupBalance';

interface Member {
    id: number;
    email: string;
}
interface GroupViewProps {
    selectedGroup: { id: number; name: string };
    members: Member[] | null;
    membersError?: string;
    onOpenExpenseForm: () => void;
    onAddExpenseButtonMount: (button: HTMLButtonElement | null) => void;
    onSelectExpense: (expense: Expense) => void;
    onMemberAdded: () => void;
    expenseRefreshKey: number;
}

function GroupView({ selectedGroup, members, membersError, onOpenExpenseForm, onAddExpenseButtonMount, onSelectExpense, onMemberAdded, expenseRefreshKey }: GroupViewProps) {
    const [email, setEmail] = useState('');
    const [errorMessage, setErrorMessage] = useState('');
    const [successMessage, setSuccessMessage] = useState('');

    const handleForm = async (e: FormEvent<HTMLFormElement>) => {
        e.preventDefault();

        try {
            setErrorMessage('');
            await api.get('/api/auth/csrf');

            const response = await api.post(`/api/groups/${selectedGroup.id}/members`, { email: email });
            console.log('Group Member Added successfully', response.data);
            setSuccessMessage("Group Member Added Successfully!");
            setEmail('');
            onMemberAdded();
        } catch (error: unknown) {
            console.error('Group Member Addition failed', error);
            const msg = "Email not authorized as a member.";
            setErrorMessage(msg);
        }
    };

    return (
        <section aria-labelledby="group-detail-heading" className="group-detail text-white">
            <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-4">
                <h1 id="group-detail-heading" className="h2 text-break mb-0">{selectedGroup.name}</h1>
                <button
                    ref={onAddExpenseButtonMount}
                    type="button"
                    className="btn btn-outline-light touch-target-btn"
                    onClick={onOpenExpenseForm}
                >
                    Add Expense
                </button>
            </div>

            <div className="group-detail-grid d-grid align-items-start gap-4">
                <ExpenseList
                    key={selectedGroup.id}
                    groupId={selectedGroup.id}
                    refreshKey={expenseRefreshKey}
                    onSelectExpense={onSelectExpense}
                />
                <div className="d-flex flex-column gap-4">
                    <SuggestedSettlements groupId={selectedGroup.id} refreshKey={expenseRefreshKey} />
                    <aside aria-labelledby="group-members-heading">
                        <h2 id="group-members-heading" className="h5 border-bottom border-secondary pb-2 mb-3">Members</h2>
                        {membersError ? (
                            <ErrorNotif message={membersError} />
                        ) : members === null ? (
                            <p className="text-white-50" role="status">Loading group members…</p>
                        ) : (
                            <ul className="list-group list-group-flush bg-transparent">
                                {members.map((member) => (
                                    <li key={member.id} className="list-group-item bg-transparent text-white border-secondary px-0 text-break">
                                        {member.email}
                                    </li>
                                ))}
                            </ul>
                        )}
                        <form onSubmit={handleForm} className="mt-3">
                            <label htmlFor="add-member-email" className="form-label">Member email</label>
                            <div className="d-grid gap-2">
                                <input
                                    id="add-member-email"
                                    type="email"
                                    className="form-control"
                                    placeholder="email@example.com"
                                    value={email}
                                    onChange={(e) => setEmail(e.target.value)}
                                />
                                <button type="submit" className="btn btn-outline-light touch-target-btn">Add Member</button>
                            </div>
                            {successMessage && <div className="mt-3"><ErrorNotif message={successMessage} type="success" /></div>}
                            {errorMessage && <div className="mt-3"><ErrorNotif message={errorMessage} /></div>}
                        </form>
                    </aside>
                </div>
            </div>
        </section>
    );
}

export default GroupView;
