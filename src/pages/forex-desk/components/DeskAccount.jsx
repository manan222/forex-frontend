import React from "react";
import { fmt } from "../../../staticData/data.js";
import { deskBalance } from "../../../commonFunctions/ledger.js";
import { Field } from "../../../components/Field.jsx";
import { bankKey } from "../deskRules.js";

// One account of a ticket with its balance in the ticket's currency. With a
// single choice there is nothing to pick, so the dropdown is read-only.
export function DeskAccount({
  label,
  data,
  banks,
  account,
  currency,
  onChange,
}) {
  const labels = new Map(
    banks.map((bank) => [bankKey(bank), bank.Name + " - " + bank.Currency]),
  );
  const balance = account ? deskBalance(data, account.Name, currency) : 0;
  return (
    <div className="desk-account">
      <Field
        label={label}
        options={[...labels.keys()]}
        formatOption={(key) => labels.get(key)}
        value={account && bankKey(account)}
        disabled={banks.length < 2 && !!account}
        onChange={onChange}
      />
      {account && (
        <small>
          {balance < 0 ? "Balance" : "Available"} · {currency} {fmt(balance)}
        </small>
      )}
    </div>
  );
}
