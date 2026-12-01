import { useEffect, useId, useRef, useState, type ReactNode } from "react";

const FOCUSABLE_SELECTOR =
  ':is(button, input, select, textarea, a[href], [tabindex]):not(:disabled):not([tabindex="-1"])';

export interface TransactionModalGroup {
  id: number;
  name: string;
  baseCurrency: string;
}

export interface TransactionModalControls {
  groups: TransactionModalGroup[];
  initialGroupId: number | null;
  onClose: () => void;
  onCreateGroup: () => void;
  onReturnFocus: () => void;
}

interface AddTransactionModalProps extends TransactionModalControls {
  kind: "expense" | "payment";
  busy?: boolean;
  children: (group: TransactionModalGroup) => ReactNode;
}

function AddTransactionModal({ groups, initialGroupId, onClose, onCreateGroup, onReturnFocus, kind, busy = false, children }: AddTransactionModalProps) {
  const [selectedGroupId, setSelectedGroupId] = useState(initialGroupId);
  const activeGroup = groups.find((group) => group.id === selectedGroupId) ?? groups[0];
  const titleId = useId();
  const groupPickerId = useId();
  const dialogRef = useRef<HTMLDivElement>(null);
  const onDismissRef = useRef<(() => void) | null>(null);
  const onReturnFocusRef = useRef(onReturnFocus);

  useEffect(() => {
    onDismissRef.current = busy ? null : onClose;
    onReturnFocusRef.current = onReturnFocus;
  }, [busy, onClose, onReturnFocus]);

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const dialog = dialogRef.current;
    dialog?.focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onDismissRef.current?.();
        return;
      }
      if (event.key !== "Tab" || !dialog) return;
      const focusable = dialog.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR);
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      const outside = document.activeElement === dialog || !dialog.contains(document.activeElement);
      if (event.shiftKey ? outside || document.activeElement === first : outside || document.activeElement === last) {
        event.preventDefault();
        (event.shiftKey ? last : first)?.focus();
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", handleKeyDown);
      requestAnimationFrame(() => {
        if (!dialog?.isConnected) onReturnFocusRef.current();
      });
    };
  }, []);

  return (
    <div className="transaction-modal-backdrop" onMouseDown={(event) => {
      if (!busy && event.target === event.currentTarget) onClose();
    }}>
      <div ref={dialogRef} className="transaction-modal-dialog" role="dialog" aria-modal="true" aria-labelledby={titleId} tabIndex={-1}>
        <div className="transaction-modal-header">
          <h2 id={titleId} className="h4 mb-0 text-break">Add {kind}</h2>
          <button type="button" className="btn-close btn-close-white transaction-modal-close-btn"
            aria-label={`Close ${kind} form`} onClick={onClose} disabled={busy} />
        </div>

        {activeGroup ? (
          <>
            <div className="form-floating mb-2">
              <select id={groupPickerId} className="form-select" value={activeGroup.id} disabled={busy}
                onChange={(event) => setSelectedGroupId(Number(event.target.value))}>
                {groups.map((group) => <option key={group.id} value={group.id}>{group.name} ({group.baseCurrency})</option>)}
              </select>
              <label htmlFor={groupPickerId} className="text-body-secondary">Group</label>
            </div>
            {children(activeGroup)}
          </>
        ) : <p className="mb-3">Create a group before adding {kind === "expense" ? "an expense" : "a payment"}.</p>}

        <div className="d-grid d-sm-flex justify-content-sm-end gap-2 mt-3">
          {!activeGroup && <button type="button" className="btn btn-zeroed-primary touch-target-btn" onClick={onCreateGroup}>Create Group</button>}
          <button type="button" className="btn btn-outline-light touch-target-btn" onClick={onClose} disabled={busy}>Cancel</button>
        </div>
      </div>
    </div>
  );
}

export default AddTransactionModal;
