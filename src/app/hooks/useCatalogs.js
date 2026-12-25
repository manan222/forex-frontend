import {
  getLookup,
  getLookupByCode,
  listBanks,
  listCalendars,
  listChartAccounts,
  listCompanies,
} from "../../services/deltaApi.js";
import { flattenLookups } from "../../services/mappers.js";
import { periodMap } from "../../commonFunctions/calendar.js";
import { markLookupRows } from "../../commonFunctions/lists.js";
import { notifyError } from "../../components/notify.js";
import { beneficiariesOf, mergeLookupHeaders } from "../records.js";

// Reference lists a form needs before it opens. Demo sessions already hold
// them, so every loader does nothing there.
export function useCatalogs({ api, workspace, setList }) {
  const { patch, latest } = workspace;
  const onError = (err) => notifyError(err.message);

  const withLookups = (current, loaded) => {
    const Lookups = mergeLookupHeaders(current.Lookups, loaded);
    return {
      Lookups,
      "Lists of values": markLookupRows(flattenLookups(Lookups)),
    };
  };

  async function lookups(names) {
    if (!api) return;
    const loaded = await Promise.all(names.map(getLookupByCode));
    patch((current) => withLookups(current, loaded));
  }

  // Values of one list, read the first time it is opened.
  async function openLookup(name) {
    if (!api || !name) return;
    const header = (latest.current.Lookups || []).find(
      (row) => String(row.code || "").toLowerCase() === name.toLowerCase(),
    );
    if (header?.detailed && header.lines?.length) return;
    const loaded = header?.id
      ? await getLookup(header.id)
      : await getLookupByCode(name);
    patch((current) =>
      withLookups(current, [{ ...loaded, code: loaded.code || name }]),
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
    const [companyRows, Banks, mode, Calendars, accounts] = await Promise.all([
      tt || type === "Transfer"
        ? listCompanies({
            currencies: true,
            files: false,
            beneficiaries: true,
            onError,
          })
        : null,
      listBanks(),
      tt ? getLookupByCode("Payment mode") : null,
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
      ...(mode ? withLookups(current, [mode]) : {}),
    }));
  }

  return { lookups, openLookup, chart, companies, trade };
}
