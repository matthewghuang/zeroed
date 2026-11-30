import { useId, type ReactNode } from 'react';
import type { MemberProfile } from '../api';
import useGroupBalance, { type GroupBalanceResult, type Transfer } from './useGroupBalance';
import memberLabel from '../memberLabel';

interface GroupBalanceProps {
    groupId: number;
    baseCurrency: string;
    refreshKey: number;
    currentUserEmail: string | null;
}

function SettlementList({ transfers, label, currencyCode, currentUserEmail, action }: {
    transfers: Transfer[];
    label: string;
    currencyCode?: string;
    currentUserEmail: string | null;
    action?: (transfer: Transfer) => ReactNode;
}) {
    if (transfers.length === 0) return <p className="text-white-50 mb-0">Everyone is settled.</p>;

    return (
        <ul role="list" aria-label={label} className="list-unstyled d-flex flex-column gap-2 mb-0">
            {transfers.map((transfer) => (
                <li
                    key={`${transfer.from.id}-${transfer.to.id}`}
                    className="zeroed-subcard d-flex align-items-center justify-content-between gap-3 px-3 py-2 text-white"
                >
                    <div className="settlement-summary d-flex flex-column gap-1 text-break">
                        <span>
                            {memberLabel(transfer.from.email, currentUserEmail)} {transfer.from.email === currentUserEmail ? 'owe' : 'pays'} {memberLabel(transfer.to.email, currentUserEmail)}
                        </span>
                        <strong>{transfer.amount}{currencyCode && ` ${currencyCode}`}</strong>
                    </div>
                    {action?.(transfer)}
                </li>
            ))}
        </ul>
    );
}

export function SuggestedSettlements({ balance, currentUserEmail, members, onPay }: {
    balance: GroupBalanceResult;
    currentUserEmail: string | null;
    members: MemberProfile[] | null;
    onPay: (recipientId: number, trigger: HTMLButtonElement) => void;
}) {
    const headingId = useId();
    const currency = balance && balance !== 'error' ? balance.currencies[0] : undefined;
    const currentUserId = members?.find((member) => member.email === currentUserEmail)?.id;
    const net = currency?.members.find((member) => member.userId === currentUserId)?.net;

    return (
        <section aria-labelledby={headingId}>
            <h2 id={headingId} className="h5 border-bottom border-secondary pb-2 mb-3">Suggested settlements</h2>
            {balance === 'error' ? (
                <p className="alert alert-danger py-2 mb-0" role="alert">Failed to load suggested settlements.</p>
            ) : balance === null ? (
                <p className="text-white-50 mb-0" role="status">Loading suggested settlements…</p>
            ) : currency && (
                <>
                    {net !== undefined && <p className="text-white-50 mb-2">Your net balance: <strong>{net} {currency.currency}</strong></p>}
                    <SettlementList
                        transfers={currency.transfers}
                        currencyCode={currency.currency}
                        label="Suggested settlements"
                        currentUserEmail={currentUserEmail}
                        action={(transfer) => currentUserId === transfer.from.id && members?.some((member) => member.id === transfer.to.id) && (
                            <button type="button" className="btn btn-light btn-lg touch-target-btn flex-shrink-0 px-4 fw-semibold"
                                aria-label={`Pay ${transfer.to.email}`}
                                onClick={(event) => onPay(transfer.to.id, event.currentTarget)}>
                                Pay
                            </button>
                        )}
                    />
                </>
            )}
        </section>
    );
}

function getNetClass(net: string) {
    if (net.startsWith('-')) return 'text-danger';
    if (net === '0.00' || /^0(?:\.0+)?$/.test(net)) return 'text-white-50';
    return 'text-success';
}

function GroupBalance({ groupId, baseCurrency, refreshKey, currentUserEmail }: GroupBalanceProps) {
    const balance = useGroupBalance(groupId, refreshKey);

    return (
        <section className="border-top border-secondary mt-4 pt-3" aria-labelledby="group-balance-heading">
            <h2 id="group-balance-heading" className="h5 border-bottom border-secondary pb-2 mb-3">Balances ({baseCurrency})</h2>
            {balance === 'error' ? (
                <p className="alert alert-danger">Failed to load group balances.</p>
            ) : balance === null ? (
                <p className="text-white-50" role="status">Loading balances…</p>
            ) : balance.currencies.length === 0 ? (
                <p className="text-white-50">No balances yet.</p>
            ) : (
                <div className="d-flex flex-column gap-3">
                    {balance.currencies.filter((section) => section.currency === baseCurrency).map((currency) => (
                        <section key={currency.currency} className="border border-secondary rounded p-3">
                            {/* Desktop table */}
                            <div className="d-none d-md-block table-responsive">
                                <table className="table table-dark table-sm align-middle mb-3">
                                    <thead>
                                        <tr>
                                            <th scope="col">Member</th>
                                            <th scope="col" className="text-end">Paid</th>
                                            <th scope="col" className="text-end">Owed</th>
                                            <th scope="col" className="text-end">Net</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {currency.members.map((member) => {
                                            const profile = balance.members.find((item) => item.id === member.userId);
                                            const netClass = getNetClass(member.net);
                                            return (
                                                <tr key={member.userId}>
                                                    <th scope="row" className="fw-normal text-break">{profile ? memberLabel(profile.email, currentUserEmail) : `Member ${member.userId}`}</th>
                                                    <td className="text-end">{member.paid}</td>
                                                    <td className="text-end">{member.owed}</td>
                                                    <td className={`text-end fw-semibold ${netClass}`}>{member.net}</td>
                                                </tr>
                                            );
                                        })}
                                    </tbody>
                                </table>
                            </div>

                            {/* Mobile stacked balance cards */}
                            <ul aria-label="Member balances" className="list-unstyled d-flex d-md-none flex-column gap-2 mb-3">
                                {currency.members.map((member) => {
                                    const profile = balance.members.find((item) => item.id === member.userId);
                                    const netClass = getNetClass(member.net);
                                    return (
                                        <li key={member.userId} className="zeroed-subcard p-3">
                                            <div className="fw-semibold text-break mb-2">{profile ? memberLabel(profile.email, currentUserEmail) : `Member ${member.userId}`}</div>
                                            <dl className="row g-2 mb-0 small">
                                                <div className="col-4">
                                                    <dt className="text-white-50 fw-normal">Paid</dt>
                                                    <dd className="mb-0">{member.paid}</dd>
                                                </div>
                                                <div className="col-4">
                                                    <dt className="text-white-50 fw-normal">Owed</dt>
                                                    <dd className="mb-0">{member.owed}</dd>
                                                </div>
                                                <div className="col-4 text-end">
                                                    <dt className="text-white-50 fw-normal">Net</dt>
                                                    <dd className={`mb-0 fw-semibold ${netClass}`}>{member.net}</dd>
                                                </div>
                                            </dl>
                                        </li>
                                    );
                                })}
                            </ul>

                            <h3 className="h6 mb-2">Suggested transfers</h3>
                            <SettlementList transfers={currency.transfers} label="Suggested transfers" currentUserEmail={currentUserEmail} />
                        </section>
                    ))}
                </div>
            )}
        </section>
    );
}

export default GroupBalance;
