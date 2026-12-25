import React from "react";
import { useApp, usePageData } from "../../app/AppContext.js";
import { replaceRecord } from "../../app/records.js";
import { saveCompany } from "../../services/deltaApi.js";
import { CompanyForm } from "./components/CompanyForm.jsx";

function savedMessage(company, editing) {
  if (editing) return "Account updated";
  const count = company.Currencies?.length || 0;
  return count === 1 ? "Account created" : count + " currency accounts created";
}

// Create or edit a company. Opened from Companies and from the Dashboard.
export function CompanyDialog({ row }) {
  const { api, data, userId, setList, update, close } = useApp();
  const page = usePageData("Companies");
  const editing = !!(row?.id || row?.companyId || row?.Name);
  async function save(company) {
    const id = company.id || company.companyId || 0;
    const saved = api
      ? await saveCompany({ ...company, id }, data, userId)
      : company;
    // Matched by id, never by name: two companies may share a name.
    const Companies = replaceRecord(page.Companies, row, saved);
    if (api) setList("Companies", Companies);
    update({ Companies }, savedMessage(saved, editing));
  }
  return <CompanyForm row={row} data={page} save={save} close={close} />;
}
