import React, { useState } from "react";
import { codes } from "../../../staticData/data.js";
import { lov } from "../../../commonFunctions/lists.js";
import { Field } from "../../../components/Field.jsx";
import { RecordForm } from "../../../components/RecordForm.jsx";
import { changeOpening } from "../../opening-balances/openingRate.js";
import { bankProblem, editableBank, newBank } from "../bankRules.js";

export function BankForm({ row, data, save, close }) {
  const adding = !row.Name;
  const [v, set] = useState(() => (adding ? newBank() : editableBank(row)));
  const field = (key, props = {}) => (
    <Field
      label={key}
      value={v[key]}
      onChange={(value) => set(changeOpening(v, key, value))}
      {...props}
    />
  );
  return (
    <RecordForm
      wide
      title={adding ? "Add bank account" : "Banks"}
      submitLabel={adding ? "Save bank account" : "Save changes"}
      check={() => bankProblem(v, row, data.Banks)}
      save={() => save(v)}
      close={close}
    >
      {field("Bank code")}
      {/* Ledger accounts are named after the bank, so its name is fixed. */}
      {field("Name", { label: "Bank account name", disabled: !adding })}
      {field("Short name")}
      {field("Currency", { options: codes })}
      {field("Account title")}
      {field("Account number")}
      {field("GL code")}
      {field("Bank type", { options: lov(data, "Bank type", row["Bank type"]) })}
      {field("Use", { options: ["TT", "Desk", "Transfer"] })}
      {field("Opening date", { type: "date" })}
      {field("Opening balance", { type: "amount" })}
      {field("usdRate", {
        label: (v.Currency || "Units") + " per USD",
        type: "number",
        readOnly: v.Currency === "USD",
      })}
      {field("Display on reports", { options: ["Yes", "No"] })}
      {field("Operating unit")}
      {field("Status", { options: lov(data, "Status", row.Status) })}
    </RecordForm>
  );
}
