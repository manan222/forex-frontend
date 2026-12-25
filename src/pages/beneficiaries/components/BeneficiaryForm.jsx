import React, { useRef, useState } from "react";
import { ArrowLeft } from "lucide-react";
import { codes } from "../../../staticData/data.js";
import { Field } from "../../../components/Field.jsx";
import { toastOnFail } from "../../../components/notify.js";
import { useBusy } from "../../../components/useBusy.js";
import {
  beneficiaryProblem,
  countryOptions,
  emptyBank,
} from "../beneficiaryRules.js";
import { useBankSearch } from "../useBankSearch.js";
import { BankDetails } from "./BankDetails.jsx";
import { BankSearch } from "./BankSearch.jsx";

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
  const [source, setSource] = useState(record ? "Saved details" : ""),
    [error, setError] = useState(""),
    warn = toastOnFail(setError),
    [busy, run] = useBusy();
  const searchBox = useRef();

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
    set({ ...v, ...details });
    bankSearch.choose(bank.SWIFT);
    setSource(sourceOf(bank));
    warn("");
  }
  const field = (key, label, props) => (
    <Field
      label={label}
      value={v[key]}
      onChange={(value) => set({ ...v, [key]: value })}
      {...props}
    />
  );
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
    run(async () => {
      try {
        await save(values);
      } catch (err) {
        warn(err.message);
      }
    });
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
            value={source ? v["Country code"] : bankSearch.country}
            onChange={(e) => {
              bankSearch.setCountry(e.target.value);
              searchFor("");
            }}
          >
            <option value="">All countries</option>
            {countryOptions.map(([code, [name]]) => (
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
              options: codes,
              disabled: !!receiving,
            })}
            {field("Name", "Beneficiary name")}
            {field("Account number", "Account number")}
            {field("IBAN", "IBAN (optional)", { optional: true })}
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
