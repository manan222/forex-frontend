import { chartOf, postingAccounts } from "./chart.js";
import { currencyCodes } from "./currencies.js";
import { openedOn } from "./openedOn.js";
import { dateKey } from "../staticData/data.js";

// A server bank holds the id of its ledger account. People know the code.
const glCode = (bank, data) =>
  (bank.accountId &&
    chartOf(data).find((row) => row.id === bank.accountId)?.Code) ||
  bank["GL code"];

const branchBank = (bank) => /branch/i.test(bank.Use || bank.bankUse || "");

export function transferAccounts(data, bankOnly = false, transferType = "JV") {
  const ofType = (bank) => {
    if (!bankOnly) return true;
    if (bank["Bank type"] !== "Bank") return false;
    if (transferType === "BR") return branchBank(bank);
    if (transferType === "BT") return !branchBank(bank);
    return true;
  };
  return [
    ...(bankOnly ? [] : data.Companies).map((c) => ({
      name: "Client · " + c.Name,
      code: c.Code,
      kind: "Company",
      lockedCurrency: true,
      currencies: c.Currencies?.map((x) => x.currency) || [],
      opened: c["Opening date"],
    })),
    ...data.Banks.filter((b) => b.Status !== "Inactive" && ofType(b)).map(
      (b) => ({
      name: (b.Use === "Desk" ? "Desk" : "Bank") + " · " + b.Name,
      code: bankOnly ? glCode(b, data) : b["Bank code"],
      kind: b.Use === "Desk" ? "Desk" : "Bank",
      lockedCurrency: bankOnly || b.Use !== "Desk",
      currency: b.Currency,
      currencies:
        !bankOnly && b.Use === "Desk"
          ? [...new Set([b.Currency, "UGX"])]
          : [b.Currency],
        opened: openedOn(b, data),
      }),
    ),
    ...(bankOnly ? [] : postingAccounts(data)).map((a) => ({
      id: a.id,
      name: a.Code + " · " + a.Name,
      code: a.Code,
      kind: a.Nature || "Income",
      lockedCurrency: false,
      currencies: currencyCodes(data),
    })),
  ].filter((a) => a.currencies.length);
}
// Divide exact currency hundredths by units per USD, rounding only once.
export function conversion(line) {
  const amount = String(line.amount),
    rate = String(line.rate);
  if (
    !/^\d{1,14}(\.\d{1,2})?$/.test(amount) ||
    !/^\d{1,12}(\.\d{1,12})?$/.test(rate) ||
    !+rate ||
    (line.currency === "USD" && +rate !== 1)
  )
    return null;
  const [whole, frac = ""] = amount.split(".");
  const units = BigInt(whole + frac.padEnd(2, "0"));
  const scale = 10n ** BigInt(rate.split(".")[1]?.length || 0);
  const divisor = BigInt(rate.replace(".", ""));
  const computed = Number((units * scale + divisor / 2n) / divisor);
  const entered = usdCents(line.usdAmount);
  const usd = entered || computed;
  return Number.isSafeInteger(Number(units)) &&
    Number.isSafeInteger(usd) &&
    usd > 0
    ? { units: Number(units), usd }
    : null;
}
// USD amount typed on a line, in cents, or 0 when it is empty or not an amount.
function usdCents(value) {
  const text = String(value ?? "");
  if (!text || !/^\d{1,14}(\.\d{1,2})?$/.test(text) || !+text) return 0;
  const [whole, frac = ""] = text.split(".");
  const cents = Number(BigInt(whole + frac.padEnd(2, "0")));
  return Number.isSafeInteger(cents) ? cents : 0;
}
// Legacy transfers and two-bank vouchers store a single pair.
export function voucherLines(v) {
  return {
    debits: v.debits ?? [v.debit],
    credits: v.credits ?? [v.credit],
  };
}
export function totalUsd(lines) {
  return lines.reduce((sum, line) => sum + (conversion(line)?.usd ?? 0), 0);
}
function debitTotal(debits) {
  const total = totalUsd(debits);
  if (!Number.isSafeInteger(total) || !total)
    throw Error("Enter a positive amount and rate on every line.");
  return total;
}
export function buildTransfer(v, accounts) {
  if (!v.date || v.date > dateKey())
    throw Error("Choose a valid posting date.");
  if (!String(v.note || "").trim()) throw Error("Enter a narration.");
  const sides = voucherLines(v);
  const validate = (line) => {
    const a =
      accounts.find((row) => row.name === line.account) ||
      accounts.find(
        (row) => line.accountId && Number(row.id) === Number(line.accountId),
      ) ||
      accounts.find((row) => line.code && row.code === line.code);
    const allowed =
      a &&
      (a.currencies.includes(line.currency) || a.currency === line.currency);
    if (!a || !allowed || a.opened > v.date)
      throw Error(
        "Select accounts and currencies available on the transaction date.",
      );
    const result = conversion(line);
    if (!result) throw Error("Enter a positive amount and rate on every line.");
    const { account, currency, amount, rate, usdAmount } = line;
    return {
      account,
      currency,
      amount,
      rate,
      usdAmount:
        usdAmount || (result.usd / 100).toFixed(2),
      accountId: a.id || line.accountId,
      ...result,
      code: a.code,
    };
  };
  const debits = sides.debits.map(validate);
  const credits = sides.credits.map(validate);
  if (
    debits.some((d) =>
      credits.some((c) => d.account === c.account && d.currency === c.currency),
    )
  )
    throw Error("Choose a different account or currency on opposite sides.");
  const total = debitTotal(debits);

  return {
    type: "Transfer",
    status: "Posted",
    date: v.date,
    amount: total / 100,
    currency: "USD",
    target: "USD",
    rate: 1,
    fee: 0,
    ...(debits.length === 1 && credits.length === 1
      ? { debit: debits[0], credit: credits[0] }
      : { debits, credits }),
    note: v.note?.trim() || "",
    transferType: v.transferType || "JV",
    accounts: [...debits, ...credits].map((l) => l.account).join(" / "),
  };
}
export function buildBankTransfer(v, data) {
  if (v.debits || v.credits) throw Error("Select exactly two banks.");
  const r = buildTransfer(
    v,
    transferAccounts(data, true, v.transferType || "BT"),
  );
  if (r.debit.account === r.credit.account)
    throw Error("Choose two different banks.");
  const expense = bankExpense(v);
  if (
    !expense ||
    !Number.isSafeInteger(r.credit.units + expense.units) ||
    !Number.isSafeInteger(r.credit.usd + expense.usd)
  )
    throw Error("Enter a valid expense in the sending bank currency.");
  return {
    ...r,
    type: "Bank transfer",
    transferType: v.transferType || "BT",
    expense,
    bank: v.credit.account,
    destination: v.debit.account,
  };
}
export function bankExpense(v) {
  const amount = v.expense?.amount || "";
  if (!amount || /^0+(\.0{1,2})?$/.test(amount))
    return { amount, usd: 0, units: 0 };
  const result = conversion({ ...v.credit, amount, usdAmount: "" });
  return result ? { amount, ...result } : null;
}
export function transferEntries(r) {
  const { debits, credits } = voucherLines(r);
  const all = [...debits, ...credits];
  const lines = all.map((l, i) => {
    const sign = i < debits.length ? 1 : -1;
    const value = conversion(l);
    const units = Number.isSafeInteger(l.units) ? l.units : value?.units || 0;
    const usd = Number.isSafeInteger(l.usd) ? l.usd : value?.usd || 0;
    return {
      date: r.date,
      id: r.id,
      type: r.type,
      note: r.note,
      actor: r.actor,
      party: String(l.account || "").startsWith("Client · ")
        ? l.account.slice(9)
        : "",
      account: l.account,
      accountId: l.accountId,
      currency: l.currency,
      units: sign * units,
      usd: sign * usd,
      rate: +l.rate,
    };
  });

  if (r.expense?.units) {
    const { units, usd } = r.expense;
    const credit = lines[1];
    lines.push({ ...credit, account: "Bank charges", units, usd });
    credit.units -= units;
    credit.usd -= usd;
  }
  return lines;
}
