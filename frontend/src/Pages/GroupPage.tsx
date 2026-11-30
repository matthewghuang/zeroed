import axios from 'axios';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { useEffect, useRef, useState } from 'react';
import GroupForm from "../components/GroupForm";
import ExpenseForm from "../components/ExpenseForm";
import ExpenseList from '../components/ExpenseList';
import ExpenseView from '../components/ExpenseView';
import AppShell from '../components/AppShell';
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
    const headerAddExpenseButtonRef = useRef<HTMLButtonElement>(null);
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

    const handleGoHome = () => {
        setCurrentView('groupView');
        setSelectedExpense(null);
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
                onSelectGroupsOverview={handleGoHome}
                onAddExpense={() => {
                    modalReturnFocusRef.current = headerAddExpenseButtonRef.current;
                    setIsQuickExpenseModalOpen(true);
                }}
                addExpenseButtonRef={headerAddExpenseButtonRef}
                onSignOut={signOut}
                bottomNav={
                    <MobileBottomNav
                        isHomeActive={groupId === undefined && currentView === 'groupView'}
                        onGoHome={handleGoHome}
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
                            <section className="groups-overview text-white">
                                <h1 className="h2 mb-4">Groups</h1>
                                {groups?.length === 0 ? (
                                    <div className="zeroed-card card border border-secondary text-white shadow-lg p-4 text-center">
                                        <p className="mb-0">No groups yet. Create a group to get started.</p>
                                    </div>
                                ) : (
                                    <ul aria-label="Groups" className="groups-grid list-unstyled mb-0">
                                        {groups?.map((group) => (
                                            <li key={group.id}>
                                                <article className="h-100">
                                                    <Link
                                                        className="group-card text-white text-decoration-none shadow-lg"
                                                        to={`/groups/${group.id}`}
                                                    >
                                                        <div className="d-flex align-items-start justify-content-between gap-3">
                                                            <h2 className="h4 group-card-title text-break mb-0">{group.name}</h2>
                                                            <span className="group-card-currency badge flex-shrink-0">{group.baseCurrency}</span>
                                                        </div>
                                                        <div className="group-card-footer d-flex align-items-center justify-content-between text-white-50 small mt-4 pt-3">
                                                            <span>View expenses &amp; balances</span>
                                                            <span className="group-card-arrow" aria-hidden="true">&rarr;</span>
                                                        </div>
                                                    </Link>
                                                </article>
                                            </li>
                                        ))}
                                    </ul>
                                )}
                                <div className="d-flex justify-content-start mt-4">
                                    <button
                                        type="button"
                                        onClick={() => setCurrentView('createGroup')}
                                        className="btn btn-outline-light touch-target-btn"
                                    >
                                        Create Group
                                    </button>
                                </div>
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
