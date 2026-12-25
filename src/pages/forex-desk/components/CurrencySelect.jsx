import React from "react";
import { codes } from "../../../staticData/data.js";

const names = new Intl.DisplayNames(["en-US"], { type: "currency" });
const groups = {
  "Major currencies": [
    "USD",
    "EUR",
    "GBP",
    "JPY",
    "CHF",
    "CAD",
    "AUD",
    "NZD",
    "CNY",
  ],
  "East Africa": ["KES", "TZS", "RWF"],
};
const grouped = Object.values(groups).flat();
groups["Other currencies"] = codes
  .filter((code) => code !== "UGX" && !grouped.includes(code))
  .sort();

// The currency traded against the shilling.
export function CurrencySelect({ value, onChange }) {
  return (
    <label>
      Foreign currency
      <select value={value} onChange={(e) => onChange(e.target.value)}>
        {Object.entries(groups).map(([group, list]) => (
          <optgroup key={group} label={group}>
            {list.map((code) => (
              <option key={code} value={code}>
                {code} — {names.of(code)}
              </option>
            ))}
          </optgroup>
        ))}
      </select>
    </label>
  );
}
