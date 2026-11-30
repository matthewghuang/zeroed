import { useState, type FormEvent } from 'react';
import api from "../api";
import GroupBalance from './GroupBalance';
import ErrorNotif from './ErrorNotif';

interface Member {
    id: number;
    email: string;
}
interface GroupViewProps {
    selectedGroup: { id: number; name: string; baseCurrency: string } | null;
    members: Member[];
    onOpenExpenseForm: () => void;
    onAddExpenseButtonMount: (button: HTMLButtonElement | null) => void;
    onOpenExpenseList: () => void;
    onMemberAdded: () => void; // to fetch members again
    balanceRefreshKey: number;
}

function GroupView({ selectedGroup, members, onOpenExpenseForm, onAddExpenseButtonMount, onOpenExpenseList, onMemberAdded, balanceRefreshKey }: GroupViewProps) {
    const [email, setEmail] = useState('');
    const [errorMessage, setErrorMessage] = useState('');
    const [successMessage, setSuccessMessage] = useState('');

    const handleForm = async (e: FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        if (!selectedGroup) return;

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
        <div className="zeroed-card card border border-secondary text-white mb-3 shadow-lg p-3 p-md-4 overflow-auto">
            <h1 className="h2 text-center text-break mb-3 mb-md-4">{selectedGroup?.name}</h1>

            <div className="d-flex flex-column flex-sm-row gap-2 mb-4">
                <button
                    ref={onAddExpenseButtonMount}
                    type="button"
                    className="btn btn-outline-light touch-target-btn flex-sm-fill"
                    onClick={onOpenExpenseForm}
                >
                    Add Expense
                </button>
                <button
                    type="button"
                    className="btn btn-outline-light touch-target-btn flex-sm-fill"
                    onClick={onOpenExpenseList}
                >
                    View Expenses
                </button>
            </div>

            {/* Add members */}
            <form onSubmit={handleForm} className="mb-4">
                <label htmlFor="add-member-email" className="form-label">Member email</label>
                <div className="d-flex flex-column flex-sm-row gap-2">
                    <input
                        id="add-member-email"
                        type="email"
                        className="form-control flex-grow-1"
                        placeholder="email@example.com"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                    />
                    <button type="submit" className="btn btn-outline-light touch-target-btn flex-shrink-0">Add Member</button>
                </div>
                {successMessage && <div className="mt-3"><ErrorNotif message={successMessage} type="success" /></div>}
                {errorMessage && <div className="mt-3"><ErrorNotif message={errorMessage} /></div>}
            </form>

            {/* Member List */}
            <h4 className="border-bottom border-secondary pb-2">Members</h4>
            <ul className="list-group list-group-flush bg-transparent">
                {members.map((member) => (
                    <li key={member.id} className="list-group-item bg-transparent text-white border-secondary px-0 text-break">
                        {member.email}
                    </li>
                ))}
            </ul>
            {selectedGroup && <GroupBalance groupId={selectedGroup.id} baseCurrency={selectedGroup.baseCurrency} refreshKey={balanceRefreshKey} />}
        </div>
    );
}

export default GroupView;
