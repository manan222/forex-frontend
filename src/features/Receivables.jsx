import { Letterhead, DocumentTotals } from "../documents/Letterhead.jsx";
import React, { useMemo, useState } from "react";
import { Pager, usePages } from "../components/Form.jsx";
import { notifySuccess, toastOnFail } from "../components/notify.js";
import { ArrowLeft, Download, FileDown, Search } from "lucide-react";
import { dateKey, day, ago, fmt } from "../demo/data.js";
import { bands, amount, signed, statements } from "../domain/ageing.js";

const unique = (a) => [...new Set(a)];
const total = (rows, i) =>
  rows.reduce((v, r) => v + (i < 0 ? r.usd : r.buckets[i]), 0);
function MovementTable({ account: a }) {
  const { rows, pager } = usePages(a.movements);
  const movementRow = (l, i) => (
    <tr key={i}>
      <td>{day(l.date)}</td>
      <td>{l.id}</td>
      <td>{l.units > 0 ? fmt(l.units / 100) : "—"}</td>
      <td>{l.units < 0 ? fmt(-l.units / 100) : "—"}</td>
      <td>{signed(l.balance)}</td>
      <td>{signed(l.carrying)}</td>
    </tr>
  );
  return (
    <>
      <div className="scroll">
        <table>
          <thead>
            <tr>
              {[
                "Date",
                "Reference",
                "Debit",
                "Credit",
                "Balance",
                "USD balance",
              ].map((h) => (
                <th key={h}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody className="screen-rows">
            <tr>
              <td colSpan="4">Opening balance</td>
              <td>{signed(a.opening)}</td>
              <td>{signed(a.openingUsd)}</td>
            </tr>
            {rows.map(movementRow)}
          </tbody>
          <tbody className="print-rows">
            <tr>
              <td colSpan="4">Opening balance</td>
              <td>{signed(a.opening)}</td>
              <td>{signed(a.openingUsd)}</td>
            </tr>
            {a.movements.map(movementRow)}
          </tbody>
          <tfoot>
            <tr>
              <td colSpan="4">Closing balance</td>
              <td>{signed(a.balance)}</td>
              <td>{signed(a.usd)}</td>
            </tr>
          </tfoot>
        </table>
      </div>
      <Pager {...pager} label={a.currency + " movements"} />
    </>
  );
}
export default function Receivables({
  book,
  lines,
  back,
  print,
  source,
  Modal,
  csv,
}) {
  const [from, start] = useState(ago(29)),
    [to, end] = useState(dateKey()),
    [band, choose] = useState(-1),
    [query, search] = useState(""),
    [currency, select] = useState(""),
    [country, locate] = useState(""),
    [client, preview] = useState(null),
    [busy, wait] = useState(false),
    [error, setError] = useState(""),
    warn = toastOnFail(setError);
  const invalid = !from || !to || from > to;
  const clients = useMemo(
    () => (invalid ? [] : statements(book.Companies, lines, from, to)),
    [book, lines, from, to, invalid],
  );
  const accounts = clients.flatMap((c) =>
    c.accounts.filter((a) => a.usd > 0).map((a) => ({ ...a, c })),
  );
  const matches = accounts.filter(
    ({ c, currency: code }) =>
      (!country || c.country === country) &&
      (!currency || code === currency) &&
      (c.name + " " + c.code)
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
  );
  const rows = matches
    .filter((a) => band < 0 || a.buckets[band] > 0)
    .sort((a, b) =>
      band < 0 ? b.usd - a.usd : b.buckets[band] - a.buckets[band],
    );
  const { rows: pageRows, pager, reset } = usePages(rows);
  const receivableRow = ({ c, currency, balance, usd, buckets }) => (
    <tr key={c.code + currency}>
      <td>
        <button onClick={() => preview(c)}>{c.name}</button>
        <small>
          {c.code} · {c.country}
        </small>
      </td>
      <td>
        {currency} {fmt(balance / 100)}
      </td>
      <td>
        <b>{amount(usd)}</b>
      </td>
      {buckets.map((v, i) => (
        <td key={i} className={band === i ? "lit" : ""}>
          {v ? amount(v) : "—"}
        </td>
      ))}
      <td>
        {print && (
          <button
            title={"Download " + c.name + " PDF"}
            aria-label={"Download " + c.name + " PDF"}
            disabled={busy}
            onClick={() => save([c])}
          >
            <FileDown />
          </button>
        )}
      </td>
    </tr>
  );
  const shortlist = unique(rows.map((r) => r.c));
  const all = total(matches, -1);
  const disabled = busy || invalid;
  async function save(list, bulk = false) {
    if (disabled || !list.length) return;
    warn("");
    wait(true);
    try {
      const { downloadStatements } = await import("../documents/statementPDF.js");
      await downloadStatements(list, source, bulk);
      notifySuccess(
        bulk ? "Statements downloaded" : "Statement downloaded",
      );
    } catch (e) {
      console.error(e);
      warn("Could not prepare the download. Please try again.");
    } finally {
      wait(false);
    }
  }
  function filter(label, items, value, change) {
    return (
      <select
        aria-label={label}
        value={value}
        onChange={(e) => {
          change(e.target.value);
          reset();
        }}
      >
        <option value="">All {label}</option>
        {unique(items)
          .sort()
          .map((item) => (
            <option key={item}>{item}</option>
          ))}
      </select>
    );
  }
  function exportCSV() {
    csv("Receivables-" + to, [
      [
        "Client",
        "Code",
        "Country",
        "As of",
        "Currency",
        "Debit balance",
        "USD value",
        ...bands.map((b) => b + " USD"),
      ],
      ...rows.map(({ c, currency, balance, usd, buckets }) => [
        c.name,
        c.code,
        c.country,
        to,
        currency,
        balance / 100,
        usd / 100,
        ...buckets.map((v) => v / 100),
      ]),
    ]);
  }
  return (
    <div className="reports ar">
      <button className="back" onClick={back}>
        <ArrowLeft />
        Accounts reports
      </button>
      <header className="heading">
        <div>
          <h1>Receivables</h1>
          <small>{source} · Client debit balances and ageing in USD</small>
        </div>
        {print && (
          <div className="flex">
            <button
              className="outline"
              disabled={!rows.length}
              onClick={exportCSV}
            >
              <Download />
              CSV
            </button>
            <button
              className="primary"
              disabled={disabled || !clients.length}
              onClick={() => save(clients, true)}
            >
              <FileDown />
              {busy
                ? "Preparing…"
                : "All statements (" + clients.length + ") · ZIP"}
            </button>
          </div>
        )}
      </header>
      <div className="ar-dates">
        <label>
          Statement from
          <input
            type="date"
            value={from}
            onChange={(e) => {
              start(e.target.value);
              reset();
            }}
          />
        </label>
        <label>
          To / age as of
          <input
            type="date"
            value={to}
            onChange={(e) => {
              end(e.target.value);
              reset();
            }}
          />
        </label>
        <small>
          Statements include opening balances. Ageing uses all unpaid debits
          through the end date.
        </small>
      </div>
      {invalid ? (
        <p role="alert">
          Choose a valid start and end date in chronological order.
        </p>
      ) : (
        <>
          <div className="age-bands">
            {["Total outstanding", ...bands].map((label, k) => {
              const i = k - 1,
                v = total(matches, i),
                n = unique(
                  matches
                    .filter((a) => i < 0 || a.buckets[i] > 0)
                    .map((r) => r.c),
                ).length;
              return (
                <button
                  key={label}
                  aria-pressed={band === i}
                  onClick={() => {
                    choose(band === i ? -1 : i);
                    reset();
                  }}
                >
                  <span>{label}</span>
                  <strong>{amount(v)}</strong>
                  <small>
                    {n} client{n === 1 ? "" : "s"}
                    {i >= 0
                      ? " · " + (all ? Math.round((100 * v) / all) : 0) + "%"
                      : ""}
                  </small>
                  <i style={{ width: (all ? (v / all) * 100 : 0) + "%" }} />
                </button>
              );
            })}
          </div>
          <section className="ar-list">
            <header>
              <h2>
                {band < 0
                  ? "Client balances"
                  : bands[band] +
                    " · " +
                    amount(total(rows, band)) +
                    " USD"}{" "}
                <small>{shortlist.length} clients</small>
              </h2>
              {print && (
                <button
                  disabled={busy || !shortlist.length}
                  onClick={() => save(shortlist, true)}
                  className="outline"
                >
                  <Download />
                  Shortlist ({shortlist.length})
                </button>
              )}
            </header>
            <div className="ar-tools">
              <div>
                <Search />
                <input
                  aria-label="Search clients"
                  type="search"
                  placeholder="Search name or code"
                  value={query}
                  onChange={(e) => {
                    search(e.target.value);
                    reset();
                  }}
                />
              </div>
              {filter(
                "currencies",
                accounts.map((x) => x.currency),
                currency,
                select,
              )}
              {filter(
                "countries",
                accounts.map((x) => x.c.country),
                country,
                locate,
              )}
              {(query || currency || country || band >= 0) && (
                <button
                  onClick={() => {
                    choose(-1);
                    select("");
                    locate("");
                    search("");
                    reset();
                  }}
                >
                  Clear filters
                </button>
              )}
            </div>
            <div className="scroll">
              <table>
                <thead>
                  <tr>
                    <th>Client</th>
                    <th>Debit balance</th>
                    <th>Value in USD</th>
                    {bands.map((b, i) => (
                      <th className={band === i ? "lit" : ""} key={b}>
                        {b}
                      </th>
                    ))}
                    <th>PDF</th>
                  </tr>
                </thead>
                <tbody className="screen-rows">
                  {pageRows.map((row) => receivableRow(row))}
                </tbody>
                <tbody className="print-rows">
                  {rows.map((row) => receivableRow(row))}
                </tbody>
                {!!rows.length && (
                  <tfoot>
                    <tr>
                      <td>Total USD</td>
                      <td />
                      <td>{amount(total(rows, -1))}</td>
                      {bands.map((b, i) => (
                        <td key={b} className={band === i ? "lit" : ""}>
                          {amount(total(rows, i))}
                        </td>
                      ))}
                      <td />
                    </tr>
                  </tfoot>
                )}
              </table>
            </div>
            {!rows.length && <p>No open debit accounts match these filters.</p>}
            <Pager {...pager} label="receivable accounts" />
          </section>
          <p className="ar-note">
            Select a band to shortlist clients. Payments clear the oldest debit
            in the same currency first. Days 7, 14 and 30 start the next band.
            Each PDF covers every currency for that client. The full ZIP
            includes settled and credit accounts.
          </p>
        </>
      )}
      {error && <p role="alert">{error}</p>}
      {client && (
        <Modal wide title={client.name} close={() => preview(null)}>
          <div className="statement">
            <Letterhead label="Client statement · Demo" />
            <small>
              {client.code} · {client.country} · {day(from)} – {day(to)}
            </small>
            {client.accounts.map((a) => (
              <div key={a.currency}>
                <h2>{a.currency} statement</h2>
                <DocumentTotals
                  items={[
                    ["Opening", signed(a.opening)],
                    [
                      "Debits",
                      fmt(
                        a.movements.reduce(
                          (n, l) => n + Math.max(0, l.units),
                          0,
                        ) / 100,
                      ),
                    ],
                    [
                      "Credits",
                      fmt(
                        a.movements.reduce(
                          (n, l) => n + Math.max(0, -l.units),
                          0,
                        ) / 100,
                      ),
                    ],
                    ["Closing", signed(a.balance)],
                  ]}
                />
                <MovementTable account={a} />
                <h2>Outstanding debits by age · {a.currency}</h2>
                <div className="statement-age">
                  {bands.map((band, i) => (
                    <div key={band}>
                      <small>{band}</small>
                      <b>{fmt(a.original[i] / 100)}</b>
                    </div>
                  ))}
                </div>
              </div>
            ))}
            {error && <p role="alert">{error}</p>}
            {print && (
              <footer>
                <button
                  className="primary"
                  onClick={() => save([client])}
                  disabled={busy}
                >
                  <FileDown />
                  Download PDF
                </button>
              </footer>
            )}
          </div>
        </Modal>
      )}
    </div>
  );
}
