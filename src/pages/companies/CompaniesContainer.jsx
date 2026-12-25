import React from "react";
import { useApp, usePageData } from "../../app/AppContext.js";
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
  const { api, title, can, loading, load, catalogs, modal, show } = useApp();
  const data = usePageData("Companies");
  const lookups = () => catalogs.lookups(["Account type", "Country"]);

  async function create() {
    const ready = await load(
      async () => {
        await lookups();
        return true;
      },
      { title: "Create company account", wide: true },
    );
    if (ready) show({ row: {} });
  }
  async function edit(company) {
    const row = await load(
      async () => {
        if (!api || !company.id) return company;
        const [remote] = await Promise.all([
          getCompany(company.id, {
            currencies: true,
            files: true,
            beneficiaries: false,
          }),
          lookups(),
        ]);
        return mergeDetails(company, remote);
      },
      { title: "Edit Company Account", wide: true },
    );
    if (row) show({ row });
  }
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
