import React, { useRef, useState } from "react";
import { ArrowLeft } from "lucide-react";
import { accountCurrencies } from "../../../commonFunctions/countryCurrencies.js";
import { fieldsOf } from "../../../components/Field.jsx";
import {
  beneficiaryProblem,
  countryOptions,
  emptyBank,
} from "../beneficiaryRules.js";
import { useBankSearch } from "../useBankSearch.js";
import { useAttempt } from "../../../components/useAttempt.js";
import { BankDetails } from "./BankDetails.jsx";
import { BankSearch } from "./BankSearch.jsx";

const savedDetails = "Saved details";

function sourceOf(bank) {
  if (bank.live) return "Directory match";
  return bank.Bank
    ? "Saved directory snapshot · Check the bank details"
    : "Manual entry";
}

// Beneficiary of a client: first the receiving bank, then the account. Inside a
// TT payment the company, `destination` country and `receiving` currency are set.
export function BeneficiaryForm({
  data,
  company,
  destination,
  receiving,
  record,
  save,
  back,
}) {
  const recordCountry = record?.SWIFT?.slice(4, 6) || "";
  const [v, set] = useState({
    ...emptyBank,
    "Country code": destination || recordCountry,
    Company: company || "",
    Currency: receiving || "",
    ...record,
  });
  const bankSearch = useBankSearch({
    country: destination || record?.["Country code"] || recordCountry,
    query: record?.SWIFT || "",
  });
  // Where the bank details came from. Empty until a bank is chosen.
  const [source, setSource] = useState(record ? savedDetails : "");
  const { error, warn, busy, attempt } = useAttempt();
  const searchBox = useRef();

  // Only the currencies of the bank's country. A saved beneficiary keeps its own
  // until another bank is chosen.
  const bankCountry = v["Country code"] || v.SWIFT?.slice(4, 6) || "";
  const savedCurrency = source === savedDetails ? record?.Currency : "";
  const currencies = accountCurrencies(
    data,
    bankCountry,
    receiving || savedCurrency,
  );

  const shownCountry = source ? v["Country code"] : bankSearch.country;

  // Typing starts a new search, so details of the earlier bank are cleared.
  function searchFor(text) {
    bankSearch.search(text);
    setSource("");
    warn("");
    set({ ...v, ...emptyBank, Currency: receiving || "" });
  }
  function selectBank(bank) {
    if (!bank.live && !bank.missing) return; // Still looking it up.
    const { missing, live, ...details } = bank;
    // A country with one currency needs no choice.
    const offered = accountCurrencies(data, details["Country code"]);
    const Currency = receiving || (offered.length === 1 ? offered[0] : "");
    set({ ...v, ...details, Currency });
    bankSearch.choose(bank.SWIFT);
    setSource(sourceOf(bank));
    warn("");
  }
  const field = fieldsOf(v, (key, value) => set({ ...v, [key]: value }));
  function submit(e) {
    e.preventDefault();
    if (!source) return warn("Choose a bank from the search results.");
    const values = Object.fromEntries(
      Object.entries(v).map(([key, value]) => [
        key,
        typeof value === "string" ? value.trim() : value,
      ]),
    );
    const problem = beneficiaryProblem(values, record, data.Beneficiaries);
    if (problem) return warn(problem);
    attempt(() => save(values));
  }
  return (
    <form
      className="tt beneficiary-form"
      onSubmit={submit}
      onChange={() => warn("")}
    >
      {back && (
        <button type="button" onClick={back}>
          <ArrowLeft />
          Back to payment
        </button>
      )}
      <h3 className="tt-heading">Receiving bank</h3>
      <div className="fields">
        {field("Company", "Company", {
          options: data.Companies.map((c) => c.Name),
          disabled: !!company || !!record,
        })}
        <label>
          Beneficiary bank country
          <select
            disabled={!!destination}
            value={shownCountry}
            onChange={(e) => {
              bankSearch.setCountry(e.target.value);
              searchFor("");
            }}
          >
            <option value="">All countries</option>
            {countryOptions(data, shownCountry).map(([code, [name]]) => (
              <option key={code} value={code}>
                {name}
              </option>
            ))}
          </select>
        </label>
        <BankSearch
          bankSearch={bankSearch}
          inputRef={searchBox}
          chosen={!!source}
          onType={searchFor}
          onSelect={selectBank}
        />
      </div>
      {source && (
        <>
          <BankDetails
            source={source}
            field={field}
            onChangeBank={() => {
              bankSearch.setCountry(destination || "");
              searchFor("");
              searchBox.current.focus();
            }}
          />
          <h3 className="tt-heading">Beneficiary details</h3>
          <div className="fields">
            {field("Currency", "Account currency", {
              options: currencies,
              disabled: !!receiving,
            })}
            {field("Name", "Beneficiary name")}
            <div className="full">
              {field("Account number", "Account Number/IBAN")}
            </div>
            {!currencies.length && (
              <small className="full">
                No currency is mapped to this country. Add it to the
                CountryCurrency list of values.
              </small>
            )}
          </div>
        </>
      )}
      {error && <p role="alert">{error}</p>}
      <footer>
        <button disabled={!source || busy} className="primary">
          {busy ? "Saving…" : "Save beneficiary"}
        </button>
      </footer>
    </form>
  );
}
