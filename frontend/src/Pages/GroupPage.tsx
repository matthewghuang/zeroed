import axios from 'axios';
import { Link, useLocation, useMatch, useNavigate, useParams } from 'react-router-dom';
import { useEffect, useRef, useState } from 'react';
import GroupForm from "../components/GroupForm";
import ExpenseView from '../components/ExpenseView';
import AppShell from '../components/AppShell';
import MobileBottomNav from '../components/MobileBottomNav';
import AddExpenseModal from '../components/AddExpenseModal';
import AddPaymentModal from '../components/AddPaymentModal';
import useGroupBalance from '../components/useGroupBalance';
import bgImage from '../assets/zeroedBG.png';
import GroupView from '../components/GroupView';
import ErrorNotif from '../components/ErrorNotif';
import api, { type MemberProfile } from "../api";

// properties for each group in group list view
export interface Group {
    id: number;
    name: string;
    baseCurrency: string;
}

interface GroupPageProps {
    groups: Group[] | null;
    onGroupsLoaded: (groups: Group[]) => void;
}

function GroupPage({ groups, onGroupsLoaded }: GroupPageProps) {
    const { groupId } = useParams();
    const [isCreatingGroup, setIsCreatingGroup] = useState(false);
    const [groupMembers, setGroupMembers] = useState<{ groupId: number; members: MemberProfile[] | null; error?: string } | null>(null);
    const [memberRefreshKey, setMemberRefreshKey] = useState(0);
    const [loading, setLoading] = useState(groupId !== undefined || groups === null);
    const [errorMessage, setErrorMessage] = useState('');
    const [isQuickExpenseModalOpen, setIsQuickExpenseModalOpen] = useState(false);
    const [paymentModal, setPaymentModal] = useState<{ recipientId?: number } | null>(null);
    const [currentUser, setCurrentUser] = useState<{ email: string } | 'error' | null>(null);
    const [paymentRecorded, setPaymentRecorded] = useState(false);
    const paymentStatusRef = useRef<HTMLParagraphElement>(null);
    const location = useLocation();
    const routeExpenseId = useMatch('/groups/:groupId/expenses/:expenseId')?.params.expenseId;
    const isRouteExpenseModal = routeExpenseId === 'new';
    const expenseId = isRouteExpenseModal ? undefined : routeExpenseId;
    const [transactionRefreshKey, setTransactionRefreshKey] = useState(0);
    const addExpenseButtonRef = useRef<HTMLButtonElement>(null);
    const headerAddExpenseButtonRef = useRef<HTMLButtonElement>(null);
    const mobileAddExpenseButtonRef = useRef<HTMLButtonElement>(null);
    const modalReturnFocusRef = useRef<HTMLElement | null>(null);
    const selectedGroup = groups?.find((group) => String(group.id) === groupId) ?? null;
    const selectedGroupId = selectedGroup?.id;
    const activeGroupName = loading || errorMessage ? undefined : selectedGroup?.name;
    const memberResult = groupMembers?.groupId === selectedGroupId ? groupMembers : null;
    const members = memberResult?.members ?? null;
    const membersError = memberResult?.error;
    const isExpenseModalOpen = !loading && !errorMessage && (isQuickExpenseModalOpen || (isRouteExpenseModal && selectedGroup !== null));
    const isPaymentModalOpen = !loading && !errorMessage && !isExpenseModalOpen && paymentModal !== null;
    const isGroupViewOpen = !isCreatingGroup && expenseId === undefined;
    const balanceGroupId = !loading && !errorMessage && (isGroupViewOpen || isPaymentModalOpen) ? selectedGroupId ?? null : null;
    const balance = useGroupBalance(balanceGroupId, transactionRefreshKey);
    const needsCurrentUser = (selectedGroupId !== undefined && !isCreatingGroup)
        || ((isExpenseModalOpen || isPaymentModalOpen) && Boolean(groups?.length));
    const currentUserEmail = currentUser && currentUser !== 'error' ? currentUser.email : null;

    const navigate = useNavigate();

    const closeExpenseModal = () => {
        setIsQuickExpenseModalOpen(false);
        if (isRouteExpenseModal && groupId !== undefined) {
            navigate(`/groups/${groupId}`, { replace: true });
        }
    };

    const openPaymentModal = (trigger: HTMLButtonElement, recipientId?: number) => {
        modalReturnFocusRef.current = trigger;
        setPaymentRecorded(false);
        setPaymentModal({ recipientId });
    };

    const fetchGroups = async (signal?: AbortSignal) => {
        setLoading(groupId !== undefined || groups === null);
        setErrorMessage('');
        try {
            const response = await api.get<Group[]>('/api/groups', { signal });
            onGroupsLoaded(response.data);
            if (groupId !== undefined && !response.data.some((group) => String(group.id) === groupId)) {
                setErrorMessage('Group not found or you do not have access to it.');
            }
        } catch (error) {
            if (axios.isCancel(error)) return;
            if (axios.isAxiosError(error) && error.response?.status === 401) {
                navigate('/login', {
                    replace: true,
                    state: { from: location.pathname },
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

    // Navigation within the same group does not require reloading the group data.
    useEffect(() => {
        const controller = new AbortController();
        void fetchGroups(controller.signal);
        return () => controller.abort();
    }, [groupId]);

    useEffect(() => {
        if (activeGroupName === undefined) return;
        const previousTitle = document.title;
        document.title = `${activeGroupName} | Zeroed`;
        return () => { document.title = previousTitle; };
    }, [activeGroupName]);

    useEffect(() => {
        if (selectedGroupId === undefined) return;
        const controller = new AbortController();
        api.get<MemberProfile[]>(`/api/groups/${selectedGroupId}/members`, { signal: controller.signal })
            .then(({ data }) => {
                if (!controller.signal.aborted) setGroupMembers({ groupId: selectedGroupId, members: data });
            }, () => {
                if (!controller.signal.aborted) {
                    setGroupMembers({
                        groupId: selectedGroupId,
                        members: null,
                        error: 'Unable to load group members. Please try again later.',
                    });
                }
            });
        return () => controller.abort();
    }, [selectedGroupId, memberRefreshKey]);

    useEffect(() => {
        if (!needsCurrentUser || currentUser !== null) return;
        const controller = new AbortController();
        api.get<string>('/api/auth/me', { signal: controller.signal, responseType: 'text' })
            .then(({ data }) => {
                if (!controller.signal.aborted) setCurrentUser({ email: data });
            }, () => {
                if (!controller.signal.aborted) setCurrentUser('error');
            });
        return () => controller.abort();
    }, [needsCurrentUser, currentUser]);

    const handleGoHome = () => {
        setIsCreatingGroup(false);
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
                inertBackground={isExpenseModalOpen || isPaymentModalOpen}
                onSelectGroupsOverview={handleGoHome}
                onAddExpense={() => {
                    modalReturnFocusRef.current = headerAddExpenseButtonRef.current;
                    setIsQuickExpenseModalOpen(true);
                }}
                addExpenseButtonRef={headerAddExpenseButtonRef}
                onAddPayment={openPaymentModal}
                onSignOut={signOut}
                bottomNav={
                    <MobileBottomNav
                        isHomeActive={groupId === undefined && !isCreatingGroup}
                        onGoHome={handleGoHome}
                        onAddExpense={() => {
                            modalReturnFocusRef.current = mobileAddExpenseButtonRef.current;
                            setIsQuickExpenseModalOpen(true);
                        }}
                        addExpenseButtonRef={mobileAddExpenseButtonRef}
                        onAddPayment={openPaymentModal}
                    />
                }
            >
                {paymentRecorded && (
                    <p ref={paymentStatusRef} tabIndex={-1} className="alert alert-success py-2 mb-3" role="status">Payment recorded.</p>
                )}
                {loading ? (
                    <p className="text-white my-auto" role="status">Loading groups…</p>
                ) : errorMessage ? (
                    <div className="zeroed-form-card my-auto">
                        <ErrorNotif message={errorMessage} />
                    </div>
                ) : (
                    <>
                        {!isCreatingGroup && groupId === undefined && (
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
                                                            <span>View transactions</span>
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
                                        onClick={() => setIsCreatingGroup(true)}
                                        className="btn btn-outline-light touch-target-btn"
                                    >
                                        Create Group
                                    </button>
                                </div>
                            </section>
                        )}
                        {isGroupViewOpen && selectedGroup && (
                            <GroupView
                                selectedGroup={selectedGroup}
                                members={members}
                                membersError={membersError}
                                balance={balance}
                                currentUserEmail={currentUserEmail}
                                onPay={(recipientId, trigger) => openPaymentModal(trigger, recipientId)}
                                onOpenExpenseForm={() => {
                                    modalReturnFocusRef.current = addExpenseButtonRef.current;
                                    navigate(`/groups/${selectedGroup.id}/expenses/new`, { state: { expenseCreationModal: true } });
                                }}
                                onAddExpenseButtonMount={(button) => { addExpenseButtonRef.current = button; }}
                                onMemberAdded={() => setMemberRefreshKey((key) => key + 1)}
                                transactionRefreshKey={transactionRefreshKey}
                            />
                        )}
                        {isCreatingGroup && (
                            <GroupForm
                                onSwitchToView={handleGoHome}
                                onGroupCreated={() => {
                                    setIsCreatingGroup(false);
                                    void fetchGroups();
                                }}
                            />
                        )}
                        {!isCreatingGroup && expenseId !== undefined && selectedGroup && (
                            <ExpenseView
                                key={`${selectedGroup.id}:${expenseId}`}
                                selectedGroup={selectedGroup}
                                expenseId={expenseId}
                                members={members}
                                membersError={membersError}
                                currentUserEmail={currentUserEmail}
                                onBackToList={() => {
                                    if (location.state?.fromGroup === true) {
                                        navigate(-1);
                                    } else {
                                        navigate(`/groups/${selectedGroup.id}`, { replace: true });
                                    }
                                }}
                            />
                        )}
                    </>
                )}
            </AppShell>
            {isExpenseModalOpen && (
                <AddExpenseModal
                    groups={groups ?? []}
                    initialGroupId={selectedGroup?.id ?? null}
                    initialMembers={members ?? undefined}
                    currentUserEmail={currentUserEmail}
                    onClose={closeExpenseModal}
                    onExpenseCreated={(createdGroupId) => {
                        if (selectedGroup && createdGroupId === selectedGroup.id) {
                            setTransactionRefreshKey((key) => key + 1);
                        }
                        closeExpenseModal();
                    }}
                    onCreateGroup={() => {
                        closeExpenseModal();
                        setIsCreatingGroup(true);
                    }}
                    onReturnFocus={() => (modalReturnFocusRef.current ?? addExpenseButtonRef.current)?.focus()}
                />
            )}
            {isPaymentModalOpen && (
                <AddPaymentModal
                    groups={groups ?? []}
                    initialGroupId={selectedGroupId ?? null}
                    initialRecipientId={paymentModal.recipientId}
                    openGroup={selectedGroupId === undefined ? null : { id: selectedGroupId, members, membersError, balance }}
                    currentUser={currentUser}
                    onClose={() => setPaymentModal(null)}
                    onPaymentRecorded={(createdGroupId) => {
                        if (createdGroupId === selectedGroupId) setTransactionRefreshKey((key) => key + 1);
                        setPaymentRecorded(true);
                        setPaymentModal(null);
                    }}
                    onCreateGroup={() => {
                        setPaymentModal(null);
                        setIsCreatingGroup(true);
                    }}
                    onReturnFocus={() => {
                        const trigger = modalReturnFocusRef.current;
                        (trigger?.isConnected ? trigger : paymentStatusRef.current)?.focus();
                    }}
                />
            )}
        </>
    );
}

export default GroupPage;
