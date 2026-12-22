import { postingAccounts } from "../domain/chart.js";
import { fxValue, usdCents, cents } from "../domain/usd.js";

import React, { useState } from "react";
import { Plus, X, Printer } from "lucide-react";
import { rates, codes, kinds, fmt } from "../demo/data.js";
import { deskBalance } from "../domain/ledger.js";
import { Letterhead } from "../documents/Letterhead.jsx";
import { Modal, Field, status } from "../components/Form.jsx";
import { money, moduleFor, nextId } from "./transactionConfig.js";
import { toastOnFail } from "../components/notify.js";

const labels = [
  "bank",
  "company",
  "beneficiary",
  "destination",
  "purpose",
  "document",
  "account",
  "note",
];
// Expenses and loan receipts: the amount is the sum of the account lines.
const breakdown = (type) => type === "Expense" || type === "Loan receipt";
export const lineTotal = (lines = []) => {
  const total = lines.reduce((n, l) => n + cents(Number(l.amount) || 0), 0);
  return total ? (total / 100).toFixed(2) : "";
};
function initial(record) {
  if (!breakdown(record.type) || record.lines?.length) return record;
  // Older records kept one account in a separate field.
  const lines = record.account
    ? [{ account: record.account, amount: record.amount ?? "" }]
    : [{ account: "", amount: "" }];
  return record.id && record.status !== "Draft" ? record : { ...record, lines };
}
export function Trade({ data, record, commit, can, close }) {
  let [r, set] = useState(() => initial(record)),
    [err, setError] = useState(""),
    error = toastOnFail(setError);
  const summed = breakdown(r.type);
  // Updates build on the latest state, so a blur and a click landing
  // together cannot overwrite each other.
  const setLines = (change) =>
    set((prev) => {
      const lines = change(prev.lines || []);
      return {
        ...prev,
        lines,
        ...(summed ? { amount: lineTotal(lines) } : {}),
      };
    });
  let idx = kinds.indexOf(r.type),
    fx = idx < 2,
    exchange = idx < 4 || idx === 6;

  const rateCurrency = exchange ? r.target : r.currency;
  const needRate =
    rateCurrency !== "USD" && (!exchange || r.currency !== "USD");
  const baseAmount = fx
    ? fxValue(r).usd
    : usdCents(
        cents(exchange ? r.amount * r.rate + Number(r.fee || 0) : r.amount),
        rateCurrency === "USD"
          ? 1
          : exchange && r.currency === "USD"
            ? r.rate
            : r.usdRate,
      );
  let allowed = (a) => can(moduleFor(r.type), a);
  let edit = !r.id || (r.status === "Draft" && allowed("Edit"));
  const field = (key, label, options, type = "text", props = {}) => (
    <Field
      key={key}
      {...{ label, options, type }}
      value={r[key]}
      onChange={(v) =>
        set((prev) => ({
          ...prev,
          [key]: v,
          ...(key === "company" ? { beneficiary: "" } : {}),
          ...(["currency", "target"].includes(key)
            ? {
                usdRate: "",
                rate: +(
                  rates[key === "currency" ? v : prev.currency] /
                  rates[key === "target" ? v : prev.target]
                ).toFixed(6),
              }
            : {}),
        }))
      }
      {...props}
    />
  );
  let banks = data.Banks.filter((b) => b.Status === "Active").map(
      (b) => b.Name,
    ),
    ben = data.Beneficiaries.filter((b) => b.Company === r.company),
    b = ben.find((b) => b.Name === r.beneficiary);
  async function save(s) {
    if (!allowed(r.id ? "Edit" : "Create") && edit)
      return error("Insufficient permissions");
    if (
      data.Calendar[r.date.slice(0, 7)] &&
      data.Calendar[r.date.slice(0, 7)] !== "Open"
    )
      return error("This accounting period is not open.");
    if (
      edit &&
      s !== "Cancelled" &&
      (!(baseAmount > 0) || !Number.isSafeInteger(baseAmount))
    )
      return error("Enter a positive amount and USD rate.");
    if (edit && fx && s !== "Cancelled" && !fxValue(r).valid)
      return error("Check the trade amount and exchange rates.");
    if (edit && exchange && r.currency === r.target && Number(r.rate) !== 1)
      return error("For matching currencies use a rate of 1.");
    if (exchange && r.currency === r.target && fx)
      return error("Choose a foreign currency.");
    if (edit && summed && s !== "Cancelled" && !r.lines?.length)
      return error("Add at least one account line.");
    if (edit && r.lines?.length) {
      let cents = r.lines.reduce((s, o) => s + Math.round(o.amount * 100), 0);
      if (cents !== Math.round(r.amount * 100))
        return error("Allocated amounts must equal the transaction amount.");
    }
    if (edit && r.destination && r.destination === r.bank)
      return error("Choose a different destination bank.");
    if (edit && [2, 3].includes(idx) && !b)
      return error("Select a registered beneficiary.");
    try {
      await commit({
        ...r,
        id: r.id || nextId(data.rows),
        status: s,
      });
    } catch (err) {
      error(err.message);
    }
  }
  return (
    <Modal title={r.type + (r.id ? " · " + r.id : "")} close={close}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (e.nativeEvent.submitter?.value)
            save(e.nativeEvent.submitter.value);
        }}
      >
        {!edit && <Letterhead label="Transaction record · Demo" />}
        {edit ? (
          <div className="fields">
            {field("date", "Transaction date", null, "date")}
            {field("bank", fx ? "Dealer account" : "Bank", banks)}
            {fx && r.bank && (
              <div className="hint full">
                Desk balance · {r.currency}{" "}
                {fmt(deskBalance(data, r.bank, r.currency))} / UGX{" "}
                {fmt(deskBalance(data, r.bank, "UGX"))}
              </div>
            )}
            {idx === 3 && (
              <>
                {field(
                  "company",
                  "Company",
                  data.Companies.map((c) => c.Name),
                )}
                {field(
                  "beneficiary",
                  "Beneficiary",
                  ben.map((b) => b.Name),
                )}
                {b && (
                  <div className="full hint">
                    {b.Bank} · {b["Account number"]} · {b.SWIFT} · {b.Country}
                  </div>
                )}
              </>
            )}
            {idx === 6 && field("destination", "Destination bank", banks)}
            {/* Keeps currency under bank, and rate beside amount. */}
            {summed && <span className="grid-spacer" aria-hidden="true" />}
            {field(
              "currency",
              fx ? (idx ? "Sell currency" : "Buy currency") : "Currency",
              fx ? codes.slice(0, -1) : codes,
            )}
            {summed &&
              (needRate ? (
                field(
                  "usdRate",
                  "Ex. rate · " + r.currency + " per USD",
                  null,
                  "number",
                  {
                    min: 0.00000001,
                    placeholder: "Units per USD",
                  },
                )
              ) : (
                <Field
                  label="Ex. rate · USD per USD"
                  value="1"
                  readOnly
                  optional
                  onChange={() => {}}
                />
              ))}
            {summed
              ? field("amount", "Amount", null, "amount", {
                  readOnly: true,
                  optional: true,
                  className: "total-field",
                  "aria-describedby": "breakdown-hint",
                })
              : field("amount", "Amount", null, "amount", { min: 0.01 })}
            {exchange && (
              <>
                {!fx && field("target", "Settlement currency", codes)}
                {field(
                  "rate",
                  "Rate · " + r.target + " per " + r.currency,
                  null,
                  "number",
                  { min: 0.000001 },
                )}
                {!fx &&
                  field("fee", "Charges" + " · " + r.target, null, "amount")}
              </>
            )}
            {needRate &&
              !summed &&
              field("usdRate", rateCurrency + " per USD", null, "number", {
                min: 0.00000001,
                placeholder: "Enter USD conversion rate",
              })}
            {[3, 4, 5, 6].includes(idx) && (
              <div className="full allocations">
                <header>
                  <div>
                    <b>
                      {idx === 3 ? "Bank allocations" : "Account breakdown"}
                    </b>
                    {summed && (
                      <small id="breakdown-hint">
                        Amount is the total of these lines.
                      </small>
                    )}
                  </div>
                  <button
                    type="button"
                    className="outline"
                    onClick={() =>
                      setLines((lines) => [
                        ...lines,
                        { account: "", amount: "" },
                      ])
                    }
                  >
                    <Plus />
                    Add line
                  </button>
                </header>
                {r.lines?.map((line, i) => (
                  <div className="flex" key={i}>
                    {["account", "amount"].map((k) => (
                      <Field
                        key={k}
                        label={
                          k === "account"
                            ? idx === 3
                              ? "Bank"
                              : "Account"
                            : "Amount · " + r.currency
                        }
                        type={k === "amount" ? "amount" : "text"}
                        {...(k === "amount" ? { min: 0.01 } : {})}
                        options={
                          k === "account"
                            ? idx === 3
                              ? banks
                              : postingAccounts(data).map(
                                  (a) => a.Code + " · " + a.Name,
                                )
                            : null
                        }
                        value={line[k]}
                        onChange={(v) =>
                          setLines((lines) =>
                            lines.map((l, j) =>
                              i === j ? { ...l, [k]: v } : l,
                            ),
                          )
                        }
                      />
                    ))}
                    <button
                      type="button"
                      aria-label="Remove line"
                      disabled={summed && r.lines.length === 1}
                      onClick={() =>
                        setLines((lines) => lines.filter((_, j) => i !== j))
                      }
                    >
                      <X />
                    </button>
                  </div>
                ))}
              </div>
            )}
            {field("note", "Description (optional)", null, "text", {
              optional: true,
            })}
          </div>
        ) : (
          <div className="details">
            {status(r.status)}

            {[
              "date",
              "approvedOn",
              ...labels,
              "mode",
              "nationality",
              ...(exchange ? ["rate", "fee"] : []),
            ]
              .filter((k) => r[k] !== undefined && r[k] !== "")
              .map((k) => (
                <div key={k}>
                  <span>{k}</span>
                  <b>
                    {k === "fee"
                      ? r.target + " " + fmt(r.fee)
                      : k === "rate"
                        ? r.rate + " " + r.target + " / " + r.currency
                        : r[k]}
                  </b>
                </div>
              ))}
            {r.lines?.map((l, i) => (
              <div key={i}>
                {l.account}
                <b>
                  {r.currency} {fmt(l.amount)}
                </b>
              </div>
            ))}
            <div>
              Amount<b>{money(r)}</b>
            </div>
          </div>
        )}
        {edit && needRate && (
          <div className="summary">
            Base amount
            <strong>
              {baseAmount > 0 ? "USD " + fmt(baseAmount / 100) : "—"}
            </strong>
          </div>
        )}
        {exchange && (
          <div className="summary">
            {fx ? "UGX equivalent" : "Settlement including charges"}
            <strong>
              {r.target} {fmt(r.amount * r.rate + Number(r.fee || 0))}
            </strong>
          </div>
        )}
        {err && <p role="alert">{err}</p>}
        <footer>
          {!edit && allowed("Print") && (
            <button type="button" onClick={() => window.print()}>
              <Printer />
              Print
            </button>
          )}
          {r.id &&
            ["Draft", "Pending", "Posted"].includes(r.status) &&
            allowed("Cancel") && (
              <button
                type="button"
                className="red"
                onClick={() => save("Cancelled")}
              >
                Cancel transaction
              </button>
            )}
          {edit && (
            <>
              <button className="outline" value="Draft">
                Save draft
              </button>
              {allowed("Post") && (
                <button className="primary" value="Posted">
                  Post transaction
                </button>
              )}
            </>
          )}
        </footer>
      </form>
    </Modal>
  );
}
