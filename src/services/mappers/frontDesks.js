import { asApiDate, asDate, named } from "./shared.js";

const deskType = (value) =>
  /sell/i.test(value || "") ? "Forex sell" : "Forex buy";

export function mapFrontDesk(raw = {}, data = {}) {
  const bank =
    named(data.Banks, raw.fBankID) || named(data.Banks, raw.sBankID) || {};
  const posted = raw.isPosted === true || raw.status === "Posted";
  return {
    type: deskType(raw.transType),
    apiId: raw.id,
    id: raw.docNum || (raw.id ? "FD-" + raw.id : ""),
    date: asDate(raw.transDate),
    bank: bank.Name || raw.bank || "",
    bankId: raw.fBankID || raw.sBankID || 0,
    currency: raw.fCurrency || "",
    target: raw.sCurrency || "UGX",
    amount: raw.fAmount ?? "",
    settlement: raw.sAmount ?? "",
    rate: raw.exRate ?? "",
    // Shillings per USD. The server stores 0 when it was never entered.
    usdRate:
      raw.sDefExRate || (raw.fCurrency === "USD" ? raw.exRate : "") || "",
    fee: 0,
    note: raw.remarks || "",
    status: raw.status || (posted ? "Posted" : "Draft"),
    operatingUnit: raw.operatingUnit || "",
    // Sent back on an update, so the server does not lose them.
    createdBy: raw.createdBy || 0,
    creationDate: raw.creationDate || null,
  };
}

// Body of the FrontDesks endpoints. F is the foreign currency, S the shilling
// side. Default rates are units per USD, so a USD ticket has an F rate of 1.
function frontDeskPayload(record, data = {}) {
  const bank = (data.Banks || []).find((row) => row.Name === record.bank);
  const amount = Number(record.amount) || 0;
  const rate = Number(record.rate) || 0;
  const usdRate = Number(record.usdRate) || 0;
  const bankId = bank?.id || record.bankId || 0;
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
    sDefExRate: usdRate,
    fDefExRate:
      record.currency === "USD"
        ? 1
        : rate
          ? Number((usdRate / rate).toFixed(8))
          : 0,
    // One dealer account holds both currencies of a ticket.
    sBankID: bankId,
    fBankID: bankId,
    isPosted: record.status === "Posted",
    status: record.status || "Draft",
    operatingUnit: record.operatingUnit || "DF",
  };
}

// POST FrontDesks/Create body.
export function createFrontDeskPayload(record, data, userId) {
  return {
    ...frontDeskPayload(record, data),
    id: 0,
    createdBy: userId || 0,
    updatedBy: userId || 0,
  };
}

// PUT FrontDesks/UpdateById/${id} body.
export function updateFrontDeskPayload(record, data, userId) {
  return {
    ...frontDeskPayload(record, data),
    id: record.apiId,
    createdBy: record.createdBy || 0,
    creationDate: record.creationDate || null,
    updatedBy: userId || 0,
  };
}
