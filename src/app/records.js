import { sameText } from "../commonFunctions/text.js";

// Small list helpers shared by the page containers.

// Put a saved record into its list. `opened` is the row the form was opened
// with: matched by id, or by reference for demo records, which have no id.
// A record that was not listed yet goes first.
export function replaceRecord(list, opened, saved) {
  const same = (row) =>
    row === opened ||
    (!!opened?.id && row.id === opened.id) ||
    (!!saved.id && row.id === saved.id);
  return list.some(same)
    ? list.map((row) => (same(row) ? { ...row, ...saved } : row))
    : [saved, ...list];
}

// Put freshly loaded lookup lists over the ones already in the workspace.
export function mergeLookupHeaders(headers = [], loaded = []) {
  const next = [...headers];
  for (const lookup of loaded) {
    const index = next.findIndex((row) => sameText(row.code, lookup.code));
    // An answer without a header lacks these two. Keep the known ones.
    if (index >= 0)
      next[index] = {
        ...lookup,
        id: lookup.id || next[index].id,
        application: lookup.application || next[index].application,
      };
    else next.push(lookup);
  }
  return next;
}

// Update chart accounts by id or code and add the ones not listed yet.
export function mergeAccounts(accounts = [], loaded = []) {
  const next = [...accounts];
  for (const row of loaded) {
    const index = next.findIndex(
      (item) => (row.id && item.id === row.id) || item.Code === row.Code,
    );
    if (index >= 0) next[index] = { ...next[index], ...row };
    else next.push(row);
  }
  return next;
}

// The accounts with those of `loaded` that are not listed yet.
export const addAccounts = (accounts = [], loaded) => [
  ...accounts,
  ...loaded.filter(
    (row) =>
      !accounts.some(
        (item) => (row.id && item.id === row.id) || item.Code === row.Code,
      ),
  ),
];

// Every company's beneficiaries as one list, each linked to its company.
export const beneficiariesOf = (companies) =>
  companies.flatMap((company) =>
    (company.Beneficiaries || []).map((row) => ({
      ...row,
      Company: row.Company || company.Name,
      companyId: company.id,
    })),
  );
