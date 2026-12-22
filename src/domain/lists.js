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
// Where each list is used, shown on the Lists of values screen.
export const listUses = {
  "Account type": "Company accounts",
  "Bank type": "Banks",
  "Payment mode": "TT payments",
  Status: "Users, banks and form register",
  Country: "Company accounts",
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

export const lookupSeeds = [
  ...Object.entries(systemValues).map(([code, values]) => ({
    code,
    aliases: [code],
    application: "Management",
    values,
  })),
  ...Object.entries(starterValues).map(([code, values]) => ({
    code,
    aliases: code === "Gender" ? ["Gender", "gender"] : [code],
    application: "Management",
    values,
  })),
];

export const listUse = (name) =>
  listUses[name] ||
  listUses[
    Object.keys(listUses).find(
      (key) => key.toLowerCase() === String(name || "").toLowerCase(),
    )
  ] ||
  "Not used yet";

export function markLookupRows(rows = []) {
  return rows.map((row) => {
    const list = Object.keys(systemValues).find(
      (name) => name.toLowerCase() === String(row.List || "").toLowerCase(),
    );
    return list && systemValues[list].includes(row.Value)
      ? { ...row, system: true }
      : row;
  });
}

export const lookupRows = (code, values) =>
  values.map((Value, i) => ({
    List: code,
    Code: seedCodes[code]?.[Value] || suggestCode({ "Lists of values": [] }, code, Value),
    Value,
    Order: i + 1,
    Status: "Active",
  }));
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

const sameList = (a, b) =>
  String(a || "").toLowerCase() === String(b || "").toLowerCase();

const preferredLists = [
  ...Object.keys(systemValues),
  ...Object.keys(starterValues),
];

export const listNames = (data) => {
  const names = [
    ...new Set(
      Array.isArray(data.Lookups)
        ? [
            ...(data.Lookups || []).map((x) => x.code || x.List).filter(Boolean),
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
      const index = preferredLists.findIndex(
        (item) => item.toLowerCase() === String(name || "").toLowerCase(),
      );
      return index === -1 ? preferredLists.length : index;
    };
    return rank(a) - rank(b) || String(a).localeCompare(String(b));
  });
};

export const valuesOf = (data, list) =>
  (data["Lists of values"] || [])
    .filter((x) => sameList(x.List, list))
    .sort((a, b) => a.Order - b.Order);

// Active options for a dropdown. A record's current value stays selectable
// even after it is switched off, so old records still open correctly.
export function lov(data, list, current) {
  let values = valuesOf(data, list)
    .filter((x) => x.Status !== "Inactive")
    .map((x) => x.Value);
  if (!values.length && !Array.isArray(data.Lookups))
    values = [...(systemValues[list] || starterValues[list] || [])];
  if (current && !values.includes(current)) values.push(current);
  return values;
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
    valuesOf(data, list).some(
      (x) => x !== original && x.Code?.toLowerCase() === code.toLowerCase(),
    )
  )
    return "Code " + code.toUpperCase() + " is already used in " + list + ".";
  if (
    valuesOf(data, list).some(
      (x) => x !== original && x.Value.toLowerCase() === name.toLowerCase(),
    )
  )
    return name + " is already in " + list + ".";
  if (original?.system && original.Value !== name)
    return "System values cannot be renamed.";
  if (original?.system && value.Status === "Inactive")
    return "System values cannot be switched off.";
  return "";
}
