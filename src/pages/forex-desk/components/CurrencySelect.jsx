import React from "react";

const names = new Intl.DisplayNames(["en-US"], { type: "currency" });
const known = {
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
const grouped = Object.values(known).flat();

// The offered `codes` by group. The shilling is the other side of the trade.
const groupsOf = (codes) =>
  Object.entries({
    ...known,
    "Other currencies": codes
      .filter((code) => code !== "UGX" && !grouped.includes(code))
      .sort(),
  })
    .map(([group, list]) => [group, list.filter((x) => codes.includes(x))])
    .filter(([, list]) => list.length);

// The currency traded against the shilling.
export function CurrencySelect({ codes, value, onChange }) {
  return (
    <label>
      Foreign currency
      <select value={value} onChange={(e) => onChange(e.target.value)}>
        {groupsOf(codes).map(([group, list]) => (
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
