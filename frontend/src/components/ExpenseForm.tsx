import { useEffect, useId, useMemo, useRef, useState, type FormEvent } from "react";
import axios from "axios";
import api, { type Expense, type ExpenseSplitType } from "../api";
import currencies from "../currencies";
import { DEFAULT_EXPENSE_CATEGORY, expenseCategories, type ExpenseCategory } from "../expenseCategories";
import { cashConversion, currencyDigits, evenShare, previewCashShares, rescaleAmount, splitUnits, splitValue } from "../expenseSplits";
import ExpenseSplitFields from "./ExpenseSplitFields";
import LoginNotif from "./ErrorNotif";
import memberLabel from "../memberLabel";

interface Member {
  id: number;
  email: string;
}

type Quote = Pick<Expense, "baseCurrency" | "convertedAmount" | "exchangeRate" | "rateDate" | "amount" | "currency">;
const PERCENTAGE_DIGITS = 4;
const PERCENTAGE_TOTAL = 100 * 10 ** PERCENTAGE_DIGITS;

function requestError(error: unknown, fallback: string) {
  if (!axios.isAxiosError<{ message?: string; fields?: Record<string, string> }>(error)) return fallback;
  const data = error.response?.data;
  return Object.entries(data?.fields ?? {}).map(([field, message]) => `${field}: ${message}`).join("; ")
    || data?.message || fallback;
}

interface ExpenseFormProps {
  groupId: number;
  baseCurrency: string;
  members: Member[] | null;
  membersError?: string;
  currentUserEmail: string | null;
  expense: Expense | null;
  onExpenseCreated: (expense?: Expense) => void;
  onExpenseDeleted?: (expenseId: number) => void;
}

function ExpenseForm({ groupId, baseCurrency, members, membersError, currentUserEmail, expense, onExpenseCreated, onExpenseDeleted }: ExpenseFormProps) {
  const [description, setDescription] = useState(expense?.description ?? "");
  const title = description.trim();
  const isEditing = expense !== null;
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const categoryId = useId();
  const [selectedCategory, setSelectedCategory] = useState<ExpenseCategory>();
  const [suggestion, setSuggestion] = useState<{ title: string; category: ExpenseCategory }>();
  const [isCategorizing, setIsCategorizing] = useState(false);
  const suggestedCategory = suggestion?.title === title ? suggestion.category : undefined;
  const category = selectedCategory ?? expense?.category ?? suggestedCategory ?? "";
  const [amountOverride, setAmount] = useState<string>();
  const [currencyOverride, setCurrencyOverride] = useState<string>();
  const currency = currencyOverride ?? expense?.currency ?? baseCurrency;
  const currencyPrecision = currencyDigits(currency);
  const amount = amountOverride ?? (expense
    ? currency === expense.currency ? expense.amount : rescaleAmount(expense.amount, currencyPrecision)
    : "");
  const [date, setDate] = useState(() => {
    if (expense) return expense.date;
    const today = new Date();
    const month = String(today.getMonth() + 1).padStart(2, "0");
    const day = String(today.getDate()).padStart(2, "0");
    return `${today.getFullYear()}-${month}-${day}`;
  });
  const [splitType, setSplitType] = useState<ExpenseSplitType>(expense?.splitType ?? "equal");
  const [memberSelection, setMemberSelection] = useState<{
    groupId: number;
    paidBy?: number | "";
    participantIds?: number[];
    splitValues?: Partial<Record<Exclude<ExpenseSplitType, "equal">, Map<number, string>>>;
  }>(() => ({ groupId }));
  const paidByUserId = memberSelection.paidBy ?? expense?.paidBy.id
    ?? members?.find((member) => member.email === currentUserEmail)?.id ?? "";
  const defaultParticipantIds = useMemo(
    () => expense?.splits.map((split) => split.userId) ?? members?.map((member) => member.id) ?? [],
    [expense, members],
  );
  const participantIds = memberSelection.participantIds ?? defaultParticipantIds;
  const savedSplits = useMemo(() => new Map(expense?.splits.map((split) => [split.userId, split])), [expense]);
  const selected = new Set(participantIds);
  const currentIds = new Set(members?.map(({ id }) => id));
  const rows = members && [
    ...members.map(({ id, email }) => ({ id, name: memberLabel(email, currentUserEmail) })),
    ...expense?.splits.filter(({ userId }) => !currentIds.has(userId)).map(({ userId }) =>
      ({ id: userId, name: `Former member #${userId}` })) ?? [],
  ];
  const selectedRows = rows?.filter(({ id }) => selected.has(id)) ?? [];
  const [quote, setQuote] = useState<Quote | null>(expense);
  const [quoteLoading, setQuoteLoading] = useState(false);
  const [quoteError, setQuoteError] = useState("");
  const [quoteAttempt, setQuoteAttempt] = useState(0);
  const [errorMessage, setErrorMessage] = useState("");
  const quoteSequence = useRef(0);

  if (memberSelection.groupId !== groupId) {
    setMemberSelection({ groupId });
    setQuote(null);
    setQuoteError("");
    setErrorMessage("");
  }

  const typeChanged = splitType !== (expense?.splitType ?? "equal");
  const participantsChanged = !expense || selected.size !== savedSplits.size || !participantIds.every((id) => savedSplits.has(id));
  const digits = splitType === "exact" ? currencyPrecision : splitType === "percentage" ? PERCENTAGE_DIGITS : 0;
  const exactAmount = splitType === "exact" ? splitUnits(amount, digits) : null;
  const expectedTotal = splitType === "exact" ? exactAmount : splitType === "percentage" ? PERCENTAGE_TOTAL : null;
  const evenInput = (index: number) => splitType === "exact" ? ""
    : splitValue(evenShare(PERCENTAGE_TOTAL, selectedRows.length, index), PERCENTAGE_DIGITS);
  const draft = splitType === "equal" ? undefined : memberSelection.splitValues?.[splitType];
  const entries: { userId: number; value: string; placeholder?: string }[] = splitType === "equal" ? [] : selectedRows.map(({ id }, index) => {
    let saved = typeChanged ? undefined : savedSplits.get(id)?.value;
    if (saved !== undefined && splitType === "exact" && currency !== expense?.currency) {
      saved = rescaleAmount(saved, digits);
    }
    const value = draft?.get(id) ?? saved ?? (splitType === "percentage" && (draft || (!typeChanged && expense)) ? "0" : evenInput(index));
    return { userId: id, value };
  });
  const parsed = entries.map(({ value }) => splitUnits(value, digits));
  if (exactAmount !== null) {
    let remaining = exactAmount;
    let blanks = 0;
    for (let index = 0; index < entries.length; index++) {
      if (entries[index].value === "") {
        blanks++;
      } else {
        const units = parsed[index];
        if (units === null) {
          remaining = -1;
          break;
        }
        remaining -= units;
      }
    }
    if (remaining >= 0 && blanks > 0) {
      let blankIndex = 0;
      for (let index = 0; index < entries.length; index++) {
        const entry = entries[index];
        if (entry.value !== "") continue;
        const units = evenShare(remaining, blanks, blankIndex++);
        parsed[index] = units;
        entry.placeholder = splitValue(units, digits, true);
      }
    }
  }
  const units = parsed.every((value) => value !== null) ? parsed : null;
  const total = units?.reduce((sum, value) => sum + value, 0) ?? 0;
  const customValid = units !== null && total > 0 && total === expectedTotal;
  const replaceCustom = splitType !== "equal" && (typeChanged || participantsChanged || entries.some(({ userId, value, placeholder }) =>
    splitUnits(placeholder ?? value, 4) !== splitUnits(savedSplits.get(userId)?.value ?? "", 4)));
  const replaceEqual = splitType === "equal" && participantsChanged;
  let splitError = "";
  if (selected.size === 0) {
    splitError = "Choose at least one participant.";
  } else if ((replaceCustom || replaceEqual) && participantIds.some((id) => !currentIds.has(id))) {
    splitError = "Deselect former members before replacing the split.";
  } else if (splitType === "exact" && exactAmount !== null && !customValid) {
    const changedAmountOrCurrency = expense?.splitType === "exact" && (amount !== expense.amount || currency !== expense.currency);
    const detail = `Use nonnegative amounts in ${currency} with at most ${digits} decimal places that add up to ${amount} ${currency}.`;
    splitError = changedAmountOrCurrency ? `To save the new amount or currency, replace the shares. ${detail}` : detail;
  } else if (splitType === "percentage" && !customValid) {
    splitError = "Enter nonnegative percentages with at most four decimal places that add up to 100%.";
  }
  const activeQuote = quote?.amount === amount && quote.currency === currency ? quote : null;
  const canSubmit = members !== null && activeQuote && !quoteLoading && !quoteError && !splitError
    && (splitType === "equal" || customValid);

  const cashCurrency = activeQuote?.baseCurrency ?? currency;
  const showCash = splitType !== "exact" || currency !== cashCurrency;
  const useSavedCash = activeQuote === expense && expense !== null && !typeChanged && !participantsChanged && !replaceCustom;
  const estimatedCash = splitType !== "equal" && !customValid;
  let projectedCash: Map<number, string> | undefined;
  if (showCash && !useSavedCash && selectedRows.length > 0) {
    const originalUnits = currency === cashCurrency ? splitUnits(amount, currencyPrecision) : null;
    const cashTotal = originalUnits !== null && originalUnits > 0 ? BigInt(originalUnits)
      : activeQuote ? BigInt(activeQuote.convertedAmount.replace(".", "")) : null;
    if (cashTotal !== null) {
      const baseDigits = currencyDigits(cashCurrency);
      const weights = splitType === "percentage" ? {
        units: estimatedCash ? parsed.map((value) => value !== null && value <= PERCENTAGE_TOTAL ? value : null) : parsed,
        factor: cashTotal,
        divisor: BigInt(PERCENTAGE_TOTAL),
        balanced: customValid,
      } : splitType === "exact" && activeQuote ? {
        units: parsed,
        ...cashConversion(activeQuote.exchangeRate, currencyPrecision, baseDigits),
        balanced: customValid,
      } : undefined;
      projectedCash = previewCashShares(selectedRows, cashTotal, baseDigits, weights);
    }
  }
  const cashFor = (id: number) => useSavedCash ? savedSplits.get(id)?.amount : projectedCash?.get(id);

  const changeValues = (changes: [number, string][]) => {
    if (splitType === "equal") return;
    const next = new Map(draft);
    if (!draft && splitType === "percentage") {
      for (const { userId, value } of entries) next.set(userId, value);
    }
    for (const [id, value] of changes) next.set(id, value);
    setMemberSelection({ ...memberSelection, splitValues: { ...memberSelection.splitValues, [splitType]: next } });
  };

  const changeParticipant = (userId: number, checked: boolean) => {
    setMemberSelection({
      ...memberSelection,
      participantIds: checked ? [...participantIds, userId] : participantIds.filter((id) => id !== userId),
    });
  };

  useEffect(() => {
    if (isEditing || selectedCategory || title.length < 3 || title.length > 200) return;

    const controller = new AbortController();
    const { signal } = controller;
    const timer = window.setTimeout(async () => {
      setIsCategorizing(true);
      try {
        await api.get("/api/auth/csrf", { signal });
        if (signal.aborted) return;
        const { data } = await api.post<{ category: string }>("/api/expenses/classify", { title }, { signal });
        if (!signal.aborted) {
          const match = expenseCategories.find((value) => value === data?.category);
          setSuggestion({ title, category: match ?? DEFAULT_EXPENSE_CATEGORY });
        }
      } catch {
        // Classification is optional. The user can still choose a category or save.
      } finally {
        if (!signal.aborted) setIsCategorizing(false);
      }
    }, 900);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
      setIsCategorizing(false);
    };
  }, [isEditing, selectedCategory, title]);

  useEffect(() => {
    const sequence = ++quoteSequence.current;
    setQuoteError("");
    if (expense && amount === expense.amount && currency === expense.currency) {
      setQuote(expense);
      setQuoteLoading(false);
      return;
    }
    setQuote(null);
    if (!amount.trim() || !currency) {
      setQuoteLoading(false);
      return;
    }
    setQuoteLoading(true);
    const timer = window.setTimeout(async () => {
      try {
        const path = expense ? `/api/expenses/${expense.id}/quote` : `/api/groups/${groupId}/expenses/quote`;
        await api.get("/api/auth/csrf");
        const response = await api.post<Quote>(path, { amount, currency });
        if (quoteSequence.current === sequence) setQuote({ ...response.data, amount, currency });
      } catch (error: unknown) {
        if (quoteSequence.current === sequence) setQuoteError(requestError(error, "Unable to get an exchange-rate quote. Please retry."));
      } finally {
        if (quoteSequence.current === sequence) setQuoteLoading(false);
      }
    }, 250);
    return () => {
      window.clearTimeout(timer);
      if (quoteSequence.current === sequence) quoteSequence.current += 1;
    };
  }, [amount, currency, groupId, expense?.id, quoteAttempt]);

  const handleForm = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!canSubmit) return;
    try {
      setErrorMessage("");
      await api.get("/api/auth/csrf");
      const payload = {
        description,
        ...(!expense || category !== expense.category ? { category: category || DEFAULT_EXPENSE_CATEGORY } : {}),
        ...(!expense || (amountOverride !== undefined && amountOverride !== expense.amount) ? { amount } : {}),
        ...(!expense || currency !== expense.currency ? { currency } : {}),
        ...(date && date !== expense?.date ? { date } : {}),
        ...(paidByUserId !== "" && paidByUserId !== expense?.paidBy.id ? { paidByUserId } : {}),
        ...(typeChanged ? { splitType } : {}),
        ...(replaceEqual ? { participantIds } : {}),
        ...(replaceCustom ? { splits: entries.map(({ userId, value, placeholder }) => ({ userId, value: placeholder ?? value })) } : {}),
      };
      if (expense) {
        const response = await api.patch<Expense>(`/api/expenses/${expense.id}`, payload);
        onExpenseCreated(response.data);
      } else {
        await api.post(`/api/groups/${groupId}/expenses`, payload);
        onExpenseCreated();
      }
    } catch (error: unknown) {
      setErrorMessage(requestError(error, "Expense could not be saved. Your entries are still here."));
    }
  };

  const handleDelete = async () => {
    if (!expense || deleting) return;
    try {
      setDeleting(true);
      setErrorMessage("");
      await api.get("/api/auth/csrf");
      await api.delete(`/api/expenses/${expense.id}`);
      onExpenseDeleted?.(expense.id);
    } catch (error:unknown) {
      setErrorMessage(requestError(error, "Expense could not be deleted."));
      setConfirmDelete(false);
    } finally {
      setDeleting(false)
    }
  }

  return (
    <div className="group-container zeroed-form-card card border border-secondary text-white mb-3 shadow-lg p-3 p-md-4 overflow-auto" style={{ maxHeight: "100%" }}>
      <form onSubmit={handleForm}>
        {expense && <h2 className="h4 mb-3">Edit Expense</h2>}
        <div className="form-group">
          <div className="d-grid gap-2">
            <div className="form-floating">
              <input id="description" className="form-control" placeholder=" " value={description} onChange={(e) => setDescription(e.target.value)} />
              <label htmlFor="description" className="text-body-secondary">Description:</label>
            </div>
            <div className="form-floating">
              <select id={categoryId} className="form-select" value={category}
                onChange={(e) => setSelectedCategory(e.target.value as ExpenseCategory)}>
                <option value="" disabled>Select a category (defaults to {DEFAULT_EXPENSE_CATEGORY})</option>
                {expenseCategories.map((value) => <option key={value} value={value}>{value}</option>)}
              </select>
              <label htmlFor={categoryId} className="text-body-secondary">Category:</label>
              <div className={isCategorizing ? "d-flex align-items-center gap-2 mt-2 small" : "visually-hidden"} role="status">
                {isCategorizing ? (
                  <>
                    <span className="spinner-border spinner-border-sm" aria-hidden="true" />
                    <span>Categorizing…</span>
                  </>
                ) : !selectedCategory && suggestedCategory && `Suggested category: ${suggestedCategory}.`}
              </div>
            </div>
            <div className="expense-amount-fields d-grid gap-2">
              <div className="form-floating">
                <input type="number" min="0" step="any" id="amount" className="form-control" value={amount} placeholder="0.00" onChange={(e) => setAmount(e.target.value)} required />
                <label htmlFor="amount" className="text-body-secondary">Amount ({currency}):</label>
              </div>
              <div className="form-floating">
                <select id="currency" className="form-select" value={currency} onChange={(e) => setCurrencyOverride(e.target.value)}>
                  {currencies.map((code) => <option key={code} value={code}>{code}</option>)}
                  {!currencies.includes(currency) && <option value={currency}>{currency}</option>}
                </select>
                <label htmlFor="currency" className="text-body-secondary">Currency:</label>
              </div>
            </div>
            {quoteLoading && <p className="mb-0" role="status">Getting exchange rate…</p>}
            {quoteError && (
              <div>
                <LoginNotif message={quoteError} />
                <button type="button" className="btn btn-outline-light btn-sm touch-target-btn mt-2" onClick={() => setQuoteAttempt((attempt) => attempt + 1)}>Retry quote</button>
              </div>
            )}
            {activeQuote && (
              <div aria-live="polite">
                <p className="mb-1">Converted total: <strong>{activeQuote.convertedAmount} {activeQuote.baseCurrency}</strong></p>
                {currency !== activeQuote.baseCurrency && <small>Rate: {activeQuote.exchangeRate} ({currency} to {activeQuote.baseCurrency}), effective {activeQuote.rateDate}</small>}
              </div>
            )}
            <div className="form-floating">
              <input type="date" id="date" className="form-control" value={date} onChange={(e) => setDate(e.target.value)} />
              <label htmlFor="date" className="text-body-secondary">Expense date:</label>
            </div>
            <div className="form-floating">
              <select id="paidBy" className="form-select" value={paidByUserId} disabled={members === null} required
                onChange={(e) => setMemberSelection({ ...memberSelection, paidBy: e.target.value ? Number(e.target.value) : "" })}>
                <option value="">Select member…</option>
                {members?.map((member) => (
                  <option key={member.id} value={member.id}>{memberLabel(member.email, currentUserEmail)}</option>
                ))}
                {expense && !members?.some((member) => member.id === expense.paidBy.id) && (
                  <option value={expense.paidBy.id}>{memberLabel(expense.paidBy.email, currentUserEmail)} (former member)</option>
                )}
              </select>
              <label htmlFor="paidBy" className="text-body-secondary">Paid by:</label>
            </div>
          </div>
          <ExpenseSplitFields type={splitType} currency={currency} cashCurrency={cashCurrency}
            rows={rows} membersError={membersError} selected={selected} error={splitError}
            cashFor={showCash ? cashFor : undefined} estimatedCash={!useSavedCash && estimatedCash}
            onTypeChange={setSplitType} onParticipantChange={changeParticipant}
            custom={splitType === "equal" ? null : {
              entries, units: customValid ? units : null, total, digits, onValuesChange: changeValues,
              onEvenSplit: expectedTotal !== null && selectedRows.length > 1
                ? () => changeValues(selectedRows.map(({ id }, index) => [id, evenInput(index)]))
                : undefined,
            }} />
        </div>
        <div className="d-grid d-sm-flex justify-content-sm-center mt-3 mb-3">
          <button type="submit" className="btn btn-secondary touch-target-btn" disabled={!canSubmit}>
            {expense ? "Save Changes" : "Create Expense"}
          </button>
        </div>
        {expense && (
          <div className="d-grid d-sm-flex justify-content-sm-center mt-3 mb-3">
            {!confirmDelete ? (
              <button
                type="button"
                className="btn btn-outline-danger touch-target-btn"
                disabled={deleting}
                onClick={() => setConfirmDelete(true)}
              >
                Delete Expense
              </button>
            ) : (
              <>
                <button
                  type="button"
                  className="btn btn-danger touch-target-btn"
                  disabled={deleting}
                  onClick={handleDelete}
                >
                  {deleting ? "Deleting..." : "Confirm Delete"}
                </button>
                <button
                  type="button"
                  className="btn btn-outline-secondary touch-target"
                  disabled={deleting}
                  onClick={() => setConfirmDelete(false)}
                >
                  Cancel
                </button>
              </>
            )}
          </div>
        )}
        {errorMessage && <LoginNotif message={errorMessage} />}
      </form>
    </div>
  );
}

export default ExpenseForm;
