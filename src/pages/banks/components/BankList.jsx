import React, { useMemo } from "react";
import { dateKey, fmt } from "../../../staticData/data.js";
import { balances, bankName, desk, journal } from "../../../commonFunctions/ledger.js";
import { RecordTable, column } from "../../../components/RecordTable.jsx";
import { status } from "../../../components/Status.jsx";

export function BankList({ data, busy, onEdit }) {
  // Balances come from the ledger up to today, in the bank's own currency.
  const totals = useMemo(
    () => balances(journal(data).filter((line) => line.date <= dateKey())),
    [data],
  );
  function balance(bank) {
    const account = bank.Use === "Desk" ? desk(bank.Name) : bankName(bank.Name);
    const total = totals.find(
      (row) => row.account === account && row.currency === bank.Currency,
    );
    return fmt((total?.units || 0) / 100);
  }
  return (
    <RecordTable
      rows={data.Banks}
      columns={[
        column("Bank code"),
        column("Name"),
        column("Account title"),
        column("Currency"),
        { label: "Balance", render: balance },
        column("Use"),
        { label: "Status", render: (bank) => status(bank.Status) },
      ]}
      noun="banks"
      busy={busy}
      action={(bank) =>
        onEdit && (
          <button type="button" onClick={() => onEdit(bank)}>
            Edit
          </button>
        )
      }
    />
  );
}
