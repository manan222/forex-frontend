import React from "react";
import { useApp, usePageData } from "../../app/AppContext.js";
import { requireDetails } from "../../app/hooks/optional.js";
import { useRecordForm } from "../../app/hooks/useRecordForm.js";
import { saveCompany } from "../../services/deltaApi.js";
import { CompanyForm } from "./components/CompanyForm.jsx";

function savedMessage(company, editing) {
  if (editing) return "Account updated";
  const count = company.Currencies?.length || 0;
  return count === 1 ? "Account created" : count + " currency accounts created";
}

// Create or edit a company. Opened from Companies and from the Dashboard.
export function CompanyDialog({ row }) {
  const { api, data, userId, close } = useApp();
  const form = useRecordForm("Companies");
  const page = usePageData("Companies");
  const editing = !!(row?.id || row?.companyId || row?.Name);
  async function save(company) {
    requireDetails(row);
    const id = company.id || company.companyId || 0;
    const saved = api
      ? await saveCompany({ ...company, id }, data, userId)
      : company;
    form.store(row, saved, savedMessage(saved, editing));
  }
  return <CompanyForm row={row} data={page} save={save} close={close} />;
}
