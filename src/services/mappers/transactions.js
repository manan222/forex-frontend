import { journalStatus } from "./journals.js";
import { transferRef } from "./transfers.js";
import { asDate, field } from "./shared.js";

// Rows of Transactions/GetAll, which lists every kind of transaction together.
// Swagger does not describe its answer, so the field names of each module's own
// listing are read as well.
const textOf = (raw, ...names) => String(field(raw, ...names) ?? "").trim();
const firstOf = (raw, names) =>
  names
    .map((name) => field(raw, name))
    .find((value) => value !== undefined && value !== null && value !== "");

const numberOf = (raw) =>
  String(firstOf(raw, ["transNum", "docNum", "documentNo", "reference"]) ?? "");

// The server numbers each module with its own letters, such as DF-TT-000000001.
const prefixes = {
  FD: "forex",
  TT: "tt",
  JV: "voucher",
  BT: "bank transfer",
  BR: "branch",
  EX: "expense",
  LR: "receipt",
};

const typeFields = [
  "transType",
  "transactionType",
  "type",
  "docType",
  "module",
  "source",
];

// The type of a row as the screens name it. A type they do not have keeps the
// name the server gives it and is marked `other`: it is listed for viewing only.
function typeOf(raw) {
  const words = typeFields
    .map((name) => textOf(raw, name).toLowerCase())
    .filter(Boolean);
  const text = words.join(" ");
  const letters = /^DF-([A-Z]{2,3})-/i.exec(numberOf(raw))?.[1]?.toUpperCase();
  const kind = prefixes[letters] || text;
  const isWord = (word) => !prefixes[letters] && words.includes(word);
  if (/forex|\bbuy\b|\bsell\b/.test(kind))
    return { type: /sell/.test(text) ? "Forex sell" : "Forex buy" };
  if (/^tt|\btt/.test(kind)) return { type: "TT payment" };
  if (/expense/.test(kind)) return { type: "Expense" };
  if (/receipt/.test(kind)) return { type: "Loan receipt" };
  if (/branch/.test(kind) || isWord("br"))
    return { type: "Bank transfer", transferType: "BR" };
  if (/bank ?transfer/.test(kind) || isWord("bt"))
    return { type: "Bank transfer", transferType: "BT" };
  if (/voucher|transfer/.test(kind) || isWord("jv"))
    return { type: "Transfer", transferType: "JV" };
  return {
    type: String(firstOf(raw, typeFields) ?? "").trim() || "Other",
    other: true,
  };
}

// Each module has its own table. Its id comes before `id`, which can be the
// number of the row in this list.
const ids = [
  "transId",
  "transactionId",
  "sourceId",
  "refId",
  "referenceId",
  "recordId",
  "headerId",
  "id",
];

const capital = (text) => text.charAt(0).toUpperCase() + text.slice(1);

// `summary` marks a row that holds only what the listing shows. Opening it reads
// the whole record first.
export function mapTransaction(raw = {}, status = "") {
  const kind = typeOf(raw);
  const apiId = Number(firstOf(raw, ids)) || 0;
  const number = numberOf(raw);
  const entry = kind.type === "Expense" || kind.type === "Loan receipt";
  const transfer = kind.type === "Transfer" || kind.type === "Bank transfer";
  const fallback = entry
    ? "JV-" + String(apiId).padStart(5, "0")
    : transfer
      ? transferRef(apiId)
      : (kind.other ? "TX-" : kind.type === "TT payment" ? "TT-" : "FD-") +
        apiId;
  return {
    ...kind,
    summary: true,
    apiId,
    ...(entry ? { journalId: apiId } : {}),
    // Transfers and entries keep their own reference as the id, as elsewhere.
    id: entry || transfer ? fallback : number || fallback,
    transNum: number,
    date: asDate(firstOf(raw, ["transDate", "transactionDate", "date"])),
    currency:
      textOf(
        raw,
        "currency",
        "fCurrency",
        "receivingCurrency",
        "currencyCode",
      ).toUpperCase() || (transfer ? "USD" : ""),
    amount:
      firstOf(raw, [
        "amount",
        "totalAmount",
        "fAmount",
        "receivingAmount",
        "credit",
        "debit",
      ]) ?? "",
    note: textOf(raw, "narration", "remarks", "description", "note"),
    status: capital(journalStatus(raw)) || status,
  };
}
