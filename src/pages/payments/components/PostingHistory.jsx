import React from "react";
import { ttEntries } from "../../../commonFunctions/tt.js";
import { Pager, usePages } from "../../../components/Pager.jsx";
import { centsText } from "../ttForm.js";

// Journal lines of both authorisation stages. Staff only.
export function PostingHistory({ payment: r, fund }) {
  const { rows, pager } = usePages(ttEntries(r));
  return (
    <details className="internal">
      <summary>Internal posting history · USD</summary>
      <p>
        Customer valuation · {r.internalRate} {r.target} per USD
        <br />
        Bank cost · {r.bankRate} {r.currency} per USD · SWIFT{" "}
        {centsText(fund.fee)}
      </p>
      <div className="scroll">
        <table>
          <thead>
            <tr>
              <th>Stage</th>
              <th>Authorised by</th>
              <th>Account</th>
              <th>Debit</th>
              <th>Credit</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((line, i) => (
              <tr key={i}>
                <td>{line.stage}</td>
                <td>{line.actor}</td>
                <td>{line.account}</td>
                <td>{line.usd > 0 ? centsText(line.usd) : "—"}</td>
                <td>{line.usd < 0 ? centsText(-line.usd) : "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Pager {...pager} label="posting lines" />
    </details>
  );
}
