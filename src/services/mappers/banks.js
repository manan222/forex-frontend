import { active, asDate } from "./shared.js";

// The API has no bank code. Until it returns one, the record id makes it.
const bankCode = (raw, id) =>
  raw.bankCode || (id ? "BNK-" + String(id).padStart(3, "0") : "");

export function mapBank(raw = {}) {
  return {
    id: raw.id || raw.bankId || 0,
    Name: raw.bankName || "",
    "Short name": raw.bankShortName || raw.bankName || "",
    Currency: raw.currency || "USD",
    "Account title": raw.accountTitle || raw.bankName || "",
    "Account number": raw.accountNumber || "",
    "Bank type": raw.bankType || "Bank",
    Use: raw.bankUse || "Transfer",
    Status: active(raw.status),
    "Display on reports": ["No", false].includes(raw.displayReport)
      ? "No"
      : "Yes",
    "Operating unit": raw.operatingUnit || "Head office",
    "Bank code": bankCode(raw, raw.id || raw.bankId),
    "GL code": raw.accountId ? String(raw.accountId) : "0000",
    accountId: raw.accountId || 0,
    userId: raw.userId || 0,
    ...(raw.openingDate ? { "Opening date": asDate(raw.openingDate) } : {}),
    ...(raw.openingBalance !== undefined
      ? { "Opening balance": raw.openingBalance }
      : {}),
    ...(raw.usdRate || raw.currency === "USD"
      ? { usdRate: raw.usdRate || 1 }
      : {}),
  };
}

export function bankPayload(bank, userId) {
  return {
    bankName: bank.Name,
    bankShortName: bank["Short name"] || bank.Name,
    currency: bank.Currency,
    accountTitle: bank["Account title"],
    accountNumber: bank["Account number"],
    bankType: bank["Bank type"] || "Bank",
    bankUse: bank.Use || "Transfer",
    status: bank.Status !== "Inactive",
    accountId: Number(bank.accountId || bank["GL code"]) || 0,
    displayReport: bank["Display on reports"] || "Yes",
    operatingUnit: bank["Operating unit"] || "Head office",
    userId: userId || bank.userId || 0,
  };
}
