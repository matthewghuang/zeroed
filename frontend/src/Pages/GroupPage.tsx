import axios from 'axios';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { useEffect, useRef, useState } from 'react';
import GroupForm from "../components/GroupForm";
import ExpenseForm from "../components/ExpenseForm";
import ExpenseList from '../components/ExpenseList';
import ExpenseView from '../components/ExpenseView';
import AppShell from '../components/AppShell';
import GroupNavigation from '../components/GroupNavigation';
import MobileBottomNav from '../components/MobileBottomNav';
import AddExpenseModal from '../components/AddExpenseModal';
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
    const [isQuickExpenseModalOpen, setIsQuickExpenseModalOpen] = useState(false);
    const location = useLocation();
    const isRouteExpenseModal = location.pathname === `/groups/${groupId}/expenses/new`;
    const [balanceRefreshKey, setBalanceRefreshKey] = useState(0);
    const addExpenseButtonRef = useRef<HTMLButtonElement>(null);
    const mobileAddExpenseButtonRef = useRef<HTMLButtonElement>(null);
    const modalReturnFocusRef = useRef<HTMLElement | null>(null);
    const selectedGroup = groups?.find((group) => String(group.id) === groupId) ?? null;
    const isExpenseModalOpen = !loading && !errorMessage && (isQuickExpenseModalOpen || (isRouteExpenseModal && selectedGroup !== null));

    const navigate = useNavigate();

    const closeExpenseModal = () => {
        setIsQuickExpenseModalOpen(false);
        if (isRouteExpenseModal && groupId !== undefined) {
            navigate(`/groups/${groupId}`, { replace: true });
        }
    };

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
                    state: { from: isRouteExpenseModal ? location.pathname : groupId === undefined ? '/groups' : `/groups/${encodeURIComponent(groupId)}` },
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
            navigate("/login");
        } catch (error: unknown) {
            console.error('Failed to logout', error);
        }
    };

    return (
        <>
            <AppShell
                backgroundImage={bgImage}
                inertBackground={isExpenseModalOpen}
                sidebar={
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
                    />
                }
                bottomNav={
                    <MobileBottomNav
                        isHomeActive={groupId === undefined && currentView === 'groupView'}
                        onGoHome={() => {
                            setCurrentView('groupView');
                            setSelectedExpense(null);
                        }}
                        onAddExpense={() => {
                            modalReturnFocusRef.current = mobileAddExpenseButtonRef.current;
                            setIsQuickExpenseModalOpen(true);
                        }}
                        addExpenseButtonRef={mobileAddExpenseButtonRef}
                    />
                }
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
                                    <p className="mb-0">No groups yet. Create a group to get started.</p>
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
                                onOpenExpenseForm={() => {
                                    modalReturnFocusRef.current = addExpenseButtonRef.current;
                                    navigate(`/groups/${selectedGroup.id}/expenses/new`, { state: { expenseCreationModal: true } });
                                }}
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
            {isExpenseModalOpen && (
                <AddExpenseModal
                    groups={groups ?? []}
                    initialGroupId={selectedGroup?.id ?? null}
                    initialMembers={selectedGroup ? members : undefined}
                    onClose={closeExpenseModal}
                    onExpenseCreated={(createdGroupId) => {
                        if (selectedGroup && createdGroupId === selectedGroup.id) {
                            setBalanceRefreshKey((key) => key + 1);
                        }
                        closeExpenseModal();
                    }}
                    onCreateGroup={() => {
                        closeExpenseModal();
                        setCurrentView('createGroup');
                    }}
                    onReturnFocus={() => (modalReturnFocusRef.current ?? addExpenseButtonRef.current)?.focus()}
                />
            )}
        </>
    );
}

export default GroupPage;
