import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { isOnline, onConnectionChange } from "../../services/connection.js";
import {
  addCompanies,
  listAllBanks,
  listBankChoices,
  listCalendars,
  listChartChoices,
  listCompanies,
  listCompanyChoices,
  listDeskBanks,
  listEntries,
  listForms,
  listForexDesks,
  listJournals,
  listOpeningBalances,
  listRoles,
  listTTPayments,
  listTransactions,
  listTransfers,
  listUserReports,
  listUsers,
} from "../../services/deltaApi.js";
import {
  flattenLookups,
  mergeJournals,
  mergeTTPayments,
} from "../../services/mappers.js";
import { markLookupRows } from "../../commonFunctions/lists.js";
import { notifyError } from "../../components/notify.js";
import { messages } from "../../services/apiErrors.js";
import { beneficiariesOf } from "../records.js";
import { needsOf, partOf } from "./pageNeeds.js";
import { VIEW } from "../views.js";
import {
  loadChart,
  loadLookups,
  lookupChanges,
  readLookups,
} from "./loaders.js";

const empty = {
  Companies: [],
  Banks: [],
  Users: [],
  Roles: [],
  "Registered forms": [],
  Calendars: [],
  "Opening balances": [],
  desks: [],
  payments: [],
  transfers: [],
  transactions: [],
  entries: [],
  userReports: [],
};
const isTT = (row) => row.type === "TT payment";
const isDesk = (row) => row.type === "Forex buy" || row.type === "Forex sell";

// In a server session, load the lists the open screen needs each time it opens,
// and again when the connection returns after some could not be read.
export function useServerData({
  enabled,
  session,
  view,
  path,
  username,
  workspace,
}) {
  const [lists, setLists] = useState(empty),
    [loaded, setLoaded] = useState(""), // Screen whose lists have arrived.
    [attempt, setAttempt] = useState(0),
    [userReportsReady, setUserReportsReady] = useState(false),
    [userReportsOk, setUserReportsOk] = useState(false);
  const online = useSyncExternalStore(onConnectionChange, isOnline);
  const unread = useRef(false); // The lost connection stopped a request.
  // Compared while rendering, so a page is "loading" from its first render and
  // does not request the same records itself.
  const part = partOf(view, path);
  const screen = [view, part, username].join("|");
  const pageEnabled = enabled;
  const loading = pageEnabled && loaded !== screen;
  const setList = (key, rows) => setLists((all) => ({ ...all, [key]: rows }));

  useEffect(() => {
    if (!session) {
      setUserReportsReady(false);
      setUserReportsOk(false);
    }
  }, [session]);

  useEffect(() => {
    if (!pageEnabled) return;
    // Leaving the page makes this run stale: its late answers are ignored.
    let live = true;
    const { patch, latest } = workspace;
    const needs = needsOf(view, part);
    unread.current = false;
    const onError = (err) => {
      if (!live) return;
      // Only this failure is tried again. A server that is down would be asked
      // without end.
      if (err.message === messages.offline) unread.current = true;
      notifyError(err.message);
    };
    // Load one list, show it, then save it to the workspace.
    async function load(needed, key, request, changes) {
      if (!needed) return null;
      // Keep the session copy of GetUserReports until a later read replaces it.
      if (key && key !== "userReports") setList(key, []);
      const rows = await request();
      if (!live) return null;
      if (key) setList(key, rows);
      patch(changes(rows));
      return rows;
    }

    async function companiesOf(ids) {
      const { Companies: known } = latest.current;
      const Companies = await addCompanies(known, ids, onError);
      if (live) {
        setList("Companies", Companies);
        patch({ Companies });
      }
      return Companies;
    }

    // Independent lists.
    const masters = () => [
      load(
        needs.companies,
        "Companies",
        () => listCompanies({ ...needs.companyParts, onError }),
        (rows) => ({
          Companies: rows,
          ...(needs.companyParts.beneficiaries
            ? { Beneficiaries: beneficiariesOf(rows) }
            : {}),
        }),
      ),
      load(
        needs.companyChoices,
        "Companies",
        () =>
          listCompanyChoices(latest.current.Companies, { all: true, onError }),
        (Companies) => ({ Companies }),
      ),
      load(
        needs.deskBanks,
        "Banks",
        () => listDeskBanks(latest.current.Banks, onError),
        (Banks) => ({ Banks }),
      ),
      load(needs.banks, "Banks", listAllBanks, (Banks) => ({ Banks })),
      load(
        needs.reportBanks,
        "Banks",
        () => listBankChoices(latest.current.Banks, { posting: true, onError }),
        (Banks) => ({ Banks }),
      ),
      load(needs.users, "Users", listUsers, (Users) => ({ Users })),
      load(needs.roles, "Roles", listRoles, (Roles) => ({ Roles })),
      load(
        needs.forms,
        "Registered forms",
        () => listForms(onError),
        (rows) => ({ "Registered forms": rows }),
      ),
      load(needs.lookups, null, loadLookups, (rows) => ({
        Lookups: rows,
        "Lists of values": markLookupRows(flattenLookups(rows)),
      })),
      load(
        needs.dropdowns.length + (needs.optionalDropdowns || []).length > 0,
        null,
        async () => {
          const extra = needs.optionalDropdowns || [];
          const [required, optional] = await Promise.all([
            needs.dropdowns.length ? readLookups(needs.dropdowns, onError) : [],
            extra.length ? readLookups(extra, onError, false, true) : [],
          ]);
          return [...required, ...optional];
        },
        (loaded) => (current) => lookupChanges(current, loaded),
      ),
      load(needs.calendars, "Calendars", listCalendars, (Calendars) => ({
        Calendars,
      })),
      load(
        needs.chart,
        null,
        () => loadChart(needs.chartRoots, onError),
        (rows) => ({ "Chart of accounts": rows }),
      ),
      load(needs.reportChart, null, listChartChoices, (rows) => ({
        "Chart of accounts": rows,
      })),
      load(
        needs.userReports,
        "userReports",
        async () => {
          try {
            const rows = await listUserReports();
            setUserReportsOk(true);
            setUserReportsReady(true);
            return rows;
          } catch (err) {
            setUserReportsOk(false);
            setUserReportsReady(true);
            throw err;
          }
        },
        () => ({}),
      ),
    ];
    // Transactions and opening balances hold company, bank and account ids. They
    // load after the masters so those ids can be shown as names.
    const transactions = () => [
      load(
        needs.openings,
        "Opening balances",
        () =>
          listOpeningBalances(
            latest.current,
            onError,
            // GetCompanies was just read for the names on this screen.
            needs.companyChoices ? latest.current.Companies : null,
          ),
        (rows) => ({ "Opening balances": rows }),
      ),
      load(
        needs.payments,
        "payments",
        async () => {
          const payments = await listTTPayments(
            latest.current,
            needs.companyChoices ? companiesOf : undefined,
          );
          // Add what only this browser knows, such as the sender.
          return mergeTTPayments(
            latest.current.rows.filter((row) => isTT(row) && row.apiId),
            payments,
          );
        },
        (payments) => (current) => ({
          rows: [...payments, ...current.rows.filter((row) => !isTT(row))],
        }),
      ),
      load(
        needs.desks,
        "desks",
        () => listForexDesks(latest.current),
        (rows) => (current) => ({
          rows: [...rows, ...current.rows.filter((row) => !isDesk(row))],
        }),
      ),
      load(
        !!needs.entryType,
        "entries",
        () => listEntries(latest.current, needs.entryType),
        () => ({}),
      ),
      load(
        needs.transfers,
        "transfers",
        () => listTransfers(latest.current),
        (rows) => (current) => ({
          rows: [
            ...rows,
            ...current.rows.filter(
              (row) => row.type !== "Transfer" && row.type !== "Bank transfer",
            ),
          ],
        }),
      ),
      load(
        needs.transactions,
        "transactions",
        () => listTransactions(""),
        () => ({}),
      ),
      load(
        needs.journals,
        null,
        () => listJournals(latest.current),
        (rows) => (current) => ({
          journals: mergeJournals(current.journals, rows),
        }),
      ),
    ];

    // Lists that load are kept even when another one fails. Equal messages
    // share one toast, see notify.js.
    async function settle(tasks) {
      for (const result of await Promise.allSettled(tasks))
        if (result.status === "rejected") onError(result.reason);
    }
    // Pages read the chart from the workspace, which keeps the last copy. Clear it
    // like the lists above, so a failed load does not show old accounts.
    if (needs.chart || needs.reportChart) patch({ "Chart of accounts": [] });
    settle(masters())
      .then(() => live && settle(transactions()))
      .finally(() => {
        if (live) setLoaded(screen);
      });
    return () => {
      live = false;
      setLoaded("");
    };
  }, [pageEnabled, view, part, username, attempt]);

  // Wait for `loading`: the failed run must end before the next one starts.
  useEffect(() => {
    if (online && !loading && unread.current) setAttempt((n) => n + 1);
  }, [online, loading]);

  return {
    lists,
    setList,
    loading,
    userReportsReady,
    userReportsOk,
    clearLists: () => {
      setLists(empty);
      setUserReportsReady(false);
      setUserReportsOk(false);
    },
  };
}
