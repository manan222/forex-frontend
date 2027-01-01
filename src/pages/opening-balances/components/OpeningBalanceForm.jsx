import React, { useState } from "react";
import { fieldsOf } from "../../../components/Field.jsx";
import { RecordForm } from "../../../components/RecordForm.jsx";
import { SearchSelect } from "../../../components/SearchSelect.jsx";
import { currencyOfOpeningBank } from "../../../services/deltaApi.js";
import { OPENING_TYPES, openingType } from "../../../services/mappers.js";
import {
  changeOpening,
  openingRate,
  openingSides,
  sidesProblem,
} from "../openingRate.js";
import { CompanyChoice } from "./CompanyChoice.jsx";

const nouns = {
  [OPENING_TYPES.bank]: "bank",
  [OPENING_TYPES.company]: "company",
  [OPENING_TYPES.other]: "other account",
};

// `row` is a record of one of the OPENING_TYPES. `choices` are the companies, see
// CompanyChoice, or the accounts: [{ name, label, currency }]. `search(text)` asks
// the server for more accounts of the Others tab. `fixed` is a server session, so
// a missing bank currency can be read from the bank itself.
export function OpeningBalanceForm({
  row,
  data,
  choices,
  fixed,
  search,
  save,
  close,
}) {
  const [v, set] = useState(() => ({
    ...row,
    usdRate: openingRate(row),
    // An empty side shows as empty, so the other one is clearly the balance.
    Debit: row.Debit || "",
    Credit: row.Credit || "",
  }));
  const withCurrency = (record, currency) =>
    currency === record.Currency
      ? record
      : changeOpening(record, "Currency", currency);
  const type = openingType(row);
  const company = type === OPENING_TYPES.company;
  const other = type === OPENING_TYPES.other;
  const bank = !company && !other;
  const choiceOf = (name) =>
    choices.find((choice) => choice.name === name) || {
      name,
      label: name === row.Account ? row.accountName : "",
    };
  const bankCurrency = (name) =>
    choiceOf(name).currency || (name === row.Account && row.Currency) || "";
  // Choosing a bank fills its currency. The currency itself cannot be typed.
  async function chooseBank(name) {
    const choice = choiceOf(name);
    const known = bankCurrency(name);
    set(withCurrency(changeOpening(v, "Account", name), known));
    if (known || !name || !fixed) return;
    const currency = await currencyOfOpeningBank(choice, data);
    set((current) =>
      current.Account === name ? withCurrency(current, currency) : current,
    );
  }
  function change(key, value) {
    if (key === "Account" && bank) return chooseBank(value);
    set(changeOpening(v, key, value));
  }
  const field = fieldsOf(v, change);
  function accountText(name) {
    const label = choices.find((choice) => choice.name === name)?.label;
    return label ? name + " · " + label : name;
  }
  const accountChoice = ({ name, label }) => ({
    name,
    code: name,
    display: label || name,
  });
  // The saved account stays selectable, even when it is no longer listed.
  const accounts = choices.map(accountChoice);
  if (row.Account && !choices.some(({ name }) => name === row.Account))
    accounts.push(accountChoice({ name: row.Account, label: row.accountName }));
  // A disabled field is not checked by the browser.
  const currencyProblem = () =>
    v.Currency
      ? ""
      : "The currency of this account is not known. Set it on the Banks page, then open this form again.";
  // A company account has one currency, so choosing it sets the currency.
  function chooseCompany({ name, currency, customerId, accountId }) {
    set({
      ...withCurrency(v, currency),
      Company: name,
      customerId,
      accountId: accountId || 0,
    });
  }
  // An account opens on one side, so an amount on one disables the other. Clearing
  // it frees both. A saved record with two amounts keeps both open to correct it.
  const side = (key, opposite) =>
    field(key, key, {
      type: "amount",
      optional: true,
      disabled: Number(v[opposite]) > 0 && !(Number(v[key]) > 0),
    });
  const saved = !!(row.Account || row.Company);
  return (
    <RecordForm
      title={(saved ? "Edit " : "Add ") + nouns[type] + " opening balance"}
      submitLabel={saved ? "Save changes" : "Save opening balance"}
      check={() => currencyProblem() || sidesProblem(v)}
      save={() => save({ ...v, ...openingSides(v) })}
      close={close}
    >
      {company ? (
        <CompanyChoice record={v} choices={choices} onChange={chooseCompany} />
      ) : other ? (
        <SearchSelect
          label="Account"
          placeholder="Select account"
          options={accounts}
          value={v.Account || ""}
          onChange={(account) => change("Account", account)}
          search={
            search && (async (text) => (await search(text)).map(accountChoice))
          }
          required
        />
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
      {field("Currency", "Currency", { readOnly: true })}
      {field("usdRate", (v.Currency || "Units") + " per USD", {
        type: "number",
        readOnly: v.Currency === "USD",
      })}
      {side("Debit", "Credit")}
      {side("Credit", "Debit")}
    </RecordForm>
  );
}
