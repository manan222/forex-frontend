import React, { useState } from "react";
import { codes } from "../../../staticData/data.js";
import { postingAccounts } from "../../../commonFunctions/chart.js";
import { Field } from "../../../components/Field.jsx";
import { RecordForm } from "../../../components/RecordForm.jsx";
import { changeOpening, openingProblem, openingRate } from "../openingRate.js";

export function OpeningBalanceForm({ row, data, save, close }) {
  const [v, set] = useState(() => ({ ...row, usdRate: openingRate(row) }));
  const field = (key, label, props) => (
    <Field
      label={label}
      value={v[key]}
      onChange={(value) => set(changeOpening(v, key, value))}
      {...props}
    />
  );
  return (
    <RecordForm
      title="Opening balances"
      check={() => openingProblem(v.Debit - v.Credit, v.usdRate)}
      save={() => save(v)}
      close={close}
    >
      {field("Account", "Account", {
        options: postingAccounts(data).map((account) => account.Code),
      })}
      {field("Currency", "Currency", { options: codes })}
      {field("usdRate", (v.Currency || "Units") + " per USD", {
        type: "number",
        readOnly: v.Currency === "USD",
      })}
      {field("Debit", "Debit", { type: "amount" })}
      {field("Credit", "Credit", { type: "amount" })}
    </RecordForm>
  );
}
