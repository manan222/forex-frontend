import { field } from "./shared.js";

const chartNatureFromApi = {
  asset: "Assets",
  assets: "Assets",
  liability: "Liabilities",
  liabilities: "Liabilities",
  equity: "Equity",
  income: "Income",
  revenue: "Income",
  expense: "Expenses",
  expenses: "Expenses",
};

export const chartNatureToApi = {
  Assets: "Asset",
  Liabilities: "Liability",
  Equity: "Equity",
  Income: "Income",
  Expenses: "Expense",
};

export function mapChartAccount(raw = {}) {
  const Code = raw.accountCode || raw.Code || "";
  const parts = String(Code).split("-").filter(Boolean);
  const Level = Number(raw.level || raw.Level || parts.length || 1);
  const natureKey = String(raw.codeNature || raw.Nature || "")
    .trim()
    .toLowerCase();
  return {
    id: raw.accountId || raw.id || 0,
    Code,
    Name: raw.accountDesc || raw.Name || "",
    Nature: chartNatureFromApi[natureKey] || raw.Nature || "",
    Parent: raw.Parent || (Level <= 1 ? "Root" : parts.slice(0, -1).join("-")),
    Level,
    Status:
      raw.status === false || raw.Status === "Inactive" ? "Inactive" : "Active",
    ...segmentsOf(raw, 5),
    codeType: raw.codeType || (Level === 5 ? "Detail" : "Group"),
    isDefault: !!raw.isDefault,
  };
}

// An account from GenericList. Swagger does not describe the answer, so likely
// other names are read too.
export const mapChartChoice = (raw) =>
  mapChartAccount({
    ...raw,
    accountId: Number(field(raw, "accountId", "glAccountId", "id", "value")),
    accountCode: field(raw, "accountCode", "glCode", "code"),
    accountDesc: field(
      raw,
      "accountDesc",
      "accountName",
      "description",
      "name",
      "text",
    ),
  });

export function chartAccountPayload(account = {}) {
  const parts = String(account.Code || "")
    .split("-")
    .filter(Boolean);
  return {
    level: account.Level || parts.length || 1,
    accountDesc: account.Name,
    ...segmentsOf(account, 4),
    codeNature: chartNatureToApi[account.Nature] || account.Nature || "",
    status: account.Status !== "Inactive",
  };
}

// The segments of an account code: "1-01-002" gives segment1 "1" and so on.
export function segmentsOf(account, count) {
  const parts = String(account.Code || account.accountCode || "")
    .split("-")
    .filter(Boolean);
  return Object.fromEntries(
    Array.from({ length: count }, (_, i) => {
      const key = "segment" + (i + 1);
      return [key, account[key] || parts[i] || ""];
    }),
  );
}
