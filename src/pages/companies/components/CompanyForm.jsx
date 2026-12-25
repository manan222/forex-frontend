import React, { useState } from "react";
import { lov } from "../../../commonFunctions/lists.js";
import { Field } from "../../../components/Field.jsx";
import { Modal } from "../../../components/Modal.jsx";
import { toastOnFail } from "../../../components/notify.js";
import { useBusy } from "../../../components/useBusy.js";
import { accountType, companyProblem, initialCompany } from "../companyRules.js";
import { removePdf, storePdf } from "../supportingFile.js";
import { CurrencyPicker } from "./CurrencyPicker.jsx";
import { SupportingFile } from "./SupportingFile.jsx";

const trimmed = (record) =>
  Object.fromEntries(
    Object.entries(record).map(([key, value]) => [
      key,
      typeof value === "string" ? value.trim() : value,
    ]),
  );

// One customer profile with an account per currency.
export function CompanyForm({ row = {}, data, save, close }) {
  const editing = !!(row.id || row.companyId || row.Name);
  const [v, set] = useState(() => initialCompany(row, data.Companies)),
    [file, setFile] = useState(null),
    [error, setError] = useState(""),
    warn = toastOnFail(setError),
    [busy, run] = useBusy();
  function change(key, value) {
    set({ ...v, [key]: value });
    warn("");
  }
  const cancel = () => !busy && close();
  const field = (key, label, props) => (
    <Field
      label={label}
      value={v[key]}
      onChange={(value) => change(key, value)}
      {...props}
    />
  );
  function submit(e) {
    e.preventDefault();
    const company = trimmed(v);
    const problem = companyProblem(company);
    if (problem) return warn(problem);
    run(async () => {
      let stored = null;
      try {
        if (file) {
          stored = await storePdf(file);
          company.attachment = stored;
        }
        await save({ ...row, ...company });
      } catch (err) {
        if (stored) removePdf(stored.id); // Not saved, so nothing refers to it.
        warn(
          err.message ||
            "Unable to save locally. Check browser storage and try again.",
        );
        return;
      }
      if (row.attachment?.id && row.attachment.id !== company.attachment?.id)
        removePdf(row.attachment.id);
    });
  }
  const saveLabel = editing
    ? "Edit account"
    : v.Currencies.length > 1
      ? "Create " + v.Currencies.length + " accounts"
      : "Create account";
  return (
    <Modal
      wide
      title={editing ? "Edit Company Account" : "Create company account"}
      close={cancel}
    >
      <form className="company-form" onSubmit={submit}>
        <div className="company-intro">
          <h3>Customer details</h3>
          <small>{v.Code}</small>
        </div>
        <div className="fields">
          {field("Type", "Account type", {
            options: lov(data, "Account type", accountType(row.Type)),
          })}
          {/* Ledger accounts are named after the company, so it is fixed. */}
          {field("Name", "Account name", {
            readOnly: editing,
            placeholder: "Company or individual name",
          })}
          {field("Customer", "Customer name", { placeholder: "Full name" })}
          {field("Mobile", "Mobile number", {
            type: "tel",
            placeholder: "+256 700 000 000",
          })}
          {field("Address", "Address", {
            placeholder: "Street, building and city",
          })}
          {field("Country", "Country", {
            options: lov(data, "Country", row.Country),
          })}
          {field("Email", "Email (optional)", { type: "email", optional: true })}
          {field("Credit limit", "Credit limit · USD (optional)", {
            type: "amount",
            optional: true,
          })}
        </div>
        <CurrencyPicker
          accountName={v.Name}
          selected={v.Currencies}
          saved={row.Currencies || []}
          onChange={(rows) => change("Currencies", rows)}
        />
        <SupportingFile
          attachment={v.attachment}
          onChoose={(chosen) => {
            setFile(chosen);
            warn("");
          }}
          onRemove={() => change("attachment", null)}
        />
        {error && <p role="alert">{error}</p>}
        <footer>
          <button
            type="button"
            className="outline"
            onClick={cancel}
            disabled={busy}
          >
            Cancel
          </button>
          <button className="primary" disabled={busy}>
            {busy ? "Saving…" : saveLabel}
          </button>
        </footer>
      </form>
    </Modal>
  );
}
