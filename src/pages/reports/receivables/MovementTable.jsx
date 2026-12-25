import React from "react";
import { day, fmt } from "../../../staticData/data.js";
import { signed } from "../../../commonFunctions/ageing.js";
import { Pager, usePages } from "../../../components/Pager.jsx";

const columns = [
  "Date",
  "Reference",
  "Debit",
  "Credit",
  "Balance",
  "USD balance",
];

function BalanceRow({ label, units, usd }) {
  return (
    <tr>
      <td colSpan="4">{label}</td>
      <td>{signed(units)}</td>
      <td>{signed(usd)}</td>
    </tr>
  );
}

// Movements of one currency account between its opening and closing balance.
export function MovementTable({ account }) {
  const { rows, pager } = usePages(account.movements);
  const opening = (
    <BalanceRow
      label="Opening balance"
      units={account.opening}
      usd={account.openingUsd}
    />
  );
  const movementRow = (line, i) => (
    <tr key={i}>
      <td>{day(line.date)}</td>
      <td>{line.id}</td>
      <td>{line.units > 0 ? fmt(line.units / 100) : "—"}</td>
      <td>{line.units < 0 ? fmt(-line.units / 100) : "—"}</td>
      <td>{signed(line.balance)}</td>
      <td>{signed(line.carrying)}</td>
    </tr>
  );
  return (
    <>
      <div className="scroll">
        <table>
          <thead>
            <tr>
              {columns.map((title) => (
                <th key={title}>{title}</th>
              ))}
            </tr>
          </thead>
          <tbody className="screen-rows">
            {opening}
            {rows.map(movementRow)}
          </tbody>
          <tbody className="print-rows">
            {opening}
            {account.movements.map(movementRow)}
          </tbody>
          <tfoot>
            <BalanceRow
              label="Closing balance"
              units={account.balance}
              usd={account.usd}
            />
          </tfoot>
        </table>
      </div>
      <Pager {...pager} label={account.currency + " movements"} />
    </>
  );
}
