import {
  AMOUNT_DECIMALS,
  amountText,
  conversion,
  voucherLines,
} from "../../commonFunctions/transfer.js";
import { journalStatus } from "./journals.js";
import { asApiDateTime, asDate, asList, field, filled } from "./shared.js";

const textOf = (raw, ...names) => {
  const value = field(raw, ...names);
  return value == null || value === "" ? "" : String(value).trim();
};

const currencyOf = (raw) => {
  const value = textOf(
    raw,
    "currency",
    "currencyCode",
    "Currency",
    "ccy",
    "currencyName",
    "currCode",
  ).toUpperCase();
  const code = /^([A-Z]{3})(?:[^A-Z]|$)/.exec(value)?.[1] || "";
  return /^[A-Z]{3}$/.test(value) ? value : code;
};

// Company, Bank, Income and other kinds the transfer form treats differently.
export function transGlKind(raw = {}) {
  const text = textOf(
    raw,
    "glType",
    "accountType",
    "lineType",
    "type",
    "codeNature",
    "nature",
    "category",
    "accountNature",
    "kind",
  ).toLowerCase();
  if (/company|client|customer/.test(text)) return "Company";
  if (/desk/.test(text)) return "Desk";
  if (/bank/.test(text)) return "Bank";
  if (/income|revenue/.test(text)) return "Income";
  if (/expense/.test(text)) return "Expense";
  return text;
}

const lockedKind = (kind) =>
  kind === "Company" || kind === "Bank" || kind === "Desk";

// One row of Transfers/GetTransGlCodes, as an account the transfer form can pick.
export function mapTransGlCode(raw = {}) {
  const id = Number(field(raw, "accountId", "glAccountId", "id", "value")) || 0;
  const code = textOf(raw, "accountCode", "glCode", "code", "Code", "accCode");
  const title = textOf(
    raw,
    "accountDesc",
    "accountName",
    "glDesc",
    "glName",
    "description",
    "name",
    "text",
    "Name",
  );
  const kind = transGlKind(raw);
  const currency = currencyOf(raw);
  const lockedCurrency = lockedKind(kind) || (!kind && !!currency);
  const name = [code, title].filter(Boolean).join(" · ") || title || code;
  const status = field(raw, "status", "Status");
  return {
    id,
    code,
    name,
    kind,
    currency,
    lockedCurrency,
    currencies: lockedCurrency && currency ? [currency] : [],
    Status:
      status === false || status === "Inactive" || status === "false"
        ? "Inactive"
        : "Active",
  };
}

export const transGlChartRow = (account) => ({
  id: account.id,
  Code: account.code,
  Name: account.name.includes(" · ")
    ? account.name.split(" · ").slice(1).join(" · ")
    : account.name,
  Level: 5,
  Status: account.Status || "Active",
});

export const transferRef = (apiId) =>
  apiId ? "TR-" + String(apiId).padStart(5, "0") : "";

const sameAccount = (id, accountId) =>
  Number(id) > 0 && Number(id) === Number(accountId);

// The name of a transfer line. GetTransGlCodes is preferred, then the chart.
export function transferAccountName(accountId, data = {}) {
  const gl = (data.TransGlCodes || []).find((row) =>
    sameAccount(row.id, accountId),
  );
  if (gl) return gl.name;
  const chart = (data["Chart of accounts"] || []).find((row) =>
    sameAccount(row.id, accountId),
  );
  if (chart) return chart.Code + " · " + chart.Name;
  const bank = (data.Banks || []).find((row) =>
    sameAccount(row.accountId, accountId),
  );
  if (bank) return (bank.Use === "Desk" ? "Desk · " : "Bank · ") + bank.Name;
  return accountId ? "Account " + accountId : "";
}

const money = (value) => {
  const amount = Number(value);
  return Number.isFinite(amount) && amount > 0
    ? amount.toFixed(AMOUNT_DECIMALS)
    : "";
};

// One Transfers line as a debit or credit line of the form.
export function mapTransferLine(raw = {}, data = {}) {
  const debit = Number(field(raw, "debit")) || 0;
  const credit = Number(field(raw, "credit")) || 0;
  const foreignDebit = Number(field(raw, "foreignDebit")) || 0;
  const foreignCredit = Number(field(raw, "foreignCredit")) || 0;
  const currency =
    currencyOf(raw) || String(data.baseCurrency || "USD").toUpperCase();
  const rate =
    currency === "USD" ? 1 : Number(field(raw, "exchangeRate", "rate")) || "";
  const accountId = Number(field(raw, "accountId", "glAccountId")) || 0;
  const line = {
    lineId: Number(field(raw, "lineId", "id")) || 0,
    accountId,
    account: transferAccountName(accountId, data),
    currency,
    // The form edits the original currency. Debit and credit on the server are
    // the USD amounts when foreignDebit or foreignCredit holds the original.
    amount: money(foreignDebit || foreignCredit || debit || credit),
    rate: rate === "" ? "" : String(rate),
    debit,
    credit,
    foreignDebit,
    foreignCredit,
    exchangeRate: Number(rate) || 0,
    side: debit > 0 || foreignDebit > 0 ? "debit" : "credit",
  };
  const converted = conversion(line);
  return {
    ...line,
    usdAmount: converted ? amountText(converted.exactUsd) : "",
    ...(converted || {}),
  };
}

const formLine = ({ side, ...line }) => line;

// A Transfers answer as the voucher the screens show.
export function mapTransfer(raw = {}, data = {}) {
  const lines = (asList(raw.lines) || asList(raw.Lines) || []).map((line) =>
    mapTransferLine(line, data),
  );
  const debits = lines.filter((line) => line.side === "debit").map(formLine);
  const credits = lines.filter((line) => line.side === "credit").map(formLine);
  const apiId = Number(field(raw, "id")) || 0;
  const usd = debits.reduce((sum, line) => sum + (line.usd || 0), 0);
  // Each Transfers/GetAll row has its total, in USD, in `credit`.
  const total =
    Number(field(raw, "credit")) ||
    usd / 100 ||
    field(raw, "amount", "totalAmount", "totalDebit");
  const namedType = field(raw, "transType", "transferType", "TransferType");
  const transferType = namedType
    ? String(namedType).toUpperCase()
    : undefined;
  return {
    apiId,
    id: transferRef(apiId),
    transNum: textOf(raw, "transNum", "docNum"),
    type:
      transferType === "BT" || transferType === "BR"
        ? "Bank transfer"
        : "Transfer",
    ...(transferType ? { transferType } : {}),
    date: asDate(field(raw, "transDate", "date")),
    note: field(raw, "narration", "note") || "",
    status: journalStatus(raw) || undefined,
    amount: (total ?? "") === "" ? undefined : Number(total),
    currency: "USD",
    target: "USD",
    rate: 1,
    fee: 0,
    debits: debits.length ? debits : undefined,
    credits: credits.length ? credits : undefined,
    debit: debits[0],
    credit: credits[0],
    accounts: [...debits, ...credits]
      .map((line) => line.account)
      .filter(Boolean)
      .join(" / "),
    transferLines: lines,
    // Who last posted or cancelled it, and when. UpdatedBy / UpdateDate on the
    // server; the name comes resolved, so the users are not read here.
    actor: field(raw, "userName", "actor") || "",
    actedOn: field(raw, "updateDate", "actedOn") || "",
  };
}

// The server's values over the listing. A missing status or line list keeps
// the values this browser already has, so a draft still opens as a draft.
export function mergeTransfer(known, remote) {
  if (!known) return remote;
  return {
    ...known,
    ...filled(remote),
    id: known.id || remote.id,
    apiId: remote.apiId || known.apiId,
    status: remote.status || known.status,
    transferType: remote.transferType || known.transferType,
    type: remote.transferType ? remote.type : known.type || remote.type,
  };
}

export function transferLinePayload(line, side) {
  const amount = Number(line.amount) || 0;
  return {
    lineId: line.lineId || 0,
    accountId: line.accountId || 0,
    currency: line.currency || "USD",
    exchangeRate: Number(line.rate || line.exchangeRate) || 1,
    debit: side === "debit" ? amount : 0,
    credit: side === "credit" ? amount : 0,
    operatingUnit: line.operatingUnit || "DF",
  };
}

export function transferPayload(record, userId) {
  const { debits, credits } = voucherLines(record);
  return {
    id: record.apiId || 0,
    transDate: asApiDateTime(record.date),
    narration: record.note || record.narration || "",
    // The server field is transType (JV, BT or BR); the record keeps it as transferType.
    transType: record.transferType || (record.type === "Bank transfer" ? "BT" : "JV"),
    status: record.status || "Posted",
    operatingUnit: record.operatingUnit || "DF",
    userId: userId || record.userId || 0,
    lines: [
      ...debits.map((line) => transferLinePayload(line, "debit")),
      ...credits.map((line) => transferLinePayload(line, "credit")),
    ],
  };
}

// Keep saved line ids. A line removed from a draft is sent with zero amounts,
// because the API has no route to delete a line.
export function withTransferLineIds(lines, saved = []) {
  const left = saved.filter((line) => line.lineId);
  const take = (index) => (index < 0 ? 0 : left.splice(index, 1)[0].lineId);
  const matched = lines.map((line) => {
    const index = left.findIndex(
      (old) =>
        Number(old.accountId) === Number(line.accountId) &&
        old.side === line.side,
    );
    return { ...line, lineId: line.lineId || take(index) };
  });
  const numbered = matched.map((line) =>
    line.lineId ? line : { ...line, lineId: take(left.length ? 0 : -1) },
  );
  const unused = left.map((line) => ({
    ...line,
    amount: "0",
    debit: 0,
    credit: 0,
  }));
  return [...numbered, ...unused];
}
