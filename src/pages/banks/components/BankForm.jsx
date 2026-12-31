import React, { useState } from "react";
import { currencyCodes } from "../../../commonFunctions/currencies.js";
import { lov } from "../../../commonFunctions/lists.js";
import { fieldsOf } from "../../../components/Field.jsx";
import { RecordForm } from "../../../components/RecordForm.jsx";
import { changeOpening } from "../../opening-balances/openingRate.js";
import { bankProblem, editableBank, newBank } from "../bankRules.js";

export function BankForm({ row, data, glAccounts, save, close, bankUse }) {
  const adding = !row.Name;
  const [v, set] = useState(() =>
    adding ? newBank(bankUse) : editableBank(row),
  );
  const field = fieldsOf(v, (key, value) => set(changeOpening(v, key, value)));
  const glLabel = (code) =>
    glAccounts.find((account) => account.value === code)?.label || code;
  // The bank's own account stays selectable when the list leaves it out.
  const glCodes = [
    ...new Set([
      ...glAccounts.map((account) => account.value),
      ...(v["GL code"] ? [v["GL code"]] : []),
    ]),
  ];
  return (
    <RecordForm
      wide
      title={adding ? "Add bank account" : "Edit bank account"}
      submitLabel={adding ? "Save bank account" : "Save changes"}
      check={() => bankProblem(v, row, data.Banks, Array.isArray(data.Lookups))}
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
      {field("Currency", "Currency", {
        options: currencyCodes(data, row.Currency),
      })}
      {field("Account title")}
      {field("Account number")}
      {field("GL code", "GL code", { options: glCodes, formatOption: glLabel })}
      {field("Bank type", "Bank type", {
        ...lov(data, "Bank type", row["Bank type"]),
      })}
      {field("Use", "Use", lov(data, "Bank use", row.Use))}
      {/* Yes offers the bank as the UGX account of a Forex desk ticket. */}
      {field(
        "Settlement account",
        "Settlement account",
        lov(data, "Yes no", v["Settlement account"]),
      )}
      {field("Opening date", "Opening date", { type: "date" })}
      {field("Opening balance", "Opening balance", {
        type: "amount",
        optional: true,
      })}
      {field("usdRate", (v.Currency || "Units") + " per USD", {
        type: "number",
        optional: !+v["Opening balance"],
        readOnly: v.Currency === "USD",
      })}
      {field("Display on reports", "Display on reports", {
        ...lov(data, "Yes no", row["Display on reports"]),
      })}
      {field("Status", "Status", lov(data, "Status", row.Status))}
    </RecordForm>
  );
}
