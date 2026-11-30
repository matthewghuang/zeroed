import { useEffect, useState } from 'react';
import api, { type MemberProfile } from '../api';

interface MemberBalance {
    userId: number;
    paid: string;
    owed: string;
    net: string;
}

export interface Transfer {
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

export type GroupBalanceResult = GroupBalanceResponse | 'error' | null;

export default function useGroupBalance(groupId: number | null, refreshKey: number): GroupBalanceResult {
    const [result, setResult] = useState<{
        groupId: number;
        refreshKey: number;
        data: GroupBalanceResponse | 'error';
    } | null>(null);

    useEffect(() => {
        if (groupId === null) return;
        const controller = new AbortController();
        api.get<GroupBalanceResponse>(`/api/groups/${groupId}/balances`, { signal: controller.signal })
            .then(({ data }) => {
                if (!controller.signal.aborted) setResult({ groupId, refreshKey, data });
            }, () => {
                if (!controller.signal.aborted) setResult({ groupId, refreshKey, data: 'error' });
            });
        return () => controller.abort();
    }, [groupId, refreshKey]);

    return result?.groupId === groupId && result.refreshKey === refreshKey ? result.data : null;
}
