import React from "react";
import { dateKey, fmt } from "../../../staticData/data.js";
import { receivingCurrencies } from "../../../commonFunctions/countryCurrencies.js";
import { baseOf } from "../../../commonFunctions/tt.js";
import { countriesIn } from "../../../services/banks.js";
import { DocumentTotals } from "../../../documents/Letterhead.jsx";
import { Req } from "../../../components/Field.jsx";
import { ReferenceRate } from "../../../components/ReferenceRate.jsx";
import {
  centsText,
  debitAccountOf,
  debitAccounts,
  sendCurrencies,
  shownRate,
} from "../ttForm.js";

// A required select whose option text differs from its value.
function PlainSelect({ label, value, onChange, placeholder, children }) {
  return (
    <label>
      <span className="label-text">
        {label}
        <Req />
      </span>
      <select required value={value} onChange={(e) => onChange(e.target.value)}>
        <option value="" disabled>
          {placeholder}
        </option>
        {children}
      </select>
    </label>
  );
}

// Section 1 of TT entry: currencies, amount, rate, client account and sender.
export function TTEntry({
  payment: r,
  data,
  field,
  sendAmount,
  senders,
  price,
  onChange,
  onDebit,
  onSendAmount,
  onRate,
  onRemitter,
}) {
  const country = !!r.destination;
  const sameCurrency = !!r.currency && r.currency === r.target;
  const priced = r.rate && r.amount;
  const receiving = receivingCurrencies(data, r.destination, r.currency);
  return (
    <>
      <h3 className="tt-heading">Currency &amp; account details</h3>
      <div className="fields quote-fields">
        <PlainSelect
          label="Company · debit account"
          placeholder="Select…"
          value={debitAccountOf(data, r)?.value || ""}
          onChange={onDebit}
        >
          {debitAccounts(data, r.target).map((account) => (
            <option key={account.value} value={account.value}>
              {account.label}
            </option>
          ))}
        </PlainSelect>
        {field("target", "Send currency", {
          options: sendCurrencies(data, r.target),
        })}
        <PlainSelect
          label="Receiving country"
          placeholder="Select country"
          value={r.destination}
          onChange={(code) => onChange("destination", code)}
        >
          {countriesIn(data, r.destination).map(([code, [name]]) => (
            <option key={code} value={code}>
              {name}
            </option>
          ))}
        </PlainSelect>
        {field("currency", "Receiving currency", {
          options: receiving,
          disabled: !r.destination,
        })}
        {country && !receiving.length && (
          <small className="full">
            No receiving currency is mapped to this country. Add it to the
            CountryCurrency list of values.
          </small>
        )}
        {field("amount", r.target ? "Amount - " + r.target : "Amount", {
          type: "amount",
          decimals: r.target === "JPY" ? 0 : 2,
          min: r.target === "JPY" ? 1 : 0.01,
          disabled: !country,
          value: sendAmount,
          onChange: onSendAmount,
        })}
        {field(
          "quoteRate",
          r.currency ? "1 " + r.target + " = " + r.currency : "Exchange rate",
          {
            type: "number",
            min: 0.00000001,
            step: "any",
            inputMode: "decimal",
            disabled: !country,
            readOnly: sameCurrency,
            placeholder: "Enter rate",
            value: shownRate(r),
            onChange: onRate,
          },
        )}
        {field("fee", "SWIFT charges · " + r.target, {
          type: "amount",
          min: 0,
          disabled: !country,
        })}
        <PlainSelect
          label="Remitter · shown as sender"
          placeholder="Select remitter"
          value={r.bankAccountId ? String(r.bankAccountId) : ""}
          onChange={onRemitter}
        >
          {senders.map((bank) => (
            <option key={bank.value} value={bank.value}>
              {bank.text}
            </option>
          ))}
        </PlainSelect>
        {!senders.length && (
          <small className="full">
            No active {baseOf(data)} bank account with TT use and a ledger
            account is registered, so there is no remitter to send from. Add one
            in Banks.
          </small>
        )}
        {field("date", "Transaction date", { type: "date", max: dateKey() })}
        {country && (
          <ReferenceRate
            from={r.target}
            to={r.currency}
            date={r.date}
            value={shownRate(r)}
            onUse={onRate}
          />
        )}
      </div>
      <div className="quote-result" aria-live="polite">
        <DocumentTotals
          items={[
            [
              "Converted amount",
              priced ? r.currency + " " + fmt(r.amount) : "—",
            ],
            [
              "SWIFT charges",
              r.fee !== "" ? centsText(price.fee, r.target) : "—",
            ],
            [
              "Total payable",
              priced && r.fee !== "" ? centsText(price.total, r.target) : "—",
            ],
          ]}
        />
      </div>
    </>
  );
}
