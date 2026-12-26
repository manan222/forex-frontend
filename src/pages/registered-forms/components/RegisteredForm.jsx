import React, { useState } from "react";
import {
  applications,
  formApplication,
  kinds,
} from "../../../staticData/data.js";
import { othersOf } from "../../../commonFunctions/others.js";
import { sameText } from "../../../commonFunctions/text.js";
import { lov } from "../../../commonFunctions/lists.js";
import { fieldsOf } from "../../../components/Field.jsx";
import { RecordForm } from "../../../components/RecordForm.jsx";

// Without these forms nobody could give access back.
const accessForms = ["Registered forms", "Roles", "Users"];

function problemOf(record, row, list) {
  const taken = othersOf(list, row).some((other) =>
    sameText(other.Name, record.Name),
  );
  if (taken) return "Name must be unique";
  if (
    record.Type === "Form" &&
    record.Status === "Inactive" &&
    accessForms.includes(record.Name)
  )
    return (
      "Keep " + record.Name + " active so administrators can manage access."
    );
  return "";
}

// The name suggests an application, and a prompt the user has not changed.
const withName = (record, Name) => ({
  ...record,
  Name,
  Application: record.Application || formApplication[Name] || "Management",
  Prompt:
    !record.Prompt?.trim() || record.Prompt === record.Name
      ? Name
      : record.Prompt,
});

export function RegisteredForm({ row, data, save, close }) {
  const editing = !!row.Name;
  const [v, set] = useState(() =>
    editing ? row : { Type: "Form", Status: "Active", Linked: "No" },
  );
  function change(key, value) {
    if (key === "Name") set(withName(v, value));
    else if (key === "Type") set({ ...v, Type: value, Name: "" });
    else set({ ...v, [key]: value });
  }
  const field = fieldsOf(v, change);
  return (
    <RecordForm
      title={editing ? "Edit " + row.Name : "Register form or report"}
      check={() => problemOf(v, row, data["Registered forms"] || [])}
      save={() => save(v)}
      close={close}
    >
      {field("Type", "Form type", {
        ...lov(data, "Form type", row.Type),
        disabled: editing,
      })}
      {field("Name", "Form name", { disabled: editing })}
      {field("Prompt", "Prompt")}
      {field("Trans type", "Trans type", { options: kinds, optional: true })}
      {field("Application", "Application", { options: applications })}
      {field("Linked", "Linked", lov(data, "Yes no", row.Linked))}
      {field("Status", "Status", lov(data, "Status", row.Status))}
    </RecordForm>
  );
}
