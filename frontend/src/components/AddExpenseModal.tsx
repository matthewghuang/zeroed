import axios from "axios";
import { useEffect, useRef, useState } from "react";
import api from "../api";
import ErrorNotif from "./ErrorNotif";
import ExpenseForm from "./ExpenseForm";

const FOCUSABLE_SELECTOR =
  'button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])';

interface ModalGroup {
  id: number;
  name: string;
  baseCurrency: string;
}

interface Member {
  id: number;
  email: string;
}

interface AddExpenseModalProps {
  groups: ModalGroup[];
  initialGroupId: number | null;
  initialMembers?: Member[];
  onClose: () => void;
  onExpenseCreated: (groupId: number) => void;
  onCreateGroup: () => void;
  onReturnFocus?: () => void;
}

function AddExpenseModal({
  groups,
  initialGroupId,
  initialMembers,
  onClose,
  onExpenseCreated,
  onCreateGroup,
  onReturnFocus,
}: AddExpenseModalProps) {
  const [selectedGroupId, setSelectedGroupId] = useState<number | null>(
    () => initialGroupId ?? groups[0]?.id ?? null,
  );
  const [currentUserEmail, setCurrentUserEmail] = useState<string | null>(null);
  const [fetchedMembers, setFetchedMembers] = useState<{
    groupId: number;
    members: Member[];
    error: string;
  } | null>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);
  const onReturnFocusRef = useRef(onReturnFocus);

  useEffect(() => {
    onCloseRef.current = onClose;
    onReturnFocusRef.current = onReturnFocus;
  }, [onClose, onReturnFocus]);

  const activeGroup = groups.find((group) => group.id === selectedGroupId) ?? groups[0] ?? null;
  const activeGroupId = activeGroup?.id ?? null;
  const hasActiveGroup = activeGroupId !== null;
  const usesInitialMembers =
    hasActiveGroup && initialGroupId !== null && activeGroupId === initialGroupId && initialMembers !== undefined;

  const isLoadingMembers =
    hasActiveGroup && !usesInitialMembers && fetchedMembers?.groupId !== activeGroupId;
  const resolvedMembers = usesInitialMembers
    ? initialMembers
    : fetchedMembers?.groupId === activeGroupId
      ? fetchedMembers.members
      : [];
  const defaultPaidByUserId = currentUserEmail === null
    ? undefined
    : resolvedMembers.find((member) => member.email === currentUserEmail)?.id;
  const membersError = usesInitialMembers
    ? ""
    : fetchedMembers?.groupId === activeGroupId
      ? fetchedMembers.error
      : "";

  useEffect(() => {
    if (!hasActiveGroup) return;

    const controller = new AbortController();
    api.get<string>("/api/auth/me", { signal: controller.signal, responseType: "text" })
      .then(({ data }) => {
        if (!controller.signal.aborted) setCurrentUserEmail(data);
      }, () => {
        // The user can still select a payer when identity is unavailable.
      });

    return () => controller.abort();
  }, [hasActiveGroup]);

  useEffect(() => {
    if (activeGroupId === null || usesInitialMembers) return;

    const controller = new AbortController();
    api
      .get<Member[]>(`/api/groups/${activeGroupId}/members`, { signal: controller.signal })
      .then((response) => {
        setFetchedMembers({ groupId: activeGroupId, members: response.data, error: "" });
      })
      .catch((error: unknown) => {
        if (axios.isCancel(error)) return;
        setFetchedMembers({
          groupId: activeGroupId,
          members: [],
          error: "Unable to load group members. Please try again.",
        });
      });

    return () => controller.abort();
  }, [activeGroupId, usesInitialMembers]);

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    dialogRef.current?.focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onCloseRef.current();
        return;
      }
      if (event.key !== "Tab" || !dialogRef.current) return;
      const focusable = dialogRef.current.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR);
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

    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", handleKeyDown);
      requestAnimationFrame(() => onReturnFocusRef.current?.());
    };
  }, []);

  return (
    <div
      className="expense-modal-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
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
          <h2 id="expense-modal-title" className="h4 mb-0 text-break">
            Add expense
          </h2>
          <button
            type="button"
            className="btn-close btn-close-white expense-modal-close-btn"
            aria-label="Close expense form"
            onClick={onClose}
          />
        </div>

        {activeGroup === null ? (
          <>
            <p className="mb-3">Create a group before adding an expense.</p>
            <div className="d-grid d-sm-flex justify-content-sm-end gap-2">
              <button
                type="button"
                className="btn btn-primary touch-target-btn"
                onClick={onCreateGroup}
              >
                Create Group
              </button>
              <button
                type="button"
                className="btn btn-outline-light touch-target-btn"
                onClick={onClose}
              >
                Cancel
              </button>
            </div>
          </>
        ) : (
          <>
            <div className="mb-3">
              <label htmlFor="expense-modal-group" className="form-label">
                Group
              </label>
              <select
                id="expense-modal-group"
                className="form-select"
                value={activeGroup.id}
                onChange={(event) => setSelectedGroupId(Number(event.target.value))}
              >
                {groups.map((group) => (
                  <option key={group.id} value={group.id}>
                    {group.name} ({group.baseCurrency})
                  </option>
                ))}
              </select>
            </div>

            {isLoadingMembers ? (
              <p className="text-white-50 mb-0" role="status">
                Loading group members…
              </p>
            ) : membersError ? (
              <ErrorNotif message={membersError} />
            ) : (
              <ExpenseForm
                key={activeGroup.id}
                groupId={activeGroup.id}
                baseCurrency={activeGroup.baseCurrency}
                members={resolvedMembers}
                defaultPaidByUserId={defaultPaidByUserId}
                expense={null}
                onExpenseCreated={() => onExpenseCreated(activeGroup.id)}
              />
            )}

            <div className="d-grid d-sm-flex justify-content-sm-end mt-3">
              <button
                type="button"
                className="btn btn-outline-light touch-target-btn"
                onClick={onClose}
              >
                Cancel
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

export default AddExpenseModal;
