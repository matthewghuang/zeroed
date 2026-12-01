import { useId } from "react";
import type { ExpenseSplitType } from "../api";
import { splitValue } from "../expenseSplits";
import AllocationBar from "./AllocationBar";
import ErrorNotif from "./ErrorNotif";

const splitOptions: { value: ExpenseSplitType; label: string }[] = [
  { value: "equal", label: "Equal" },
  { value: "percentage", label: "Percentage" },
  { value: "exact", label: "Exact amount" },
];
const allocationColors = ["#b98bea", "#60c6b6", "#e9a568", "#88b3f3", "#e589ac", "#c3c673", "#c99c91", "#a4c8de", "#e1bd7b", "#9ecb8c"];

function allocationColor(index: number) {
  return allocationColors[index % allocationColors.length];
}

interface SplitFieldsProps {
  type: ExpenseSplitType;
  currency: string;
  cashCurrency: string;
  rows: { id: number; name: string }[] | null;
  membersError?: string;
  selected: Set<number>;
  error: string;
  cashFor?: (id: number) => string | undefined;
  estimatedCash: boolean;
  custom: {
    entries: { userId: number; value: string; placeholder?: string }[];
    units: number[] | null;
    total: number;
    digits: number;
    onValuesChange: (entries: [number, string][]) => void;
    onEvenSplit?: () => void;
  } | null;
  onTypeChange: (type: ExpenseSplitType) => void;
  onParticipantChange: (id: number, checked: boolean) => void;
}

export default function ExpenseSplitFields({ type, currency, cashCurrency, rows, membersError, selected, error, cashFor, estimatedCash, custom, onTypeChange, onParticipantChange }: SplitFieldsProps) {
  const typeId = useId();
  const hintId = useId();
  const errorId = useId();
  const unit = type === "percentage" ? "%" : currency;
  const hint = type === "percentage" ? "Shares must add up to 100%."
    : `Blank shares split the remaining amount in ${currency} evenly.`;
  const entryIndexes = new Map(custom?.entries.map(({ userId }, index) => [userId, index]));

  return (
    <fieldset className="mt-3">
      <legend className="fs-6 fw-semibold mb-2">Split among members</legend>
      <p id={typeId} className="small text-white-50 mb-1">Split type</p>
      <div className="btn-group btn-group-sm w-100 mb-2" role="group" aria-labelledby={typeId}>
        {splitOptions.map(({ value, label }) => (
          <button key={value} type="button" aria-pressed={type === value}
            className={`btn touch-target-btn ${type === value ? "btn-zeroed-primary" : "btn-outline-light"}`}
            onClick={() => onTypeChange(value)}>{label}</button>
        ))}
      </div>
      {rows === null && (membersError
        ? <ErrorNotif message={membersError} />
        : <p className="text-white-50 mb-0" role="status">Loading group members…</p>)}
      {rows && custom && (
        <>
          <p id={hintId} className="small text-white-50 mb-1">{hint}</p>
          <AllocationBar names={rows.filter((row) => selected.has(row.id)).map((row) => row.name)}
            units={custom.units} total={custom.total} digits={custom.digits} colorFor={allocationColor}
            step={type === "percentage" ? 10 ** custom.digits : undefined}
            formatValue={(units) => `${splitValue(units, custom.digits, type === "exact")}${unit === "%" ? "%" : ` ${unit}`}`}
            onChange={(index, left, right) => custom.onValuesChange([
              [custom.entries[index].userId, splitValue(left, custom.digits, type === "exact")],
              [custom.entries[index + 1].userId, splitValue(right, custom.digits, type === "exact")],
            ])} />
        </>
      )}
      {rows && (
        <ul className="list-unstyled mb-0" role="list">
          {rows.map(({ id, name }) => {
            const checked = selected.has(id);
            const index = entryIndexes.get(id);
            const entry = index === undefined ? undefined : custom?.entries[index];
            const cash = checked ? cashFor?.(id) : undefined;
            return (
              <li key={id} className="split-member-row">
                <label className="split-checkbox-row text-break">
                  <input type="checkbox" className="form-check-input" checked={checked}
                    onChange={(event) => onParticipantChange(id, event.target.checked)} />
                  {index !== undefined && <span aria-hidden="true" className="split-member-color" style={{ backgroundColor: allocationColor(index) }} />}
                  <span>{name}</span>
                </label>
                {checked && (
                  <div className="split-member-allocation">
                    {custom && entry && (
                      <div className="input-group input-group-sm split-value-field">
                        <input className="form-control" type="text" inputMode={custom.digits ? "decimal" : "numeric"}
                          aria-label={`Share for ${name} (${unit})`} aria-describedby={error ? errorId : type === "exact" ? hintId : undefined}
                          value={entry.value} placeholder={entry.placeholder} onChange={(event) => custom.onValuesChange([[id, event.target.value]])} />
                        <span className="input-group-text" aria-hidden="true">{unit}</span>
                      </div>
                    )}
                    {cashFor && (
                      <strong className="split-cash-amount">
                        {cash === undefined
                          ? <><span aria-hidden="true">—</span><span className="visually-hidden">Cash share unavailable</span></>
                          : `${estimatedCash ? "≈ " : ""}${cash} ${cashCurrency}`}
                      </strong>
                    )}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
      {rows && error && <p id={errorId} className="split-error small mt-2 mb-0" role="alert">{error}</p>}
      {rows && custom?.onEvenSplit && (
        <button type="button" className="btn btn-outline-light btn-sm touch-target-btn mt-2" onClick={custom.onEvenSplit}>Split evenly</button>
      )}
    </fieldset>
  );
}
