import React, { useState } from "react";
import { applications, formApplication, kinds } from "../../../staticData/data.js";
import { lov } from "../../../commonFunctions/lists.js";
import { Field } from "../../../components/Field.jsx";
import { RecordForm } from "../../../components/RecordForm.jsx";

// Without these forms nobody could give access back.
const accessForms = ["Registered forms", "Roles", "Users"];

function problemOf(record, row, list) {
  const name = String(record.Name || "").trim().toLowerCase();
  const taken = list.some(
    (other) =>
      other !== row &&
      !(row.id && other.id === row.id) &&
      String(other.Name || "").trim().toLowerCase() === name,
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
  const field = (key, label, props) => (
    <Field
      label={label}
      value={v[key]}
      onChange={(value) => change(key, value)}
      {...props}
    />
  );
  return (
    <RecordForm
      title="Registered forms"
      check={() => problemOf(v, row, data["Registered forms"] || [])}
      save={() => save(v)}
      close={close}
    >
      {field("Type", "Form type", {
        options: ["Form", "Report"],
        disabled: editing,
      })}
      {field("Name", "Form name", { disabled: editing })}
      {field("Prompt", "Prompt")}
      {field("Trans type", "Trans type", { options: kinds, optional: true })}
      {field("Application", "Application", { options: applications })}
      {field("Linked", "Linked", { options: ["No", "Yes"] })}
      {field("Status", "Status", { options: lov(data, "Status", row.Status) })}
    </RecordForm>
  );
}
