import React, { useState } from "react";
import { currencyCodes } from "../../../commonFunctions/currencies.js";
import { lov } from "../../../commonFunctions/lists.js";
import { fieldsOf } from "../../../components/Field.jsx";
import { Modal } from "../../../components/Modal.jsx";
import {
  accountType,
  companyProblem,
  initialCompany,
} from "../companyRules.js";
import { removePdf, storePdf } from "../supportingFile.js";
import { useAttempt } from "../../../components/useAttempt.js";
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
    [file, setFile] = useState(null);
  const { error, warn, busy, attempt } = useAttempt();
  function change(key, value) {
    set({ ...v, [key]: value });
    warn("");
  }
  const cancel = () => !busy && close();
  const field = fieldsOf(v, change);
  function submit(e) {
    e.preventDefault();
    const company = trimmed(v);
    const problem = companyProblem(company);
    if (problem) return warn(problem);
    attempt(async () => {
      const stored = file && (await storePdf(file));
      if (stored) company.attachment = stored;
      try {
        await save({ ...row, ...company });
      } catch (err) {
        if (stored) removePdf(stored.id); // Not saved, so nothing refers to it.
        throw err;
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
            ...lov(data, "Account type", accountType(row.Type)),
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
            ...lov(data, "Country", row.Country),
          })}
          {field("Email", "Email (optional)", {
            type: "email",
            optional: true,
          })}
          {field("Credit limit", "Credit limit · USD (optional)", {
            type: "amount",
            optional: true,
          })}
        </div>
        <CurrencyPicker
          accountName={v.Name}
          codes={currencyCodes(data)}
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
