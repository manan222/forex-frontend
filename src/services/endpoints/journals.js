import { apiGetAll, getRecord, postRecord, putRecord } from "../api.js";
import {
  journalLinePayload,
  journalLinesFrom,
  journalPayload,
  mapJournal,
  transTypes,
} from "../mappers/journals.js";
import { filled } from "../mappers/shared.js";
import { price } from "../../commonFunctions/tt.js";
import { createdId } from "./shared.js";

export async function listJournals(data, query) {
  return (await apiGetAll("Journals/GetAll", undefined, query)).map((row) =>
    mapJournal(row, data),
  );
}

export async function getJournal(id, data) {
  return mapJournal(await getRecord("Journals/GetById/" + id), data);
}

export async function createJournal(record, data, userId) {
  return postRecord("Journals/Create", {
    ...journalPayload(record, data, userId),
    id: 0,
  });
}

export async function updateJournal(record, data, userId) {
  return putRecord("Journals/UpdateById/" + record.apiId, {
    ...journalPayload(record, data, userId),
    id: record.apiId,
  });
}

export async function updateJournalLine(line, data, userId) {
  return putRecord(
    "Journals/UpdateLineById/" + line.lineId,
    journalLinePayload(line, data),
    { userId },
  );
}

async function resolveJournalId(record, created, data) {
  const id = record.apiId || createdId(created);
  if (id) return id;
  // Records can share a description and a date. The new one has the highest id.
  const transType = transTypes[record.type];
  const query = transType && { transType, status: "all" };
  const ids = (await listJournals(data, query))
    .filter(
      (row) =>
        row.type === record.type &&
        row.note === record.note &&
        row.date === record.date,
    )
    .map((row) => row.apiId || 0);
  return Math.max(0, ...ids);
}

export async function saveJournal(record, data, userId) {
  const payload = {
    ...record,
    lines: journalLinesFrom(record, data).length
      ? journalLinesFrom(record, data)
      : record.lines || [],
  };
  // Lines that already exist are saved through their own endpoint. They go first:
  // the header can post the journal, which must then have its final lines.
  if (payload.apiId)
    for (const line of payload.lines)
      if (line.lineId) await updateJournalLine(line, data, userId);
  const created = payload.apiId
    ? await updateJournal(payload, data, userId)
    : await createJournal(payload, data, userId);
  let apiId = 0;
  try {
    apiId = await resolveJournalId(payload, created, data);
  } catch (err) {
    // Saved, but its id is unknown until the listing is loaded again. Failing here
    // would invite a second save.
    if (err.status === 401) throw err;
  }
  let remote = mapJournal(
    typeof created === "object" && created
      ? {
          ...created,
          id: apiId || created.id,
          lines: created.lines || payload.lines,
        }
      : { id: apiId, lines: payload.lines },
    data,
  );
  if (apiId && !remote.lines.length) {
    try {
      remote = await getJournal(apiId, data);
    } catch {
      remote = { ...remote, apiId, lines: payload.lines };
    }
  }
  return {
    ...payload,
    ...filled(remote),
    id: payload.id || remote.id,
    apiId: apiId || remote.apiId,
    lines: remote.lines?.length ? remote.lines : payload.lines,
  };
}

// What the journal of an authorised payment still knows and the payment does not:
// the client's currency, its USD valuation and the day it was posted. Its
// narration is the payment number. Null when there is no such journal.
export async function readPaymentJournal(payment, data) {
  const entry = (await listJournals(data)).find(
    (row) => row.type === payment.type && row.note === payment.id,
  );
  if (!entry) return null;
  const { lines } = entry.lines.length
    ? entry
    : await getJournal(entry.apiId, data);
  // The client is debited the whole amount, in the currency it pays in.
  const debit = lines.find((line) => line.units === price(payment).total);
  return debit
    ? {
        target: debit.currency,
        targetUnsure: false,
        internalRate: debit.rate,
        firstOn: payment.firstOn || entry.date,
        journalId: entry.apiId,
      }
    : null;
}

export function postedJournal(record, lines) {
  return {
    apiId: record.journalId,
    id: record.id,
    type:
      record.type === "Transfer" || record.type === "Bank transfer"
        ? "Transfer"
        : record.type || "Voucher",
    date: record.date,
    note: record.note || record.id,
    transNum: record.transNum,
    status: record.status || "Posted",
    lines,
  };
}
