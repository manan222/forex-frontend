import React, { useState } from "react";
import { currencyCodes } from "../../../commonFunctions/currencies.js";
import { fieldsOf } from "../../../components/Field.jsx";
import { RecordForm } from "../../../components/RecordForm.jsx";
import { isCompanyBalance } from "../openingRules.js";
import { changeOpening, openingProblem, openingRate } from "../openingRate.js";

// `row` is a company balance or an account balance, see openingRules.js.
// `choices` are the companies or accounts to pick from: [{ name, label }].
export function OpeningBalanceForm({ row, data, choices, save, close }) {
  const [v, set] = useState(() => ({ ...row, usdRate: openingRate(row) }));
  const field = fieldsOf(v, (key, value) => set(changeOpening(v, key, value)));
  const owner = isCompanyBalance(row) ? "Company" : "Account";
  // The saved choice stays selectable, even when it is no longer listed.
  const names = [...choices.map(({ name }) => name), row[owner]];
  function ownerText(name) {
    const label = choices.find((choice) => choice.name === name)?.label;
    return label ? name + " · " + label : name;
  }
  return (
    <RecordForm
      title="Opening balances"
      check={() => openingProblem(v.Debit - v.Credit, v.usdRate)}
      save={() => save(v)}
      close={close}
    >
      {field(owner, owner === "Account" ? "Bank" : owner, {
        options: [...new Set(names.filter(Boolean))],
        formatOption: ownerText,
      })}
      {field("Currency", "Currency", {
        options: currencyCodes(data, row.Currency),
      })}
      {field("usdRate", (v.Currency || "Units") + " per USD", {
        type: "number",
        readOnly: v.Currency === "USD",
      })}
      {field("Debit", "Debit", { type: "amount" })}
      {field("Credit", "Credit", { type: "amount" })}
    </RecordForm>
  );
}
