import React, { useState } from "react";
import { currencyCodes } from "../../../commonFunctions/currencies.js";
import { isBranchBank, lov } from "../../../commonFunctions/lists.js";
import { fieldsOf } from "../../../components/Field.jsx";
import { RecordForm } from "../../../components/RecordForm.jsx";
import { SearchSelect } from "../../../components/SearchSelect.jsx";
import { changeOpening } from "../../opening-balances/openingRate.js";
import { bankProblem, editableBank, newBank } from "../bankRules.js";

export function BankForm({ row, data, glAccounts, save, close }) {
  const adding = !row.Name;
  const [v, set] = useState(() =>
    adding ? newBank(row.Use) : editableBank(row),
  );
  const kindName = isBranchBank(v) ? "branch account" : "bank account";
  const change = (key, value) => set(changeOpening(v, key, value));
  const field = fieldsOf(v, change);
  // The bank's own account stays selectable when the list leaves it out. The
  // label already reads "code · name", so it searches on both.
  const held = v["GL code"];
  const glChoices = [
    ...glAccounts,
    ...(held && !glAccounts.some((account) => account.value === held)
      ? [{ value: held, label: held }]
      : []),
  ].map((account) => ({ name: account.value, display: account.label }));
  return (
    <RecordForm
      wide
      title={(adding ? "Add " : "Edit ") + kindName}
      submitLabel={adding ? "Save " + kindName : "Save changes"}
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
      <SearchSelect
        label="GL code"
        placeholder="Select GL code"
        options={glChoices}
        value={held || ""}
        onChange={(code) => change("GL code", code)}
        required
      />
      {field("Bank type", "Bank type", {
        ...lov(data, "Bank type", row["Bank type"]),
      })}
      {/* The add button sets the use, so a new account cannot change tab. */}
      {field("Use", "Use", {
        ...lov(data, "Bank use", v.Use),
        disabled: adding,
      })}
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
