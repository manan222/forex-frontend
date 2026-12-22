import { cents, usdCents } from "../domain/usd.js";
import { accountLabel } from "../demo/data.js";
import { Letterhead, DocumentTotals } from "../documents/Letterhead.jsx";
import React, { useState, useMemo } from "react";
import {
  BookOpen,
  Scale,
  ArrowDownLeft,
  ArrowUpRight,
  ShieldCheck,
  Download,
  ArrowRight,
  ArrowLeft,
  Check,
  AlertCircle,
  NotebookTabs,
  ReceiptText,
  Printer,
  Landmark,
  Plus,
} from "lucide-react";
import { fmt, day, dateKey, codes, rates, CASH_ACCOUNT } from "../demo/data.js";
import { csv } from "../documents/csv.js";
import { Pager, usePages } from "../components/Form.jsx";
import {
  notifySuccess,
  toastOnFail,
} from "../components/notify.js";
import { postingAccounts } from "../domain/chart.js";
import {
  scenario,
  desk,
  journal,
  balances,
  checks,
  category,
  clientName,
  bankName,
} from "../domain/ledger.js";

import Receivables from "./Receivables.jsx";
import { saveJournal } from "../services/deltaApi.js";
import { isApiSession } from "../services/auth.js";
import { TableBusy } from "../components/Loaders.jsx";
import { journalLinesFrom } from "../services/mappers.js";
import { ageingBook } from "../domain/ageing.js";
const cards = [
  [
    "General ledger",
    BookOpen,
    "Trace account movements and running balances by reference, date and currency.",
  ],
  [
    "Trial balance",
    Scale,
    "Compare debit and credit balances by account group, with foreign amounts and effective rates.",
  ],
  [
    "Receivables",
    ArrowDownLeft,
    "Filter unpaid debits by age and download individual or bulk client statements.",
  ],
  [
    "Payables",
    ArrowUpRight,
    "Review client advances, pending TT settlements and outstanding loans.",
  ],
  [
    "Journal",
    NotebookTabs,
    "Inspect both sides of each transaction, including opening entries and vouchers.",
  ],
  [
    "Bank & dealer ledgers",
    Landmark,
    "Reconcile bank, cash and dealer accounts across currencies.",
  ],
  [
    "TT ledger · USD",
    Landmark,
    "Review client debits, clearing, bank costs and exchange differences across both authorisations.",
  ],
];
const money = (n) => fmt(n / 100);
const dr = (n) => (n > 0 ? money(n) : "—");
const signed = (n) => money(Math.abs(n)) + (n > 0 ? " Dr" : n < 0 ? " Cr" : "");
const sum = (list, key) => list.reduce((n, l) => n + l[key], 0);
const uniq = (list) => [...new Set(list)].sort();
const dateLabel = (d) => (d ? day(d) : "Opening");
const journalHeader = [
  "Date",
  "Reference",
  "Transaction",
  "Account",
  "Currency",
  "Amount",
  "Units / USD",
  "Debit USD",
  "Credit USD",
  "Client",
  "Narration",
];
const journalRow = (l) => [
  dateLabel(l.date),
  l.id,
  l.type,
  l.account,
  l.currency,
  money(l.units),
  +l.rate.toFixed(8),
  dr(l.usd),
  dr(-l.usd),
  l.party,
  l.note,
];
function Select({ title, value, change, items }) {
  return (
    <label>
      {title}
      <select value={value} onChange={(e) => change(e.target.value)}>
        <option value="">All</option>
        {items.map((x) => (
          <option key={x}>{x}</option>
        ))}
      </select>
    </label>
  );
}
function ReportPage({
  index,
  data,
  lines,
  back,
  print,
  example,
  journals,
  busy,
}) {
  const [from, start] = useState(""),
    [to, end] = useState(dateKey()),
    [account, pick] = useState(""),
    [currency, select] = useState(""),
    [country, locate] = useState(""),
    [q, search] = useState(""),
    [mode, setMode] = useState("Combined");
  const [pdfError, setPdfError] = useState(""),
    failPdf = toastOnFail(setPdfError);
  const title = cards[index][0],
    party = index === 2 || index === 3,
    trial = index === 1,
    ledger = index === 0 || index === 5,
    activity = ledger || index === 4 || index === 6;
  const journalLines = (journals || []).flatMap((entry) =>
    (entry.lines || []).map((line) => ({
      id: entry.id,
      date: entry.date,
      type: entry.type,
      note: entry.note,
      party: "",
      account: line.account,
      currency: line.currency,
      units: line.units,
      usd: line.usd,
      rate: line.rate,
    })),
  );
  const source =
    index === 4 && journalLines.length
      ? journalLines
      : index === 6
        ? lines.filter((l) => l.stage === 1 || l.stage === 2)
        : index === 5
          ? lines.filter(
              (l) =>
                /^(Desk · |Bank · )/.test(l.account) ||
                l.account.startsWith(CASH_ACCOUNT + " · "),
            )
          : lines;
  const countries = new Map(
    data.Companies.map((c) => [clientName(c.Name), c.Country || "Unspecified"]),
  );
  const entries = source.filter(
    (l) =>
      (!to || l.date <= to) &&
      (!account || l.account === account) &&
      (!currency || l.currency === currency),
  );
  const visible = entries.filter(
    (l) =>
      (!from || l.date >= from) &&
      (!q ||
        [l.id, l.type, l.account, l.note, l.party]
          .join(" ")
          .toLowerCase()
          .includes(q.toLowerCase())),
  );
  let header = journalHeader,
    rows = visible.map(journalRow),
    footer = [],
    summary = "";
  if (ledger) {
    const running = new Map();
    const matching = new Set(visible);
    rows = [];
    for (const l of entries) {
      const key = l.account + "|" + l.currency;
      const prev = running.get(key) || [0, 0];
      const next = [prev[0] + l.units, prev[1] + l.usd];
      running.set(key, next);
      if (matching.has(l))
        rows.push([
          dateLabel(l.date),
          l.id,
          l.account,
          l.currency,
          money(l.units),
          signed(next[0]),
          dr(l.usd),
          dr(-l.usd),
          signed(next[1]),
          l.type,
          l.note,
        ]);
    }
    header = [
      "Date",
      "Reference",
      "Account",
      "Currency",
      "Movement",
      "Balance",
      "Debit USD",
      "Credit USD",
      "Balance USD",
      "Transaction",
      "Narration",
    ];
    if (mode !== "Combined") {
      const omit = mode === "USD only" ? [4, 5] : [6, 7, 8];
      const compact = (row) => row.filter((_, i) => !omit.includes(i));
      header = compact(header);
      rows = rows.map(compact);
    }
    summary =
      "Balances include prior entries and are calculated per account and currency.";
  }
  if (trial) {
    header = [
      "Account",
      "Currency",
      "Foreign balance",
      "Avg. rate",
      "Debit USD",
      "Credit USD",
    ];
    rows = [];
    const list = balances(entries);
    for (const group of [
      "Assets",
      "Client accounts",
      "Liabilities",
      "Equity",
      "Income",
      "Expenses",
    ]) {
      const part = list.filter((s) => category(s.account, data) === group);
      if (!part.length) continue;
      rows.push([
        group,
        "",
        "",
        "",
        money(part.reduce((n, s) => n + Math.max(0, s.usd), 0)),
        money(part.reduce((n, s) => n + Math.max(0, -s.usd), 0)),
      ]);
      for (const s of part)
        rows.push([
          "↳ " + s.account,
          s.currency,
          s.currency === "USD" ? "—" : signed(s.units),
          s.usd ? fmt(s.units / s.usd, 6) : "—",
          dr(s.usd),
          dr(-s.usd),
        ]);
    }
    const debit = list.reduce((n, s) => n + Math.max(0, s.usd), 0);
    footer = [
      "Total",
      "",
      "",
      "",
      money(debit),
      money(debit - sum(list, "usd")),
    ];
    summary =
      "Closing balances by account. Average rate is the net currency units divided by net USD balance.";
  }
  if (party) {
    const list = balances(entries).filter((s) => {
      const client = countries.has(s.account);
      if (country && (countries.get(s.account) || "Unspecified") !== country)
        return false;
      return index === 2
        ? client && s.usd > 0
        : (client || category(s.account, data) === "Liabilities") && s.usd < 0;
    });
    header = [
      "Party / account",
      "Country",
      "Currency",
      "Outstanding",
      "Value USD",
    ];
    rows = list.map((s) => [
      s.account,
      countries.get(s.account) || "Unspecified",
      s.currency,
      money(Math.abs(s.units)),
      money(Math.abs(s.usd)),
    ]);
    footer = ["Total", "", "", "", money(Math.abs(sum(list, "usd")))];
    summary = uniq(list.map((s) => s.currency))
      .map(
        (c) =>
          c +
          " " +
          money(
            Math.abs(
              sum(
                list.filter((s) => s.currency === c),
                "units",
              ),
            ),
          ),
      )
      .join("   ·   ");
  }
  if (index === 4)
    footer = [
      "Total",
      "",
      "",
      "",
      "",
      "",
      "",
      money(visible.reduce((n, l) => n + Math.max(0, l.usd), 0)),
      money(visible.reduce((n, l) => n + Math.max(0, -l.usd), 0)),
      "",
      "",
    ];
  if (index === 6) {
    header = [
      "Date",
      "Reference",
      "Stage",
      "Account",
      "Client",
      "Authorised by",
      "Debit USD",
      "Credit USD",
    ];
    rows = visible.map((l) => [
      day(l.date),
      l.id,
      l.stage === 1 ? "Client debit" : "Funding",
      l.account,
      l.party,
      l.actor,
      dr(l.usd),
      dr(-l.usd),
    ]);
    footer = [
      "Total",
      "",
      "",
      "",
      "",
      "",
      money(visible.reduce((n, l) => n + Math.max(l.usd, 0), 0)),
      money(visible.reduce((n, l) => n + Math.max(-l.usd, 0), 0)),
    ];
    summary =
      "USD base ledger for two-stage TT payments. Search by payment reference to reconcile both authorisations.";
  }
  const difference = trial ? sum(entries, "usd") : 0;
  const invalid = from && to && from > to;
  const period =
    (activity ? (from ? day(from) : "Opening") + " – " : "As of ") +
    (to ? day(to) : "Latest entry");
  const { rows: pageRows, pager, reset } = usePages(rows);
  const reportRow = (row, i) => (
    <tr key={i} className={trial && !row[1] ? "subtotal" : ""}>
      {row.map((v, j) => (
        <td
          key={j}
          className={
            /^(Debit|Credit|Value|Amount|Movement|Foreign|Outstanding|Avg|Units|Balance)/.test(
              header[j],
            )
              ? "num"
              : ""
          }
        >
          {v}
        </td>
      ))}
    </tr>
  );

  return (
    <>
      <button className="back" onClick={back}>
        <ArrowLeft />
        Accounts reports
      </button>
      <header className="heading">
        <div>
          <h1>{title}</h1>
          <small>
            {example} · {period}
          </small>
        </div>
        {print && (
          <div className="flex">
            <button
              disabled={!!invalid}
              className="outline"
              onClick={() =>
                csv(title, [
                  header,
                  ...rows,
                  ...(footer.length ? [footer] : []),
                ])
              }
            >
              <Download />
              CSV
            </button>
            <button
              className={trial ? "outline" : "primary"}
              disabled={!!invalid}
              onClick={() => window.print()}
            >
              <Printer />
              {trial ? "Print" : "Print / PDF"}
            </button>
            {trial && (
              <button
                className="primary"
                onClick={async () => {
                  try {
                    failPdf("");
                    const { downloadTrial } =
                      await import("../documents/documentPDF.js");
                    await downloadTrial({
                      period,
                      source: example,
                      header,
                      rows,
                      footer,
                      difference,
                    });
                    notifySuccess("Trial balance downloaded");
                  } catch {
                    failPdf(
                      "Could not prepare the trial balance. Please try again.",
                    );
                  }
                }}
              >
                <Download />
                Download PDF
              </button>
            )}
          </div>
        )}
      </header>
      {pdfError && <p role="alert">{pdfError}</p>}
      {trial && (
        <DocumentTotals
          items={[
            ["Debits / USD", footer[4]],
            ["Credits / USD", footer[5]],
            [
              difference === 0
                ? "Balanced · Difference / USD"
                : "Review difference / USD",
              money(difference),
            ],
          ]}
        />
      )}
      <section className="report-sheet">
        <div className="report-filters">
          {activity && (
            <label>
              From
              <input
                type="date"
                value={from}
                onChange={(e) => {
                  start(e.target.value);
                  reset();
                }}
              />
            </label>
          )}
          <label>
            {activity ? "To" : "As of"}
            <input
              type="date"
              value={to}
                onChange={(e) => {
                  end(e.target.value);
                  reset();
                }}
            />
          </label>
          {ledger && (
            <Select
              title="Account"
              items={uniq(source.map((l) => l.account))}
              value={account}
              change={(v) => {
                pick(v);
                reset();
              }}
            />
          )}
          {!trial && index !== 6 && (
            <Select
              title="Currency"
              items={uniq(source.map((l) => l.currency))}
              value={currency}
              change={(v) => {
                select(v);
                reset();
              }}
            />
          )}
          {party && (
            <Select
              title="Country"
              items={uniq([...countries.values(), "Unspecified"])}
              value={country}
              change={(v) => {
                locate(v);
                reset();
              }}
            />
          )}
          {ledger && (
            <label>
              Display
              <select
                value={mode}
                onChange={(e) => {
                  setMode(e.target.value);
                  reset();
                }}
              >
                {["Combined", "USD only", "Original currency"].map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
            </label>
          )}
          {activity && (
            <label>
              Search
              <input
                type="search"
                placeholder="Reference or name"
                value={q}
                onChange={(e) => {
                  search(e.target.value);
                  reset();
                }}
              />
            </label>
          )}
        </div>
        {invalid ? (
          <p role="alert">Choose an end date on or after the start date.</p>
        ) : (
          <>
            {summary && <p>{summary}</p>}
            <div className="scroll">
              <table>
                <thead>
                  <tr className="print-only">
                    <th colSpan={header.length}>
                      <Letterhead
                        label={
                          <>
                            {title} · {example} · Demo<small>{period}</small>
                          </>
                        }
                      />
                      {summary && (
                        <small className="print-summary">{summary}</small>
                      )}
                    </th>
                  </tr>
                  <tr>
                    {header.map((h) => (
                      <th key={h}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="screen-rows">
                  {busy ? (
                    <TableBusy columns={header.length} />
                  ) : (
                    pageRows.map(reportRow)
                  )}
                </tbody>
                <tbody className="print-rows">{rows.map(reportRow)}</tbody>
                {footer.length > 0 && (
                  <tfoot>
                    <tr>
                      {footer.map((v, i) => (
                        <td className={i ? "num" : ""} key={i}>
                          {v}
                        </td>
                      ))}
                    </tr>
                  </tfoot>
                )}
              </table>
            </div>
            {!busy && !rows.length && <p>No matching entries.</p>}
            <Pager {...pager} label="report rows" />
          </>
        )}
      </section>
    </>
  );
}
function Voucher({ data, Modal, Field, close, update, userId }) {
  const [v, set] = useState({ date: dateKey(), currency: "USD", rate: 1 });
  const [error, setError] = useState(""),
    warn = toastOnFail(setError);
  const accounts = uniq([
    ...postingAccounts(data).map((a) => a.Code + " · " + a.Name),
    ...data.Banks.map((b) => bankName(b.Name)),
    ...data.Banks.filter((b) => b.Use === "Desk" && b.Status === "Active").map(
      (b) => desk(b.Name),
    ),
    ...data.Companies.filter((c) =>
      c.Currencies?.some((x) => x.currency === v.currency),
    ).map((c) => clientName(c.Name)),
  ]);
  const formatOption = (a) =>
    a.startsWith("Client · ") ? accountLabel(a.slice(9), v.currency) : a;
  const field = (key, label, props = {}) => (
    <Field
      label={label}
      value={v[key]}
      onChange={(value) =>
        set({
          ...v,
          [key]: value,
          ...(key === "currency" ? { rate: value === "USD" ? 1 : "" } : {}),
        })
      }
      {...props}
    />
  );
  async function post(e) {
    e.preventDefault();
    if (!accounts.includes(v.debit) || !accounts.includes(v.credit))
      return warn("Select accounts in this currency.");
    if (v.debit === v.credit) return warn("Choose two different accounts.");
    if ((data.Calendar[v.date.slice(0, 7)] || "Open") !== "Open")
      return warn("This accounting period is not open.");
    if (!v.note?.trim() || !(usdCents(cents(v.amount), v.rate) > 0))
      return warn("Check the amount and narration.");
    const vouchers = data.vouchers || [];
    const id = "JV-" + String(vouchers.length + 1).padStart(5, "0");
    const record = {
      ...v,
      id,
      usdRate: +v.rate,
      type: "Voucher",
      status: "Posted",
    };
    try {
      const saved = isApiSession()
        ? await saveJournal(
            { ...record, lines: journalLinesFrom(record, data) },
            data,
            userId,
          )
        : record;
      update(
        {
          vouchers: [...vouchers, { ...record, journalId: saved.apiId }],
          journals: [saved, ...(data.journals || [])],
        },
        (saved.id || id) + " · Posted",
      );
      close();
    } catch (err) {
      warn(err.message);
    }
  }
  return (
    <Modal title="Double-entry voucher" close={close}>
      <form onSubmit={post}>
        <Letterhead label="Double-entry voucher · Demo" />
        <div className="fields">
          {field("date", "Voucher date", { type: "date" })}
          {field("currency", "Currency", { options: codes })}
          {field("debit", "Debit account", { options: accounts, formatOption })}
          {field("credit", "Credit account", {
            options: accounts,
            formatOption,
          })}
          {field("amount", "Amount", { type: "amount", min: 0.01 })}
          {field("rate", v.currency + " per USD", {
            type: "number",
            min: 0.000001,
            readOnly: v.currency === "USD",
          })}
          <div className="full">{field("note", "Narration")}</div>
        </div>
        <div className="summary">
          Debit and credit
          <strong>
            USD{" "}
            {v.amount && v.rate
              ? fmt(usdCents(cents(v.amount), v.rate) / 100)
              : "—"}
          </strong>
        </div>
        {error && <p role="alert">{error}</p>}
        <footer>
          <button type="button" onClick={close}>
            Cancel
          </button>
          <button className="primary">Post voucher</button>
        </footer>
      </form>
    </Modal>
  );
}
export default function Reports({
  data,
  can,
  update,
  Modal,
  Field,
  userId,
  reportLabel = (title) => title,
  busy,
  prepareVoucher,
}) {
  const initialMode = () =>
    location.pathname.includes("/ageing")
      ? 2
      : location.pathname.includes("/example")
        ? 1
        : 0;
  const initialPage = () =>
    location.pathname.endsWith("/receivables")
      ? 2
      : location.pathname.endsWith("/tt")
        ? 6
        : null;
  const modes = ["Workspace", "Worked example", "Ageing example"];
  const [mode, toggle] = useState(initialMode),
    [page, open] = useState(initialPage),
    [voucher, show] = useState(false);
  React.useEffect(() => {
    function route() {
      toggle(initialMode());
      open(initialPage());
    }
    window.addEventListener("popstate", route);
    return () => window.removeEventListener("popstate", route);
  }, []);
  const example = mode !== 0;
  const label = (i) => reportLabel(cards[i][0]);
  if (page !== null && !label(page)) open(null);
  const book = [data, scenario, ageingBook][mode];
  const base = ["/reports", "/reports/example", "/reports/ageing"][mode];
  const lines = useMemo(() => journal(book), [book]);
  const journals = data.journals || [];
  const print = can("Reports", "Print");
  const change = (i) => {
    history.replaceState(
      null,
      "",
      base + (i === 2 ? "/receivables" : i === 6 ? "/tt" : ""),
    );
    open(i);
    window.scrollTo(0, 0);
  };
  if (page === 2)
    return (
      <Receivables
        key={mode}
        {...{ book, lines, print, Modal, csv }}
        source={modes[mode]}
        back={() => change(null)}
      />
    );
  if (page !== null)
    return (
      <div className="reports">
        <ReportPage
          {...{ lines, print, journals, busy }}
          example={modes[mode]}
          data={book}
          index={page}
          back={() => change(null)}
        />
      </div>
    );
  const integrity = checks(
    lines.filter((l) => !l.date || l.date <= dateKey()),
    book,
  );
  return (
    <div className="reports">
      <header className="heading">
        <div>
          <h1>Accounts reports</h1>
          <small>
            Journal, account balances and outstanding payments in USD
          </small>
        </div>
        {print && (
          <button
            className="outline"
            onClick={() =>
              csv(example ? "Example journal" : "Full journal", [
                journalHeader,
                ...lines.map(journalRow),
              ])
            }
          >
            <Download />
            Export full journal CSV
          </button>
        )}
      </header>
      <div className="report-mode">
        <div className="seg">
          {modes.map((t, i) => (
            <button
              key={t}
              className={mode === i ? "on" : ""}
              onClick={() => {
                history.replaceState(
                  null,
                  "",
                  ["/reports", "/reports/example", "/reports/ageing"][i],
                );
                toggle(i);
              }}
            >
              {t}
            </button>
          ))}
        </div>
        <small>
          {new Set(lines.map((l) => l.id)).size} references · {lines.length}{" "}
          journal lines
        </small>
      </div>
      {mode === 2 && (
        <section className="example">
          <h2>Client collections</h2>
          <p>
            Victoria Logistics has a partial payment and open debits across
            three age bands. Follow its balance from the oldest debit through
            the most recent payment.
          </p>
          <button className="link" onClick={() => change(2)}>
            Review receivables <ArrowRight />
          </button>
        </section>
      )}
      {mode === 1 && (
        <section className="example">
          <h2>Seven days at the FX desk</h2>
          <p>
            Atlas Motors sends USD 500 with a charge of UGX 25,000 at 3,800 UGX
            per USD. After a UGX 500,000 collection, the amount due is UGX
            1,425,000 (USD 375). See EX-003 and JV-003.
          </p>
          <button className="link" onClick={() => change(4)}>
            Explore example journal <ArrowRight />
          </button>
        </section>
      )}
      <div className="report-grid">
        {cards.map(([title, Icon, desc], i) => {
          const shown = label(i);
          return (
            shown && (
              <section key={title}>
                <h2>
                  <Icon />
                  {shown}
                </h2>
                <p>{desc}</p>
                <button
                  className="outline"
                  onClick={() => change(i)}
                  aria-label={"Open " + shown}
                >
                  Open report <ArrowRight />
                </button>
              </section>
            )
          );
        })}
      </div>
      <section className="integrity">
        <header>
          <h2>
            <ShieldCheck />
            Ledger integrity
          </h2>
          <small>End of day · {day(dateKey())}</small>
        </header>
        {integrity.map(([label, issues]) => (
          <div key={label}>
            {issues.length ? (
              <AlertCircle className="red" />
            ) : (
              <Check className="green" />
            )}
            <span>{label}</span>
            <b>{issues.length}</b>
            {issues.length > 0 && <small>{issues.join(", ")}</small>}
          </div>
        ))}
      </section>
      {!example && can("Reports", "Create") && can("Reports", "Post") && (
        <section className="voucher">
          <h2>
            <ReceiptText />
            Double-entry voucher
          </h2>
          <button
            className="primary"
            onClick={async () => {
              try {
                await prepareVoucher?.();
                show(true);
              } catch {
                // The reports screen already shows the load error.
              }
            }}
          >
            <Plus />
            New voucher
          </button>
        </section>
      )}
      <details className="rules">
        <summary>Demo posting rules</summary>
        <p>
          All ledgers balance in USD. Rates are currency units per USD. Original
          amounts remain on each account. Drafts and cancellations do not post.
          TT approvals post the client debit first and USD bank funding second.
          Opening balances offset USD opening equity. Historical demo entries
          without a USD leg use the original sample table at 3,675.50 Ugandan
          shillings per USD. The worked example uses 3,800. No automatic
          revaluation is applied.
        </p>
      </details>
      {voucher && (
        <Voucher
          {...{ Modal, Field, data, update, userId }}
          close={() => show(false)}
        />
      )}
    </div>
  );
}
