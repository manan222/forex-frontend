import { asApiDate, asApiDateTime, asDate, field, named } from "./shared.js";
import { remitterTitle } from "../../commonFunctions/tt.js";

// TTPayments.CompanyId holds the CompanyCurrencies.AccountId of the debit
// account, which names the company and the currency the client pays in at once.
// A payment saved before that holds the plain company id, so a value matching no
// currency line is read the old way and upgraded the next time it is saved.
export function debitAccountFrom(data, value) {
  const id = Number(value) || 0;
  if (!id) return {};
  for (const company of data.Companies || [])
    for (const wallet of company.Currencies || [])
      if (wallet.accountId === id)
        return { company, currency: wallet.currency, accountId: id };
  const legacy = (data.Companies || []).find((row) => row.id === id);
  return legacy ? { company: legacy, companyId: id } : { companyId: id };
}

// The company id of a payment as the server sent it, for the endpoints that read
// a company by id. Never the account id, which is not a company.
export const debitCompanyId = (data, value) => {
  const debit = debitAccountFrom(data, value);
  return debit.company?.id || debit.companyId || 0;
};

export function mapTTPayment(raw = {}, data = {}) {
  const debit = debitAccountFrom(data, raw.companyId);
  const company = debit.company;
  const beneficiary = named(data.Beneficiaries, raw.beneficiaryId);
  // FundingBank holds the GL account of the remitter, not the BankMaster id.
  const bank = named(data.Banks, raw.fundingBank, "accountId");
  return {
    type: "TT payment",
    apiId: raw.id,
    // The server generates TransNum (DF-TT-000000001) when the payment is created.
    transNum: raw.transNum || "",
    id: raw.transNum || (raw.id ? "TT-" + raw.id : ""),
    date: asDate(field(raw, "transDate")),
    mode: raw.paymentMode || "",
    // The real Companies.CompanyId, never the account id.
    companyId: company?.id || debit.companyId || 0,
    debitAccountId: debit.accountId || 0,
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
    // FundingBank is the remitter: the GL account of the bank shown in the
    // dropdown, which also funds the payment. The TT prints its account title.
    bankAccountId: raw.fundingBank || 0,
    bank: bank?.Name || "",
    sender: bank ? remitterTitle(bank) : "",
    bankRate: raw.bankRate ?? "",
    bankFee: raw.bankSwiftCharges ?? "",
    status: raw.status || "Draft",
    operatingUnit: raw.operatingUnit || "",
    ttVersion: 2,
    // The debit account names the currency the client pays in, so it is known
    // outright. Only a payment saved before that, which holds a plain company id,
    // still has to guess: one account leaves no doubt, otherwise the currency is
    // confirmed before anything is posted.
    target:
      debit.currency || company?.Currencies?.[0]?.currency || "UGX",
    targetUnsure: debit.currency
      ? false
      : company?.Currencies?.length !== 1,
  };
}

export function ttPaymentPayload(record, data = {}) {
  const company = (data.Companies || []).find(
    (row) => row.Name === record.company,
  );
  const beneficiary = (data.Beneficiaries || []).find(
    (row) => row.Name === record.beneficiary && row.Company === record.company,
  );
  // The remitter is saved as FundingBank. It is looked up by the name chosen in
  // the form first, then by the title that prints as the sender.
  const banks = data.Banks || [];
  const bank =
    banks.find((row) => row.Name === record.bank) ||
    (record.sender &&
      banks.find((row) => remitterTitle(row) === record.sender));
  // The chosen names come first: the ids on an edited record can be old.
  const companyId = company?.id || record.companyId || 0;
  if (!companyId)
    throw Error(
      "The server gave no id for " +
        record.company +
        ", so it cannot be saved.",
    );
  // CompanyId carries the ledger account of the chosen company and send
  // currency. The account of that pair comes first, so a payment read with an
  // older company id is saved with the account from then on.
  const debitAccountId =
    (company?.Currencies || []).find((row) => row.currency === record.target)
      ?.accountId ||
    Number(record.debitAccountId) ||
    0;
  if (!debitAccountId)
    throw Error(
      "There is no ledger account for " +
        record.company +
        " in " +
        record.target +
        ", so this cannot be saved. Add that currency to the company.",
    );
  return {
    id: record.apiId || 0,
    // TransNum is generated and owned by the server: it is sent back as it was read,
    // never made here, and the server ignores it on both create and update.
    transNum: record.transNum || "",
    transDate: asApiDate(record.date) || asDate(record.date),
    paymentMode: record.mode || "",
    companyId: debitAccountId,
    receivingCountry: record.recipientCountry || record.destination || "",
    receivingCurrency: record.currency || "",
    receivingAmount: Number(record.amount) || 0,
    exchangeRate: Number(record.rate) || 0,
    defaultExchangeRate: Number(record.defaultRate || record.rate) || 0,
    swiftCharges: Number(record.fee) || 0,
    beneficiaryId: beneficiary?.id || record.beneficiaryId || 0,
    invoiceRef: record.invoice || "",
    approvalDate: record.approvedOn ? asApiDateTime(record.approvedOn) : null,
    fundingBank: bank?.accountId || Number(record.bankAccountId) || 0,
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
      // A server TransNum is the payment's number and wins over this browser's name for it.
      transNum: mapped.transNum || match?.transNum || "",
      id: mapped.transNum || match?.id || mapped.id,
      company: mapped.company || match?.company || "",
      beneficiary: mapped.beneficiary || match?.beneficiary || "",
      ...targetOf(match, mapped),
      // The server keeps the remitter now, so it wins over this browser's copy.
      sender: mapped.sender || match?.sender,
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
