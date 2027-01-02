import { currencyCodes } from "./currencies.js";
import { openedOn } from "./openedOn.js";
import { usdCents } from "./usd.js";
import { codes, dateKey, fmt, day } from "../staticData/data.js";
export const pendingTT = (r) =>
  r.status === "Pending" || r.status === "Funding";
// The server's bank list can leave out all but the currency. What it does not
// say does not exclude a bank.
const isOrUnknown = (value, wanted) => value === undefined || value === wanted;
// The accounting base currency of the workspace, which TT banks are held in.
export const baseOf = (data) => data.baseCurrency || "USD";

// The bank account title shown as the sender on a TT.
export const remitterTitle = (bank = {}) =>
  String(bank["Account title"] || bank.Name || "").trim();

// The bank accounts a TT may be sent from: active TT accounts held in the
// workspace base currency and open on the transaction date. This is both the
// remitter shown as the sender and the bank that funds the payment, which are
// one and the same account, kept in TTPayments.FundingBank.
export function remitterBanks(data, date) {
  const base = baseOf(data);
  return (data.Banks || [])
    .filter((b) => {
      const opened = openedOn(b, data);
      return (
        b.Currency === base &&
        isOrUnknown(b.Status, "Active") &&
        isOrUnknown(b["Bank type"], "Bank") &&
        isOrUnknown(b.Use, "TT") &&
        (!date || !opened || opened <= date) &&
        b.Name &&
        // The dropdown carries the GL account as its value and the payment saves
        // it, so an account with no ledger account could not be saved at all.
        b.accountId
      );
    })
    .sort((a, b) => String(a.Name).localeCompare(String(b.Name)));
}

// Remitter choices: the bank name is shown and the GL account is the value that
// becomes TTPayments.FundingBank.
export const remitterChoices = (data, date) =>
  remitterBanks(data, date).map((bank) => ({
    value: String(bank.accountId),
    text: bank.Name,
  }));

// The chosen remitter, by the GL account kept on the payment, else by the bank
// name or the title on its face. An account switched off since is not found.
export const remitterBankOf = (data, record, date) =>
  remitterBanks(data, date).find(
    (b) =>
      (record.bankAccountId && b.accountId === Number(record.bankAccountId)) ||
      (record.bank && b.Name === record.bank) ||
      (record.sender && remitterTitle(b) === record.sender),
  );

// Everything a payment keeps about its remitter: the bank name shown in the
// dropdown, the GL account saved as FundingBank, and the account title, which
// is what prints as the sender on the TT.
export const remitterFields = (bank) => ({
  sender: bank ? remitterTitle(bank) : "",
  bank: bank?.Name || "",
  bankAccountId: bank?.accountId || 0,
});
const round = (n) => Math.round((Number(n) + Number.EPSILON) * 100);
const valid = (n) => Number.isSafeInteger(n) && n > 0;
export function price(r) {
  const principal = round(r.amount * r.rate),
    fee = round(r.fee),
    total = principal + fee;
  const internal = r.target === "USD" ? 1 : +r.internalRate;
  const usdTotal = usdCents(total, internal),
    usdPrincipal = usdCents(principal, internal);
  return {
    principal,
    fee,
    total,
    usdTotal,
    usdPrincipal,
    usdFee: usdTotal - usdPrincipal,
    internal,
  };
}
export function cost(r) {
  const principal = usdCents(
      round(r.amount),
      r.currency === "USD" ? 1 : r.bankRate,
    ),
    fee = round(r.bankFee);
  return { principal, fee, total: principal + fee };
}
export function beneficiaryDetails(b) {
  return {
    beneficiary: b.Name,
    recipientBank: b.Bank,
    swift: b.SWIFT,
    accountEnd: String(b["Account number"] || b.IBAN || "")
      .replace(/\s/g, "")
      .slice(-4),
    recipientCountry: b.Country,
    countryCode: b["Country code"],
    city: b.City,
    branch: b.Branch,
    bankAddress: b["Bank address"],
    recipientAddress: b.Address,
  };
}
export function authorise(record, inputs, data, actor) {
  const now = dateKey();
  const checkPeriod = (date) => {
    if ((data.Calendar[date.slice(0, 7)] || "Open") !== "Open")
      throw Error("This accounting period is not open.");
  };
  checkPeriod(record.date);
  checkPeriod(now);
  if (record.date > now)
    throw Error("Future transactions cannot be authorised.");
  if (record.status === "Pending") {
    const b = data.Beneficiaries.find(
      (b) => b.Name === record.beneficiary && b.Company === record.company,
    );
    if (
      !data.Companies.some(
        (c) =>
          c.Name === record.company &&
          c.Currencies?.some((x) => x.currency === record.target),
      ) ||
      (!record.recipientBank && !b)
    )
      throw Error("Check the registered client and beneficiary.");
    const pay = {
      ...record,
      ...(!record.recipientBank ? beneficiaryDetails(b) : {}),
      ttVersion: 2,
      internalRate: record.target === "USD" ? 1 : +inputs.internalRate,
    };
    const p = price(pay);
    if (
      ![...codes, ...currencyCodes(data)].includes(pay.target) ||
      !valid(p.total) ||
      !valid(p.usdTotal) ||
      !valid(p.usdPrincipal) ||
      p.fee < 0 ||
      !valid(p.principal) ||
      !(p.internal > 0)
    )
      throw Error("Check the customer and internal exchange rates.");
    return { ...pay, status: "Funding", firstBy: actor, firstOn: now };
  }
  if (record.status !== "Funding") throw Error("First authorisation required.");
  // The remitter chosen at entry is the account that funds the payment, so the
  // second authoriser does not pick a bank. It is checked again here, because
  // the account can have been switched off since the payment was entered.
  const bank = remitterBankOf(data, record, now);
  if (!bank)
    throw Error(
      "The remitter is no longer an active " +
        baseOf(data) +
        " TT account. Reopen the payment and choose another.",
    );
  const funded = {
    ...record,
    ...remitterFields(bank),
    // The server keeps neither of these. Without a journal to read them from,
    // the second authoriser enters the valuation again.
    firstOn: record.firstOn || record.date,
    internalRate:
      record.target === "USD"
        ? 1
        : +(record.internalRate || inputs.internalRate),
    bankRate: record.currency === "USD" ? 1 : +inputs.bankRate,
    bankFee: +inputs.bankFee,
  };
  const c = cost(funded);
  if (!valid(price(funded).usdTotal))
    throw Error("Check the internal exchange rate.");
  if (
    !valid(c.principal) ||
    !valid(c.total) ||
    c.fee < 0 ||
    inputs.bankFee === ""
  )
    throw Error("Check the bank rate and charges.");
  return { ...funded, status: "Approved", approvedBy: actor, approvedOn: now };
}

// Whether the USD value of a payment is known. The server stores no internal
// valuation, so a payment authorised in another browser can arrive without one.
export const isValued = (r) =>
  valid(price(r).usdTotal) && (r.status !== "Approved" || valid(cost(r).total));

// USD amounts are signed cents. Preserve the client's original units separately.
export function ttEntries(r) {
  if (
    r.ttVersion !== 2 ||
    !["Funding", "Approved"].includes(r.status) ||
    !isValued(r) // Left out as a whole: half an entry would not balance.
  )
    return [];
  const p = price(r),
    result = [];
  const clearing = "TT clearing · " + r.beneficiary;
  function line(stage, account, usd, currency = "USD", units = usd) {
    if (!usd) return;
    result.push({
      id: r.id,
      date: (stage === 1 ? r.firstOn : r.approvedOn) || r.date,
      type: stage === 1 ? "TT client debit" : "TT settlement",
      stage,
      account,
      usd,

      units,
      currency,
      rate: currency === "USD" ? 1 : p.internal,
      party: r.company,
      note: r.invoice || "",
      actor: stage === 1 ? r.firstBy : r.approvedBy,
    });
  }
  line(1, "Client · " + r.company, p.usdTotal, r.target, p.total);
  line(1, clearing, -p.usdPrincipal);
  line(1, "Fee income", -p.usdFee);
  if (r.status === "Approved") {
    const c = cost(r);
    line(2, clearing, p.usdPrincipal);
    line(2, "Bank charges", c.fee);
    line(2, "Bank · " + r.bank, -c.total);
    const margin = c.principal - p.usdPrincipal;
    line(2, margin > 0 ? "TT exchange loss" : "TT exchange income", margin);
  }
  return result;
}
// Explicit allowlist shared by the print view and customer PDF.
export function customerCopy(r) {
  const p = price(r),
    sent = r.target || "—", // Not known yet, see mapTTPayment.
    value = (n) => sent + " " + fmt(n / 100),
    debitLabel = ["Funding", "Approved"].includes(r.status)
      ? "Customer debit"
      : "Total payable",
    rate = Number(r.rate).toLocaleString("en-US", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 12,
    });

  return {
    id: r.id,
    highlights: [
      [debitLabel, value(p.total)],
      [
        "Exchange rate",
        "1 " +
          sent +
          " = " +
          (Number(r.rate) > 0
            ? (1 / Number(r.rate)).toLocaleString("en-US", {
                minimumFractionDigits: 2,
                maximumFractionDigits: 12,
              })
            : rate) +
          " " +
          r.currency,
      ],
      ["Beneficiary receives", r.currency + " " + fmt(r.amount)],
    ],
    amount: value(p.principal),
    total: value(p.total),
    details: [
      ["Transaction date", day(r.date)],
      ["Approval date", r.approvedOn && day(r.approvedOn)],
      ["Sender", r.sender],
      ["Ordering client", r.company],
      ["Beneficiary", r.beneficiary],
      ["Beneficiary address", r.recipientAddress],
      ["Beneficiary account", r.accountEnd && "Ending in " + r.accountEnd],
      ["Receiving bank", r.recipientBank],
      ["SWIFT / BIC", r.swift],
      ["Branch", r.branch],
      ["Bank address", r.bankAddress],
      [
        "Destination",
        [r.city, r.recipientCountry, r.countryCode].filter(Boolean).join(" · "),
      ],
      ["Invoice reference", r.invoice],
    ].filter(([, v]) => v),
    pricing: [
      ["Payment method", r.mode],
      ["Sender currency", sent],
      ["Converted amount", value(p.principal)],
      ["SWIFT charges", value(p.fee)],
      [debitLabel, value(p.total), true],
    ].filter(([, v]) => v),
  };
}
