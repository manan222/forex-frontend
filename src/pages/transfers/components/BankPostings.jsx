import React from "react";
import { fmt } from "../../../staticData/data.js";
import {
  AMOUNT_DECIMALS,
  transferEntries,
} from "../../../commonFunctions/transfer.js";
import { Pager, usePages } from "../../../components/Pager.jsx";

// Journal lines an interbank transfer posts, built by the ledger's own function.
export function BankPostings({ transfer }) {
  // The first two entries are the banks. Bank charges, if any, has no GL code.
  const codes = [transfer.debit.code, transfer.credit.code];
  const { rows, pager } = usePages(
    transferEntries(transfer).map((line, i) => ({ ...line, code: codes[i] })),
  );
  return (
    <>
      <div className="scroll bank-postings">
        <table aria-label="Bank journal entries">
          <thead>
            <tr>
              <th>GL code</th>
              <th>Account</th>
              <th>Currency amount</th>
              <th>Debit · USD</th>
              <th>Credit · USD</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((line) => (
              <tr key={line.account}>
                <td>{line.code || "—"}</td>
                <td>{line.account}</td>
                <td>
                  {line.currency}{" "}
                  {fmt(Math.abs(line.units) / 100, AMOUNT_DECIMALS)}
                </td>
                <td>
                  {line.usd > 0 ? fmt(line.usd / 100, AMOUNT_DECIMALS) : "—"}
                </td>
                <td>
                  {line.usd < 0 ? fmt(-line.usd / 100, AMOUNT_DECIMALS) : "—"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Pager {...pager} label="journal entries" />
    </>
  );
}
