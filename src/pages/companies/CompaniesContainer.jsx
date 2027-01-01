import React from "react";
import { useApp, usePageData } from "../../app/AppContext.js";
import { detailsOr } from "../../app/hooks/optional.js";
import { useRecordForm } from "../../app/hooks/useRecordForm.js";
import { getCompany } from "../../services/deltaApi.js";
import { AddButton } from "../../components/AddButton.jsx";
import { PageHeading } from "../../components/PageHeading.jsx";
import { CompanyDialog } from "./CompanyDialog.jsx";
import { CompanyList } from "./components/CompanyList.jsx";

// Server details over the listed company. Details can come back with empty
// fields; the listed values are kept for those.
function mergeDetails(listed, remote) {
  const filled = Object.fromEntries(
    Object.entries(remote).filter(
      ([, value]) =>
        value !== "" &&
        value !== null &&
        value !== undefined &&
        !(Array.isArray(value) && !value.length),
    ),
  );
  const files = filled.files || listed.files || [];
  return {
    ...listed,
    ...filled,
    id: filled.id || listed.id,
    companyId: filled.companyId || listed.companyId || listed.id,
    Currencies: filled.Currencies || listed.Currencies || [],
    files,
    attachment: filled.attachment || files[0] || listed.attachment || null,
  };
}

export function CompaniesContainer() {
  const { api, title, can, loading, catalogs, modal } = useApp();
  const form = useRecordForm("Companies");
  const data = usePageData("Companies");
  const lookups = () =>
    catalogs.lookups(["Account type", "Country", "Currency"]);

  const create = () =>
    form.open("Create company account", async () => {
      await lookups();
      return {};
    });
  const edit = (company) =>
    form.open("Edit Company Account", async () => {
      if (!api || !company.id) return company;
      const [remote] = await Promise.all([
        detailsOr(
          getCompany(company.id, {
            currencies: true,
            files: true,
            beneficiaries: false,
          }),
          company,
          !!company.Currencies?.length,
        ),
        lookups(),
      ]);
      return mergeDetails(company, remote);
    });
  return (
    <>
      <PageHeading title={title}>
        {can("Companies", "Create") && (
          <AddButton onClick={create}>Create company account</AddButton>
        )}
      </PageHeading>
      <CompanyList
        data={data}
        busy={loading}
        onEdit={can("Companies", "Edit") ? edit : null}
      />
      {modal?.row && <CompanyDialog row={modal.row} />}
    </>
  );
}
