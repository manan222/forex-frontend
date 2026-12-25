import {
  getLookup,
  getLookupByCode,
  listBanks,
  listCalendars,
  listChartAccounts,
  listCompanies,
} from "../../services/deltaApi.js";
import { sameText } from "../../commonFunctions/text.js";
import { periodMap } from "../../commonFunctions/calendar.js";
import { notifyError } from "../../components/notify.js";
import { beneficiariesOf } from "../records.js";
import { lookupChanges, readLookups } from "./loaders.js";

// Reference lists a form needs before it opens. Demo sessions already hold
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
    patch({ "Chart of accounts": await listChartAccounts() });
  }

  async function companies() {
    if (!api) return;
    const rows = await listCompanies({
      currencies: true,
      files: false,
      beneficiaries: false,
      onError,
    });
    setList("Companies", rows);
    patch({ Companies: rows });
  }

  // Everything a transaction form offers. Company data only where it is used.
  async function trade(type) {
    if (!api) return;
    const tt = type === "TT payment";
    const [companyRows, Banks, lists, Calendars, accounts] = await Promise.all([
      tt || type === "Transfer"
        ? listCompanies({
            currencies: true,
            files: false,
            beneficiaries: true,
            onError,
          })
        : null,
      listBanks(),
      readLookups(
        ["Currency", ...(tt ? ["Payment mode", "Country"] : [])],
        onError,
      ),
      listCalendars({ lines: true, onError }),
      listChartAccounts(),
    ]);
    if (companyRows) setList("Companies", companyRows);
    setList("Banks", Banks);
    setList("Calendars", Calendars);
    patch((current) => ({
      ...(companyRows
        ? {
            Companies: companyRows,
            Beneficiaries: beneficiariesOf(companyRows),
          }
        : {}),
      Banks,
      Calendars,
      Calendar: { ...current.Calendar, ...periodMap(Calendars) },
      "Chart of accounts": accounts,
      ...lookupChanges(current, lists),
    }));
  }

  return { lookups, openLookup, chart, companies, trade };
}
