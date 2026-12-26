import { seedLists, systemValues } from "../commonFunctions/lists.js";

export const rates = {
  USD: 3675.5,
  EUR: 4321.8,
  GBP: 4928.25,
  AED: 1000.72,
  PKR: 13.1,
  JPY: 23.6,
  CHF: 4612.35,
  CAD: 2675.4,
  AUD: 2420.8,
  NZD: 2140.25,
  CNY: 522.4,
  HKD: 472.05,
  SGD: 2825.2,
  INR: 42.1,
  KRW: 2.62,
  THB: 113.8,
  MYR: 873.2,
  IDR: 0.22,
  PHP: 64.1,
  TWD: 115.35,
  SEK: 395.2,
  NOK: 368.65,
  DKK: 579.3,
  PLN: 1010.25,
  CZK: 178.12,
  HUF: 10.95,
  TRY: 86.52,
  ILS: 1092.4,
  SAR: 980.1,
  QAR: 1009.75,
  KWD: 11980.3,
  BHD: 9752.1,
  OMR: 9551.45,
  ZAR: 212.3,
  KES: 28.45,
  TZS: 1.44,
  RWF: 2.55,
  NGN: 2.38,
  GHS: 322.4,
  EGP: 75.2,
  MAD: 399.2,
  MXN: 199.5,
  BRL: 681.25,
  CLP: 3.9,
  COP: 0.92,
  UGX: 1,
};
export const codes = Object.keys(rates);
export const kinds = [
  "Forex buy",
  "Forex sell",
  "TT payment",
  "Transfer",
  "Expense",
  "Loan receipt",
  "Bank transfer",
];
export const dateKey = (d = new Date()) =>
  [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, "0"),
    String(d.getDate()).padStart(2, "0"),
  ].join("-");
export const ago = (n) => {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return dateKey(d);
};
export const fmt = (v, d = 2) =>
  Number(v).toLocaleString("en-US", {
    minimumFractionDigits: d,
    maximumFractionDigits: d,
  });
export const day = (s) =>
  new Date(s + "T12:00").toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
export const initial = Array.from({ length: 736 }, (_, i) => {
  const type = kinds[[0, 2, 3, 1, 4, 6, 5, 2, 2][i % 9]],
    currency = ["USD", "EUR", "GBP", "USD", "UGX", "UGX", "USD", "AED", "USD"][
      i % 9
    ];
  const amount =
    [12500, 8250, 4800, 6000, 850000, 26000000, 13800, 9100, 15000][i] ||
    (currency === "UGX" ? 1000000 : 5000) +
      Math.round((Math.sin(i * 11) * 0.32 + 0.55) * 9000);
  return {
    id: "DF-" + (10482 - i),
    type,
    date: ago(i < 9 ? Math.floor(i / 3) : i - 6),
    currency,
    amount,
    rate: rates[currency],
    usdRate:
      type === "Expense" || type === "Loan receipt"
        ? rates.USD / rates[currency]
        : rates.USD,
    target: "UGX",
    fee: 0,
    status: [1, 8, 7].includes(i) ? "Pending" : i === 4 ? "Draft" : "Posted",
    company: ["Apex Trading", "Atlas Motors", "Nile Exports"][i % 3],
    bank: "Stanbic",
    beneficiary: ["Global Auto", "Japan Motors", "Prime Imports"][i % 3],
    note: "Sample transaction",
  };
});
export const masters = {
  Banks: {
    "Bank code": "text",
    Name: "text",
    "Short name": "text",
    Currency: codes,
    "Account title": "text",
    "Account number": "text",
    "GL code": "text",
    "Bank type": "lov:Bank type",
    Use: ["TT", "Desk", "Transfer"],
    "Opening date": "date",
    "Opening balance": "amount",
    usdRate: "number",
    "Settlement account": ["Yes", "No"],
    "Display on reports": ["Yes", "No"],
    Status: "lov:Status",
  },
  Companies: {
    Name: "text",
    Code: "text",
    Type: systemValues["Account type"],
    Address: "text",
    Director: "text",
    Country: "optional",
    Email: "email",
    Mobile: "tel",
    "Credit limit": "amount",
    "Opening date": "date",
    Currencies: "currencies",
  },
  Beneficiaries: {
    Name: "text",
    Company: "companies",
    Country: "text",
    City: "text",
    Address: "text",
    Currency: codes,
    "Account number": "text",
    IBAN: "optional",
    SWIFT: "text",
    Bank: "text",
    Branch: "text",
    "Bank address": "text",
  },
  "Chart of accounts": {
    Code: "text",
    Name: "text",
    Nature: ["Assets", "Liabilities", "Equity", "Income", "Expenses"],
    Parent: "parents",
  },
  "Opening balances": {
    Account: "accounts",
    Currency: codes,
    usdRate: "number",
    Debit: "amount",
    Credit: "amount",
  },
  Users: {
    Username: "text",
    "First name": "text",
    "Last name": "text",
    Email: "email",
    Mobile: "tel",
    From: "date",
    Until: "date",
    Status: "lov:Status",
  },
  Roles: {
    Name: "text",
    Application: "applications",
    Description: "optional",
    From: "date",
    Until: "date",
  },
  "Registered forms": {
    Type: ["Form", "Report"],
    Name: "text",
    Prompt: "text",
    "Trans type": "transtypes",
    Application: "applications",
    Linked: ["No", "Yes"],
    Status: "lov:Status",
  },
};
// Rights a role can grant on each form.
export const rights = [
  "View",
  "Create",
  "Edit",
  "Print",
  "Export",
  "Post",
  "Cancel",
  "Approve",
];
export const applications = ["Workspace", "Management", "Administration"];
// Fixed module order: app/views.js names each screen by its position here.
export const modules = [
  "Dashboard",
  "Transactions",
  "Forex desk",
  "Payments",
  "Transfers",
  "Expenses",
  "Approvals",
  "Banks",
  "Companies",
  "Beneficiaries",
  "Chart of accounts",
  "Opening balances",
  "Users",
  "Roles",
  "Calendar",
  "Reports",
  "Registered forms",
  "Lists of values",
  "Loan receipts",
];
// Screens that list and create transactions.
export const transactionViews = [0, 1, 2, 3, 4, 5, 6, 18];
// Application each screen is registered under by default.
export const formApplication = Object.fromEntries(
  modules.map((m, i) => [
    m,
    transactionViews.includes(i)
      ? "Workspace"
      : [12, 13, 14, 16].includes(i)
        ? "Administration"
        : "Management",
  ]),
);
export const reportNames = [
  "General ledger",
  "Trial balance",
  "Receivables",
  "Payables",
  "Journal",
  "Bank & dealer ledgers",
  "TT ledger · USD",
];
// Transaction type each form posts, shown on the form register.
export const formTransType = {
  Payments: "TT payment",
  Transfers: "Transfer",
  Expenses: "Expense",
  "Loan receipts": "Loan receipt",
  Banks: "Bank transfer",
};
export const registerEntry = (Type, Name) => ({
  Type,
  Name,
  Prompt: Name,
  "Trans type": Type === "Form" ? formTransType[Name] || "" : "",
  Application: Type === "Form" ? formApplication[Name] : "Management",
  Linked: "No",
  Status: "Active",
});
export const CASH_ACCOUNT = "3-10-01-01-0001";
export const natureCodes = {
  Equity: "1",
  Liabilities: "2",
  Assets: "3",
  Income: "4",
  Expenses: "5",
};
const chartSeed = [
  ["1", "Equity"],
  ["1-10", "Share capital & reserves"],
  ["1-10-01", "Share capital"],
  ["1-10-01-01", "Owners share capital"],
  ["1-10-01-01-0001", "Paid up share capital"],
  ["1-10-02", "Revenue reserves"],
  ["1-10-02-01", "Retained earnings"],
  ["1-10-02-01-0001", "Retained earnings"],
  ["2", "Liabilities"],
  ["2-10", "Current liabilities"],
  ["2-10-01", "Payables"],
  ["2-10-01-01", "Trade payables"],
  ["2-10-01-01-0001", "Sundry creditors"],
  ["3", "Assets"],
  ["3-10", "Current assets"],
  ["3-10-01", "Cash and banks"],
  ["3-10-01-01", "Cash"],
  [CASH_ACCOUNT, "Cash on hand"],
  ["4", "Revenue"],
  ["4-10", "Operating income"],
  ["4-10-01", "Exchange income"],
  ["4-10-01-01", "Commission"],
  ["4-10-01-01-0001", "Commission income"],
  ["5", "Expenses"],
  ["5-10", "Operating expenses"],
  ["5-10-01", "Administrative expenses"],
  ["5-10-01-01", "Office expenses"],
  ["5-10-01-01-0001", "Office rent"],
  ["5-10-01-01-0002", "Utilities"],
].map(([Code, Name]) => {
  const parts = Code.split("-");
  return {
    Code,
    Name,
    Nature: Object.keys(natureCodes).find((n) => natureCodes[n] === parts[0]),
    Parent: parts.length > 1 ? parts.slice(0, -1).join("-") : "Root",
    Level: parts.length,
    Status: "Active",
  };
});
const role = (Name, Application, Description, forms, given, reports = []) => ({
  Name,
  Application,
  Description,
  From: "",
  Until: "",
  Forms: forms.map((Form) => ({ Form, Rights: given, Status: "Active" })),
  Reports: reports.map((Report) => ({ Report, Display: "", Status: "Active" })),
});
const appForms = (app) => modules.filter((m) => formApplication[m] === app);
export const seed = {
  baseCurrency: "USD",
  Banks: ["Stanbic", "Absa", "Centenary"].map((Name, i) => ({
    Name,
    "Bank code": "B0" + i,
    "Account number": "102040" + i,
    Currency: codes[i],
    "Opening balance": 125000 + i * 3500,
    Status: "Active",
    "GL code": "1100" + i,
    "Short name": Name,
    "Account title": Name,
    "Bank type": "Bank",
    Use: "Desk",
    "Settlement account": "Yes",
    "Opening date": ago(90),
    usdRate: rates.USD / rates[codes[i]],
    "Display on reports": "Yes",
  })),
  Companies: ["Apex Trading", "Atlas Motors", "Nile Exports"].map(
    (Name, i) => ({
      Name,
      Code: "C00" + i,
      Type: "Business",
      Address: "Kampala",
      Country: "Uganda",
      Director: "A. Ali",
      Email: "office" + i + "@example.org",
      Mobile: "070000000" + i,
      "Credit limit": +(25000 / rates.USD).toFixed(2),
      limitCurrency: "USD",
      "Opening date": ago(90),
      Currencies: codes.map((c) => ({
        currency: c,
        balance: 0,
        usdRate: rates.USD / rates[c],
      })),
    }),
  ),
  Beneficiaries: ["Japan Motors", "Global Auto", "Prime Imports"].map(
    (Name, i) => ({
      Name,
      Company: ["Atlas Motors", "Apex Trading", "Nile Exports"][i],
      Country: "Japan",
      City: "Tokyo",
      Currency: "USD",
      "Account number": "1234000" + i,
      Bank: "Demo Bank",
      Branch: "Central",
      "Bank address": "Tokyo",
      Address: "Tokyo",
      SWIFT: "DEMOJPJT",
    }),
  ),
  "Chart of accounts": chartSeed,
  "Opening balances": [
    {
      Account: CASH_ACCOUNT,
      Currency: "UGX",
      usdRate: rates.USD,
      Debit: 25000000,
      Credit: 0,
    },
  ],
  Users: [
    {
      Username: "mustafa",
      "First name": "Mustafa",
      "Last name": "Ali",
      Email: "mustafa@example.org",
      Mobile: "0700000000",
      From: ago(90),
      Until: ago(-365),
      Status: "Active",
      Dashboard: true,
      RestrictLogin: false,
      Roles: applications.map((a) => ({
        Role: a + " Sysadmin",
        Status: "Active",
        Assigned: ago(90),
      })),
      // Demo test account only: salted SHA-256 of the documented demo password.
      passwordSalt: "delta-demo-salt",
      passwordHash:
        "756bffc9b0b50f1e98892eb4d205e33f4694722c53710341219b968dfd9d0fa4",
    },
  ],
  Roles: [
    ...applications.map((a) => ({
      ...role(
        a + " Sysadmin",
        a,
        "Full access to " + a.toLowerCase() + " screens",
        appForms(a),
        rights,
        a === "Management" ? reportNames : [],
      ),
      locked: true,
    })),
    role(
      "Management",
      "Management",
      "Read-only access to masters and reports",
      appForms("Management"),
      ["View", "Print", "Export"],
      reportNames,
    ),
    role(
      "Approver",
      "Workspace",
      "Reviews and approves TT payments",
      ["Dashboard", "Transactions", "Payments", "Approvals"],
      ["View", "Print", "Export", "Approve"],
    ),
    role(
      "Delta Forex",
      "Workspace",
      "Dealer desk",
      ["Dashboard", "Transactions", "Forex desk"],
      ["View", "Create", "Edit", "Post"],
    ),
    role(
      "Payment & Receipt",
      "Workspace",
      "Payments, transfers and expenses",
      [
        "Dashboard",
        "Transactions",
        "Payments",
        "Transfers",
        "Expenses",
        "Loan receipts",
      ],
      ["View", "Create", "Edit", "Post"],
    ),
    role(
      "Beneficiary desk",
      "Management",
      "Maintains beneficiaries",
      ["Beneficiaries"],
      ["View", "Create", "Edit"],
    ),
  ],
  "Registered forms": [
    ...modules.map((Name) => registerEntry("Form", Name)),
    ...reportNames.map((Name) => registerEntry("Report", Name)),
  ],
  "Lists of values": seedLists(),
  chartVersion: 2,
  accessVersion: 6,
  Calendar: {},
  Calendars: [],
  rows: initial,
};
seed.Banks.push(
  ...["Stanbic USD", "Absa USD"].map((Name, i) => ({
    ...seed.Banks[0],
    Name,
    "Bank code": "TT0" + i,
    "Short name": Name,
    "GL code": "1200" + i,
    "Account number": "USD00" + i,
    "Account title": ["Delta Forex Bureau Limited", "Delta Trading Limited"][i],
    "Opening balance": 0,
    Use: "TT",
    "Settlement account": "No",
  })),
);
const series = [
  16, 19, 17, 23, 22, 31, 28, 26, 30, 32, 39, 36, 35, 29, 31, 38, 41, 39, 46,
  51, 47, 44, 48, 46, 55, 59, 54,
];
initial.slice(9, 36).forEach((r, i) => {
  r.amount = Math.round((series[26 - i] * 1e6) / r.rate);
});
export const accountLabel = (name, currency) => "(" + currency + ") " + name;

// Upgrade only pre-USD demo records. Do not infer a rate on new postings.
export function upgradeDemo(data) {
  if (data.baseCurrency === "USD") return data;
  const historic = (code, old) =>
    code === "USD" ? 1 : 3675.5 / (+old || rates[code]);
  for (const b of [...data.Banks, ...data["Opening balances"]])
    b.usdRate ??= historic(b.Currency, b["Exchange rate"]);
  for (const c of data.Companies) {
    for (const x of c.Currencies || [])
      x.usdRate ??= historic(x.currency, x.rate);
    if (
      c.limitCurrency !== "USD" &&
      c["Credit limit"] != null &&
      c["Credit limit"] !== ""
    )
      c["Credit limit"] = +(c["Credit limit"] / 3675.5).toFixed(2);
    c.limitCurrency = "USD";
  }
  for (const v of data.vouchers || [])
    v.usdRate ??= historic(v.currency, v.rate);
  for (const r of data.rows) {
    if (
      r.debit ||
      r.debits ||
      r.ttVersion === 2 ||
      !["Posted", "Approved"].includes(r.status)
    )
      continue;
    r.usdRate ??= historic(
      ["Expense", "Loan receipt"].includes(r.type)
        ? r.currency
        : r.target || "UGX",
    );
  }
  data.baseCurrency = "USD";
  return data;
}
