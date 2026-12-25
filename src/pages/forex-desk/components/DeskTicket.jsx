import React, { useState } from "react";
import { kinds, rates } from "../../../staticData/data.js";
import { currencyCodes } from "../../../commonFunctions/currencies.js";
import { Field } from "../../../components/Field.jsx";
import { useAttempt } from "../../../components/useAttempt.js";
import { initialTicket, sideText, ticketProblem } from "../deskRules.js";
import { changeRate, deskQuote } from "../quote.js";
import { AmountCurrency } from "./AmountCurrency.jsx";
import { CurrencySelect } from "./CurrencySelect.jsx";
import { DeskActions } from "./DeskActions.jsx";
import { DeskFunds } from "./DeskFunds.jsx";
import { DeskQuote } from "./DeskQuote.jsx";

// Buy or sell ticket for one dealer account. `record` is the ticket being
// edited, or an empty object for a new one.
export function DeskTicket({ record, data, banks, save, canPost }) {
  const [v, set] = useState(() => initialTicket(record)),
    [local, setLocal] = useState(false); // The amount is typed in shillings.
  const { error, warn, busy, attempt } = useAttempt();
  const { sell, currency, amount, rate, usdRate, date, note } = v;
  // Until the user picks an account, use the one held in this currency.
  // Undefined when there is no dealer account: the form shows but cannot save.
  const account =
    banks.find((b) => b.Name === v.bank) ||
    banks.find((b) => b.Currency === currency) ||
    banks.find((b) => b.Currency === "USD") ||
    banks[0];
  const side = sideText(sell, currency);
  const quote = deskQuote({ currency, amount, rate, usdRate, local });
  const bind = (key) => ({
    value: v[key],
    onChange: (value) => set((prev) => ({ ...prev, [key]: value })),
  });
  const bindRate = (key) => ({
    type: "number",
    inputMode: "decimal",
    value: v[key],
    onChange: (value) => set((prev) => changeRate(prev, key, value)),
  });

  function changeCurrency(code) {
    const match = banks.find((b) => b.Currency === code);
    set({
      ...v,
      currency: code,
      // Sample rate. The dealer can change it, and enters any missing one.
      rate: rates[code]?.toFixed(2) || "",
      usdRate: "",
      foreignRate: "",
      amount: "",
      bank: match?.Name || v.bank,
    });
    setLocal(false);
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
      !quote.ready ||
      !status ||
      (status === "Posted" && !canPost)
    )
      return;
    const problem = ticketProblem(date, record, account, data);
    if (problem) return warn(problem);
    attempt(() =>
      save({
        ...record,
        type: kinds[sell ? 1 : 0],
        bank: account.Name,
        currency,
        date,
        amount: quote.units,
        usdRate: quote.base.ugxRate,
        rate: Number(rate),
        fee: 0,
        target: "UGX",
        note: note.trim() || side.toUpperCase(),
        status,
      }),
    );
  }
  return (
    <>
      <DeskFunds data={data} bank={account?.Name} currency={currency} />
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
                {sideText(selling, currency)}
              </button>
            ))}
          </div>
          <div className="desk-fields desk-header">
            {/* The same choice as the buttons above. */}
            <Field
              label="Trans type"
              options={["Buy", "Sell"]}
              value={sell ? "Sell" : "Buy"}
              onChange={(type) => set({ ...v, sell: type === "Sell" })}
            />
            <Field label="Transaction date" type="date" {...bind("date")} />
            <CurrencySelect
              codes={currencyCodes(data, currency)}
              value={currency}
              onChange={changeCurrency}
            />
            {banks.length > 1 && (
              <Field
                label="Dealer account"
                options={banks.map((b) => b.Name)}
                {...bind("bank")}
                value={account.Name}
              />
            )}
          </div>
          <div className="desk-fields">
            <AmountCurrency
              currency={currency}
              local={local}
              onChange={changeAmountCurrency}
            />
            <Field
              label={"Amount (" + (local ? "UGX" : currency) + ")"}
              type="amount"
              min={0.01}
              {...bind("amount")}
            />
            <Field
              label={"Rate (UGX/" + currency + ")"}
              min={0.000001}
              {...bindRate("rate")}
            />
          </div>
          {currency !== "USD" && (
            <div className="desk-fields">
              <Field
                label={"Rate (" + currency + "/USD)"}
                min={0.00000001}
                placeholder={currency + " for 1 USD"}
                {...bindRate("foreignRate")}
              />
              <Field
                label="Rate (UGX/USD)"
                min={0.00000001}
                placeholder="UGX for 1 USD"
                {...bindRate("usdRate")}
              />
            </div>
          )}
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
            record={record}
            side={side}
            canPost={canPost}
            disabled={busy || !account || !date || !quote.ready}
          />
        </form>
      </section>
    </>
  );
}
