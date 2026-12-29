import { asApiDate, asApiDateTime, asDate, field, named } from "./shared.js";

export function mapTTPayment(raw = {}, data = {}) {
  const company = named(data.Companies, raw.companyId);
  const beneficiary = named(data.Beneficiaries, raw.beneficiaryId);
  const bank = named(data.Banks, raw.fundingBank);
  return {
    type: "TT payment",
    apiId: raw.id,
    id: raw.docNum || raw.transNum || (raw.id ? "TT-" + raw.id : ""),
    date: asDate(field(raw, "transDate")),
    mode: raw.paymentMode || "",
    companyId: raw.companyId || 0,
    company: company?.Name || raw.company || "",
    beneficiaryId: raw.beneficiaryId || 0,
    beneficiary: beneficiary?.Name || raw.beneficiary || "",
    recipientCountry: raw.receivingCountry || "",
    destination: raw.receivingCountry || "",
    currency: raw.receivingCurrency || "",
    amount: raw.receivingAmount ?? "",
    rate: raw.exchangeRate ?? "",
    defaultRate: raw.defaultExchangeRate ?? "",
    fee: raw.swiftCharges ?? "",
    invoice: raw.invoiceRef || "",
    approvedOn: asDate(raw.approvalDate) || "",
    bankId: raw.fundingBank || 0,
    bank: bank?.Name || "",
    bankRate: raw.bankRate ?? "",
    bankFee: raw.bankSwiftCharges ?? "",
    status: raw.status || "Draft",
    operatingUnit: raw.operatingUnit || "",
    ttVersion: 2,
    // The server has no field for the currency the client pays in. A company with
    // one account leaves no doubt; otherwise this is a guess that has to be
    // confirmed before anything is posted.
    target: company?.Currencies?.[0]?.currency || "UGX",
    targetUnsure: company?.Currencies?.length !== 1,
  };
}

export function ttPaymentPayload(record, data = {}) {
  const company = (data.Companies || []).find(
    (row) => row.Name === record.company,
  );
  const beneficiary = (data.Beneficiaries || []).find(
    (row) => row.Name === record.beneficiary && row.Company === record.company,
  );
  const bank = (data.Banks || []).find((row) => row.Name === record.bank);
  // The chosen names come first: the ids on an edited record can be old.
  const companyId = company?.id || record.companyId || 0;
  if (!companyId)
    throw Error(
      "The server gave no id for " +
        record.company +
        ", so it cannot be saved.",
    );
  return {
    id: record.apiId || 0,
    docNum: String(record.id || ""),
    transNum: String(record.id || ""),
    transDate: asApiDate(record.date) || asDate(record.date),
    paymentMode: record.mode || "",
    companyId,
    receivingCountry: record.recipientCountry || record.destination || "",
    receivingCurrency: record.currency || "",
    receivingAmount: Number(record.amount) || 0,
    exchangeRate: Number(record.rate) || 0,
    defaultExchangeRate: Number(record.defaultRate || record.rate) || 0,
    swiftCharges: Number(record.fee) || 0,
    beneficiaryId: beneficiary?.id || record.beneficiaryId || 0,
    invoiceRef: record.invoice || "",
    approvalDate: record.approvedOn ? asApiDateTime(record.approvedOn) : null,
    fundingBank: bank?.id || record.bankId || 0,
    bankRate: Number(record.bankRate) || 0,
    bankSwiftCharges: Number(record.bankFee) || 0,
    status: record.status || "Draft",
    operatingUnit: record.operatingUnit || "DF",
  };
}

export function createTTPaymentPayload(record, data) {
  return { ...ttPaymentPayload(record, data), id: 0 };
}

export function updateTTPaymentPayload(record, data) {
  const id = record.apiId || 0;
  return { ...ttPaymentPayload(record, data), id };
}

// What this browser or the journal knows about the currency the client pays in.
const targetOf = (match, mapped) =>
  match && (match.sender || match.targetUnsure === false)
    ? { target: match.target, targetUnsure: false }
    : { target: mapped.target || "UGX", targetUnsure: mapped.targetUnsure };

export function mergeTTPayments(localRows, remote, data = {}) {
  const others = (localRows || []).filter((row) => row.type !== "TT payment");
  const local = (localRows || []).filter((row) => row.type === "TT payment");
  const next = [];
  const seen = new Set();
  for (const payment of remote) {
    const mapped = payment.type ? payment : mapTTPayment(payment, data);
    const match = local.find(
      (row) =>
        (mapped.apiId && row.apiId === mapped.apiId) ||
        (!row.apiId && mapped.id && row.id === mapped.id),
    );
    next.push({
      ...match,
      ...mapped,
      id: match?.id || mapped.id,
      company: mapped.company || match?.company || "",
      beneficiary: mapped.beneficiary || match?.beneficiary || "",
      ...targetOf(match, mapped),
      sender: match?.sender || mapped.sender,
      internalRate: match?.internalRate ?? mapped.internalRate,
      recipientBank: match?.recipientBank || mapped.recipientBank,
      swift: match?.swift || mapped.swift,
      accountEnd: match?.accountEnd || mapped.accountEnd,
    });
    seen.add(mapped.apiId || mapped.id);
  }
  for (const row of local) if (!row.apiId && !seen.has(row.id)) next.push(row);
  return [...next, ...others];
}
