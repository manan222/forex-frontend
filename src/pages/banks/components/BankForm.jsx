import React, { useState } from "react";
import { codes } from "../../../staticData/data.js";
import { lov } from "../../../commonFunctions/lists.js";
import { fieldsOf } from "../../../components/Field.jsx";
import { RecordForm } from "../../../components/RecordForm.jsx";
import { changeOpening } from "../../opening-balances/openingRate.js";
import { bankProblem, editableBank, newBank } from "../bankRules.js";

export function BankForm({ row, data, save, close }) {
  const adding = !row.Name;
  const [v, set] = useState(() => (adding ? newBank() : editableBank(row)));
  const field = fieldsOf(v, (key, value) => set(changeOpening(v, key, value)));
  return (
    <RecordForm
      wide
      title={adding ? "Add bank account" : "Banks"}
      submitLabel={adding ? "Save bank account" : "Save changes"}
      check={() => bankProblem(v, row, data.Banks)}
      save={() => save(v)}
      close={close}
    >
      {field("Bank code", "Bank code", {
        readOnly: true,
        optional: true,
        placeholder: "Assigned on save",
      })}
      {/* Ledger accounts are named after the bank, so its name is fixed. */}
      {field("Name", "Bank account name", { disabled: !adding })}
      {field("Short name")}
      {field("Currency", "Currency", { options: codes })}
      {field("Account title")}
      {field("Account number")}
      {field("GL code")}
      {field("Bank type", "Bank type", {
        options: lov(data, "Bank type", row["Bank type"]),
      })}
      {field("Use", "Use", { options: ["TT", "Desk", "Transfer"] })}
      {field("Opening date", "Opening date", { type: "date" })}
      {field("Opening balance", "Opening balance", { type: "amount" })}
      {field("usdRate", (v.Currency || "Units") + " per USD", {
        type: "number",
        readOnly: v.Currency === "USD",
      })}
      {field("Display on reports", "Display on reports", {
        options: ["Yes", "No"],
      })}
      {field("Operating unit")}
      {field("Status", "Status", { options: lov(data, "Status", row.Status) })}
    </RecordForm>
  );
}
