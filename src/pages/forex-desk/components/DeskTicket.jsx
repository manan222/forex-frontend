import React, { useState } from "react";
import { kinds } from "../../../staticData/data.js";
import { Field } from "../../../components/Field.jsx";
import { useAttempt } from "../../../components/useAttempt.js";
import {
  bankKey,
  changeForeign,
  initialTicket,
  sideText,
  ticketProblem,
} from "../deskRules.js";
import { deskQuote } from "../quote.js";
import { AmountCurrency } from "./AmountCurrency.jsx";
import { DeskAccount } from "./DeskAccount.jsx";
import { DeskActions } from "./DeskActions.jsx";
import { DeskQuote } from "./DeskQuote.jsx";

// Buy or sell ticket between a foreign currency account and a shilling account.
// `record` is the ticket being edited, or an empty object for a new one.
// `banks` are the foreign accounts, `settlementBanks` those for the shillings.
export function DeskTicket({
  record,
  data,
  banks,
  settlementBanks,
  save,
  canPost,
}) {
  const [v, set] = useState(() => initialTicket(record, banks)),
    [local, setLocal] = useState(false); // The amount is typed in shillings.
  const { error, warn, busy, attempt } = useAttempt();
  const { sell, currency, amount, rate, usdRate, foreignRate, date, note } = v;
  // Undefined when there is no such account: the form shows but cannot save.
  const account = banks.find((b) => bankKey(b) === v.bank);
  const localAccount =
    settlementBanks.find((b) => bankKey(b) === v.localBank) ||
    settlementBanks[0];
  const side = sideText(sell, currency);
  const quote = deskQuote({
    currency,
    amount,
    rate,
    usdRate,
    foreignRate,
    local,
  });
  const bind = (key) => ({
    value: v[key],
    onChange: (value) => set((prev) => ({ ...prev, [key]: value })),
  });
  const bindRate = (key) => ({
    type: "number",
    inputMode: "decimal",
    ...bind(key),
  });

  // The USD rates start at 0. Selecting it lets the dealer type straight over.
  const bindUsdRate = (key) => ({
    ...bindRate(key),
    min: 0,
    optional: true,
    onFocus: (e) => e.target.select(),
  });
  // Tab goes from the deal rate straight to the amount, then to the narration and
  // Save draft. Shift + Tab still reaches the fields in between.
  function tabToAmount(e) {
    if (e.key !== "Tab" || e.shiftKey) return;
    e.preventDefault();
    const { amount: input } = e.target.form.elements;
    input.focus();
    input.select();
  }
  function chooseForeign(key) {
    const next = changeForeign(
      v,
      banks.find((b) => bankKey(b) === key),
      record,
    );
    if (next.currency !== currency) setLocal(false);
    set(next);
  }
  // Keep the trade the same when the amount is shown in the other currency.
  function changeAmountCurrency(inShillings) {
    const other = inShillings ? quote.units * Number(rate) : quote.units;
    set({ ...v, amount: quote.valid ? other.toFixed(2) : "" });
    setLocal(inShillings);
  }
  function submit(e) {
    e.preventDefault();
    const status = e.nativeEvent.submitter?.value;
    if (
      !account ||
      !localAccount ||
      !quote.valid ||
      !status ||
      (status === "Posted" && !(canPost && quote.ready))
    )
      return;
    const problem = ticketProblem(date, [account, localAccount], data);
    if (problem) return warn(problem);
    attempt(() =>
      save({
        ...record,
        type: kinds[sell ? 1 : 0],
        bank: account.Name,
        bankId: account.id,
        localBank: localAccount.Name,
        localBankId: localAccount.id,
        currency,
        date,
        amount: quote.units,
        settlement: Math.round(quote.units * Number(rate) * 100) / 100,
        usdRate: quote.base.ugxRate,
        foreignRate: currency === "USD" ? 0 : Number(foreignRate) || 0,
        rate: Number(rate),
        fee: 0,
        target: "UGX",
        note: note.trim() || side.toUpperCase(),
        status,
      }),
    );
  }
  return (
    <section className="ticket">
      <form onSubmit={submit} onChange={() => warn("")}>
        <div className="switch" role="group" aria-label="Transaction type">
          {[false, true].map((selling) => (
            <button
              type="button"
              key={String(selling)}
              className={selling ? "sell" : "buy"}
              aria-pressed={sell === selling}
              onClick={() => set({ ...v, sell: selling })}
            >
              {selling ? "Sell" : "Buy"}
            </button>
          ))}
        </div>
        <div className="desk-fields desk-header">
          <DeskAccount
            label="Foreign account"
            data={data}
            banks={banks}
            account={account}
            currency={currency}
            onChange={chooseForeign}
          />
          <DeskAccount
            label="Settlement account"
            data={data}
            banks={settlementBanks}
            account={localAccount}
            currency="UGX"
            onChange={bind("localBank").onChange}
          />
          <Field label="Transaction date" type="date" {...bind("date")} />
        </div>
        <div className="desk-fields">
          <Field
            label="Foreign currency"
            value={currency}
            onChange={() => {}}
            readOnly
          />
          <Field
            label="Settlement currency"
            value="UGX"
            onChange={() => {}}
            readOnly
          />
          <Field
            label={"Rate (" + currency + "/UGX)"}
            min={0.000001}
            placeholder={"UGX for 1 " + currency}
            onKeyDown={tabToAmount}
            {...bindRate("rate")}
          />
        </div>
        {currency !== "USD" && (
          <div className="desk-fields">
            <Field
              label={"Rate (" + currency + "/USD)"}
              {...bindUsdRate("foreignRate")}
            />
            <Field label="Rate (UGX/USD)" {...bindUsdRate("usdRate")} />
            {!quote.rated && (
              <small className="hint small">
                Enter both of these to post. A draft can keep 0.
              </small>
            )}
          </div>
        )}
        <div className="desk-fields desk-amount">
          <AmountCurrency
            currency={currency}
            local={local}
            onChange={changeAmountCurrency}
          />
          <Field
            label={"Amount (" + (local ? "UGX" : currency) + ")"}
            type="amount"
            name="amount"
            min={0.01}
            {...bind("amount")}
          />
        </div>
        <div className="desk-summary">
          <label>
            Narration (optional)
            <textarea
              rows="2"
              placeholder={
                "Defaults to “" + side.toUpperCase() + "” on the journal"
              }
              value={note}
              onChange={(e) => bind("note").onChange(e.target.value)}
            />
          </label>
          <DeskQuote
            side={side}
            currency={currency}
            local={local}
            amount={amount}
            rate={rate}
            quote={quote}
          />
        </div>
        {error && <div role="alert">{error}</div>}
        <DeskActions
          saved={!!record.id}
          side={side}
          canPost={canPost}
          disabled={busy || !account || !localAccount || !date || !quote.valid}
          postable={quote.ready}
        />
      </form>
    </section>
  );
}
