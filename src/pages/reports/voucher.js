import { dateKey } from "../../staticData/data.js";
import { postingAccounts } from "../../commonFunctions/chart.js";
import { bankName, clientName, desk } from "../../commonFunctions/ledger.js";
import { cents, usdCents } from "../../commonFunctions/usd.js";
import { unique } from "./reportFormat.js";

export const newVoucher = () => ({
  date: dateKey(),
  currency: "USD",
  rate: 1,
});

// Accounts a voucher can post to. Clients only when they hold the currency.
export const voucherAccounts = (data, currency) =>
  unique([
    ...postingAccounts(data).map((a) => a.Code + " · " + a.Name),
    ...data.Banks.map((bank) => bankName(bank.Name)),
    ...data.Banks.filter(
      (bank) => bank.Use === "Desk" && bank.Status === "Active",
    ).map((bank) => desk(bank.Name)),
    ...data.Companies.filter((company) =>
      company.Currencies?.some((row) => row.currency === currency),
    ).map((company) => clientName(company.Name)),
  ]);

export const voucherUsd = (voucher) =>
  voucher.amount && voucher.rate
    ? usdCents(cents(voucher.amount), voucher.rate)
    : 0;

// Next free number. Count from the highest one in use, here or on the server,
// so a missing voucher can never lead to the same number twice.
export function nextVoucherId(data) {
  const used = [...(data.vouchers || []), ...(data.journals || [])].map(
    ({ id }) => +(/^JV-(\d+)$/.exec(id || "")?.[1] || 0),
  );
  return "JV-" + String(Math.max(0, ...used) + 1).padStart(5, "0");
}

// Returns a message, or "" when the voucher can be posted.
export function voucherProblem(voucher, data, accounts) {
  if (!accounts.includes(voucher.debit) || !accounts.includes(voucher.credit))
    return "Select accounts in this currency.";
  if (voucher.debit === voucher.credit) return "Choose two different accounts.";
  if ((data.Calendar[voucher.date.slice(0, 7)] || "Open") !== "Open")
    return "This accounting period is not open.";
  return voucher.note?.trim() && voucherUsd(voucher) > 0
    ? ""
    : "Check the amount and narration.";
}
