import { apiGetAll, getRecord, postRecord, putRecord } from "../api.js";
import {
  journalLinePayload,
  journalLinesFrom,
  journalPayload,
  mapJournal,
} from "../mappers/journals.js";
import { price } from "../../commonFunctions/tt.js";
import { createdId } from "./shared.js";

export async function listJournals(data) {
  return (await apiGetAll("Journals/GetAll")).map((row) =>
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
  const match = (await listJournals(data)).find(
    (row) => row.note === record.note && row.date === record.date,
  );
  return match?.apiId || 0;
}

export async function saveJournal(record, data, userId) {
  const payload = {
    ...record,
    lines: journalLinesFrom(record, data).length
      ? journalLinesFrom(record, data)
      : record.lines || [],
  };
  const created = payload.apiId
    ? await updateJournal(payload, data, userId)
    : await createJournal(payload, data, userId);
  // Lines that already exist are saved through their own endpoint.
  if (payload.apiId)
    for (const line of payload.lines)
      if (line.lineId) await updateJournalLine(line, data, userId);
  const apiId = await resolveJournalId(payload, created, data);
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
    ...remote,
    id: payload.id || remote.id,
    apiId: apiId || remote.apiId,
    lines: remote.lines?.length ? remote.lines : payload.lines,
  };
}

// The server journal of a posted desk ticket, or null when it is not certain.
// `known` are the journals this browser has linked to transactions.
export async function findDeskJournal(record, known = [], data) {
  const linked =
    record.journalId ||
    known.find(
      (row) => row.apiId && row.id === record.id && row.type === record.type,
    )?.apiId;
  if (linked) return getJournal(linked, data);
  // The server keeps no ticket number on a journal. Compare its contents, and
  // skip journals that belong to another transaction ("DF-…").
  const others = new Set(
    known.filter((row) => /^DF-/.test(row.id || "")).map((row) => row.apiId),
  );
  const matches = (await listJournals(data)).filter(
    (row) =>
      !others.has(row.apiId) &&
      row.type === record.type &&
      row.date === record.date &&
      row.note === (record.note || record.id),
  );
  const units = Math.round(Number(record.amount) * 100);
  const same = (
    await Promise.all(matches.map((row) => getJournal(row.apiId, data)))
  ).filter((row) =>
    row.lines.some(
      (line) =>
        line.currency === record.currency && Math.abs(line.units) === units,
    ),
  );
  return same.length === 1 ? same[0] : null;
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
    type: record.type || "Voucher",
    date: record.date,
    note: record.note || record.id,
    status: record.status || "Posted",
    lines,
  };
}
