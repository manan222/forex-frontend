import { cents, fxValue, usdCents } from "../../commonFunctions/usd.js";

// Expenses and loan receipts: the amount is the sum of the account lines.
export const isBreakdown = (type) =>
  type === "Expense" || type === "Loan receipt";

const docPrefixes = { Expense: "DF-EX-", "Loan receipt": "DF-LR-" };

// Next document number of an expense or loan receipt, from the ones already used.
export function nextDocNum(rows, type) {
  const found = rows
    .map((row) =>
      /^(DF-[A-Z]+-)(\d+)$/i.exec(String(row.transNum || "").trim()),
    )
    .filter(Boolean);
  const wanted = (docPrefixes[type] || "DF-").toUpperCase();
  const preferred = found.filter((match) => match[1].toUpperCase() === wanted);
  const same = preferred.length ? preferred : found;
  const prefix = same[0]?.[1].toUpperCase() || wanted;
  const width = Math.max(8, ...same.map((match) => match[2].length));
  const max = Math.max(0, ...same.map((match) => Number(match[2])));
  return prefix + String(max + 1).padStart(width, "0");
}

export const lineTotal = (lines = []) => {
  const total = lines.reduce((n, l) => n + cents(Number(l.amount) || 0), 0);
  return total ? (total / 100).toFixed(2) : "";
};

// Older records kept one account in a separate field. Give drafts a line.
export function initialTrade(record) {
  if (!isBreakdown(record.type) || record.lines?.length) return record;
  const lines = [
    {
      account: record.account || "",
      amount: record.account ? (record.amount ?? "") : "",
    },
  ];
  return record.id && record.status !== "Draft" ? record : { ...record, lines };
}

// What a transaction type asks for, and its value in USD cents.
export function tradeShape(record, kind) {
  const fx = kind < 2, // Forex buy or sell
    exchange = kind < 4 || kind === 6, // has a settlement currency
    bankAllocations = kind === 3;
  const rateCurrency = exchange ? record.target : record.currency;
  // A USD leg on either side already gives the rate.
  const needRate =
    rateCurrency !== "USD" && (!exchange || record.currency !== "USD");
  const settled = exchange
    ? record.amount * record.rate + Number(record.fee || 0)
    : record.amount;
  const unitsPerUsd =
    rateCurrency === "USD"
      ? 1
      : exchange && record.currency === "USD"
        ? record.rate
        : record.usdRate;
  return {
    fx,
    exchange,
    bankAllocations,
    needRate,
    rateCurrency,
    hasLines: [3, 4, 5, 6].includes(kind),
    summed: isBreakdown(record.type),
    baseCents: fx ? fxValue(record).usd : usdCents(cents(settled), unitsPerUsd),
  };
}

// Whether an account line names the account of the paying bank itself. Such a
// line would debit and credit one account, so nothing would be recorded.
function paysItself({ bank: name, lines = [] }, data) {
  const bank = data.Banks.find((row) => row.Name === name);
  const account = data["Chart of accounts"].find(
    (row) =>
      row.Code === bank?.["GL code"] ||
      (bank?.accountId && row.id === bank.accountId),
  );
  return (
    !!account &&
    lines.some((line) => line.account?.split(" · ")[0] === account.Code)
  );
}

// Reason an edited transaction cannot be saved, or "".
export function tradeProblem(record, shape, beneficiary, data) {
  const { fx, exchange, summed, bankAllocations, baseCents } = shape;
  if (!(baseCents > 0) || !Number.isSafeInteger(baseCents))
    return "Enter a positive amount and USD rate.";
  if (fx && !fxValue(record).valid)
    return "Check the trade amount and exchange rates.";
  if (fx && record.currency === record.target)
    return "Choose a foreign currency.";
  if (
    exchange &&
    record.currency === record.target &&
    Number(record.rate) !== 1
  )
    return "For matching currencies use a rate of 1.";
  if (summed && !record.lines?.length) return "Add at least one account line.";
  if (record.type === "Expense" && !String(record.note || "").trim())
    return "Enter a description.";
  if (summed && paysItself(record, data))
    return "An account line is the bank's own account. Choose another account.";
  if (record.lines?.length) {
    const allocated = record.lines.reduce(
      (total, line) => total + Math.round(line.amount * 100),
      0,
    );
    if (allocated !== Math.round(record.amount * 100))
      return "Allocated amounts must equal the transaction amount.";
  }
  if (record.destination && record.destination === record.bank)
    return "Choose a different destination bank.";
  if (bankAllocations && !beneficiary)
    return "Select a registered beneficiary.";
  return "";
}
