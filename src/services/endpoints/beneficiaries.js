import { getRecord, postRecord, putRecord } from "../api.js";
import {
  beneficiaryPayload,
  mapBeneficiary,
} from "../mappers/beneficiaries.js";
import { createdId } from "./shared.js";

export async function getCompanyBeneficiary(id, companyName) {
  return mapBeneficiary(
    await getRecord("Companies/GetBeneficiaryById/" + id),
    companyName,
  );
}

export async function createCompanyBeneficiary(companyId, row, userId) {
  return postRecord(
    "Companies/CreateBeneficiary/" + companyId,
    { ...beneficiaryPayload(row), beneficiaryId: 0 },
    { userId },
  );
}

export async function updateCompanyBeneficiary(row, userId) {
  const id = row.id || row.beneficiaryId;
  if (!id) throw Error("This beneficiary cannot be updated.");
  return putRecord(
    "Companies/UpdateBeneficiaryById/" + id,
    { ...beneficiaryPayload({ ...row, id }), beneficiaryId: id },
    { userId },
  );
}

export async function saveBeneficiary(row, data, userId) {
  const company = (data.Companies || []).find(
    (item) => item.Name === row.Company,
  );
  const companyId =
    company?.id || company?.companyId || row.companyId || row.headerId || 0;
  const beneficiaryId = row.id || row.beneficiaryId || 0;
  if (!beneficiaryId && !companyId) throw Error("Select a registered company.");
  const created = beneficiaryId
    ? await updateCompanyBeneficiary({ ...row, id: beneficiaryId }, userId)
    : await createCompanyBeneficiary(companyId, row, userId);
  const id = beneficiaryId || createdId(created) || created?.beneficiaryId || 0;
  return {
    ...row,
    // The answer can be a message only. Mapping that would blank the record.
    ...mapBeneficiary(created?.beneficiaryName ? created : row, row.Company),
    id: id || row.id,
    Company: row.Company,
    companyId,
  };
}
