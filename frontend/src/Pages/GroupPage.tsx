import axios from 'axios';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { useEffect, useRef, useState } from 'react';
import GroupForm from "../components/GroupForm";
import ExpenseForm from "../components/ExpenseForm";
import ExpenseList from '../components/ExpenseList';
import ExpenseView from '../components/ExpenseView';
import AppShell from '../components/AppShell';
import GroupNavigation from '../components/GroupNavigation';
import bgImage from '../assets/zeroedBG.png';
import GroupView from '../components/GroupView';
import ErrorNotif from '../components/ErrorNotif';
import api, { type Expense } from "../api";

// properties for each group in group list view
export interface Group {
    id: number;
    name: string;
    baseCurrency: string;
}

interface Member {
    id: number;
    email: string;
}

interface GroupPageProps {
    groups: Group[] | null;
    onGroupsLoaded: (groups: Group[]) => void;
}

function GroupPage({ groups, onGroupsLoaded }: GroupPageProps) {
    const { groupId } = useParams();
    const [currentView, setCurrentView] = useState<'groupView' | 'createGroup' | 'createExpense' | 'expenseList' | 'expenseView'>('groupView');
    const [selectedExpense, setSelectedExpense] = useState<Expense | null>(null);
    const [members, setMembers] = useState<Member[]>([]);
    const [loading, setLoading] = useState(groupId !== undefined || groups === null);
    const [errorMessage, setErrorMessage] = useState('');
    const location = useLocation();
    const isCreateExpenseModal = location.pathname === `/groups/${groupId}/expenses/new`;
    const [balanceRefreshKey, setBalanceRefreshKey] = useState(0);
    const addExpenseButtonRef = useRef<HTMLButtonElement>(null);
    const dialogRef = useRef<HTMLDivElement>(null);
    const selectedGroup = groups?.find((group) => String(group.id) === groupId) ?? null;
    const isExpenseModalOpen = isCreateExpenseModal && selectedGroup !== null && !loading && !errorMessage;

    const navigate = useNavigate();
    const closeExpenseModal = () => navigate(`/groups/${groupId}`, { replace: true });

    useEffect(() => {
        if (!isExpenseModalOpen) return;
        const previousOverflow = document.body.style.overflow;
        document.body.style.overflow = 'hidden';
        dialogRef.current?.focus();

        const handleKeyDown = (event: KeyboardEvent) => {
            if (event.key === 'Escape') {
                event.preventDefault();
                closeExpenseModal();
                return;
            }
            if (event.key !== 'Tab' || !dialogRef.current) return;
            const focusable = dialogRef.current.querySelectorAll<HTMLElement>(
                'button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])'
            );
            if (!focusable.length) return;
            const first = focusable[0];
            const last = focusable[focusable.length - 1];
            if (event.shiftKey && (document.activeElement === first || document.activeElement === dialogRef.current)) {
                event.preventDefault();
                last.focus();
            } else if (!event.shiftKey && document.activeElement === last) {
                event.preventDefault();
                first.focus();
            }
        };
        document.addEventListener('keydown', handleKeyDown);
        return () => {
            document.body.style.overflow = previousOverflow;
            document.removeEventListener('keydown', handleKeyDown);
            requestAnimationFrame(() => addExpenseButtonRef.current?.focus());
        };
    }, [isExpenseModalOpen, groupId]);

    const fetchGroups = async (signal?: AbortSignal) => {
        setLoading(groupId !== undefined || groups === null);
        setErrorMessage('');
        try {
            const response = await api.get<Group[]>('/api/groups', { signal });
            onGroupsLoaded(response.data);

            if (groupId !== undefined) {
                const group = response.data.find((group) => String(group.id) === groupId);
                if (!group) {
                    setErrorMessage('Group not found or you do not have access to it.');
                } else {
                    const response = await api.get<Member[]>(`/api/groups/${group.id}/members`, { signal });
                    setMembers(response.data);
                }
            }
        } catch (error) {
            if (axios.isCancel(error)) return;
            if (axios.isAxiosError(error) && error.response?.status === 401) {
                navigate('/login', {
                    replace: true,
                    state: { from: isCreateExpenseModal ? location.pathname : groupId === undefined ? '/groups' : `/groups/${encodeURIComponent(groupId)}` },
                });
            } else if (axios.isAxiosError(error) && [403, 404].includes(error.response?.status ?? 0)) {
                setErrorMessage('Group not found or you do not have access to it.');
            } else {
                setErrorMessage('Unable to load groups. Please try again later.');
            }
        } finally {
            if (!signal?.aborted) setLoading(false);
        }
    };

    // Navigation within this group's modal must not reload or unmount the group view.
    useEffect(() => {
        const controller = new AbortController();
        void fetchGroups(controller.signal);
        return () => controller.abort();
    }, [groupId]);

    const fetchMembers = async (id: number) => {
        try {
            const response = await api.get<Member[]>(`/api/groups/${id}/members`);
            setMembers(response.data);
        } catch {
            setMembers([]);
            setErrorMessage('Unable to load group members. Return to Groups and try again.');
        }
    };

    const signOut = async () => {
        try {
            await api.get('/api/auth/csrf');
            await api.post('/api/auth/logout');
            navigate("/login")
        } catch (error: any) {
            console.error('Failed to logout', error);
        }
    }

    return (
        <>
            <AppShell
                backgroundImage={bgImage}
                inertBackground={isCreateExpenseModal}
                sidebar={({ closeDrawer }) => (
                    <GroupNavigation
                        groups={groups}
                        selectedGroupId={selectedGroup?.id ?? null}
                        canCreateGroup={currentView === 'groupView'}
                        onSelectGroupsOverview={() => setCurrentView('groupView')}
                        onSelectGroup={() => {
                            setCurrentView('groupView');
                            setSelectedExpense(null);
                        }}
                        onCreateGroup={() => setCurrentView('createGroup')}
                        onSignOut={signOut}
                        onNavigate={closeDrawer}
                    />
                )}
            >
                {loading ? (
                    <p className="text-white my-auto" role="status">Loading groups…</p>
                ) : errorMessage ? (
                    <div className="zeroed-form-card my-auto">
                        <ErrorNotif message={errorMessage} />
                    </div>
                ) : (
                    <>
                        {currentView === 'groupView' && groupId === undefined && (
                            <section className="zeroed-card card border border-secondary text-white shadow-lg p-3 p-md-4">
                                <div className="d-flex flex-column flex-sm-row align-items-sm-center justify-content-sm-between gap-2 mb-3">
                                    <h1 className="h2 mb-0">Groups</h1>
                                    <button
                                        type="button"
                                        onClick={() => setCurrentView('createGroup')}
                                        className="btn btn-outline-light touch-target-btn"
                                    >
                                        Create Group
                                    </button>
                                </div>
                                {groups?.length === 0 ? (
                                    <p className="text-secondary-light mb-0">No groups yet. Create a group to get started.</p>
                                ) : (
                                    <ul className="list-unstyled d-flex flex-column gap-2 mb-0">
                                        {groups?.map((group) => (
                                            <li key={group.id}>
                                                <Link
                                                    className="zeroed-subcard d-flex align-items-center justify-content-between text-white text-decoration-none px-3 py-2 touch-target-btn"
                                                    to={`/groups/${group.id}`}
                                                >
                                                    <span className="text-break fw-medium">{group.name}</span>
                                                    <span className="badge text-bg-secondary ms-2 flex-shrink-0">{group.baseCurrency}</span>
                                                </Link>
                                            </li>
                                        ))}
                                    </ul>
                                )}
                            </section>
                        )}
                        {currentView === 'groupView' && selectedGroup && (
                            <GroupView
                                selectedGroup={selectedGroup}
                                members={members}
                                onOpenExpenseForm={() => navigate(`/groups/${selectedGroup.id}/expenses/new`, { state: { expenseCreationModal: true } })}
                                onAddExpenseButtonMount={(button) => { addExpenseButtonRef.current = button; }}
                                onOpenExpenseList={() => setCurrentView('expenseList')}
                                onMemberAdded={() => fetchMembers(selectedGroup.id)}
                                balanceRefreshKey={balanceRefreshKey}
                            />
                        )}
                        {currentView === 'createGroup' && (
                            <GroupForm
                                onSwitchToView={() => setCurrentView('groupView')}
                                onGroupCreated={() => {
                                    setCurrentView('groupView');
                                    void fetchGroups();
                                }}
                            />
                        )}
                        {currentView === 'createExpense' && selectedGroup && selectedExpense && (
                            <ExpenseForm
                                groupId={selectedGroup.id}
                                baseCurrency={selectedGroup.baseCurrency}
                                members={members}
                                expense={selectedExpense}
                                onExpenseCreated={(updatedExpense) => {
                                    if (updatedExpense) setSelectedExpense(updatedExpense);
                                    setCurrentView(selectedExpense ? 'expenseView' : 'groupView');
                                }}
                            />
                        )}
                        {currentView === 'expenseList' && selectedGroup && (
                            <ExpenseList
                                groupId={selectedGroup.id}
                                groupName={selectedGroup.name}
                                onSelectExpense={(expense) => {
                                    setSelectedExpense(expense);
                                    setCurrentView('expenseView');
                                }}
                            />
                        )}
                        {currentView === 'expenseView' && selectedGroup && (
                            <ExpenseView
                                selectedGroup={selectedGroup}
                                selectedExpense={selectedExpense}
                                members={members}
                                onOpenExpenseEdit={(expense) => {
                                    setSelectedExpense(expense);
                                    setCurrentView('createExpense');
                                }}
                                onBackToList={() => setCurrentView('expenseList')}
                            />
                        )}
                    </>
                )}
            </AppShell>
            {isExpenseModalOpen && selectedGroup && (
                <div
                    className="expense-modal-backdrop"
                    onMouseDown={(event) => {
                        if (event.target === event.currentTarget) closeExpenseModal();
                    }}
                >
                    <div
                        ref={dialogRef}
                        className="expense-modal-dialog"
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="expense-modal-title"
                        tabIndex={-1}
                    >
                        <div className="expense-modal-header">
                            <h2 id="expense-modal-title" className="h4 mb-0 text-break">Add expense to {selectedGroup.name}</h2>
                            <button type="button" className="btn-close btn-close-white expense-modal-close-btn" aria-label="Close expense form" onClick={closeExpenseModal} />
                        </div>
                        <ExpenseForm
                            groupId={selectedGroup.id}
                            baseCurrency={selectedGroup.baseCurrency}
                            members={members}
                            expense={null}
                            onExpenseCreated={() => {
                                setBalanceRefreshKey((key) => key + 1);
                                closeExpenseModal();
                            }}
                        />
                        <div className="d-grid d-sm-flex justify-content-sm-end mt-3">
                            <button type="button" className="btn btn-outline-light touch-target-btn" onClick={closeExpenseModal}>Cancel</button>
                        </div>
                    </div>
                </div>
            )}
        </>
    );
}

export default GroupPage