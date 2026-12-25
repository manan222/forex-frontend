import React, { useState } from "react";
import { postingAccounts } from "../../../commonFunctions/chart.js";
import { currencyCodes } from "../../../commonFunctions/currencies.js";
import { fieldsOf } from "../../../components/Field.jsx";
import { RecordForm } from "../../../components/RecordForm.jsx";
import { isCompanyBalance } from "../openingRules.js";
import { changeOpening, openingProblem, openingRate } from "../openingRate.js";

// `row` is a company balance or an account balance, see openingRules.js.
// The saved choice stays selectable, even when it is no longer listed.
const choices = (names, saved) => [
  ...new Set([...names, ...(saved ? [saved] : [])]),
];

export function OpeningBalanceForm({ row, data, save, close }) {
  const [v, set] = useState(() => ({ ...row, usdRate: openingRate(row) }));
  const field = fieldsOf(v, (key, value) => set(changeOpening(v, key, value)));
  return (
    <RecordForm
      title="Opening balances"
      check={() => openingProblem(v.Debit - v.Credit, v.usdRate)}
      save={() => save(v)}
      close={close}
    >
      {isCompanyBalance(row)
        ? field("Company", "Company", {
            options: choices(
              data.Companies.map((company) => company.Name),
              row.Company,
            ),
          })
        : field("Account", "Account", {
            options: choices(
              postingAccounts(data).map((account) => account.Code),
              row.Account,
            ),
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
