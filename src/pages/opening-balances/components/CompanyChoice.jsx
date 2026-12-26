import React from "react";
import { Field } from "../../../components/Field.jsx";

const labelOf = (name, currency) => name + " - " + currency;

// Company dropdown with one option per company and currency. Two companies can
// share a name, so an option is known by its id where the server gives one.
// `choices`: [{ name, currency, customerId, accountId }].
export function CompanyChoice({ record, choices, onChange }) {
  const keyOf = ({ customerId, name, currency }) =>
    String(customerId || labelOf(name, currency));
  const current = record.Company
    ? {
        customerId: record.customerId,
        name: record.Company,
        currency: record.Currency,
      }
    : null;
  const options = new Map(choices.map((choice) => [keyOf(choice), choice]));
  // The saved company stays selectable, even when it is no longer listed.
  if (current && !options.has(keyOf(current)))
    options.set(keyOf(current), current);
  return (
    <Field
      label="Company"
      options={[...options.keys()]}
      formatOption={(key) => {
        const { name, currency } = options.get(key);
        return labelOf(name, currency);
      }}
      value={current ? keyOf(current) : ""}
      onChange={(key) => onChange(options.get(key))}
    />
  );
}
