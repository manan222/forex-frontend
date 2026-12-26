import React, { useState } from "react";
import { currencyCodes } from "../../../commonFunctions/currencies.js";
import { fieldsOf } from "../../../components/Field.jsx";
import { RecordForm } from "../../../components/RecordForm.jsx";
import { isCompanyBalance } from "../openingRules.js";
import {
  changeOpening,
  openingRate,
  openingSides,
  sidesProblem,
} from "../openingRate.js";
import { CompanyChoice } from "./CompanyChoice.jsx";

// `row` is a company balance or an account balance, see openingRules.js.
// `choices` are the companies, see CompanyChoice, or the bank accounts:
// [{ name, label, currency }].
export function OpeningBalanceForm({ row, data, choices, save, close }) {
  const [v, set] = useState(() => ({
    ...row,
    usdRate: openingRate(row),
    // An empty side shows as empty, so the other one is clearly the balance.
    Debit: row.Debit || "",
    Credit: row.Credit || "",
  }));
  const withCurrency = (record, currency) =>
    !currency || currency === record.Currency
      ? record
      : changeOpening(record, "Currency", currency);
  function change(key, value) {
    const next = changeOpening(v, key, value);
    // A listed bank can name its currency.
    const bank =
      key === "Account" && choices.find((choice) => choice.name === value);
    set(bank ? withCurrency(next, bank.currency) : next);
  }
  const field = fieldsOf(v, change);
  const company = isCompanyBalance(row);
  function accountText(name) {
    const label = choices.find((choice) => choice.name === name)?.label;
    return label ? name + " · " + label : name;
  }
  // A company account has one currency, so choosing it sets the currency.
  function chooseCompany({ name, currency, customerId, accountId }) {
    set({
      ...withCurrency(v, currency),
      Company: name,
      customerId,
      accountId: accountId || 0,
    });
  }
  return (
    <RecordForm
      title={
        (row.Currency ? "Edit " : "Add ") +
        (company ? "company" : "bank") +
        " opening balance"
      }
      submitLabel={row.Currency ? "Save changes" : "Save opening balance"}
      check={() => sidesProblem(v)}
      save={() => save({ ...v, ...openingSides(v) })}
      close={close}
    >
      {company ? (
        <CompanyChoice record={v} choices={choices} onChange={chooseCompany} />
      ) : (
        field("Account", "Bank", {
          // The saved account stays selectable, even when no longer listed.
          options: [
            ...new Set(
              [...choices.map(({ name }) => name), row.Account].filter(Boolean),
            ),
          ],
          formatOption: accountText,
        })
      )}
      {field("Currency", "Currency", {
        options: currencyCodes(data, company ? v.Currency : row.Currency),
        disabled: company,
      })}
      {field("usdRate", (v.Currency || "Units") + " per USD", {
        type: "number",
        readOnly: v.Currency === "USD",
      })}
      {field("Debit", "Debit", { type: "amount", optional: true })}
      {field("Credit", "Credit", { type: "amount", optional: true })}
    </RecordForm>
  );
}
