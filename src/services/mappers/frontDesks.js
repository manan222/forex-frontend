import { asApiDate, asDate, named } from "./shared.js";

const deskType = (value) =>
  /sell/i.test(value || "") ? "Forex sell" : "Forex buy";

// The status words of the API, in any case, as the screens name them.
const statusNames = {
  draft: "Draft",
  post: "Posted",
  posted: "Posted",
  cancel: "Cancelled",
  canceled: "Cancelled",
  cancelled: "Cancelled",
};
function statusOf({ status, isPosted }) {
  const text = String(status || "").trim();
  return (
    statusNames[text.toLowerCase()] ||
    text ||
    (isPosted === true ? "Posted" : "Draft")
  );
}

export function mapFrontDesk(raw = {}, data = {}) {
  // One account can stand for a missing one, never for one that is not listed:
  // saving would then replace its id.
  const nameOf = (id) => named(data.Banks, id)?.Name || "";
  const bank = nameOf(raw.fBankID || raw.sBankID);
  const localBank = nameOf(raw.sBankID || raw.fBankID);
  return {
    type: deskType(raw.transType),
    apiId: raw.id,
    docNum: raw.docNum || "",
    id: raw.docNum || (raw.id ? "FD-" + raw.id : ""),
    date: asDate(raw.transDate),
    bank,
    bankId: raw.fBankID || raw.sBankID || 0,
    localBank,
    localBankId: raw.sBankID || raw.fBankID || 0,
    currency: raw.fCurrency || "",
    target: raw.sCurrency || "UGX",
    amount: raw.fAmount ?? "",
    settlement: raw.sAmount ?? "",
    rate: raw.exRate ?? "",
    // Shillings per USD. The server stores 0 when it was never entered.
    usdRate:
      raw.sDefExRate || (raw.fCurrency === "USD" ? raw.exRate : "") || "",
    // Foreign units per USD, as entered.
    foreignRate: raw.fDefExRate ?? "",
    fee: 0,
    note: raw.remarks || "",
    status: statusOf(raw),
    operatingUnit: raw.operatingUnit || "",
    // Sent back on an update, so the server does not lose them.
    createdBy: raw.createdBy || 0,
    creationDate: raw.creationDate || null,
  };
}

// The answer of GetById over a ticket the app already holds. Values the answer
// leaves empty are kept, and an answer that is no ticket changes nothing.
export function mergeFrontDesk(record, remote) {
  if (!remote?.apiId) return record;
  const filled = Object.fromEntries(
    Object.entries(remote).filter(
      ([, value]) => value !== "" && value !== null && value !== undefined,
    ),
  );
  return { ...record, ...filled, id: remote.docNum || record.id };
}

// Body of the ForexDesk endpoints. F is the foreign currency, S the shilling
// side. Default rates are units per USD, and 0 when they were not entered. A USD
// ticket has no such fields.
function frontDeskPayload(record, data = {}) {
  // Banks can share a name, so the id counts while it still fits the name.
  const bankIdOf = (name, id) => {
    const named = (data.Banks || []).filter((row) => name && row.Name === name);
    return (named.find((row) => row.id === id) || named[0])?.id || id || 0;
  };
  const amount = Number(record.amount) || 0;
  const rate = Number(record.rate) || 0;
  const usdRateOf = (value) =>
    record.currency === "USD" ? 0 : Number(value) || 0;
  const foreignBankId = bankIdOf(record.bank, record.bankId);
  return {
    docNum: String(record.id || ""),
    transDate: asApiDate(record.date),
    // The API accepts only these two words.
    transType: record.type === "Forex sell" ? "Sell" : "Buy",
    remarks: record.note || "",
    fAmount: amount,
    // Recalculate: after an edit the stored settlement and bank id are old.
    sAmount: Math.round(amount * rate * 100) / 100,
    fCurrency: record.currency || "",
    sCurrency: record.target || "UGX",
    exRate: rate,
    sDefExRate: usdRateOf(record.usdRate),
    fDefExRate: usdRateOf(record.foreignRate),
    sBankID: bankIdOf(record.localBank, record.localBankId),
    fBankID: foreignBankId,
    isPosted: record.status === "Posted",
    status: record.status || "Draft",
    operatingUnit: record.operatingUnit || "DF",
  };
}

// POST ForexDesk/Create body.
export function createFrontDeskPayload(record, data, userId) {
  return {
    ...frontDeskPayload(record, data),
    id: 0,
    createdBy: userId || 0,
    updatedBy: userId || 0,
  };
}

// PUT ForexDesk/UpdateById/${id} body.
export function updateFrontDeskPayload(record, data, userId) {
  return {
    ...frontDeskPayload(record, data),
    id: record.apiId,
    createdBy: record.createdBy || 0,
    creationDate: record.creationDate || null,
    updatedBy: userId || 0,
  };
}
