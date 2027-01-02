import { chartOf, postingAccounts } from "./chart.js";
import { currencyCodes } from "./currencies.js";
import { isBranchBank } from "./lists.js";
import { openedOn } from "./openedOn.js";
import { sameText } from "./text.js";
import { dateKey } from "../staticData/data.js";

// A server bank holds the id of its ledger account. People know the code.
const glCode = (bank, data) =>
  (bank.accountId &&
    chartOf(data).find((row) => row.id === bank.accountId)?.Code) ||
  bank["GL code"];

// The ledger account a bank posts to. A transfer line is saved by account id,
// so a bank offered without one cannot be posted. A demo bank keeps the code
// only, so the chart is read the other way round for it.
const glAccountId = (bank, data) =>
  bank.accountId ||
  chartOf(data).find((row) => row.Code === bank["GL code"])?.id;

export function transferAccounts(data, bankOnly = false, transferType = "JV") {
  // A bank side is chosen by its use: BR moves money between branches, so only
  // Desk accounts, while BT may use any bank. Bank type is not read, because a
  // Desk account held as Cash is a valid side of both. A Clearing account is
  // internal, so it is never a side; GenericList/GetBank leaves it out too.
  const ofType = (bank) => {
    if (!bankOnly) return true;
    if (sameText(bank["Bank type"], "Clearing")) return false;
    return transferType === "BR" ? isBranchBank(bank) : true;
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
      id: glAccountId(b, data),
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
// A typed number as whole digits and a decimal scale, so no value passes through
// floating point. ".5" and "5." count as 0.5 and 5. Null for anything else.
function digits(value, decimals, whole = 14) {
  const match = /^(\d*)\.?(\d*)$/.exec(String(value ?? "").trim());
  if (!match) return null;
  const [, int, frac] = match;
  if (!(int + frac) || int.length > whole || frac.length > decimals)
    return null;
  return { value: BigInt(int + frac), scale: 10n ** BigInt(frac.length) };
}
// The server can return a rate with more decimals than the form lets a user type.
const rateDigits = (rate) => digits(rate, 20, 12);
// Transfer amounts have three decimals and are calculated in thousandths. The
// ledger keeps hundredths, so each line is rounded once for it.
export const AMOUNT_DECIMALS = 3;
export const amountText = (thousandths) =>
  (thousandths / 1000).toFixed(AMOUNT_DECIMALS);
const toCents = (thousandths) => Math.round(thousandths / 10);
// Thousandths of an amount, or 0 when it is empty, too large or not an amount.
function thousandthsOf(value) {
  const typed = digits(value, AMOUNT_DECIMALS);
  if (!typed) return 0;
  const result = Number((typed.value * 1000n) / typed.scale);
  return Number.isSafeInteger(result) ? result : 0;
}
const rounded = (numerator, divisor) =>
  Number((numerator + divisor / 2n) / divisor);

// Thousandths of the line's currency for a USD amount, rounded once. 0 when either
// value is incomplete or the result is too large.
export function unitsFromUsd(rate, usdAmount) {
  const per = rateDigits(rate);
  if (!per) return 0;
  const units = rounded(
    BigInt(thousandthsOf(usdAmount)) * per.value,
    per.scale,
  );
  return Number.isSafeInteger(units) ? units : 0;
}
// Divide the exact currency amount by units per USD, rounding only once. A USD
// amount on the line wins, as the other two are rounded. `units` and `usd` are the
// ledger's hundredths, `exactUnits` and `exactUsd` the form's thousandths.
export function conversion(line) {
  const exactUnits = thousandthsOf(line.amount),
    rate = rateDigits(line.rate);
  if (
    !exactUnits ||
    !rate?.value ||
    (line.currency === "USD" && +line.rate !== 1)
  )
    return null;
  const exactUsd =
    thousandthsOf(line.usdAmount) ||
    rounded(BigInt(exactUnits) * rate.scale, rate.value);
  const units = toCents(exactUnits),
    usd = toCents(exactUsd);
  return Number.isSafeInteger(exactUsd) && units > 0 && usd > 0
    ? { units, usd, exactUnits, exactUsd }
    : null;
}
// Why a line has no conversion.
function lineProblem(line) {
  const [amount, usd, rate] = [line.amount, line.usdAmount, line.rate].map(
    Number,
  );
  if (!(rate > 0) || !(amount > 0 || usd > 0))
    return "Enter a positive amount and rate on every line.";
  // Thousandths above the safe integer limit are no longer exact.
  const largest = Math.max(amount, usd, usd * rate, amount / rate) * 1000;
  if (largest > Number.MAX_SAFE_INTEGER || !rateDigits(line.rate))
    return "An amount or rate is too large. Check every line.";
  return "An amount is too small: it is less than 0.01 at this rate.";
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
// The same total in thousandths, as the form shows it.
export function exactUsdTotal(lines) {
  return lines.reduce(
    (sum, line) => sum + (conversion(line)?.exactUsd ?? 0),
    0,
  );
}
// Why a voucher cannot be posted, or "". A draft can be saved before it balances.
export function balanceProblem(v) {
  const { debits, credits } = voucherLines(v);
  if (exactUsdTotal(debits) !== exactUsdTotal(credits))
    return "Debit and credit must match in USD before posting.";
  // Split lines can match in thousandths and still round to different cents.
  if (totalUsd(debits) !== totalUsd(credits))
    return "Use USD amounts with 2 decimals: these lines do not match in cents.";
  return "";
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
    if (!result) throw Error(lineProblem(line));
    const { account, currency, amount, rate, usdAmount } = line;
    const { units, usd } = result;
    return {
      account,
      currency,
      amount,
      rate,
      usdAmount: usdAmount || amountText(result.exactUsd),
      accountId: a.id || line.accountId,
      units,
      usd,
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
