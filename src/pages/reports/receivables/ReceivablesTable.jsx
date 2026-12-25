import React from "react";
import { FileDown } from "lucide-react";
import { fmt } from "../../../staticData/data.js";
import { amount, bands } from "../../../commonFunctions/ageing.js";
import { Pager, usePages } from "../../../components/Pager.jsx";
import { EmptyRow } from "../../../components/Status.jsx";
import { ALL_BANDS, bandTotal } from "./receivables.js";

// Render it with a key made of the filters, so a new search starts on page 1.
export function ReceivablesTable({ rows, band, busy, onOpen, onDownload }) {
  const { rows: page, pager } = usePages(rows);
  const highlight = (i) => (band === i ? "lit" : "");
  const accountRow = ({ client, currency, balance, usd, buckets }) => (
    <tr key={client.code + currency}>
      <td>
        <button onClick={() => onOpen(client)}>{client.name}</button>
        <small>
          {client.code} · {client.country}
        </small>
      </td>
      <td>
        {currency} {fmt(balance / 100)}
      </td>
      <td>
        <b>{amount(usd)}</b>
      </td>
      {buckets.map((value, i) => (
        <td key={i} className={highlight(i)}>
          {value ? amount(value) : "—"}
        </td>
      ))}
      <td>
        {onDownload && (
          <button
            aria-label={"Download " + client.name + " PDF"}
            disabled={busy}
            onClick={() => onDownload(client)}
          >
            <FileDown />
          </button>
        )}
      </td>
    </tr>
  );
  return (
    <>
      <div className="scroll list-scroll">
        <table>
          <thead>
            <tr>
              <th>Client</th>
              <th>Debit balance</th>
              <th>Value in USD</th>
              {bands.map((label, i) => (
                <th className={highlight(i)} key={label}>
                  {label}
                </th>
              ))}
              <th>PDF</th>
            </tr>
          </thead>
          {/* One page on screen, every row in print. */}
          <tbody className="screen-rows">{page.map(accountRow)}</tbody>
          <tbody className="print-rows">{rows.map(accountRow)}</tbody>
          {!rows.length && (
            <tbody>
              <EmptyRow columns={bands.length + 4} />
            </tbody>
          )}
          {!!rows.length && (
            <tfoot>
              <tr>
                <td>Total USD</td>
                <td />
                <td>{amount(bandTotal(rows, ALL_BANDS))}</td>
                {bands.map((label, i) => (
                  <td key={label} className={highlight(i)}>
                    {amount(bandTotal(rows, i))}
                  </td>
                ))}
                <td />
              </tr>
            </tfoot>
          )}
        </table>
      </div>
      <Pager {...pager} label="receivable accounts" />
    </>
  );
}
