import { lov } from "../domain/lists.js";
import { Pager, Req, usePages } from "../components/Form.jsx";
import React, { useState } from "react";
import {
  Plus,
  ArrowLeft,
  LockKeyhole,
  Check,
  Download,
  Printer,
} from "lucide-react";
import { accountLabel, codes, fmt, dateKey, day } from "../demo/data.js";
import {
  price,
  cost,
  activeBanks,
  remitterNames,
  beneficiaryDetails,
  authorise,
  customerCopy,
  ttEntries,
} from "../domain/tt.js";
import { countries } from "../services/banks.js";
import { Letterhead, DocumentTotals } from "../documents/Letterhead.jsx";
import { notifySuccess, toastOnFail } from "../components/notify.js";

const preferred = ["UGX", "USD", "AED", "EUR", "GBP"];
const hardcodedRemitters = [
  "Delta Forex Bureau Limited",
  "Delta Trading Limited",
];
const sendCurrencies = [
  ...preferred,
  ...codes.filter((code) => !preferred.includes(code)).sort(),
];
const money = (n, c = "USD") =>
  Number.isFinite(n) ? c + " " + fmt(n / 100) : "—";
const steps = ["Payment details", "Client debit", "USD funding"];
function Steps({ step }) {
  return (
    <div className="tt-steps">
      {steps.map((s, i) => (
        <span key={s} className={i <= step ? "done" : ""}>
          <b>{i < step ? <Check /> : i + 1}</b>
          {s}
        </span>
      ))}
    </div>
  );
}
import { BeneficiaryForm } from "./Beneficiary.jsx";
function PaymentSummary({ copy }) {
  return (
    <div className="confirmation-grid">
      {[
        ["Transfer details", copy.details],
        ["Payment breakdown", copy.pricing],
      ].map(([title, items]) => (
        <div key={title}>
          <h2>{title}</h2>
          <dl>
            {items.map(([key, v]) => (
              <div key={key}>
                <dt>{key}</dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>
        </div>
      ))}
    </div>
  );
}
async function prepareSubmission(payment) {
  const { submissionPDF, logoBytes } =
    await import("../documents/documentPDF.js");
  const pdf = submissionPDF(payment, await logoBytes());
  const bytes = pdf.output("blob");
  return () => {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(bytes);
    a.download = "Delta-TT-submission-" + payment.id + ".pdf";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 30000);
  };
}
export function TTPayment({
  record,
  proposedId,
  data,
  can,
  actor,
  close,
  commit,
  add,
  Modal,
  Field,
}) {
  const savedBank = data.Beneficiaries.find(
    (b) => b.Company === record.company && b.Name === record.beneficiary,
  );
  const [r, set] = useState(() =>
    record.id
      ? {
          ...record,
          destination:
            record.destination ||
            record.countryCode ||
            Object.keys(countries).find(
              (k) =>
                countries[k][0] ===
                (record.recipientCountry || savedBank?.Country),
            ) ||
            "",
          internalRate:
            record.internalRate ?? (record.target === "USD" ? 1 : ""),
        }
      : {
          type: "TT payment",
          date: dateKey(),
          currency: "",
          destination: "",
          target: "UGX",
          mode: "Cash",
          fee: "",
          rate: "",
          internalRate: "",
        },
  );
  const [review, setReview] = useState(null),
    [busy, setBusy] = useState(false);
  const [sendAmount, setSendAmount] = useState(() =>
    record.id && Number(record.amount) > 0 && Number(record.rate) > 0
      ? +(Number(record.amount) * Number(record.rate)).toFixed(2)
      : "",
  );
  const [adding, toggle] = useState(false),
    [error, setError] = useState(""),
    warn = toastOnFail(setError);
  const postings =
    r.status === "Approved" && r.ttVersion === 2 ? ttEntries(r) : [];
  const { rows: postingPage, pager: postingPager } = usePages(postings);
  const edit = !r.id || (r.status === "Draft" && can("Payments", "Edit"));
  const first = r.status === "Pending",
    second = r.status === "Funding",
    approved = r.status === "Approved";
  const debitAccounts = (data.Companies || []).flatMap((company) => {
    const wallets = company.Currencies || [];
    if (!wallets.length)
      return [
        {
          value: accountLabel(company.Name, r.target || "USD"),
          company: company.Name,
          currency: r.target || "USD",
        },
      ];
    return wallets.map((wallet) => ({
      value: accountLabel(company.Name, wallet.currency),
      company: company.Name,
      currency: wallet.currency,
    }));
  });
  const debitValue =
    r.company && r.target ? accountLabel(r.company, r.target) : "";
  const eligible = data.Companies.filter(
    (c) =>
      !(c.Currencies || []).length ||
      c.Currencies.some((x) => x.currency === r.target),
  );
  const senders = [
    ...new Set([...hardcodedRemitters, ...remitterNames(data, r.date)]),
  ];
  const country = countries[r.destination];
  const receivingOptions = country
    ? [
        ...new Set([
          country[1],
          "USD",
          ...data.Beneficiaries.filter((b) => b.Country === country[0]).map(
            (b) => b.Currency,
          ),
        ]),
      ]
    : [];
  const ben = data.Beneficiaries.filter(
      (b) =>
        b.Company === r.company &&
        b.Country === country?.[0] &&
        b.Currency === r.currency,
    ),
    b = ben.find((x) => x.Name === r.beneficiary);
  const p = price(r),
    fund = cost(r),
    copy = customerCopy(r);
  const auth = can("Approvals") && can("Approvals", "Approve");
  function change(k, value) {
    if (value === r[k]) return;
    const next = { ...r, [k]: value };
    if (
      k === "date" &&
      ![...hardcodedRemitters, ...remitterNames(data, value)].includes(r.sender)
    )
      next.sender = "";
    if (k === "destination") next.currency = countries[value][1];
    if (["destination", "company", "currency"].includes(k)) {
      next.beneficiary = "";
    }
    if (["destination", "currency"].includes(k)) {
      next.amount = "";
      setSendAmount("");
    }
    if (["destination", "currency", "target"].includes(k)) {
      next.rate = next.target === next.currency ? 1 : "";
      next.fee = "";
    }
    if (k === "target") {
      next.amount = "";
      setSendAmount("");
    }
    if (
      k === "target" &&
      (data.Companies.find((c) => c.Name === r.company)?.Currencies || [])
        .length &&
      !data.Companies.find((c) => c.Name === r.company)?.Currencies?.some(
        (x) => x.currency === value,
      )
    ) {
      next.company = "";
      next.beneficiary = "";
    }
    if (k === "target") next.internalRate = value === "USD" ? 1 : "";
    set(next);
    warn("");
  }
  function chooseDebit(value) {
    const account = debitAccounts.find((row) => row.value === value);
    if (!account) return;
    const next = {
      ...r,
      company: account.company,
      target: account.currency,
      beneficiary: "",
      rate: account.currency === r.currency ? 1 : "",
      fee: "",
      amount: "",
      internalRate: account.currency === "USD" ? 1 : "",
    };
    setSendAmount("");
    set(next);
    warn("");
  }
  const field = (k, label, props = {}) => (
    <Field
      label={label}
      value={r[k]}
      onChange={(value) => change(k, value)}
      {...props}
    />
  );
  const number = (k, label, extra = {}) =>
    field(k, label, {
      type: "number",
      min: 0,
      step: 0.01,
      inputMode: "decimal",
      ...extra,
    });
  const quoteRate =
    r.currency && r.target && r.currency === r.target
      ? 1
      : Number(r.rate) > 0
        ? +(1 / Number(r.rate)).toFixed(12)
        : "";
  const receiveAmount = (send, quote) =>
    Number(send) > 0 && Number(quote) > 0
      ? +(Number(send) * Number(quote)).toFixed(r.currency === "JPY" ? 0 : 2)
      : "";
  const internal = () =>
    r.target === "USD" ? null : (
      <div className="internal">
        <h3>
          <LockKeyhole />
          Internal USD valuation
        </h3>
        <div className="fields">
          {number("internalRate", r.target + " per USD", {
            min: 0.00000001,
            step: "any",
            readOnly: r.target === "USD",
          })}
          <div>
            <small>Client debit · USD equivalent</small>
            <strong>
              {r.amount && r.rate && p.internal ? money(p.usdTotal) : "—"}
            </strong>
          </div>
        </div>
        <small>Only shown to staff. Excluded from customer copies.</small>
      </div>
    );
  async function act(e) {
    e.preventDefault();
    const action = e.nativeEvent.submitter?.value;
    try {
      if (action === "authorise" && auth && (first || second))
        return await commit(authorise(record, r, data, actor));
      if (
        !edit ||
        !["Draft", "Pending"].includes(action) ||
        !can("Payments", r.id ? "Edit" : "Create") ||
        (action === "Pending" && !can("Payments", "Post"))
      )
        throw Error("This action is unavailable.");
      if ((data.Calendar[r.date.slice(0, 7)] || "Open") !== "Open")
        throw Error("This accounting period is not open.");
      if (!b || !eligible.some((c) => c.Name === r.company))
        throw Error("Select a registered company and beneficiary.");
      if (!senders.includes(r.sender))
        throw Error("Choose an active bank account title for the sender.");
      if (r.fee === "" || p.principal <= 0 || !Number.isSafeInteger(p.total))
        throw Error("Check the amount and conversion rates.");
      const instruction = {
        ...r,
        ...beneficiaryDetails(b),
        countryCode: r.destination,
        invoice: r.invoice?.trim() || "",
        status: action,
        ttVersion: 2,
        bank: undefined,
      };
      if (action === "Draft") return await commit(instruction);
      warn("");
      setReview({ ...instruction, id: proposedId });
    } catch (err) {
      warn(err.message);
    }
  }
  if (review) {
    const summary = customerCopy(review);
    const back = () => {
      if (!busy) {
        warn("");
        setReview(null);
      }
    };
    async function confirm() {
      if (busy) return;
      setBusy(true);
      let download;
      try {
        download = await prepareSubmission(review);
        await commit(review);
      } catch (err) {
        setBusy(false);
        warn(
          err.message ||
            "Submission failed. Check your connection and browser storage, then try again.",
        );
        return;
      }
      download();
    }
    return (
      <Modal key="review" wide title="Review TT payment" close={back}>
        <div className="tt tt-review">
          <DocumentTotals items={summary.highlights} />
          <PaymentSummary copy={summary} />
          <small>
            Confirm to submit for approval and download the customer PDF. No
            funds will be transferred.
          </small>
          {error && <p role="alert">{error}</p>}
          <footer>
            <button className="outline" disabled={busy} onClick={back}>
              <ArrowLeft />
              Edit details
            </button>
            <button className="primary" disabled={busy} onClick={confirm}>
              <Download />
              {busy ? "Preparing PDF…" : "Confirm & download PDF"}
            </button>
          </footer>
        </div>
      </Modal>
    );
  }
  if (adding)
    return (
      <Modal wide title="Add beneficiary" close={() => toggle(false)}>
        <BeneficiaryForm
          {...{ data, Field }}
          company={r.company}
          destination={r.destination}
          receiving={r.currency}
          back={() => toggle(false)}
          save={async (v) => {
            await add(v);
            set({ ...r, beneficiary: v.Name });
            toggle(false);
          }}
        />
      </Modal>
    );
  return (
    <Modal
      wide
      title={
        (approved ? "TT payment confirmation" : "TT payment") +
        (r.id ? " · " + r.id : "")
      }
      close={close}
    >
      <form onSubmit={act} className="tt" onChange={() => warn("")}>
        {!edit && !approved && <Steps step={first ? 1 : 2} />}
        {edit ? (
          <>
            <h3 className="tt-heading">Currency &amp; account details</h3>
            <div className="fields quote-fields">
              {field("target", "Send currency", { options: sendCurrencies })}
              <label>
                <span className="label-text">
                  Receiving country
                  <Req />
                </span>
                <select
                  required
                  value={r.destination}
                  onChange={(e) => change("destination", e.target.value)}
                >
                  <option value="" disabled>
                    Select country
                  </option>
                  {Object.entries(countries).map(([code, [name]]) => (
                    <option key={code} value={code}>
                      {name}
                    </option>
                  ))}
                </select>
              </label>
              {field("currency", "Receiving currency", {
                options: receivingOptions,
                disabled: !country,
              })}
              {field("amount", r.target ? "Amount - " + r.target : "Amount", {
                type: "amount",
                decimals: r.target === "JPY" ? 0 : 2,
                min: r.target === "JPY" ? 1 : 0.01,
                disabled: !country,
                value: sendAmount,
                onChange: (value) => {
                  setSendAmount(value);
                  change("amount", receiveAmount(value, quoteRate || (r.currency === r.target ? 1 : "")));
                },
              })}
              {field("quoteRate", r.currency ? "1 " + r.target + " = " + r.currency : "Exchange rate", {
                type: "number",
                min: 0.00000001,
                step: "any",
                inputMode: "decimal",
                disabled: !country,
                readOnly: r.currency === r.target,
                placeholder: "Enter rate",
                value: quoteRate,
                onChange: (value) => {
                  const quote =
                    r.currency === r.target
                      ? 1
                      : Number(value) > 0
                        ? Number(value)
                        : "";
                  set({
                    ...r,
                    rate: quote === "" ? "" : 1 / quote,
                    amount: receiveAmount(sendAmount, quote),
                  });
                  warn("");
                },
              })}
              {number("fee", "SWIFT charges · " + r.target, {
                type: "amount",
                disabled: !country,
              })}
              <label>
                <span className="label-text">
                  Company · debit account
                  <Req />
                </span>
                <select
                  required
                  value={debitValue}
                  onChange={(e) => chooseDebit(e.target.value)}
                >
                  <option value="" disabled>
                    Select…
                  </option>
                  {debitAccounts.map((account) => (
                    <option key={account.value} value={account.value}>
                      {account.value}
                    </option>
                  ))}
                </select>
              </label>
              {field("sender", "Remitter · shown as sender", {
                options: senders,
              })}
              <div className="tt-method">
                {field("mode", "Payment mode", {
                  options: lov(data, "Payment mode", record.mode),
                })}
                {field("date", "Transaction date", {
                  type: "date",
                  max: dateKey(),
                })}
              </div>
              {!senders.length && (
                <small className="full">
                  Add an active bank account with an account title in Banks for
                  this date.
                </small>
              )}
            </div>
            <div className="quote-result" aria-live="polite">
              <DocumentTotals
                items={[
                  [
                    "Converted amount",
                    r.rate && r.amount
                      ? r.currency + " " + fmt(r.amount)
                      : "—",
                  ],
                  [
                    "SWIFT charges",
                    r.fee !== "" ? money(p.fee, r.target) : "—",
                  ],
                  [
                    "Total payable",
                    r.rate && r.amount && r.fee !== ""
                      ? money(p.total, r.target)
                      : "—",
                  ],
                ]}
              />
            </div>
            <h3 className="tt-heading">Beneficiary details</h3>
            <div className="fields tt-recipient">
              <div className="beneficiary-choice">
                {field("beneficiary", "Beneficiary", {
                  options: ben.map((x) => x.Name),
                  disabled: !r.company || !country || !ben.length,
                })}
                {can("Beneficiaries", "Create") && (
                  <button
                    type="button"
                    className="link"
                    disabled={!r.company || !country}
                    onClick={() => toggle(true)}
                  >
                    <Plus />
                    Add beneficiary
                  </button>
                )}
              </div>
              {field("invoice", "Invoice reference (optional)", {
                optional: true,
                maxLength: 64,
                placeholder: "Enter invoice number",
              })}
              {b && (
                <div className="hint full">
                  {b.Bank} · {b.SWIFT} · {b.City}, {b.Country} · Account ending{" "}
                  {b["Account number"].slice(-4)}
                </div>
              )}

              {r.company && country && !ben.length && (
                <small className="full">
                  No {r.currency} beneficiary saved for this company in{" "}
                  {country[0]}.
                </small>
              )}
            </div>
          </>
        ) : (
          <>
            <Letterhead
              label={
                (approved
                  ? "TT payment confirmation"
                  : r.status === "Funding"
                    ? "Funding pending"
                    : r.status) + " · Demo"
              }
            />
            <DocumentTotals items={copy.highlights} />
            <PaymentSummary copy={copy} />
            <small>Demo only. No funds were transferred.</small>
            {first && auth && (
              <>
                {internal()}
                <p>
                  First authorisation debits {r.company} by {copy.total} and
                  opens TT clearing. No bank is credited yet.
                </p>
              </>
            )}
            {second && auth && (
              <div className="internal">
                <h3>
                  <LockKeyhole />
                  Bank funding · USD only
                </h3>
                <small>
                  First authorised by {r.firstBy} · {day(r.firstOn)} · Client
                  debit {money(p.usdTotal)}
                </small>
                {!activeBanks(data).length && (
                  <p role="alert">
                    Create an active USD bank with TT use in Banks before
                    authorising funding.
                  </p>
                )}
                <div className="fields">
                  {field("bank", "Funding bank", {
                    options: activeBanks(data).map((b) => b.Name),
                  })}
                  {r.currency !== "USD" ? (
                    number(
                      "bankRate",
                      "Bank rate · " + r.currency + " per USD",
                      { min: 0.00000001, step: "any" },
                    )
                  ) : (
                    <label>
                      Bank rate · USD per USD
                      <input readOnly value="1" />
                    </label>
                  )}
                  {number("bankFee", "Bank SWIFT charges · USD", {
                    type: "amount",
                  })}
                  <div>
                    <small>Bank principal</small>
                    <strong>{money(fund.principal)}</strong>
                  </div>
                </div>
                <div className="summary">
                  Credit to {r.bank || "funding bank"}
                  <strong>
                    {r.bankFee != null && r.bankFee !== ""
                      ? money(fund.total)
                      : "—"}
                  </strong>
                </div>
              </div>
            )}
            {approved && r.ttVersion === 2 && auth && (
              <details className="internal">
                <summary>Internal posting history · USD</summary>
                <p>
                  Customer valuation · {r.internalRate} {r.target} per USD
                  <br />
                  Bank cost · {r.bankRate} {r.currency} per USD · SWIFT{" "}
                  {money(fund.fee)}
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
                      {postingPage.map((l, i) => (
                        <tr key={i}>
                          <td>{l.stage}</td>
                          <td>{l.actor}</td>
                          <td>{l.account}</td>
                          <td>{l.usd > 0 ? money(l.usd) : "—"}</td>
                          <td>{l.usd < 0 ? money(-l.usd) : "—"}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <Pager {...postingPager} label="posting lines" />
              </details>
            )}
          </>
        )}
        {error && <p role="alert">{error}</p>}
        <footer>
          {r.id &&
            (first || r.status === "Draft") &&
            can("Payments", "Cancel") && (
              <button
                type="button"
                onClick={async () => {
                  if ((data.Calendar[r.date.slice(0, 7)] || "Open") !== "Open")
                    return warn("This accounting period is not open.");
                  try {
                    await commit({ ...record, status: "Cancelled" });
                  } catch (err) {
                    warn(err.message);
                  }
                }}
              >
                Cancel transaction
              </button>
            )}
          {edit && (
            <>
              <button className="outline" value="Draft">
                Save draft
              </button>
              {can("Payments", "Post") && (
                <button className="primary" value="Pending">
                  Post for approval
                </button>
              )}
            </>
          )}
          {(first || second) && auth && (
            <button className="primary" value="authorise">
              {first ? "Authorise client debit" : "Authorise bank funding"}
            </button>
          )}
          {(first || second) &&
            (can("Payments", "Print") || can("Payments", "Post")) && (
              <button
                type="button"
                className="outline"
                disabled={busy}
                onClick={async () => {
                  setBusy(true);
                  try {
                    (await prepareSubmission(record))();
                    notifySuccess("Submission PDF downloaded");
                  } catch {
                    warn(
                      "Could not download the submission PDF. Please try again.",
                    );
                  } finally {
                    setBusy(false);
                  }
                }}
              >
                <Download />
                Submission PDF
              </button>
            )}
          {approved && can("Payments", "Print") && (
            <>
              <button type="button" onClick={() => window.print()}>
                <Printer />
                Print
              </button>
              <button
                className="primary"
                type="button"
                onClick={async () => {
                  try {
                    const { downloadReceipt } =
                      await import("../documents/documentPDF.js");
                    await downloadReceipt(r);
                    notifySuccess("Confirmation PDF downloaded");
                  } catch {
                    warn("Unable to generate the confirmation.");
                  }
                }}
              >
                <Download />
                Confirmation PDF
              </button>
            </>
          )}
        </footer>
      </form>
    </Modal>
  );
}
