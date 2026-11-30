import { useEffect, useState } from "react";
import api, { type MemberProfile } from "../api";
import ExpenseForm from "./ExpenseForm";
import AddTransactionModal, { type TransactionModalControls, type TransactionModalGroup } from "./AddTransactionModal";

interface AddExpenseModalProps extends TransactionModalControls {
  initialMembers?: MemberProfile[];
  onExpenseCreated: (groupId: number) => void;
}

interface ExpenseFieldsProps extends Pick<AddExpenseModalProps, "initialGroupId" | "initialMembers" | "onExpenseCreated"> {
  group: TransactionModalGroup;
}

function ExpenseFields({ group, initialGroupId, initialMembers, onExpenseCreated }: ExpenseFieldsProps) {
  const [currentUserEmail, setCurrentUserEmail] = useState<string | null>(null);
  const [fetchedMembers, setFetchedMembers] = useState<(
    { groupId: number } & ({ members: MemberProfile[]; error?: never } | { members?: never; error: string })
  ) | null>(null);
  const activeGroupId = group.id;
  const usesInitialMembers = activeGroupId === initialGroupId && initialMembers !== undefined;
  const groupMembers = fetchedMembers?.groupId === activeGroupId ? fetchedMembers : null;
  const members = usesInitialMembers ? initialMembers : groupMembers?.members ?? null;
  const defaultPaidByUserId = currentUserEmail === null
    ? undefined
    : members?.find((member) => member.email === currentUserEmail)?.id;

  useEffect(() => {
    const controller = new AbortController();
    api.get<string>("/api/auth/me", { signal: controller.signal, responseType: "text" })
      .then(({ data }) => {
        if (!controller.signal.aborted) setCurrentUserEmail(data);
      }, () => {
        // The user can still select a payer when identity is unavailable.
      });

    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (usesInitialMembers) return;

    const controller = new AbortController();
    api
      .get<MemberProfile[]>(`/api/groups/${activeGroupId}/members`, { signal: controller.signal })
      .then(({ data }) => {
        if (!controller.signal.aborted) setFetchedMembers({ groupId: activeGroupId, members: data });
      }, () => {
        if (!controller.signal.aborted) {
          setFetchedMembers({ groupId: activeGroupId, error: "Unable to load group members. Please try again." });
        }
      });

    return () => controller.abort();
  }, [activeGroupId, usesInitialMembers]);

  return (
    <ExpenseForm
      groupId={activeGroupId}
      baseCurrency={group.baseCurrency}
      members={members}
      membersError={usesInitialMembers ? undefined : groupMembers?.error}
      defaultPaidByUserId={defaultPaidByUserId}
      expense={null}
      onExpenseCreated={() => onExpenseCreated(activeGroupId)}
    />
  );
}

function AddExpenseModal({ initialGroupId, initialMembers, onExpenseCreated, ...controls }: AddExpenseModalProps) {
  return (
    <AddTransactionModal {...controls} initialGroupId={initialGroupId} kind="expense">
      {(group) => <ExpenseFields group={group} initialGroupId={initialGroupId}
        initialMembers={initialMembers} onExpenseCreated={onExpenseCreated} />}
    </AddTransactionModal>
  );
}

export default AddExpenseModal;
