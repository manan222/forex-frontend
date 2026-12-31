import React from "react";
import { Letterhead } from "../../../documents/Letterhead.jsx";
import { TableBusy } from "../../../components/Loaders.jsx";
import { EmptyRow } from "../../../components/Status.jsx";

const numeric =
  /^(Debit|Credit|Value|Amount|Movement|Foreign|Outstanding|Avg|Units|Balance)/;

// The screen shows one page of rows. Print shows all of them, under a
// letterhead that repeats on every sheet.
export function ReportTable({
  title,
  source,
  period,
  report,
  pageRows,
  trial,
  busy,
}) {
  const { header, rows, footer, summary } = report;
  const tableRow = (row, i) => (
    // A trial balance row without a currency is a group subtotal.
    <tr key={i} className={trial && !row[1] ? "subtotal" : ""}>
      {row.map((value, j) => (
        <td key={j} className={numeric.test(header[j]) ? "num" : ""}>
          {value}
        </td>
      ))}
    </tr>
  );
  return (
    <div className="scroll list-scroll">
      <table>
        <thead>
          <tr className="print-only">
            <th colSpan={header.length}>
              <Letterhead
                label={
                  <>
                    {title} · {source} · Demo<small>{period}</small>
                  </>
                }
              />
              {summary && <small className="print-summary">{summary}</small>}
            </th>
          </tr>
          <tr>
            {header.map((heading) => (
              <th key={heading} className={numeric.test(heading) ? "num" : ""}>
                {heading}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="screen-rows">
          {busy ? (
            <TableBusy columns={header.length} />
          ) : (
            pageRows.map(tableRow)
          )}
        </tbody>
        <tbody className="print-rows">{rows.map(tableRow)}</tbody>
        {!busy && !rows.length && (
          <tbody>
            <EmptyRow columns={header.length} />
          </tbody>
        )}
        {footer.length > 0 && (
          <tfoot>
            <tr>
              {footer.map((value, i) => (
                <td className={i ? "num" : ""} key={i}>
                  {value}
                </td>
              ))}
            </tr>
          </tfoot>
        )}
      </table>
    </div>
  );
}
