import { useEffect, useState } from "react";
import api, { type MemberProfile } from "../api";
import ExpenseForm from "./ExpenseForm";
import AddTransactionModal, { type TransactionModalControls, type TransactionModalGroup } from "./AddTransactionModal";

interface AddExpenseModalProps extends TransactionModalControls {
  initialMembers?: MemberProfile[];
  currentUserEmail: string | null;
  onExpenseCreated: (groupId: number) => void;
}

interface ExpenseFieldsProps extends Pick<AddExpenseModalProps, "initialGroupId" | "initialMembers" | "currentUserEmail" | "onExpenseCreated"> {
  group: TransactionModalGroup;
}

function ExpenseFields({ group, initialGroupId, initialMembers, currentUserEmail, onExpenseCreated }: ExpenseFieldsProps) {
  const [fetchedMembers, setFetchedMembers] = useState<(
    { groupId: number } & ({ members: MemberProfile[]; error?: never } | { members?: never; error: string })
  ) | null>(null);
  const activeGroupId = group.id;
  const usesInitialMembers = activeGroupId === initialGroupId && initialMembers !== undefined;
  const groupMembers = fetchedMembers?.groupId === activeGroupId ? fetchedMembers : null;
  const members = usesInitialMembers ? initialMembers : groupMembers?.members ?? null;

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
      currentUserEmail={currentUserEmail}
      expense={null}
      onExpenseCreated={() => onExpenseCreated(activeGroupId)}
    />
  );
}

function AddExpenseModal({ initialGroupId, initialMembers, currentUserEmail, onExpenseCreated, ...controls }: AddExpenseModalProps) {
  return (
    <AddTransactionModal {...controls} initialGroupId={initialGroupId} kind="expense">
      {(group) => <ExpenseFields group={group} initialGroupId={initialGroupId}
        initialMembers={initialMembers} currentUserEmail={currentUserEmail} onExpenseCreated={onExpenseCreated} />}
    </AddTransactionModal>
  );
}

export default AddExpenseModal;
