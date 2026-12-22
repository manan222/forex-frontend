import { fxValue } from "../domain/usd.js";
import React, { useState } from "react";
import { ArrowLeftRight, ChevronDown } from "lucide-react";
import { rates, codes, kinds, dateKey, fmt } from "../demo/data.js";
import { deskBalance } from "../domain/ledger.js";
import { Field, Req, AmountInput } from "../components/Form.jsx";
import { nextId } from "./transactionConfig.js";
import { Transactions } from "./Transactions.jsx";
import {
  postedJournal,
  saveFrontDesk,
  saveJournal,
} from "../services/deltaApi.js";
import { journal } from "../domain/ledger.js";
import { toastOnFail } from "../components/notify.js";
import { isApiSession } from "../services/auth.js";

const names = new Intl.DisplayNames(["en-US"], { type: "currency" });
const major = ["USD", "EUR", "GBP", "JPY", "CHF", "CAD", "AUD", "NZD", "CNY"];
const groupsFX = {
  "Major currencies": major,
  "East Africa": ["KES", "TZS", "RWF"],
};
groupsFX["Other currencies"] = codes
  .filter(
    (code) => code !== "UGX" && !Object.values(groupsFX).flat().includes(code),
  )
  .sort();
function currencyFlag(code) {
  return String.fromCodePoint(
    ...Array.from(code.slice(0, 2), (letter) => 127397 + letter.charCodeAt(0)),
  );
}
function CurrencyPair({ currency, changeCurrency }) {
  return (
    <div className="pair">
      {[currency, "UGX"].map((code, i) => (
        <div key={i}>
          <span>{i ? "Settlement currency" : "Foreign currency"}</span>
          <div className="currency-box">
            <span aria-hidden="true">{currencyFlag(code)}</span>
            <b>{code}</b>
            <span className="currency-name">{names.of(code)}</span>
            {!i && (
              <>
                <ChevronDown />
                <select
                  aria-label="Foreign currency"
                  value={currency}
                  onChange={(e) => changeCurrency(e.target.value)}
                >
                  {Object.entries(groupsFX).map(([group, list]) => (
                    <optgroup key={group} label={group}>
                      {list.map((c) => (
                        <option key={c} value={c}>
                          {c} — {names.of(c)}
                        </option>
                      ))}
                    </optgroup>
                  ))}
                </select>
              </>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}
export function ForexDesk({
  data,
  can,
  update,
  rows,
  open,
  go,
  userId,
  busy,
  refresh,
}) {
  const banks = data.Banks.filter(
    (b) => b.Status === "Active" && b.Use === "Desk",
  );
  const [bank, chooseBank] = useState(
    banks.find((b) => b.Currency === "USD")?.Name ?? banks[0]?.Name,
  );
  const [currency, chooseCurrency] = useState("USD");
  const [local, setLocal] = useState(false);
  const [sell, setSell] = useState(false);
  const [amount, setAmount] = useState("");
  const [rate, setRate] = useState(rates.USD.toFixed(2));
  const [usdRate, setUsdRate] = useState("");
  const [note, setNote] = useState("");
  const [date, setDate] = useState(dateKey());
  const [error, setError] = useState(""),
    fail = toastOnFail(setError);
  const area = "Forex desk";
  const side = "We " + (sell ? "sell " : "buy ") + currency;
  const resultCode = local ? currency : "UGX";
  const foreign = local ? Number(amount) / Number(rate) : Number(amount);
  const units = Math.round(foreign * 100) / 100;
  const total = local ? units : units * Number(rate);
  const base = fxValue({ currency, amount: units, rate, usdRate });
  const valid =
    Number(rate) > 0 &&
    units > 0 &&
    Number.isFinite(total) &&
    Number.isSafeInteger(Math.round(units * Number(rate) * 100));
  async function submit(e) {
    e.preventDefault();
    const status = e.nativeEvent.submitter?.value;
    if (
      !valid ||
      !base.valid ||
      !status ||
      !can(area, "Create") ||
      (status === "Posted" && !can(area, "Post"))
    )
      return;
    const period = data.Calendar[date.slice(0, 7)];
    if (period && period !== "Open")
      return fail("This accounting period is not open.");
    const opened = banks.find((b) => b.Name === bank)?.["Opening date"];
    if (opened && date < opened)
      return fail("Choose a date on or after this account opened.");
    const record = {
      id: nextId(data.rows),
      type: kinds[sell ? 1 : 0],
      bank,
      currency,
      date,
      amount: units,
      usdRate: base.ugxRate,
      rate: Number(rate),
      fee: 0,
      target: "UGX",
      note: note.trim() || side.toUpperCase(),
      status,
    };
    try {
      let saved = isApiSession() ? await saveFrontDesk(record, data) : record;
      let desks = refresh ? await refresh(saved) : [saved, ...rows];
      let nextRows = [
        ...desks,
        ...data.rows.filter(
          (row) => row.type !== "Forex buy" && row.type !== "Forex sell",
        ),
      ];
      if (isApiSession() && saved.status === "Posted") {
        const lines = journal({ ...data, rows: nextRows }).filter(
          (line) => line.id === saved.id,
        );
        if (lines.length) {
          const posted = await saveJournal(
            postedJournal(saved, lines),
            data,
            userId,
          );
          saved = { ...saved, journalId: posted.apiId };
          nextRows = nextRows.map((row) =>
            row.apiId === saved.apiId || row.id === saved.id ? saved : row,
          );
        }
      }
      update({ rows: nextRows }, saved.id + " · " + status);
      setAmount("");
      setUsdRate("");
      setNote("");
      fail("");
    } catch (err) {
      fail(err.message);
    }
  }
  function changeCurrency(code) {
    chooseCurrency(code);
    setRate(rates[code].toFixed(2));
    setLocal(false);
    setAmount("");
    setUsdRate("");
    const match = banks.find((b) => b.Currency === code);
    if (match) chooseBank(match.Name);
  }
  return (
    <div className="dealer">
      {bank && can(area, "Create") && (
        <>
          <div className="funds">
            {[currency, "UGX"].map((code) => {
              const balance = deskBalance(data, bank, code);
              return (
                <section key={code}>
                  <small>
                    {balance < 0 ? "Balance" : "Available"} {code}
                  </small>
                  <strong>
                    {code === "USD"
                      ? "US$"
                      : code === "UGX"
                        ? "USh "
                        : code + " "}
                    {fmt(
                      balance,
                      code === "UGX" && Number.isInteger(balance) ? 0 : 2,
                    )}
                  </strong>
                </section>
              );
            })}
          </div>
          <section className="ticket">
            <form onSubmit={submit} onChange={() => fail("")}>
              <div className="desk-fields desk-header">
                <Field
                  label="Transaction date"
                  type="date"
                  value={date}
                  onChange={setDate}
                />
                {banks.length > 1 && (
                  <Field
                    label="Dealer account"
                    options={banks.map((b) => b.Name)}
                    value={bank}
                    onChange={chooseBank}
                  />
                )}
              </div>
              <div
                className="switch"
                role="group"
                aria-label="Transaction type"
              >
                {[false, true].map((s) => (
                  <button
                    type="button"
                    key={String(s)}
                    aria-pressed={sell === s}
                    onClick={() => setSell(s)}
                  >
                    We {s ? "sell" : "buy"} {currency}
                  </button>
                ))}
              </div>
              <CurrencyPair
                currency={currency}
                changeCurrency={changeCurrency}
              />
              <div className="desk-fields">
                <div className="amount-entry">
                  <label htmlFor="desk-amount">
                    <span className="label-text">
                      Amount
                      <Req />
                    </span>
                  </label>
                  <AmountInput
                    id="desk-amount"
                    aria-label={"Amount (" + (local ? "UGX" : currency) + ")"}
                    required
                    min=".01"
                    value={amount}
                    onValue={setAmount}
                  />
                  <button
                    type="button"
                    aria-label={"Enter amount in " + (local ? currency : "UGX")}
                    title={"Enter amount in " + (local ? currency : "UGX")}
                    onClick={() => {
                      setLocal(!local);
                      setAmount("");
                      setUsdRate("");
                    }}
                  >
                    {local ? "UGX" : currency} <ArrowLeftRight />
                  </button>
                </div>
                <Field
                  label={"Rate (UGX / " + currency + ")"}
                  type="number"
                  inputMode="decimal"
                  min=".000001"
                  step=".000001"
                  value={rate}
                  onChange={setRate}
                />
              </div>
              {currency !== "USD" && (
                <Field
                  label="Default currency rate (UGX per USD)"
                  type="number"
                  inputMode="decimal"
                  min={0.00000001}
                  value={usdRate}
                  onChange={setUsdRate}
                  placeholder="Enter UGX for 1 USD"
                />
              )}
              <output className="quote">
                <small>
                  {side} · Total ({resultCode})
                </small>
                <strong>{valid ? fmt(total) : "—"}</strong>
                {currency !== "USD" && base.valid && (
                  <small>Base amount · USD {fmt(base.usd / 100)}</small>
                )}
                {local &&
                  valid &&
                  Math.abs(units * rate - Number(amount)) >= 0.005 && (
                    <small>Rounded settlement · UGX {fmt(units * rate)}</small>
                  )}
              </output>
              <label>
                Narration (optional)
                <textarea
                  rows="2"
                  placeholder={"Defaults to “" + side.toUpperCase() + "”"}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                />
              </label>
              {error && <div role="alert">{error}</div>}
              <div className="desk-actions">
                {can(area, "Post") && (
                  <button
                    className="post"
                    disabled={!date || !valid || !base.valid}
                    value="Posted"
                  >
                    Post — {side.toUpperCase()}
                  </button>
                )}
                <button
                  className="outline"
                  value="Draft"
                  disabled={!date || !valid || !base.valid}
                >
                  Save draft
                </button>
              </div>
            </form>
          </section>
        </>
      )}
      {!bank && <p>No active dealer accounts. Add a desk account in Banks.</p>}
      <details className="desk-history" open={!can(area, "Create") || !bank}>
        <summary>Forex transactions</summary>
        <Transactions
          view={2}
          rows={rows}
          data={data}
          open={open}
          go={go}
          exportable={can(area, "Print")}
          busy={busy}
        />
      </details>
    </div>
  );
}
