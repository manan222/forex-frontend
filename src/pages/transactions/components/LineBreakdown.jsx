import React from "react";
import { Plus, X } from "lucide-react";
import { Field } from "../../../components/Field.jsx";

// Account or bank lines that make up a transaction amount. `onChange` gets an
// updater function, so two edits in one tick cannot overwrite each other.
export function LineBreakdown({
  title,
  accountLabel,
  accounts,
  currency,
  lines = [],
  summed,
  onChange,
}) {
  const setLine = (index, patch) =>
    onChange((list) =>
      list.map((line, i) => (i === index ? { ...line, ...patch } : line)),
    );
  return (
    <div className="full allocations">
      <header>
        <div>
          <b>{title}</b>
          {summed && (
            <small id="breakdown-hint">
              Amount is the total of these lines.
            </small>
          )}
        </div>
        <button
          type="button"
          className="outline"
          onClick={() =>
            onChange((list) => [...list, { account: "", amount: "" }])
          }
        >
          <Plus />
          Add line
        </button>
      </header>
      {lines.map((line, i) => (
        <div className="flex" key={i}>
          <Field
            label={accountLabel}
            options={accounts}
            value={line.account}
            onChange={(account) => setLine(i, { account })}
          />
          <Field
            label={"Amount · " + currency}
            type="amount"
            min={0.01}
            value={line.amount}
            onChange={(amount) => setLine(i, { amount })}
          />
          <button
            type="button"
            aria-label="Remove line"
            disabled={summed && lines.length === 1}
            onClick={() => onChange((list) => list.filter((_, j) => j !== i))}
          >
            <X />
          </button>
        </div>
      ))}
    </div>
  );
}
