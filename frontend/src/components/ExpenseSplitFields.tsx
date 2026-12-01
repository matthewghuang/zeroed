import { useId } from "react";
import type { ExpenseSplitType } from "../api";
import { splitValue } from "../expenseSplits";
import AllocationBar from "./AllocationBar";
import ErrorNotif from "./ErrorNotif";

const splitLabels: Record<ExpenseSplitType, string> = {
  equal: "Equal",
  percentage: "Percentage",
  ratio: "Ratio",
  exact: "Exact amount",
};
const allocationColors = ["#b98bea", "#60c6b6", "#e9a568", "#88b3f3", "#e589ac", "#c3c673", "#c99c91", "#a4c8de", "#e1bd7b", "#9ecb8c"];

function allocationColor(index: number) {
  return allocationColors[index % allocationColors.length];
}

interface SplitFieldsProps {
  type: ExpenseSplitType;
  currency: string;
  baseCurrency: string;
  rows: { id: number; name: string; savedAmount?: string }[] | null;
  membersError?: string;
  selected: Set<number>;
  error: string;
  custom: {
    entries: { userId: number; value: string }[];
    units: number[] | null;
    total: number;
    digits: number;
    onValuesChange: (entries: [number, string][]) => void;
    onEvenSplit?: () => void;
  } | null;
  onTypeChange: (type: ExpenseSplitType) => void;
  onParticipantChange: (id: number, checked: boolean) => void;
}

export default function ExpenseSplitFields({ type, currency, baseCurrency, rows, membersError, selected, error, custom, onTypeChange, onParticipantChange }: SplitFieldsProps) {
  const typeId = useId();
  const errorId = useId();
  const unit = type === "percentage" ? "%" : type === "ratio" ? "weight" : currency;
  const hint = type === "percentage" ? "Shares must add up to 100%."
    : type === "ratio" ? "Enter whole-number weights. A weight of 2 gets twice the share of a weight of 1."
      : `Shares must add up to the expense amount in ${currency}.`;
  const entryIndexes = new Map(custom?.entries.map(({ userId }, index) => [userId, index]));

  return (
    <fieldset className="mt-3">
      <legend className="fs-6 fw-semibold mb-2">Split among members</legend>
      <div className="form-floating mb-2">
        <select id={typeId} className="form-select" value={type}
          onChange={(event) => onTypeChange(event.target.value as ExpenseSplitType)}>
          {Object.entries(splitLabels).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
        </select>
        <label htmlFor={typeId} className="text-body-secondary">Split type</label>
      </div>
      {rows === null && (membersError
        ? <ErrorNotif message={membersError} />
        : <p className="text-white-50 mb-0" role="status">Loading group members…</p>)}
      {rows && custom && (
        <>
          <p className="small text-white-50 mb-1">{hint}</p>
          <AllocationBar names={rows.filter((row) => selected.has(row.id)).map((row) => row.name)}
            units={custom.units} total={custom.total} digits={custom.digits} colorFor={allocationColor}
            formatValue={(units) => `${splitValue(units, custom.digits, type === "exact")}${unit === "%" ? "%" : ` ${unit}`}`}
            onChange={(index, left, right) => custom.onValuesChange([
              [custom.entries[index].userId, splitValue(left, custom.digits, type === "exact")],
              [custom.entries[index + 1].userId, splitValue(right, custom.digits, type === "exact")],
            ])} />
        </>
      )}
      {rows?.map(({ id, name, savedAmount }) => {
        const index = entryIndexes.get(id);
        return (
          <div key={id} className="split-member-row">
            <label className="split-checkbox-row text-break">
              <input type="checkbox" className="form-check-input" checked={selected.has(id)}
                onChange={(event) => onParticipantChange(id, event.target.checked)} />
              {index !== undefined && <span aria-hidden="true" className="split-member-color" style={{ backgroundColor: allocationColor(index) }} />}
              <span>{name}</span>
            </label>
            {custom && index !== undefined && (
              <div className="input-group input-group-sm split-value-field">
                <input className="form-control" type="text" inputMode={custom.digits ? "decimal" : "numeric"}
                  aria-label={`Share for ${name} (${unit})`} aria-describedby={error ? errorId : undefined}
                  value={custom.entries[index].value} onChange={(event) => custom.onValuesChange([[id, event.target.value]])} />
                <span className="input-group-text" aria-hidden="true">{unit}</span>
              </div>
            )}
            {savedAmount !== undefined && (
              <small className="split-saved-amount text-white-50">Saved share: <span>{savedAmount} {baseCurrency}</span></small>
            )}
          </div>
        );
      })}
      {rows && error && <p id={errorId} className="split-error small mt-2 mb-0" role="alert">{error}</p>}
      {rows && custom?.onEvenSplit && (
        <button type="button" className="btn btn-outline-light btn-sm touch-target-btn mt-2" onClick={custom.onEvenSplit}>Split evenly</button>
      )}
    </fieldset>
  );
}
