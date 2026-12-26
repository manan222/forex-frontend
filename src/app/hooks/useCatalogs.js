import {
  addCompanies,
  getLookup,
  getLookupByCode,
  listBankChoices,
  listBanks,
  listCalendars,
  listChartAccounts,
  listCompanies,
  listCompanyChoices,
  listDeskBanks,
} from "../../services/deltaApi.js";
import { sameText } from "../../commonFunctions/text.js";
import { periodMap } from "../../commonFunctions/calendar.js";
import { notifyError } from "../../components/notify.js";
import { beneficiariesOf } from "../records.js";
import { lookupChanges, readLookups } from "./loaders.js";
import { orElse } from "./optional.js";

// Reference lists a form reads before it opens. A list that fails keeps its
// earlier values and never keeps the form closed. Demo sessions already hold
// them, so every loader does nothing there.
export function useCatalogs({ api, workspace, setList }) {
  const { patch, latest } = workspace;
  const onError = (err) => notifyError(err.message);

  async function lookups(names) {
    if (!api) return;
    const loaded = await readLookups(names, onError);
    patch((current) => lookupChanges(current, loaded));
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
      lookupChanges(current, [{ ...loaded, code: loaded.code || name }]),
    );
  }

  async function chart() {
    if (!api) return;
    const accounts = await orElse(listChartAccounts(), null);
    if (accounts) patch({ "Chart of accounts": accounts });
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

  // TT payments and desk tickets take banks and companies from GenericList.
  const banksFor = (tt, desk, funding) => {
    const known = latest.current.Banks;
    if (tt) return listBankChoices(known, { funding, onError });
    return desk ? listDeskBanks(known, onError) : listBanks();
  };
  async function companiesFor(tt, companyId) {
    if (!tt)
      return listCompanies({
        currencies: true,
        files: false,
        beneficiaries: true,
        onError,
      });
    const known = latest.current.Companies;
    return listCompanyChoices(
      companyId ? await addCompanies(known, [companyId], onError) : known,
      { beneficiaries: true, ids: !companyId, onError },
    );
  }

  // Everything a transaction form offers, each list only where it is used. Pass
  // `banks: false` on a page that has already loaded them, and `currencies:
  // false` for a form without a currency dropdown. `companyId` is for a TT payment
  // whose company can no longer change, `funding` for one that gets its bank.
  async function trade(
    type,
    { banks = true, currencies = true, companyId = 0, funding = false } = {},
  ) {
    if (!api) return;
    const tt = type === "TT payment";
    // Desk tickets post to the ledger accounts of their banks, not to the chart.
    const desk = type === "Forex buy" || type === "Forex sell";
    const [companyRows, Banks, lists, Calendars, accounts] = await Promise.all([
      tt || type === "Transfer"
        ? orElse(companiesFor(tt, companyId), null)
        : null,
      banks ? orElse(banksFor(tt, desk, funding), null) : null,
      readLookups(
        [
          ...(currencies ? ["Currency"] : []),
          ...(tt ? ["Payment mode", "Country"] : []),
        ],
        onError,
      ),
      orElse(
        listCalendars({ lines: true, onError }),
        null,
        " Closed accounting periods could not be checked.",
      ),
      desk ? null : orElse(listChartAccounts(), null),
    ]);
    if (companyRows) setList("Companies", companyRows);
    if (Banks) setList("Banks", Banks);
    if (Calendars) setList("Calendars", Calendars);
    patch((current) => ({
      ...(companyRows
        ? {
            Companies: companyRows,
            Beneficiaries: beneficiariesOf(companyRows),
          }
        : {}),
      ...(Banks ? { Banks } : {}),
      ...(Calendars
        ? {
            Calendars,
            Calendar: { ...current.Calendar, ...periodMap(Calendars) },
          }
        : {}),
      ...(accounts ? { "Chart of accounts": accounts } : {}),
      ...lookupChanges(current, lists),
    }));
  }

  return { lookups, openLookup, chart, companies, trade };
}
