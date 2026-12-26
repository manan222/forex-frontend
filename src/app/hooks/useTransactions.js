import { dateKey, kinds } from "../../staticData/data.js";
import { pendingTT } from "../../commonFunctions/tt.js";
import { journal } from "../../commonFunctions/ledger.js";
import {
  findDeskJournal,
  getBank,
  getFrontDesk,
  getTTPayment,
  postedJournal,
  readPaymentJournal,
  saveFrontDesk,
  saveJournal,
  saveTTPayment,
} from "../../services/deltaApi.js";
import { mergeFrontDesk } from "../../services/mappers.js";
import { notifyError } from "../../components/notify.js";
import {
  moduleFor,
  nextId,
  types,
} from "../../pages/transactions/transactionConfig.js";
import { VIEW } from "../views.js";
import { detailsOr } from "./optional.js";

const isDesk = (type) => type === "Forex buy" || type === "Forex sell";
// Each kind has its own table on the server, so two records are the same only
// within a kind. An id or a number can exist in both.
const kindOf = (row) => (isDesk(row.type) ? "desk" : row.type);
const sameRecord = (a, b) =>
  kindOf(a) === kindOf(b) &&
  (a.id === b.id || (!!a.apiId && a.apiId === b.apiId));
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
  else if (api && [VIEW.dashboard, VIEW.transactions].includes(view))
    source = [...lists.desks, ...lists.payments];
  const rows = source.filter(
    (r) => can(moduleFor(r.type)) || (pendingTT(r) && can("Approvals")),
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

  // The lists a transaction form needs. The Forex desk page has the banks, unless
  // they failed to load, and its form takes the currency from the account.
  const readLists = (type, row) =>
    catalogs.trade(type, {
      companyId: row?.apiId && row.status !== "Draft" ? row.companyId : 0,
      banks: view !== VIEW.forexDesk || !lists.Banks.length,
      currencies: view !== VIEW.forexDesk,
    });

  async function readDetails(row) {
    if (!api || !row?.type) return row;
    await readLists(row.type, row);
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
      title: row.type + (row.id ? " · " + row.id : ""),
      wide: isWide(row.type),
    },
  ) => load(() => readDetails(row), dialog);
  async function open(row) {
    // Nothing to show when the user closed the dialog or the session expired.
    const trade = await readTransaction(row);
    if (trade) show({ trade });
  }

  async function create(type) {
    const ready = await load(
      async () => {
        await readLists(type);
        return true;
      },
      { title: type, wide: isWide(type) },
    );
    if (!ready) return;
    show({
      trade: {
        type,
        currency: "USD",
        target: "UGX",
        rate: "",
        date: dateKey(),
        fee: 0,
        bank: latest.current.Banks.find((b) => b.Status === "Active")?.Name,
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
    return record;
  }
  const ledgerOf = (record) =>
    journal({ ...latest.current, rows: [record] }).filter(
      (line) => line.id === record.id,
    );

  // Editing a posted desk ticket must change its journal entry, not add a
  // second one. Find that entry before anything is saved.
  async function journalToEdit(record) {
    if (!api || !isDesk(record.type) || !record.apiId) return null;
    const before = lists.desks.find((row) => row.apiId === record.apiId);
    if (before?.status !== "Posted" || record.status !== "Posted") return null;
    const entry = await findDeskJournal(
      { ...before, journalId: record.journalId || before.journalId },
      latest.current.journals,
      latest.current,
    );
    if (!entry)
      throw Error(
        "The journal entry of " +
          record.id +
          " could not be identified, so it cannot be edited. Cancel it and create a new one.",
      );
    return entry;
  }

  // The journal of a desk ticket posts to the ledger accounts of its banks. The
  // desk's bank lists can leave them out, so read a missing one before saving.
  // Returns the account ids of the foreign and the shilling line.
  async function readLedgerAccounts(record) {
    if (!api || !isDesk(record.type) || record.status !== "Posted") return null;
    async function accountOf(name, id) {
      const named = latest.current.Banks.filter((row) => row.Name === name);
      const bank = named.find((row) => row.id === id) || named[0];
      if (bank?.accountId) return bank.accountId;
      const accountId = bank?.id && (await getBank(bank.id)).accountId;
      if (!accountId)
        throw Error(
          (name || "This account") +
            " has no GL code, so the ticket cannot be posted. Set it in Banks.",
        );
      return accountId;
    }
    return {
      foreign: await accountOf(record.bank, record.bankId),
      local: await accountOf(
        record.localBank || record.bank,
        record.localBankId || record.bankId,
      ),
    };
  }

  // Save a transaction. Order matters: check the journal, save the
  // transaction, then post its journal entry.
  async function commit(record) {
    const draft = { ...record, id: record.id || nextId(latest.current.rows) };
    ledgerOf(draft); // Throws before anything is saved when USD does not balance.
    const accounts = await readLedgerAccounts(draft);
    const entered = await journalToEdit(draft);
    if (entered) draft.journalId = entered.apiId;
    let saved = await saveRemote(draft);
    let journalError = null;
    if (api && journalStatuses.includes(saved.status)) {
      try {
        const lines = ledgerOf(saved).map((entry) => {
          const accountId =
            accounts?.[entry.currency === "UGX" ? "local" : "foreign"];
          const line = accountId ? { ...entry, accountId } : entry;
          // A desk entry has one shilling line and one foreign line.
          const existing = entered?.lines.find(
            (row) => (row.currency === "UGX") === (line.currency === "UGX"),
          );
          return existing ? { ...line, lineId: existing.lineId } : line;
        });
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
      saved.id +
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
