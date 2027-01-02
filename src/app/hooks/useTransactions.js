import { dateKey, kinds } from "../../staticData/data.js";
import { pendingTT } from "../../commonFunctions/tt.js";
import { journal } from "../../commonFunctions/ledger.js";
import { sameText } from "../../commonFunctions/text.js";
import {
  getEntry,
  getFrontDesk,
  getTTPayment,
  getTransfer,
  listTransactions,
  listTransfers,
  postedJournal,
  readPaymentJournal,
  saveEntry,
  saveFrontDesk,
  saveJournal,
  saveTransfer,
  saveTTPayment,
} from "../../services/deltaApi.js";
import { mergeFrontDesk, mergeTTPayments } from "../../services/mappers.js";
import { notifyError } from "../../components/notify.js";
import {
  moduleFor,
  nextId,
  types,
} from "../../pages/transactions/transactionConfig.js";
import { isBreakdown } from "../../pages/transactions/tradeRules.js";
import { VIEW } from "../views.js";
import { detailsOr, requireDetails } from "./optional.js";

const isDesk = (type) => type === "Forex buy" || type === "Forex sell";
// Each kind has its own table on the server, so two records are the same only
// within a kind. An id or a number can exist in both.
const kindOf = (row) => (isDesk(row.type) ? "desk" : row.type);
const sameRecord = (a, b) =>
  kindOf(a) === kindOf(b) &&
  (a.id === b.id ||
    (!!a.apiId && a.apiId === b.apiId) ||
    (!!a.journalId && a.journalId === b.journalId));
const isTransfer = (row) =>
  row.type === "Transfer" || row.type === "Bank transfer";
const isWide = (type) => /^TT|transfer$/i.test(type); // Forms in a wide dialog.
const journalStatuses = ["Posted", "Approved", "Funding"];

// Fields the server does not return. The listed row's value wins over them.
const listedFirst = [
  "company",
  "beneficiary",
  "destination",
  "countryCode",
  "recipientCountry",
  "recipientBank",
  "swift",
  "accountEnd",
  "firstBy",
  "firstOn",
  "approvedBy",
];

// Transactions of every type: which ones this user sees, and opening, creating
// and saving them.
export function useTransactions({
  api,
  view,
  can,
  userId,
  workspace,
  lists,
  setList,
  catalogs,
  load,
  show,
}) {
  const { data, latest, update } = workspace;

  // Server screens list only server rows, never leftovers of the demo data.
  let source = data.rows;
  if (api && [VIEW.payments, VIEW.approvals].includes(view))
    source = lists.payments;
  else if (api && view === VIEW.transactions) source = lists.transactions;
  else if (api && view === VIEW.dashboard)
    source = [...lists.desks, ...lists.payments, ...(lists.transfers || [])];
  // Records saved before these pages read the server are only in this browser.
  else if (api && [VIEW.expenses, VIEW.loanReceipts].includes(view))
    source = [
      ...lists.entries,
      ...data.rows.filter(
        (row) => isBreakdown(row.type) && !row.journalId && !row.sent,
      ),
    ];
  else if (api && view === VIEW.transfers)
    source = [
      ...(lists.transfers || []),
      ...data.rows.filter((row) => row.type === "Bank transfer" && !row.apiId),
    ];
  const rows = source.filter(
    (r) =>
      r.other || can(moduleFor(r.type)) || (pendingTT(r) && can("Approvals")),
  );
  const pending = (api ? lists.payments : data.rows).filter(pendingTT);
  const deskRows = api
    ? lists.desks
    : data.rows.filter((row) => isDesk(row.type));
  // Types this screen can create. A user needs View as well as Create.
  const allowedTypes = kinds.filter(
    (kind, i) =>
      types[view]?.includes(i) &&
      can(moduleFor(kind), "Create") &&
      can(moduleFor(kind)),
  );

  // The lists a transaction form needs. The Forex desk and Banks pages have the
  // banks, unless they failed to load. A desk ticket takes its currency from the
  // account.
  const readLists = (type, row) =>
    catalogs.trade(type, {
      companyId: row?.apiId && row.status !== "Draft" ? row.companyId : 0,
      funding: row?.status === "Funding", // Its bank is chosen next.
      // Expense and loan receipt forms always read GenericList/GetBank.
      banks:
        ["Expense", "Loan receipt"].includes(type) ||
        ![VIEW.forexDesk, VIEW.banks].includes(view) ||
        !lists.Banks.length,
      currencies: view !== VIEW.forexDesk,
      allAccounts: !!row?.id,
    });

  async function readDetails(row) {
    if (!row?.type) return row;
    if (!api) return row;
    await readLists(row.type, row);
    if (row.summary) return readSummary(row);
    if (isBreakdown(row.type) && row.journalId)
      return detailsOr(getEntry(row, latest.current), row, false);
    // Edit and View both read the transfer with its lines before the form opens.
    if ((row.type === "Transfer" || row.type === "Bank transfer") && row.apiId)
      return detailsOr(getTransfer(row, latest.current), row, false);
    if (!row.apiId) return row;
    if (isDesk(row.type))
      return mergeFrontDesk(
        row,
        await detailsOr(getFrontDesk(row.apiId, latest.current), row),
      );
    if (row.type !== "TT payment") return row;
    const remote = await detailsOr(
      getTTPayment(row.apiId, latest.current),
      row,
    );
    const payment = {
      ...row,
      ...remote,
      ...Object.fromEntries(
        listedFirst.map((key) => [key, row[key] || remote[key]]),
      ),
      id: row.id,
      target: row.target,
      targetUnsure: row.targetUnsure,
      sender: row.sender,
      internalRate: row.internalRate,
    };
    return { ...payment, ...(await authorisedDetails(payment)) };
  }
  // The whole record behind a row of Transactions/GetAll. That row lacks too much
  // to open in its place, so a failed read stops here. The number is compared, as
  // the same id can belong to another record in another module.
  async function readSummary({ summary, ...row }) {
    if (!row.apiId) throw Error("The server gave no id for this transaction.");
    let details;
    if (isBreakdown(row.type)) details = await getEntry(row, latest.current);
    else if (isTransfer(row)) details = await getTransfer(row, latest.current);
    else if (isDesk(row.type))
      details = await getFrontDesk(row.apiId, latest.current);
    else details = await readPayment(row.apiId);
    const number = isDesk(row.type) ? details.docNum : details.transNum;
    if (row.transNum && number && !sameText(row.transNum, number))
      throw Error(
        row.transNum +
          " could not be opened: the server returned " +
          number +
          " for it.",
      );
    return details;
  }
  // A TT payment with what only this browser or its journal knows.
  async function readPayment(apiId) {
    let remote = await getTTPayment(apiId, latest.current);
    if (!remote.company && remote.status !== "Draft") {
      // Its company was not read yet. The id is known only now.
      await readLists(remote.type, remote);
      remote = await getTTPayment(apiId, latest.current);
    }
    const local = latest.current.rows.filter(
      (row) => row.type === remote.type && row.apiId === apiId,
    );
    const [payment] = mergeTTPayments(local, [remote]);
    return { ...payment, ...(await authorisedDetails(payment)) };
  }
  // An authorised payment from another browser lacks its currency, valuation and
  // posting date. Its journal has them. Without it the form asks for them.
  async function authorisedDetails(payment) {
    const known =
      !payment.targetUnsure && payment.firstOn && payment.internalRate > 0;
    if (known || !["Funding", "Approved"].includes(payment.status)) return null;
    try {
      return await readPaymentJournal(payment, latest.current);
    } catch (err) {
      if (err.status === 401) throw err;
      return null;
    }
  }
  // `dialog` is the title shown while the record loads.
  const readTransaction = (
    row,
    dialog = {
      title: isBreakdown(row.type)
        ? row.type
        : row.type + (row.id ? " · " + (row.transNum || row.id) : ""),
      wide: isWide(row.type),
    },
  ) => load(() => readDetails(row), dialog);

  async function open(row) {
    if (row.other) return show({ trade: row }); // No module to read it from.
    // Nothing to show when the user closed the dialog or the session expired.
    const trade = await readTransaction(row);
    if (trade) show({ trade });
  }

  async function create(type, extra = {}) {
    const ready = await load(
      async () => {
        await readLists(type);
        return true;
      },
      {
        title:
          extra.transferType === "BT"
            ? "Bank Transfer"
            : extra.transferType === "BR"
              ? "Inter-Branch"
              : type === "Transfer"
                ? "Journal Voucher"
                : type,
        wide: isWide(type),
      },
    );
    if (!ready) return;
    const { Banks, baseCurrency } = latest.current;
    const active = (Banks || []).filter((b) => b.Status !== "Inactive");
    // An expense or loan receipt starts with a bank in the stored base currency.
    const currency = baseCurrency || "USD";
    const bank =
      (isBreakdown(type) &&
        active.find((b) => sameText(b.Currency, currency))) ||
      active[0];
    show({
      trade: {
        type,
        transferType:
          extra.transferType ||
          (type === "Transfer" ? "JV" : type === "Bank transfer" ? "BT" : ""),
        currency: (isBreakdown(type) && bank?.Currency) || "USD",
        target: "UGX",
        rate: "",
        date: dateKey(),
        fee: 0,
        bank: bank?.Name,
      },
    });
  }

  // Put the saved row first and drop the older copy of it.
  const withRow = (list, saved) => [
    saved,
    ...list.filter((row) => !sameRecord(row, saved)),
  ];

  async function saveRemote(record) {
    if (!api) return record;
    if (record.type === "TT payment")
      return saveTTPayment(record, latest.current);
    if (isDesk(record.type))
      return saveFrontDesk(record, latest.current, userId);
    if (isBreakdown(record.type)) {
      requireDetails(record);
      // The ledger leaves drafts out, so work out the lines as if it were posted.
      const lines =
        record.status === "Cancelled"
          ? []
          : ledgerOf({ ...record, status: "Posted" });
      return saveEntry(record, lines, latest.current, userId);
    }
    if (record.type === "Transfer" || record.type === "Bank transfer") {
      requireDetails(record);
      return saveTransfer(record, latest.current, userId);
    }
    return record;
  }
  const ledgerOf = (record) =>
    journal({ ...latest.current, rows: [record] }).filter(
      (line) => line.id === record.id,
    );

  // Read the transfers again after a save, with the status of the open tab. Pages
  // without tabs read every status. The transfer is already saved, so when the
  // listing fails it is added to the rows on screen instead. Returns the transfer
  // with its transaction number, when the server gives one.
  async function refreshTransfers(saved) {
    try {
      const listed = await listTransfers(
        latest.current,
        lists.transfersStatus,
        view === VIEW.transfers ? saved.transferType : undefined,
      );
      setList("transfers", listed);
      const transNum = await savedTransNum(saved, listed);
      return { ...saved, transNum };
    } catch (err) {
      if (err.status === 401) throw err;
      // Without its server id, editing the row would create the transfer again.
      if (saved.apiId)
        setList("transfers", withRow(lists.transfers || [], saved));
      notifyError(
        (saved.transNum || "The transfer") +
          " was saved, but the list was not refreshed. " +
          err.message,
      );
      return saved;
    }
  }

  // The same for the Transactions page, whose one list holds every type.
  async function refreshTransactions(saved) {
    try {
      const listed = await listTransactions(lists.transactionsStatus);
      setList("transactions", listed);
      if (!isTransfer(saved)) return saved;
      const transNum = await savedTransNum(
        saved,
        listed.filter(isTransfer),
        lists.transactions.filter(isTransfer),
      );
      return { ...saved, transNum };
    } catch (err) {
      if (err.status === 401) throw err;
      if (saved.apiId || saved.journalId)
        setList("transactions", withRow(lists.transactions, saved));
      notifyError(
        (saved.transNum || "The transaction") +
          " was saved, but the list was not refreshed. " +
          err.message,
      );
      return saved;
    }
  }

  // The transaction number of a transfer just saved, for its message. `known` are
  // the transfers listed before it was saved.
  async function savedTransNum(saved, listed, known = lists.transfers || []) {
    if (!saved.apiId) {
      // Create gave no id. Use the row that is new on the list, if only one fits.
      const before = new Set(known.map((row) => row.apiId));
      const added = listed.filter(
        (row) =>
          !before.has(row.apiId) &&
          row.date === saved.date &&
          row.note === (saved.note || "") &&
          row.status === saved.status,
      );
      return saved.transNum || (added.length === 1 ? added[0].transNum : "");
    }
    const row = listed.find((item) => item.apiId === saved.apiId);
    if (row?.transNum || saved.transNum) return row?.transNum || saved.transNum;
    if (row) return "";
    // The open tab lists another status, so read the transfer itself.
    try {
      return (await getTransfer({ apiId: saved.apiId }, latest.current))
        .transNum;
    } catch (err) {
      if (err.status === 401) throw err;
      return "";
    }
  }

  // Name the transfer by its transaction number in the reason a save failed. A new
  // one has no number yet, and the one made here must not be shown. Status 0 is a
  // connection problem, whose message stays as it is.
  function nameTransfer(err, draft) {
    if (
      !api ||
      (draft.type !== "Transfer" && draft.type !== "Bank transfer") ||
      [0, 401].includes(err.status)
    )
      return err;
    const { id, transNum } = draft;
    const reason = String(err.message || "");
    err.message = transNum
      ? transNum + " · " + reason.replaceAll(id, transNum)
      : reason.replaceAll(id, "this transfer");
    return err;
  }

  // Save a transaction, then post its journal entry. The server writes the entry
  // of a desk ticket or a transfer itself, and an expense or loan receipt is saved
  // as its journal, so sending one here would post those twice.
  async function commit(record) {
    const draft = { ...record, id: record.id || nextId(latest.current.rows) };
    let saved;
    try {
      ledgerOf(draft); // Throws before anything is saved when a line cannot post.
      saved = await saveRemote(draft);
    } catch (err) {
      throw nameTransfer(err, draft);
    }
    let journalError = null;
    if (
      api &&
      !isDesk(saved.type) &&
      !isBreakdown(saved.type) &&
      saved.type !== "Transfer" &&
      saved.type !== "Bank transfer" &&
      journalStatuses.includes(saved.status)
    ) {
      try {
        const lines = ledgerOf(saved);
        if (lines.length) {
          const posted = await saveJournal(
            postedJournal(saved, lines),
            latest.current,
            userId,
          );
          saved = { ...saved, journalId: posted.apiId };
        }
      } catch (err) {
        if (err.status === 401) throw err;
        // The transaction is already on the server. Keep it on screen: calling
        // the whole save a failure would invite a retry and a duplicate.
        journalError = err;
      }
    }
    if (api && saved.type === "TT payment")
      setList("payments", withRow(lists.payments, saved));
    if (api && isDesk(saved.type))
      setList("desks", withRow(lists.desks, saved));
    if (api && isBreakdown(saved.type) && saved.journalId)
      setList("entries", withRow(lists.entries, saved));
    if (api && view === VIEW.transactions)
      saved = await refreshTransactions(saved);
    else if (api && isTransfer(saved)) saved = await refreshTransfers(saved);
    const name =
      api && (saved.type === "Transfer" || saved.type === "Bank transfer")
        ? saved.transNum ||
          (saved.type === "Bank transfer" ? "Bank Transfer" : "Journal Voucher")
        : saved.id;
    const entry = {
      apiId: saved.journalId,
      id: saved.id,
      date: saved.date,
      type: saved.type,
      note: saved.note,
      status: saved.status,
    };
    update(
      (current) => ({
        rows: withRow(current.rows, saved),
        journals: saved.journalId
          ? [
              entry,
              ...(current.journals || []).filter(
                (row) => row.apiId !== saved.journalId,
              ),
            ]
          : current.journals,
      }),
      name +
        " · " +
        (saved.status === "Pending" ? "Submitted for approval" : saved.status),
    );
    if (journalError)
      notifyError(
        saved.id +
          " was saved, but its journal entry was not. " +
          journalError.message,
      );
  }

  return {
    rows,
    deskRows,
    pending,
    allowedTypes,
    readLists,
    readTransaction,
    open,
    create,
    commit,
  };
}
