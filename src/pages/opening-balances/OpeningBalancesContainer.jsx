import React, { useState } from "react";
import { useApp, usePageData } from "../../app/AppContext.js";
import { detailsOr, orElse } from "../../app/hooks/optional.js";
import { useRecordForm } from "../../app/hooks/useRecordForm.js";
import { replaceRecord } from "../../app/records.js";
import { AddButton } from "../../components/AddButton.jsx";
import { PageHeading } from "../../components/PageHeading.jsx";
import { TabPanel, Tabs } from "../../components/Tabs.jsx";
import { notifyError } from "../../components/notify.js";
import {
  getCompany,
  getOpeningBalance,
  listOpeningBalances,
  listOpeningChoices,
  listOtherChoices,
  saveOpeningBalance,
} from "../../services/deltaApi.js";
import { OpeningBalanceForm } from "./components/OpeningBalanceForm.jsx";
import { OpeningBalanceList } from "./components/OpeningBalanceList.jsx";
import { OPENING_TYPES, openingType } from "../../services/mappers.js";
import { companyBalanceProblem, listedChoices } from "./openingRules.js";

const form = "Opening balances";
// `blank` is the new record, see openingType. `noun` is on the Create button.
const tabs = [
  {
    id: "bank",
    type: OPENING_TYPES.bank,
    label: "Bank",
    noun: "Bank",
    blank: {},
  },
  {
    id: "companies",
    type: OPENING_TYPES.company,
    label: "Companies",
    noun: "Company",
    blank: { Company: "" },
  },
  {
    id: "others",
    type: OPENING_TYPES.other,
    label: "Others",
    noun: "Other",
    blank: { lineType: OPENING_TYPES.other },
  },
];

// In a server session every table shows what GlOpenBalance returns.
export function OpeningBalancesContainer() {
  const app = useApp();
  const { api, title, can, catalogs, loading, modal, close, update } = app;
  const data = usePageData("Companies", form);
  const recordForm = useRecordForm(form);
  const [tab, setTab] = useState("bank"),
    [choices, setChoices] = useState([]); // Accounts or companies to pick.
  const rows = data[form] || [];
  const current = tabs.find(({ id }) => id === tab);

  const edit = (row) =>
    recordForm.open(
      form,
      async () => {
        const type = openingType(row);
        const [record, offered] = await Promise.all([
          row.apiId ? detailsOr(getOpeningBalance(row, data), row) : row,
          api ? orElse(listOpeningChoices(type, data), []) : [],
          catalogs.lookups(["Currency"]),
        ]);
        const listed = !api || (type === OPENING_TYPES.bank && !offered.length);
        setChoices(listed ? listedChoices(type, data) : offered);
        return record;
      },
      { wide: false },
    );
  // A new record of the Others tab starts in the base currency.
  const create = () =>
    edit({
      ...current.blank,
      ...(current.type === OPENING_TYPES.other
        ? { Currency: data.baseCurrency || "USD" }
        : {}),
    });
  // Accounts of the Others tab that match a code or description. They join the
  // choices, as saving looks up the account id there.
  async function searchOthers(text) {
    const found = await orElse(listOtherChoices(text), []);
    setChoices((known) => [
      ...known,
      ...found.filter((row) => !known.some(({ name }) => name === row.name)),
    ]);
    return found;
  }
  // The company itself can already hold an opening balance for this currency.
  async function checkCompany(record) {
    let company = data.Companies.find((c) => c.Name === record.Company);
    if (api && company?.id)
      company = await getCompany(company.id, {
        currencies: true,
        files: false,
        beneficiaries: false,
      });
    const others = rows.filter(
      (row) => row !== modal.row && !(row.id && row.id === modal.row.id),
    );
    const problem = companyBalanceProblem(record, company, others);
    if (problem) throw Error(problem);
  }
  // Save on the server, then show the list as the server now holds it.
  async function saveOnServer(record) {
    await saveOpeningBalance(record, data, choices);
    let saved = null;
    try {
      saved = await listOpeningBalances(app.latest.current, (err) =>
        notifyError(err.message),
      );
      app.setList(form, saved);
    } catch (err) {
      if (err.status === 401) throw err;
      // The record exists, so close the form rather than invite a second save.
      notifyError("The list could not be read again. Reload the page.");
    }
    update(saved ? { [form]: saved } : {}, "Opening balance saved");
  }
  async function save(record) {
    const { Company, Currency } = modal.row;
    const moved = record.Company !== Company || record.Currency !== Currency;
    if (openingType(record) === OPENING_TYPES.company && moved)
      await checkCompany(record);
    if (api) return saveOnServer(record);
    update((workspace) => ({
      [form]: replaceRecord(workspace[form] || [], modal.row, record),
    }));
  }
  return (
    <>
      <PageHeading title={title} />
      <div className="tabs-bar">
        <Tabs
          label="Opening balances"
          value={tab}
          onChange={setTab}
          tabs={tabs}
        />
        {can(form, "Create") && (
          <AddButton onClick={create}>{"Create " + current.noun}</AddButton>
        )}
      </div>
      {tabs.map(({ id, type, noun }) => (
        <TabPanel key={id} id={id} value={tab}>
          <OpeningBalanceList
            rows={rows.filter((row) => openingType(row) === type)}
            companies={type === OPENING_TYPES.company}
            noun={noun.toLowerCase() + " balances"}
            data={data}
            busy={loading}
            onEdit={can(form, "Edit") ? edit : null}
          />
        </TabPanel>
      ))}
      {modal?.row && (
        <OpeningBalanceForm
          row={modal.row}
          data={data}
          choices={choices}
          fixed={api}
          search={api ? searchOthers : undefined}
          save={save}
          close={close}
        />
      )}
    </>
  );
}
