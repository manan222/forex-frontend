import React from "react";
import { Plus, X } from "lucide-react";
import { Field } from "../../../components/Field.jsx";
import { SearchSelect } from "../../../components/SearchSelect.jsx";

// "5-10-01 · Rent" as a choice of the searchable dropdown.
function accountChoice(name) {
  const [code, ...rest] = name.split(" · ");
  return { name, code, display: rest.join(" · ") || name };
}

// Account or bank lines that make up a transaction amount. `onChange` gets an
// updater function, so two edits in one tick cannot overwrite each other.
export function LineBreakdown({
  title,
  accountLabel,
  accounts,
  currency,
  lines = [],
  summed,
  search,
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
          {summed ? (
            <SearchSelect
              label={accountLabel}
              placeholder="Select account"
              options={accounts.map(accountChoice)}
              value={line.account || ""}
              onChange={(account) => setLine(i, { account })}
              // `search` asks the server; without it only `accounts` are searched.
              search={
                search &&
                (async (text) => (await search(text)).map(accountChoice))
              }
              required
            />
          ) : (
            <Field
              label={accountLabel}
              options={accounts}
              value={line.account}
              onChange={(account) => setLine(i, { account })}
            />
          )}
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
