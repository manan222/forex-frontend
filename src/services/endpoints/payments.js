import { apiGetAll, getRecord, postRecord, putRecord } from "../api.js";
import {
  createTTPaymentPayload,
  mapTTPayment,
  updateTTPaymentPayload,
} from "../mappers/payments.js";
import { filled } from "../mappers/shared.js";
import { createdId } from "./shared.js";

// `readCompanies(ids)` returns the companies including those of the payments, so
// their names can be shown.
export async function listTTPayments(data, readCompanies) {
  const rows = await apiGetAll("TTPayments/GetAll");
  const Companies = readCompanies
    ? await readCompanies(rows.map((row) => row.companyId))
    : data.Companies;
  return rows.map((row) => mapTTPayment(row, { ...data, Companies }));
}

export async function getTTPayment(id, data) {
  return mapTTPayment(await getRecord("TTPayments/GetById/" + id), data);
}

export async function createTTPayment(record, data) {
  return postRecord("TTPayments/Create", createTTPaymentPayload(record, data));
}

export async function updateTTPayment(record, data) {
  return putRecord(
    "TTPayments/UpdateById/" + record.apiId,
    updateTTPaymentPayload(record, data),
  );
}

async function resolveTTPaymentId(record, created, data) {
  const id = record.apiId || createdId(created);
  if (id) return id;
  const match = (await listTTPayments(data)).find(
    (row) =>
      row.id === record.id || (record.docNum && row.id === record.docNum),
  );
  return match?.apiId || 0;
}

export async function saveTTPayment(record, data) {
  const created = record.apiId
    ? await updateTTPayment(record, data)
    : await createTTPayment(record, data);
  const apiId = await resolveTTPaymentId(record, created, data);
  let remote = mapTTPayment(
    typeof created === "object" && created
      ? { ...created, id: apiId || created.id }
      : { id: apiId },
    data,
  );
  if (apiId && !remote.companyId) {
    try {
      remote = await getTTPayment(apiId, data);
    } catch {
      remote = { ...remote, apiId };
    }
  }
  return {
    ...record,
    ...filled(remote),
    id: record.id || remote.id,
    apiId: apiId || remote.apiId,
    target: record.target,
    targetUnsure: !!record.targetUnsure,
    sender: record.sender,
    internalRate: record.internalRate,
    company: record.company || remote.company,
    beneficiary: record.beneficiary || remote.beneficiary,
    recipientBank: record.recipientBank,
    swift: record.swift,
    accountEnd: record.accountEnd,
    recipientCountry: record.recipientCountry || remote.recipientCountry,
    countryCode: record.countryCode,
    city: record.city,
    branch: record.branch,
    bankAddress: record.bankAddress,
    recipientAddress: record.recipientAddress,
    firstBy: record.firstBy,
    firstOn: record.firstOn,
    approvedBy: record.approvedBy,
    approvedOn: record.approvedOn || remote.approvedOn,
    bank: record.bank || remote.bank,
    status: record.status || remote.status,
  };
}
