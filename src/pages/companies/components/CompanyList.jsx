import React, { useMemo, useState } from "react";
import { accountLabel, dateKey } from "../../../staticData/data.js";
import { currencyCodes } from "../../../commonFunctions/currencies.js";
import { unitBalances } from "../../../commonFunctions/ledger.js";
import { CardSkeleton } from "../../../components/Loaders.jsx";
import { NO_RECORDS } from "../../../components/Status.jsx";
import { useListed } from "../../../components/useListed.js";
import { CompanyCard } from "./CompanyCard.jsx";

const profileText = (company) =>
  [
    company.Code,
    company.Name,
    company.Customer || company.Director,
    company.Mobile,
    company.Email,
    company.Country,
  ].join(" ");

// Companies with the currency accounts that match. A company without any
// account is listed too, unless a currency is chosen.
function findCompanies(companies, query, currency) {
  const matches = (text) => text.toLowerCase().includes(query);
  return companies
    .map((company) => {
      const accounts = company.Currencies || [];
      const wallets = accounts.filter(
        (row) =>
          (!currency || currency === row.currency) &&
          matches(
            profileText(company) +
              " " +
              accountLabel(company.Name, row.currency),
          ),
      );
      const empty = !currency && !accounts.length;
      return wallets.length || (empty && matches(profileText(company)))
        ? { company, wallets }
        : null;
    })
    .filter(Boolean);
}

export function CompanyList({ data, busy, onEdit }) {
  const [query, setQuery] = useState(""),
    [currency, setCurrency] = useState("");
  const balances = useMemo(() => unitBalances(data, dateKey()), [data]);
  const list = findCompanies(
    useListed(data.Companies),
    query.trim().toLowerCase(),
    currency,
  );
  return (
    <section className="company-list">
      <header>
        <input
          aria-label="Search companies"
          type="search"
          placeholder="Search accounts, name or mobile…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <select
          aria-label="Filter currency"
          value={currency}
          onChange={(e) => setCurrency(e.target.value)}
        >
          <option value="">All currencies</option>
          {currencyCodes(data, currency)
            .sort()
            .map((code) => (
              <option key={code}>{code}</option>
            ))}
        </select>
      </header>
      <div className="scroll list-scroll">
        {busy ? (
          <CardSkeleton />
        ) : (
          list.map(({ company, wallets }) => (
            <CompanyCard
              key={company.id || company.Code}
              company={company}
              wallets={wallets}
              balances={balances}
              onEdit={onEdit}
            />
          ))
        )}
        {!busy && !list.length && <p className="no-records">{NO_RECORDS}</p>}
      </div>
    </section>
  );
}
