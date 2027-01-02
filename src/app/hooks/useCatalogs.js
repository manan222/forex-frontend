import {
  addCompanies,
  getLookup,
  getLookupByCode,
  listBankChoices,
  listCalendarPeriods,
  listChartChoices,
  listCompanies,
  listCompanyChoices,
  listDeskBanks,
  listEntryAccounts,
  listJournals,
  listTTBanks,
  listTransGlCodes,
} from "../../services/deltaApi.js";
import { sameText } from "../../commonFunctions/text.js";
import { periodMap } from "../../commonFunctions/calendar.js";
import { mergeJournals } from "../../services/mappers.js";
import { notifyError } from "../../components/notify.js";
import { addAccounts, beneficiariesOf, mergeAccounts } from "../records.js";
import { transGlChartRow } from "../../services/mappers/transfers.js";
import { isBreakdown } from "../../pages/transactions/tradeRules.js";
import { lookupChanges, readLookups } from "./loaders.js";
import { orElse } from "./optional.js";

// Reference lists a form reads before it opens. A list that fails keeps its
// earlier values and never keeps the form closed. Demo sessions already hold
// them, so every loader does nothing there.
export function useCatalogs({ api, workspace, setList }) {
  const { patch, latest } = workspace;
  const onError = (err) => notifyError(err.message);

  async function lookups(names, optional = []) {
    if (!api) return;
    const [required, extra] = await Promise.all([
      names.length ? readLookups(names, onError) : [],
      optional.length ? readLookups(optional, onError, false, true) : [],
    ]);
    patch((current) => lookupChanges(current, [...required, ...extra]));
  }

  // Values of one list, read the first time it is opened.
  async function openLookup(name) {
    if (!api || !name) return;
    const header = (latest.current.Lookups || []).find((row) =>
      sameText(row.code, name),
    );
    if (header?.detailed) return;
    const loaded = header?.id
      ? await getLookup(header.id)
      : await getLookupByCode(name);
    patch((current) =>
      lookupChanges(current, [{ ...loaded, code: loaded.code || name }], true),
    );
  }

  async function companies() {
    if (!api) return;
    const rows = await orElse(
      listCompanies({
        currencies: true,
        files: false,
        beneficiaries: false,
        onError,
      }),
      null,
    );
    if (!rows) return;
    setList("Companies", rows);
    patch({ Companies: rows });
  }

  // What the Reports voucher needs besides the accounts on the page: currencies,
  // open periods, and the journals its number is counted from.
  async function voucher() {
    if (!api) return;
    const [lists, Calendars, journals] = await Promise.all([
      readLookups(["Currency"], onError, true),
      orElse(
        listCalendarPeriods(onError),
        null,
        " Closed accounting periods could not be checked.",
      ),
      orElse(listJournals(latest.current), null),
    ]);
    if (Calendars) setList("Calendars", Calendars);
    patch((current) => ({
      ...(Calendars ? { Calendars, Calendar: periodMap(Calendars) } : {}),
      ...(journals
        ? { journals: mergeJournals(current.journals, journals) }
        : {}),
      ...lookupChanges(current, lists),
    }));
  }

  // Transaction forms take their banks from GenericList. Every form but the first
  // steps of a TT payment posts to the bank it chooses.
  const banksFor = (tt, desk, funding) => {
    const known = latest.current.Banks;
    if (desk) return listDeskBanks(known, onError);
    // A TT needs the remitter accounts from entry onwards: the payment saves the
    // chosen bank as FundingBank, so its id has to be known before the first save.
    if (tt) return listTTBanks(known, { posting: funding, onError });
    return listBankChoices(known, { posting: true, onError });
  };
  async function companiesFor(tt, companyId) {
    const known = latest.current.Companies;
    if (!tt) return listCompanyChoices(known, { onError });
    return listCompanyChoices(
      companyId ? await addCompanies(known, [companyId], onError) : known,
      { beneficiaries: true, ids: !companyId, onError },
    );
  }

  // The accounts of an expense or loan receipt that match a code or description,
  // as "code · name". The chart keeps them, as saving looks up their ids there.
  async function searchAccounts(search) {
    const accounts = await orElse(listEntryAccounts({ search }), []);
    if (accounts.length)
      patch((current) => ({
        "Chart of accounts": addAccounts(
          current["Chart of accounts"],
          accounts,
        ),
      }));
    return accounts.map((row) => row.Code + " · " + row.Name);
  }

  const keepTransGlCodes = (accounts) => {
    if (!accounts.length) return accounts;
    patch((current) => ({
      TransGlCodes: mergeTransGl(current.TransGlCodes, accounts),
      "Chart of accounts": mergeAccounts(
        current["Chart of accounts"],
        accounts.filter((row) => row.code).map(transGlChartRow),
      ),
    }));
    return accounts;
  };

  // Transfer accounts from Transfers/GetTransGlCodes, kept for posting as well.
  async function searchTransGlCodes(search) {
    return keepTransGlCodes(await orElse(listTransGlCodes(search), []));
  }

  // Everything a transaction form offers, each list only where it is used. Pass
  // `banks: false` on a page that has already loaded them, and `currencies:
  // false` for a form without a currency dropdown. `companyId` is for a TT payment
  // whose company can no longer change, `funding` for one that gets its bank.
  // `allAccounts` is for a saved expense or loan receipt, whose lines can use any
  // account; a new one starts with the first ones and searches for the rest.
  async function trade(
    type,
    {
      banks = true,
      currencies = true,
      companyId = 0,
      funding = false,
      allAccounts = false,
    } = {},
  ) {
    if (!api) return;
    const tt = type === "TT payment";
    // Desk tickets post to the ledger accounts of their banks, not to the chart.
    const desk = type === "Forex buy" || type === "Forex sell";
    // Expenses and loan receipts have their own list of accounts. Their Bank
    // dropdown reads GenericList/GetBank and Currency reads GetByCode/Currency.
    const entry = isBreakdown(type);
    const transfer = type === "Transfer" || type === "Bank transfer";
    const [companyRows, Banks, lists, Calendars, accounts, glCodes] =
      await Promise.all([
        tt || type === "Transfer"
          ? orElse(companiesFor(tt, companyId), null)
          : null,
        banks ? orElse(banksFor(tt, desk, funding), null) : null,
        readLookups(
          [
            ...(currencies ? ["Currency"] : []),
            ...(tt ? ["Country", "CountryCurrency"] : []),
          ],
          onError,
          true,
        ),
        orElse(
          listCalendarPeriods(onError),
          null,
          " Closed accounting periods could not be checked.",
        ),
        desk
          ? null
          : orElse(
              entry
                ? listEntryAccounts({ all: allAccounts })
                : listChartChoices(),
              null,
            ),
        transfer ? orElse(listTransGlCodes(), null) : null,
      ]);
    if (companyRows) setList("Companies", companyRows);
    if (Banks) setList("Banks", Banks);
    if (Calendars) setList("Calendars", Calendars);
    patch((current) => {
      const chart =
        accounts && !entry
          ? accounts
          : accounts && entry
            ? addAccounts(current["Chart of accounts"], accounts)
            : current["Chart of accounts"];
      return {
        ...(companyRows
          ? {
              Companies: companyRows,
              // Only a TT payment reads them.
              ...(tt ? { Beneficiaries: beneficiariesOf(companyRows) } : {}),
            }
          : {}),
        ...(Banks ? { Banks } : {}),
        ...(Calendars
          ? {
              Calendars,
              Calendar: { ...current.Calendar, ...periodMap(Calendars) },
            }
          : {}),
        ...(accounts && !entry ? { "Chart of accounts": chart } : {}),
        // The chart gives a saved line its account name, so it needs them too.
        ...(accounts && entry
          ? { "Entry accounts": accounts, "Chart of accounts": chart }
          : {}),
        ...(glCodes
          ? {
              TransGlCodes: glCodes,
              "Chart of accounts": mergeAccounts(
                chart,
                glCodes.filter((row) => row.code).map(transGlChartRow),
              ),
            }
          : {}),
        ...lookupChanges(current, lists),
      };
    });
  }

  return {
    lookups,
    openLookup,
    companies,
    voucher,
    trade,
    searchAccounts,
    searchTransGlCodes,
  };
}

const mergeTransGl = (known = [], loaded = []) => {
  const next = [...known];
  for (const row of loaded) {
    const index = next.findIndex(
      (item) => (row.id && item.id === row.id) || item.name === row.name,
    );
    if (index >= 0) next[index] = { ...next[index], ...row };
    else next.push(row);
  }
  return next;
};
