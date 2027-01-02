import { sameText } from "./text.js";

// Lists of values: the options shown in dropdowns. System values are read by
// posting rules, so they can be reordered but not renamed or switched off.
export const systemValues = {
  "Account type": ["Company", "Individual"],
  "Bank type": ["Bank", "Cash"],
  "Bank use": ["TT", "Desk", "Transfer"],
  "Form type": ["Form", "Report"],
  "Yes no": ["Yes", "No"],
  "Payment mode": ["Cash", "Cheque", "Credit"],
  Status: ["Active", "Inactive"],
};
// Bank use splits the bank listing in two: a Desk bank is a branch and every
// other use is a bank, so the Bank and Branch tabs together hold every bank.
// The tabs, the server's BankMaster/GetAll filter and inter-branch transfers
// all read the split from here. The server numbers these BKR- and BNK-.
export const branchUse = "Desk";
export const isBranchBank = (bank) =>
  sameText(bank?.Use || bank?.bankUse || "", branchUse);
export const bankGroups = ["Bank", "Branch"];
export const bankGroupOf = (bank) => (isBranchBank(bank) ? "Branch" : "Bank");
// The use a new account is given by the button that added it, so the record
// lands on that tab. A group name is not a use, so it is never stored as one.
// The form shows this read-only: Add bank account is TT, Add branch account is
// Desk. Earlier banks saved as Transfer stay on the Bank tab.
export const bankUseFor = (group) => (group === "Branch" ? branchUse : "TT");

// Starter values that users may change freely.
export const starterValues = {
  Country: [
    "Uganda",
    "Pakistan",
    "United Kingdom",
    "Kenya",
    "Japan",
    "China",
    "India",
    "America",
  ],
  City: ["Lahore", "Islamabad", "Karachi"],
  Gender: ["Male", "Female"],
};
// Where each built-in list is used, shown on the Lists of values screen.
export const listUses = {
  "Account type": "Company accounts",
  "Bank type": "Banks",
  "Bank use": "Banks",
  "Form type": "Registered forms",
  "Yes no": "Banks and registered forms",
  "Payment mode": "TT payments",
  Status: "Users, banks and form register",
  Country: "Company accounts, beneficiaries and TT payments",
  Currency: "All currency dropdowns",
  City: "Addresses",
  Gender: "Not used yet",
  Application: "Roles and registered forms",
  "Trans type": "Registered forms",
  "Period status": "Calendar periods",
};

// Short codes for seeded values: ISO country codes, airport-style city codes.
export const seedCodes = {
  "Account type": { Company: "CO", Individual: "IN" },
  "Bank type": { Bank: "BANK", Cash: "CASH" },
  "Bank use": { TT: "TT", Desk: "DESK", Transfer: "TRANSFER" },
  "Form type": { Form: "F", Report: "R" },
  "Yes no": { Yes: "Y", No: "N" },
  "Payment mode": { Cash: "CASH", Cheque: "CHQ", Credit: "CR" },
  Status: { Active: "A", Inactive: "I" },
  Country: {
    Uganda: "UG",
    Pakistan: "PK",
    "United Kingdom": "GB",
    Kenya: "KE",
    Japan: "JP",
    China: "CN",
    India: "IN",
    America: "USA",
  },
  City: { Lahore: "LHE", Islamabad: "ISB", Karachi: "KHI" },
  Gender: { Male: "MALE", Female: "FEMALE" },
};

// Other names people give the lists the dropdowns read.
const listAliases = {
  bankuser: "bankuse",
  companytype: "accounttype",
  countries: "country",
  currencies: "currency",
  applications: "application",
  transtypes: "transtype",
  transactiontype: "transtype",
  periodstatuses: "periodstatus",
};
const listKey = (name) => {
  const key = String(name ?? "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
  return listAliases[key] || key;
};
// "Bank type", "BankType" and "BANK_TYPE" are the same list to a dropdown.
export const sameList = (a, b) => listKey(a) === listKey(b);

export function markLookupRows(rows = []) {
  return rows.map((row) => {
    const list = Object.keys(systemValues).find((name) =>
      sameList(name, row.List),
    );
    return list && systemValues[list].includes(row.Value)
      ? { ...row, system: true }
      : row;
  });
}

// Code for a value without one: the seeded code, else its first letters,
// numbered if that code is already taken in the list.
export function suggestCode(data, list, value) {
  const taken = new Set(valuesOf(data, list).map((x) => x.Code));
  const base =
    seedCodes[list]?.[value] ||
    value
      .replace(/[^A-Za-z0-9]/g, "")
      .slice(0, 4)
      .toUpperCase() ||
    "V";
  let code = base;
  for (let n = 2; taken.has(code); n++) code = base + n;
  return code;
}

const rows = (lists, system) =>
  Object.entries(lists).flatMap(([List, values]) =>
    values.map((Value, i) => ({
      List,
      Code: seedCodes[List][Value],
      Value,
      Order: i + 1,
      Status: "Active",
      ...(system ? { system: true } : {}),
    })),
  );
export const seedLists = () => [
  ...rows(systemValues, true),
  ...rows(starterValues, false),
];
// Add seeded lists that a saved workspace does not have yet.
export function upgradeLists(data) {
  const all = (data["Lists of values"] ||= []);
  // Starter lists are added only when absent, so user edits are kept.
  const present = new Set(all.map((x) => x.List));
  for (const row of seedLists())
    if (
      (row.system || !present.has(row.List)) &&
      !all.some((x) => x.List === row.List && x.Value === row.Value)
    )
      all.push(row);
  // Codes arrived after the first lists; give older values one.
  for (const x of all) if (!x.Code) x.Code = suggestCode(data, x.List, x.Value);
  return data;
}

const preferredLists = [
  ...Object.keys(systemValues),
  ...Object.keys(starterValues),
];

export const listNames = (data) => {
  const names = [
    ...new Set(
      Array.isArray(data.Lookups)
        ? [
            ...(data.Lookups || [])
              .map((x) => x.code || x.List)
              .filter(Boolean),
            ...(data["Lists of values"] || []).map((x) => x.List),
          ]
        : [
            ...preferredLists,
            ...(data["Lists of values"] || []).map((x) => x.List),
          ],
    ),
  ];
  return names.sort((a, b) => {
    const rank = (name) => {
      const index = preferredLists.findIndex((item) => sameText(item, name));
      return index === -1 ? preferredLists.length : index;
    };
    return rank(a) - rank(b) || String(a).localeCompare(String(b));
  });
};

export const valuesOf = (data, list) =>
  (data["Lists of values"] || [])
    .filter((x) => sameText(x.List, list))
    .sort((a, b) => a.Order - b.Order);

// Values for a dropdown: of the list with this name, else of one named alike.
export function activeValues(data, list) {
  const exact = valuesOf(data, list);
  const rows = exact.length
    ? exact
    : (data["Lists of values"] || [])
        .filter((row) => sameList(row.List, list))
        .sort((a, b) => a.Order - b.Order);
  return rows.filter((row) => row.Status !== "Inactive");
}

const countryRow = (data, text) =>
  (data["Lists of values"] || []).find(
    (row) =>
      sameList(row.List, "Country") &&
      (sameText(row.Code, text) || sameText(row.Value, text)),
  );

// The dropdown props of a list, for Field: `options` and `formatOption`.
// Server lists show and save the line code. The system lists are the exception:
// they show the code but save the name the posting rules read, e.g. "Credit".
// Country shows the description and still saves the code.
// A record's current value stays selectable after it is switched off.
export function lov(data, list, current) {
  const server = Array.isArray(data.Lookups);
  const system = systemValues[list];
  const country = sameList(list, "Country");
  const systemName = (row) =>
    system?.find(
      (name) => sameText(name, row.Value) || sameText(name, row.Code),
    );
  const labels = new Map();
  for (const row of activeValues(data, list)) {
    // Older records hold the description. Keep what is saved.
    const kept = !system && current && sameText(row.Value, current);
    const value = kept ? current : systemName(row) || row.Code;
    if (server) labels.set(value, country ? row.Value || row.Code : row.Code);
    else labels.set(row.Value, row.Value);
  }
  // Demo sessions have no Lookup API, so built-in choices stand in there.
  if (!server && !labels.size)
    for (const name of system || starterValues[list] || [])
      labels.set(name, name);
  if (current && !labels.has(current))
    labels.set(
      current,
      country ? countryRow(data, current)?.Value || current : current,
    );
  return {
    options: [...labels.keys()],
    formatOption: (value) => labels.get(value),
  };
}

// Dropdown values that records store by name, such as Workspace or Open.
// The list of values is used when it has rows. Otherwise `fallback` is shown.
export function listNamesOf(data, list, current, fallback = []) {
  const names = activeValues(data, list)
    .map((row) => {
      if (fallback.includes(row.Code)) return row.Code;
      if (fallback.includes(row.Value)) return row.Value;
      return row.Value || row.Code;
    })
    .filter(Boolean);
  const options = names.length ? names : [...fallback];
  if (current && !options.includes(current)) options.push(current);
  return options;
}

// Returns a message, or "" when the value can be saved. Codes are unique in
// most lists. CountryCurrency may repeat a code or a description, such as USD
// for two countries or one country with several currencies.
export function valueProblem(data, list, value, original) {
  const name = value.Value?.trim();
  if (!list?.trim()) return "Enter a list name.";
  if (!name) return "Enter a description.";
  const code = value.Code?.trim();
  if (!code) return "Enter a code.";
  if (!/^[A-Za-z0-9_-]{1,10}$/.test(code))
    return "Use up to 10 letters, numbers, - or _ for the code.";
  if (
    !sameList(list, "CountryCurrency") &&
    valuesOf(data, list).some(
      (row) => row !== original && sameText(row.Code, code),
    )
  )
    return "Code " + code.toUpperCase() + " is already used in " + list + ".";
  if (original?.system && original.Value !== name)
    return "System values cannot be renamed.";
  if (original?.system && value.Status === "Inactive")
    return "System values cannot be switched off.";
  return "";
}
