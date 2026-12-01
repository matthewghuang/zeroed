import { useState, type FormEvent } from 'react';
import api, { type MemberProfile } from "../api";
import ErrorNotif from './ErrorNotif';
import TransactionList from './TransactionList';
import { SuggestedSettlements } from './GroupBalance';
import type { GroupBalanceResult } from './useGroupBalance';
import memberLabel from '../memberLabel';

interface GroupViewProps {
    selectedGroup: { id: number; name: string };
    members: MemberProfile[] | null;
    membersError?: string;
    balance: GroupBalanceResult;
    currentUserId: number | null;
    onPay: (recipientId: number, trigger: HTMLButtonElement) => void;
    onOpenExpenseForm: () => void;
    onAddExpenseButtonMount: (button: HTMLButtonElement | null) => void;
    onMemberAdded: () => void;
    transactionRefreshKey: number;
}

function GroupView({ selectedGroup, members, membersError, balance, currentUserId, onPay, onOpenExpenseForm, onAddExpenseButtonMount, onMemberAdded, transactionRefreshKey }: GroupViewProps) {
    const [username, setUsername] = useState('');
    const [errorMessage, setErrorMessage] = useState('');
    const [successMessage, setSuccessMessage] = useState('');

    const handleForm = async (e: FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        const name = username.trim();
        if (!name) return;

        try {
            setErrorMessage('');
            setSuccessMessage('');
            await api.get('/api/auth/csrf');

            await api.post(`/api/groups/${selectedGroup.id}/members`, { username: name });
            setSuccessMessage("Group Member Added Successfully!");
            setUsername('');
            onMemberAdded();
        } catch {
            setErrorMessage("Could not add this member. Check the username and try again.");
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
                <TransactionList
                    key={selectedGroup.id}
                    groupId={selectedGroup.id}
                    refreshKey={transactionRefreshKey}
                    currentUserId={currentUserId}
                />
                <div className="d-flex flex-column gap-4">
                    <SuggestedSettlements balance={balance} currentUserId={currentUserId} members={members} onPay={onPay} />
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
                                        {memberLabel(member, currentUserId)}
                                    </li>
                                ))}
                            </ul>
                        )}
                        <form onSubmit={handleForm} className="mt-3">
                            <label htmlFor="add-member-username" className="form-label">Member username</label>
                            <div className="d-grid gap-2">
                                <input
                                    id="add-member-username"
                                    type="text"
                                    className="form-control"
                                    required
                                    maxLength={30}
                                    value={username}
                                    onChange={(e) => setUsername(e.target.value)}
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
