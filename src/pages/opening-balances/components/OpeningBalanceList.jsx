import React from "react";
import { chartOf } from "../../../commonFunctions/chart.js";
import { RecordTable, column } from "../../../components/RecordTable.jsx";
import { fmt } from "../../../staticData/data.js";
import { openingRate } from "../openingRate.js";

const amount = (key) => ({
  label: key,
  render: (row) => (Number(row[key]) ? fmt(row[key]) : "—"),
});
// Units per USD can have many decimals, so they are not rounded to cents.
const rateText = (rate) =>
  Number(rate)
    ? Number(rate).toLocaleString("en-US", { maximumFractionDigits: 10 })
    : "—";

// Opening balances of one tab: of companies, or of cash and bank accounts.
export function OpeningBalanceList({ rows, companies, data, busy, onEdit }) {
  const accountName = (row) => {
    const account = chartOf(data).find(({ Code }) => Code === row.Account);
    const name = account?.Name || row.accountName;
    return name ? row.Account + " · " + name : row.Account;
  };
  return (
    <RecordTable
      rows={rows}
      columns={[
        companies
          ? column("Company")
          : { label: "Account", render: accountName },
        amount("Debit"),
        amount("Credit"),
        {
          label: "Exchange rate",
          render: (row) => rateText(openingRate(row)),
        },
        column("Currency"),
      ]}
      noun={companies ? "company balances" : "cash and bank balances"}
      actionLabel="Action"
      busy={busy}
      action={(row) =>
        onEdit && (
          <button type="button" onClick={() => onEdit(row)}>
            Edit
          </button>
        )
      }
    />
  );
}
