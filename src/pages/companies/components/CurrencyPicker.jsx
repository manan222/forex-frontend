import React from "react";
import { Check, Lock, X } from "lucide-react";
import { accountLabel } from "../../../staticData/data.js";

const frequent = ["USD", "UGX", "AED", "EUR", "GBP", "CNY", "JPY"];
const names = new Intl.DisplayNames(["en"], { type: "currency" });

// Currency accounts of a company. `saved` are the ones it already has: they
// can hold postings, so they are locked. New ones can be checked and unchecked
// until the company is saved. `codes` are the currencies offered.
export function CurrencyPicker({
  accountName,
  codes,
  selected,
  saved,
  onChange,
}) {
  const has = (list, code) => list.some((row) => row.currency === code);
  const remaining = codes.filter((code) => !has(selected, code)).sort();
  // Currencies picked from the dropdown get a button too, to uncheck them.
  const shown = [
    ...new Set([
      ...frequent.filter((code) => codes.includes(code)),
      ...selected.map((row) => row.currency),
    ]),
  ];
  function toggle(code) {
    if (!code || has(saved, code)) return;
    onChange(
      has(selected, code)
        ? selected.filter((row) => row.currency !== code)
        : [...selected, { currency: code, balance: 0 }],
    );
  }
  return (
    <>
      <div className="company-intro">
        <h3>Currency accounts</h3>
        <small>{selected.length} selected</small>
      </div>
      <div className="currency-bar">
        {shown.map((code) => (
          <button
            type="button"
            key={code}
            aria-pressed={has(selected, code)}
            disabled={has(saved, code)}
            title={
              has(saved, code)
                ? "Existing account · Cannot be removed"
                : undefined
            }
            onClick={() => toggle(code)}
          >
            {has(saved, code) ? <Lock /> : has(selected, code) && <Check />}
            {code}
          </button>
        ))}
        <select
          aria-label="Add currency"
          value=""
          disabled={!remaining.length}
          onChange={(e) => toggle(e.target.value)}
        >
          <option value="">More currencies</option>
          {remaining.map((code) => (
            <option value={code} key={code}>
              {code} · {names.of(code)}
            </option>
          ))}
        </select>
      </div>
      {saved.length > 0 && (
        <small>
          Existing currency accounts are locked. You can add new ones, and
          uncheck them until you save.
        </small>
      )}
      <div className="company-preview" aria-live="polite">
        {!selected.length && (
          <small>
            Select one or more currencies to open separate accounts.
          </small>
        )}
        {selected.map(({ currency }) => (
          <span key={currency}>
            {accountLabel(accountName?.trim() || "Account name", currency)}
            {!has(saved, currency) && (
              <button
                type="button"
                aria-label={"Remove " + currency}
                onClick={() => toggle(currency)}
              >
                <X />
              </button>
            )}
          </span>
        ))}
      </div>
    </>
  );
}
