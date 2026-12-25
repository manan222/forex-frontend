import { sameText } from "./text.js";

// Lists of values: the options shown in dropdowns. System values are read by
// posting rules, so they can be reordered but not renamed or switched off.
export const systemValues = {
  "Account type": ["Company", "Individual"],
  "Bank type": ["Bank", "Cash"],
  "Payment mode": ["Cash", "Cheque", "Credit"],
  Status: ["Active", "Inactive"],
};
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
  "Payment mode": "TT payments",
  Status: "Users, banks and form register",
  Country: "Company accounts, beneficiaries and TT payments",
  Currency: "All currency dropdowns",
  City: "Addresses",
  Gender: "Not used yet",
};

// Short codes for seeded values: ISO country codes, airport-style city codes.
export const seedCodes = {
  "Account type": { Company: "CO", Individual: "IN" },
  "Bank type": { Bank: "BANK", Cash: "CASH" },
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

export function markLookupRows(rows = []) {
  return rows.map((row) => {
    const list = Object.keys(systemValues).find((name) =>
      sameText(name, row.List),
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

export const activeValues = (data, list) =>
  valuesOf(data, list).filter((row) => row.Status !== "Inactive");

// The dropdown props of a list, for Field: `options` and `formatOption`.
// Server lists show and save the line code. The system lists are the exception:
// they show the code but save the name the posting rules read, e.g. "Credit".
// A record's current value stays selectable after it is switched off.
export function lov(data, list, current) {
  const server = Array.isArray(data.Lookups);
  const system = systemValues[list];
  const systemName = (row) =>
    system?.find(
      (name) => sameText(name, row.Value) || sameText(name, row.Code),
    );
  const labels = new Map();
  for (const row of activeValues(data, list)) {
    // Older records hold the description. Show its code, keep what is saved.
    const kept = !system && current && sameText(row.Value, current);
    const value = kept ? current : systemName(row) || row.Code;
    if (server) labels.set(value, row.Code);
    else labels.set(row.Value, row.Value);
  }
  // Until the list is created, built-in choices keep the form usable.
  if (!labels.size)
    for (const name of system || starterValues[list] || []) {
      const value = server && !system ? seedCodes[list][name] : name;
      labels.set(value, value);
    }
  if (current && !labels.has(current)) labels.set(current, current);
  return {
    options: [...labels.keys()],
    formatOption: (value) => labels.get(value),
  };
}

// Returns a message, or "" when the value can be saved.
export function valueProblem(data, list, value, original) {
  const name = value.Value?.trim();
  if (!list?.trim()) return "Enter a list name.";
  if (!name) return "Enter a description.";
  const code = value.Code?.trim();
  if (!code) return "Enter a code.";
  if (!/^[A-Za-z0-9_-]{1,10}$/.test(code))
    return "Use up to 10 letters, numbers, - or _ for the code.";
  if (
    valuesOf(data, list).some((x) => x !== original && sameText(x.Code, code))
  )
    return "Code " + code.toUpperCase() + " is already used in " + list + ".";
  if (
    valuesOf(data, list).some((x) => x !== original && sameText(x.Value, name))
  )
    return name + " is already in " + list + ".";
  if (original?.system && original.Value !== name)
    return "System values cannot be renamed.";
  if (original?.system && value.Status === "Inactive")
    return "System values cannot be switched off.";
  return "";
}
