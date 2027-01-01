import React, { Fragment, useState } from "react";
import {
  applications,
  formApplication,
  kinds,
} from "../../../staticData/data.js";
import { othersOf } from "../../../commonFunctions/others.js";
import { sameText } from "../../../commonFunctions/text.js";
import { listNamesOf, lov } from "../../../commonFunctions/lists.js";
import { fieldsOf } from "../../../components/Field.jsx";
import { RecordForm } from "../../../components/RecordForm.jsx";
import { fieldsFor } from "../registerFilters.js";

// Without these forms nobody could give access back.
const accessForms = ["Registered forms", "Roles", "Users"];

function problemOf(record, row, list) {
  const taken = othersOf(list, row).some((other) =>
    sameText(other.Name, record.Name),
  );
  if (taken) return record.Type + " name must be unique.";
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

// A new record gets its type from the open tab, so `row` always has one.
export function RegisteredForm({ row, data, save, close }) {
  const editing = !!row.Name;
  const [v, set] = useState(() =>
    editing ? row : { ...row, Status: "Active", Linked: "No" },
  );
  function change(key, value) {
    if (key === "Name") set(withName(v, value));
    else set({ ...v, [key]: value });
  }
  const field = fieldsOf(v, change);
  const options = {
    Name: { disabled: editing }, // Roles refer to it by this name.
    "Trans type": {
      options: listNamesOf(data, "Trans type", row["Trans type"], kinds),
      optional: true,
    },
    Application: {
      options: listNamesOf(data, "Application", row.Application, applications),
    },
    Linked: lov(data, "Yes no", row.Linked),
    Status: lov(data, "Status", row.Status),
  };
  const noun = row.Type.toLowerCase();
  return (
    <RecordForm
      submitLabel={editing ? "Save changes" : "Register " + noun}
      title={editing ? "Edit " + noun + " · " + row.Name : "Register " + noun}
      check={() => problemOf(v, row, data["Registered forms"] || [])}
      save={() => save(v)}
      close={close}
    >
      {fieldsFor(row.Type).map(([key, label]) => (
        <Fragment key={key}>{field(key, label, options[key])}</Fragment>
      ))}
    </RecordForm>
  );
}
