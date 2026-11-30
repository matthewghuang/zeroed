import { useEffect, useState } from 'react';
import api from '../api';

interface MemberProfile {
    id: number;
    email: string;
}

interface MemberBalance {
    userId: number;
    paid: string;
    owed: string;
    net: string;
}

interface Transfer {
    from: MemberProfile;
    to: MemberProfile;
    amount: string;
}

interface CurrencyBalance {
    currency: string;
    members: MemberBalance[];
    transfers: Transfer[];
}

interface GroupBalanceResponse {
    groupId: number;
    members: MemberProfile[];
    currencies: CurrencyBalance[];
    generatedAt: string;
}

interface GroupBalanceProps {
    groupId: number;
    baseCurrency: string;
    refreshKey: number;
}

function getNetClass(net: string) {
    if (net.startsWith('-')) return 'balance-negative';
    if (net === '0.00' || /^0(?:\.0+)?$/.test(net)) return 'text-secondary-light';
    return 'balance-positive';
}

function GroupBalance({ groupId, baseCurrency, refreshKey }: GroupBalanceProps) {
    const [balance, setBalance] = useState<GroupBalanceResponse | null>(null);
    const [error, setError] = useState(false);

    useEffect(() => {
        let current = true;
        setBalance(null);
        setError(false);

        api.get<GroupBalanceResponse>(`/api/groups/${groupId}/balances`)
            .then((response) => {
                if (current) setBalance(response.data);
            })
            .catch(() => {
                if (current) setError(true);
            });

        return () => {
            current = false;
        };
    }, [groupId, refreshKey]);

    return (
        <section className="border-top border-secondary mt-4 pt-3" aria-labelledby="group-balance-heading">
            <h4 id="group-balance-heading" className="border-bottom border-secondary pb-2 mb-3">Balances ({baseCurrency})</h4>
            {error ? (
                <p className="alert alert-danger">Failed to load group balances.</p>
            ) : balance === null ? (
                <p className="text-secondary-light" role="status">Loading balances…</p>
            ) : balance.currencies.length === 0 ? (
                <p className="text-secondary-light">No expenses recorded yet.</p>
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
                                                    <th scope="row" className="fw-normal text-break">{profile?.email ?? `Member ${member.userId}`}</th>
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
                                            <div className="fw-semibold text-break mb-2">{profile?.email ?? `Member ${member.userId}`}</div>
                                            <dl className="row g-2 mb-0 small">
                                                <div className="col-4">
                                                    <dt className="text-secondary-light fw-normal">Paid</dt>
                                                    <dd className="mb-0">{member.paid}</dd>
                                                </div>
                                                <div className="col-4">
                                                    <dt className="text-secondary-light fw-normal">Owed</dt>
                                                    <dd className="mb-0">{member.owed}</dd>
                                                </div>
                                                <div className="col-4 text-end">
                                                    <dt className="text-secondary-light fw-normal">Net</dt>
                                                    <dd className={`mb-0 fw-semibold ${netClass}`}>{member.net}</dd>
                                                </div>
                                            </dl>
                                        </li>
                                    );
                                })}
                            </ul>

                            <h5 className="h6 mb-2">Suggested transfers</h5>
                            {currency.transfers.length === 0 ? (
                                <p className="text-secondary-light mb-0">Everyone is settled.</p>
                            ) : (
                                <ul aria-label="Suggested transfers" className="list-unstyled d-flex flex-column gap-2 mb-0">
                                    {currency.transfers.map((transfer, index) => (
                                        <li
                                            key={`${transfer.from.id}-${transfer.to.id}-${index}`}
                                            className="zeroed-subcard d-flex flex-column flex-sm-row justify-content-sm-between align-items-sm-center gap-1 px-3 py-2 text-white"
                                        >
                                            <span className="text-break">{transfer.from.email} pays {transfer.to.email}</span>
                                            <strong className="flex-shrink-0">{transfer.amount}</strong>
                                        </li>
                                    ))}
                                </ul>
                            )}
                        </section>
                    ))}
                </div>
            )}
        </section>
    );
}

export default GroupBalance;
