import { apiGetAll, getRecord } from "../api.js";
import {
  isEntryOf,
  mapEntry,
  mergeEntry,
  withLineIds,
} from "../mappers/entries.js";
import { mapJournal, transTypes } from "../mappers/journals.js";
import { field } from "../mappers/shared.js";
import { postedJournal, saveJournal, updateJournal } from "./journals.js";
import { readList, statusParam } from "./shared.js";

const entryStatuses = ["Posted", "Draft", "Cancelled"];

async function journalsOf(type, status) {
  const query = { transType: transTypes[type], status };
  return apiGetAll("Journals/GetAll", undefined, query);
}

// `status=all` can answer with posted journals only. Read each status and keep
// the first copy of a journal.
async function journalsFor(type, status) {
  if (status) return [{ status, rows: await journalsOf(type, statusParam(status)) }];
  return Promise.all(
    entryStatuses.map(async (name) => ({
      status: name,
      rows: await journalsOf(type, statusParam(name)),
    })),
  );
}

function listedEntries(groups, data, type) {
  const known = new Map(
    data.rows
      .filter((row) => row.type === type && row.journalId)
      .map((row) => [row.journalId, row]),
  );
  const seen = new Set();
  const listed = [];
  for (const group of groups) {
    for (const raw of group.rows) {
      if (!isEntryOf(raw, type)) continue;
      const id = field(raw, "id");
      if (id != null && seen.has(id)) continue;
      if (id != null) seen.add(id);
      const row = mapEntry(raw, data, type);
      listed.push({
        ...mergeEntry(known.get(row.journalId), row),
        // A stored Posted must not hide a draft whose listing left status out.
        status: row.status,
        queried: group.status,
      });
    }
  }
  return listed;
}

async function withDetails(rows, data) {
  // GetAll can omit lines, amount, transNum and status. Read the record when the
  // listing still has none of those to show.
  return Promise.all(
    rows.map(async ({ queried, ...row }) => {
      const hasAmount = row.amount != null && row.amount !== "";
      let next = row;
      if (row.journalId && !(hasAmount && row.transNum && row.status)) {
        try {
          next = mergeEntry(row, await getEntry(row, data));
        } catch {
          next = row;
        }
      }
      // The status query that returned the row, when GetAll and GetById left it out.
      return next.status ? next : { ...next, status: queried || "Posted" };
    }),
  );
}

// Document numbers of every expense or loan receipt, of any status. The next
// number is taken from these, so a listing tab cannot hide one already used.
export async function listEntryDocs(type) {
  const groups = await journalsFor(type);
  return groups
    .flatMap((group) => group.rows)
    .filter((raw) => isEntryOf(raw, type))
    .map((raw) => ({ type, transNum: mapJournal(raw).transNum }));
}

// Expenses or loan receipts of one status, or of every status without one. The
// type is checked again, so a server that ignores `transType` cannot mix them.
export async function listEntries(data, type, status) {
  return withDetails(
    listedEntries(await journalsFor(type, status), data, type),
    data,
  );
}

// One record with its lines. Read the banks and the chart first: the journal
// holds only account ids.
export async function getEntry(row, data) {
  const raw = await getRecord("Journals/GetById/" + row.journalId);
  const listed = Array.isArray(raw?.lines)
    ? raw.lines
    : Array.isArray(raw?.lines?.$values)
      ? raw.lines.$values
      : [];
  const lines = listed.length
    ? listed
    : await readList("Journals/GetLines/" + row.journalId);
  if (!lines.length)
    throw Error("The server returned this record without its lines.");
  const remote = mapEntry({ ...raw, id: row.journalId, lines }, data, row.type);
  const merged = mergeEntry(row, remote);
  return { ...merged, bank: merged.bank || remote.bankAccount };
}

// Save with its status: Draft, Posted or Cancelled. `lines` are its ledger lines.
// Cancelling changes the status only and sends the saved lines back as they were.
export async function saveEntry(record, lines, data, userId) {
  const { journalLines = [], ...saved } = record;
  if (record.status === "Cancelled") {
    // A record that was never sent has nothing to cancel on the server.
    if (record.journalId)
      await updateJournal(
        { ...postedJournal(record, journalLines), apiId: record.journalId },
        data,
        userId,
      );
    return saved;
  }
  const numbered = withLineIds(lines, journalLines, data);
  const unknown = numbered.find((line) => line.units && !line.accountId);
  if (unknown)
    throw Error(
      unknown.account + " has no ledger account, so this cannot be saved.",
    );
  const journal = await saveJournal(
    postedJournal(record, numbered),
    data,
    userId,
  );
  // `sent` tells it is on the server, even when the answer gave no id.
  return {
    ...saved,
    journalId: journal.apiId,
    transNum: journal.transNum || saved.transNum,
    sent: true,
  };
}
