import React from "react";
import { fmt } from "../../../staticData/data.js";
import {
  entryAccounts,
  postingAccounts,
} from "../../../commonFunctions/chart.js";
import { currencyCodes } from "../../../commonFunctions/currencies.js";
import { deskBalance } from "../../../commonFunctions/ledger.js";
import { sameText } from "../../../commonFunctions/text.js";
import { Field, fieldsOf } from "../../../components/Field.jsx";
import { lineTotal } from "../tradeRules.js";
import { LineBreakdown } from "./LineBreakdown.jsx";

// Editable fields of a transaction. `shape` says which ones its type needs.
export function TradeFields({
  record,
  setRecord,
  kind,
  shape,
  data,
  beneficiaries,
  beneficiary,
  searchAccounts,
}) {
  const { fx, exchange, bankAllocations, needRate, rateCurrency, summed } =
    shape;
  const banks = [
    ...new Set(
      [
        ...(data.Banks || [])
          .filter((b) => b.Status !== "Inactive")
          .map((b) => b.Name),
        record.bank,
      ].filter(Boolean),
    ),
  ];
  const bankOf = (name) =>
    (data.Banks || []).find((b) => sameText(b.Name, name));
  // An expense or loan receipt is in the currency of its bank, so it cannot be chosen.
  const bankSetsCurrency = summed && !!bankOf(record.bank)?.Currency;
  // The account of a saved line stays selectable, even when no longer offered.
  const accounts = () => [
    ...new Set([
      ...(summed ? entryAccounts : postingAccounts)(data).map(
        (a) => a.Code + " · " + a.Name,
      ),
      ...(record.lines || []).map((line) => line.account).filter(Boolean),
    ]),
  ];
  // Changing a currency clears the rate. One is never filled in silently.
  function change(key, value) {
    setRecord((prev) => {
      const next = { ...prev, [key]: value };
      const bank = key === "bank" && summed && bankOf(value);
      if (bank && bank.Currency !== prev.currency) {
        next.currency = bank.Currency;
        next.usdRate = "";
      }
      if (key === "company") next.beneficiary = "";
      if (key === "currency" || key === "target") {
        next.usdRate = "";
        next.rate = next.currency === next.target ? 1 : "";
      }
      return next;
    });
  }
  const setLines = (edit) =>
    setRecord((prev) => {
      const lines = edit(prev.lines || []);
      return {
        ...prev,
        lines,
        ...(summed ? { amount: lineTotal(lines) } : {}),
      };
    });
  const field = fieldsOf(record, change);
  const currencyLabel = fx
    ? kind
      ? "Sell currency"
      : "Buy currency"
    : "Currency";
  return (
    <div className="fields">
      {field("date", "Transaction date", { type: "date" })}
      {field("bank", fx ? "Dealer account" : "Bank", { options: banks })}
      {fx && record.bank && (
        <div className="hint full">
          Desk balance · {record.currency}{" "}
          {fmt(deskBalance(data, record.bank, record.currency))} / UGX{" "}
          {fmt(deskBalance(data, record.bank, "UGX"))}
        </div>
      )}
      {bankAllocations && (
        <>
          {field("company", "Company", {
            options: data.Companies.map((c) => c.Name),
          })}
          {field("beneficiary", "Beneficiary", {
            options: beneficiaries.map((b) => b.Name),
          })}
          {beneficiary && (
            <div className="full hint">
              {beneficiary.Bank} · {beneficiary["Account number"]} ·{" "}
              {beneficiary.SWIFT} · {beneficiary.Country}
            </div>
          )}
        </>
      )}
      {kind === 6 &&
        field("destination", "Destination bank", { options: banks })}
      {summed &&
        record.id &&
        field("transNum", "Document No.", { readOnly: true, optional: true })}
      {field("currency", currencyLabel, {
        // UGX is always the settlement side of a desk trade.
        options: currencyCodes(data, record.currency).filter(
          (code) => !fx || code !== "UGX",
        ),
        disabled: bankSetsCurrency,
      })}
      {summed &&
        (needRate ? (
          field("usdRate", "Ex. rate · " + record.currency + " per USD", {
            type: "number",
            min: 0.00000001,
            placeholder: "Units per USD",
          })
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
        ? field("amount", "Amount", {
            type: "amount",
            readOnly: true,
            optional: true,
            className: "total-field",
            "aria-describedby": "breakdown-hint",
          })
        : field("amount", "Amount", { type: "amount", min: 0.01 })}
      {exchange && (
        <>
          {!fx &&
            field("target", "Settlement currency", {
              options: currencyCodes(data, record.target),
            })}
          {field(
            "rate",
            "Rate · " + record.target + " per " + record.currency,
            {
              type: "number",
              min: 0.000001,
            },
          )}
          {!fx &&
            field("fee", "Charges · " + record.target, { type: "amount" })}
        </>
      )}
      {needRate &&
        !summed &&
        field("usdRate", rateCurrency + " per USD", {
          type: "number",
          min: 0.00000001,
          placeholder: "Enter USD conversion rate",
        })}
      {shape.hasLines && (
        <LineBreakdown
          title={bankAllocations ? "Bank allocations" : "Account breakdown"}
          accountLabel={bankAllocations ? "Bank" : "Account"}
          accounts={bankAllocations ? banks : accounts()}
          currency={record.currency}
          lines={record.lines}
          summed={summed}
          search={searchAccounts}
          onChange={setLines}
        />
      )}
      {record.type === "Expense" || record.type === "Loan receipt" ? (
        <div className="full">
          {field(
            "note",
            record.type === "Expense" ? "Description" : "Description (optional)",
            { optional: record.type !== "Expense" },
          )}
        </div>
      ) : (
        field(
          "note",
          "Description (optional)",
          { optional: true },
        )
      )}
    </div>
  );
}
