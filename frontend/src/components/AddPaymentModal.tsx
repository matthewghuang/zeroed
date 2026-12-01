import { useEffect, useId, useMemo, useState, type SubmitEvent } from "react";
import axios from "axios";
import api, { type MemberProfile } from "../api";
import currencies from "../currencies";
import memberLabel from "../memberLabel";
import AddTransactionModal, { type TransactionModalControls, type TransactionModalGroup } from "./AddTransactionModal";
import ErrorNotif from "./ErrorNotif";
import useGroupBalance, { type GroupBalanceResult } from "./useGroupBalance";

interface PaymentGroupData {
  id: number;
  members: MemberProfile[] | null;
  membersError?: string;
  balance: GroupBalanceResult;
}

interface AddPaymentModalProps extends TransactionModalControls {
  openGroup: PaymentGroupData | null;
  currentUser: MemberProfile | "error" | null;
  initialRecipientId?: number;
  onPaymentRecorded: (groupId: number) => void;
}

function isValidAmount(amount: string, fractionDigits: number) {
  const parts = /^([0-9]{1,19})(?:\.([0-9]{1,4}))?$/.exec(amount);
  if (!parts) return false;
  const fraction = parts[2] ?? "";
  if (fraction.length > fractionDigits) return false;
  const minor = BigInt(parts[1] + fraction.padEnd(fractionDigits, "0"));
  return minor > 0n && minor <= 9_223_372_036_854_775_807n;
}

interface PaymentFormProps extends Pick<AddPaymentModalProps, "currentUser" | "initialRecipientId" | "onPaymentRecorded"> {
  group: TransactionModalGroup;
  openGroup: PaymentGroupData | null;
  submitting: boolean;
  onSubmitting: (submitting: boolean) => void;
}

function PaymentForm({ group, openGroup, currentUser, initialRecipientId, submitting, onSubmitting, onPaymentRecorded }: PaymentFormProps) {
  const id = useId();
  const [fetchedMembers, setFetchedMembers] = useState<MemberProfile[] | "error" | null>(null);
  const [recipient, setRecipient] = useState(initialRecipientId);
  const [currency, setCurrency] = useState(group.baseCurrency);
  const [amountOverride, setAmountOverride] = useState<string>();
  const [date, setDate] = useState(() => {
    const today = new Date();
    const month = String(today.getMonth() + 1).padStart(2, "0");
    const day = String(today.getDate()).padStart(2, "0");
    return `${today.getFullYear()}-${month}-${day}`;
  });
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const fetchedBalance = useGroupBalance(openGroup ? null : group.id, 0);
  const balance = openGroup ? openGroup.balance : fetchedBalance;
  const members = openGroup ? openGroup.members : fetchedMembers === "error" ? null : fetchedMembers;
  const membersError = openGroup?.membersError ?? (fetchedMembers === "error" ? "Unable to load group members. Please try again." : undefined);
  const sender = currentUser && currentUser !== "error" ? members?.find((member) => member.id === currentUser.id) : undefined;
  const recipientError = membersError ?? (currentUser === "error" || (currentUser && members && !sender)
    ? "Unable to identify you as a member of this group. Refresh the page and try again." : undefined);
  const recipients = sender ? members?.filter((member) => member.id !== sender.id) : undefined;
  const validRecipient = recipients?.find((member) => member.id === recipient);
  const suggestedAmount = balance && balance !== "error" && validRecipient && sender
    ? balance.currencies.find((section) => section.currency === currency)?.transfers.find(
      (transfer) => transfer.from.id === sender.id && transfer.to.id === validRecipient.id,
    )?.amount
    : undefined;
  const amount = amountOverride ?? suggestedAmount ?? "";
  const fractionDigits = useMemo(() =>
    new Intl.NumberFormat("en", { style: "currency", currency }).resolvedOptions().maximumFractionDigits!, [currency]);
  const validAmount = isValidAmount(amount.trim(), fractionDigits);
  const canSubmit = Boolean(validRecipient && validAmount && date && !submitting);

  const usesOpenGroup = openGroup !== null;
  useEffect(() => {
    if (usesOpenGroup) return;
    const controller = new AbortController();
    api.get<MemberProfile[]>(`/api/groups/${group.id}/members`, { signal: controller.signal }).then(({ data }) => {
      if (!controller.signal.aborted) setFetchedMembers(data);
    }, () => {
      if (!controller.signal.aborted) setFetchedMembers("error");
    });
    return () => controller.abort();
  }, [group.id, usesOpenGroup]);

  const recordPayment = async (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!canSubmit || !validRecipient) return;
    setError("");
    onSubmitting(true);
    try {
      await api.get("/api/auth/csrf");
      await api.post(`/api/groups/${group.id}/payments`, {
        recipientUserId: validRecipient.id,
        amount: amount.trim(),
        currency,
        date,
        ...(note.trim() ? { note: note.trim() } : {}),
      });
    } catch (failure) {
      const data = axios.isAxiosError<{ message?: string; fields?: Record<string, string> }>(failure) ? failure.response?.data : undefined;
      const message = Object.values(data?.fields ?? {}).join("; ") || data?.message;
      setError(message || "Payment could not be recorded. Your entries are still here.");
      onSubmitting(false);
      return;
    }
    onPaymentRecorded(group.id);
  };

  return (
    <form onSubmit={recordPayment}>
      <p className="text-white-50 mb-2">Record a payment you already made. This does not send money.</p>
      <fieldset className="d-grid gap-2" disabled={submitting}>
        <div className="form-floating">
          <select id={`${id}-recipient`} className="form-select" value={validRecipient?.id ?? ""} disabled={!recipients?.length} required
            onChange={(event) => {
              setRecipient(Number(event.target.value));
              setAmountOverride(undefined);
            }}>
            <option value="">Select member…</option>
            {recipients?.map((member) => <option key={member.id} value={member.id}>{memberLabel(member)}</option>)}
          </select>
          <label htmlFor={`${id}-recipient`} className="text-body-secondary">Recipient</label>
        </div>
        {recipientError ? <ErrorNotif message={recipientError} />
          : !sender ? <p className="text-white-50 mb-0" role="status">Loading recipients…</p>
            : !recipients?.length && <p className="text-white-50 mb-0">No other group members to pay.</p>}
        <div className="expense-amount-fields d-grid gap-2">
          <div className="form-floating">
            <input id={`${id}-amount`} className="form-control" inputMode="decimal" value={amount} placeholder="0.00" required
              aria-invalid={amount !== "" && !validAmount} aria-describedby={amount !== "" && !validAmount ? `${id}-amount-error` : undefined}
              onChange={(event) => setAmountOverride(event.target.value)} />
            <label htmlFor={`${id}-amount`} className="text-body-secondary">Amount ({currency})</label>
          </div>
          <div className="form-floating">
            <select id={`${id}-currency`} className="form-select" value={currency} onChange={(event) => {
              setCurrency(event.target.value);
              setAmountOverride(undefined);
            }}>
              {currencies.map((code) => <option key={code} value={code}>{code}</option>)}
              {!currencies.includes(group.baseCurrency) && <option value={group.baseCurrency}>{group.baseCurrency}</option>}
            </select>
            <label htmlFor={`${id}-currency`} className="text-body-secondary">Currency</label>
          </div>
        </div>
        {amount !== "" && !validAmount && <p id={`${id}-amount-error`} className="text-danger mb-0">
          Enter a positive amount in the supported range with at most {fractionDigits} decimal places.
        </p>}
        <div className="form-floating">
          <input id={`${id}-date`} type="date" className="form-control" value={date} required max="9999-12-31"
            onChange={(event) => setDate(event.target.value)} />
          <label htmlFor={`${id}-date`} className="text-body-secondary">Payment date</label>
        </div>
        <div className="form-floating">
          <input id={`${id}-note`} className="form-control" value={note} placeholder=" " maxLength={200} onChange={(event) => setNote(event.target.value)} />
          <label htmlFor={`${id}-note`} className="text-body-secondary">Note (optional)</label>
        </div>
      </fieldset>
      <div className="d-grid d-sm-flex justify-content-sm-center mt-3">
        <button type="submit" className="btn btn-secondary touch-target-btn" disabled={!canSubmit}>
          {submitting ? "Recording payment…" : "Record Payment"}
        </button>
      </div>
      {error && <div className="mt-3"><ErrorNotif message={error} /></div>}
    </form>
  );
}

function AddPaymentModal({ openGroup, currentUser, initialGroupId, initialRecipientId, onPaymentRecorded, ...controls }: AddPaymentModalProps) {
  const [submitting, setSubmitting] = useState(false);
  return (
    <AddTransactionModal {...controls} initialGroupId={initialGroupId} kind="payment" busy={submitting}>
      {(group) => <PaymentForm key={group.id} group={group}
        openGroup={group.id === openGroup?.id ? openGroup : null}
        currentUser={currentUser} initialRecipientId={group.id === initialGroupId ? initialRecipientId : undefined}
        submitting={submitting} onSubmitting={setSubmitting} onPaymentRecorded={onPaymentRecorded} />}
    </AddTransactionModal>
  );
}

export default AddPaymentModal;
