import React, {
  useCallback,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { Plus } from "lucide-react";
import { dateKey } from "../../../staticData/data.js";
import { unitBalances } from "../../../commonFunctions/ledger.js";
import {
  bankExpense,
  buildBankTransfer,
  buildTransfer,
  totalUsd,
  transferAccounts,
  voucherLines,
} from "../../../commonFunctions/transfer.js";
import { currencyCodes } from "../../../commonFunctions/currencies.js";
import { CancelButton } from "../../../components/CancelButton.jsx";
import { Field } from "../../../components/Field.jsx";
import { Modal } from "../../../components/Modal.jsx";
import {
  blankLine,
  focusNext,
  isMirrored,
  openingUnits,
  patchLine,
  pickerChoices,
  withUsdAmount,
} from "../voucher.js";
import { useAttempt } from "../../../components/useAttempt.js";
import { BankPostings } from "./BankPostings.jsx";
import { TransferDetails } from "./TransferDetails.jsx";
import { TransferHeader } from "./TransferHeader.jsx";
import { TransferLine } from "./TransferLine.jsx";
import { UsdTotals } from "./UsdTotals.jsx";

const sides = [
  { side: "debit", label: "Debit", sign: 1 },
  { side: "credit", label: "Credit", sign: -1 },
];

// Double-entry voucher. A "Transfer" has any number of debit and credit lines.
// A "Bank transfer" has exactly one bank on each side, plus an optional expense.
export function Transfer({
  record,
  data,
  proposedId,
  close,
  commit,
  can,
  actor,
  searchTransGlCodes,
}) {
  const bank = record.type === "Bank transfer";
  const status = String(record.status || "").toLowerCase();
  // Posted and cancelled open the details card. A draft, and a new transfer,
  // open the edit form.
  const posted = status === "posted" || status === "cancelled";
  const { error: saveError, warn, busy, attempt } = useAttempt();
  const baseCurrency = data.baseCurrency || "USD";
  const [extraAccounts, setExtraAccounts] = useState([]);
  const [v, set] = useState(() => {
    const initial = record.id
      ? record
      : { date: dateKey(), debit: blankLine, credit: blankLine, note: "" };
    if (bank)
      return {
        ...initial,
        debit: withUsdAmount(initial.debit),
        credit: withUsdAmount(initial.credit),
      };
    const lines = voucherLines(initial);
    return {
      ...initial,
      debits: lines.debits.map(withUsdAmount),
      credits: lines.credits.map(withUsdAmount),
    };
  });
  const lines = voucherLines(v); // { debits, credits }
  const form = useRef(),
    nextKey = useRef(0);
  useLayoutEffect(() => {
    if (!posted)
      requestAnimationFrame(() =>
        form.current?.querySelector('input[role="combobox"]')?.focus(),
      );
  }, []);

  const accounts = useMemo(() => {
    const listed = !bank && data.TransGlCodes?.length
      ? [...data.TransGlCodes, ...extraAccounts]
      : transferAccounts(data, bank);
    const saved = voucherLines(v).debits.concat(voucherLines(v).credits);
    const seen = new Set();
    const lov = currencyCodes(data, baseCurrency);
    return [...listed, ...saved]
      .map((account) =>
        account.account
          ? {
              name: account.account,
              code: account.code,
              id: account.accountId,
              currency: account.currency,
              currencies: [account.currency].filter(Boolean),
              lockedCurrency: true,
            }
          : account,
      )
      .filter((account) => {
        const key = account.name;
        if (!account.name || seen.has(key)) return false;
        seen.add(key);
        return true;
      })
      .map((account) => {
        const locked =
          account.lockedCurrency &&
          (account.currencies?.length || account.currency);
        return {
          ...account,
          lockedCurrency: !!locked,
          currencies: locked
            ? account.currencies?.length
              ? account.currencies
              : [account.currency]
            : account.kind === "Desk" && account.currencies?.length
              ? account.currencies
              : lov.length
                ? lov
                : [baseCurrency],
        };
      })
      .filter((account) => account.currencies.length);
  }, [data, bank, extraAccounts, v, baseCurrency]);
  const choices = useMemo(() => pickerChoices(accounts), [accounts]);
  const searchAccounts = useCallback(
    async (text) => {
      if (bank || !searchTransGlCodes) return [];
      const rows = await searchTransGlCodes(text);
      const lov = currencyCodes(data, baseCurrency);
      const ready = rows.map((account) => ({
        ...account,
        currencies: account.lockedCurrency
          ? account.currencies?.length
            ? account.currencies
            : [account.currency].filter(Boolean)
          : lov.length
            ? lov
            : [baseCurrency],
      }));
      setExtraAccounts((prev) => {
        const next = [...prev];
        for (const row of rows) {
          if (
            !next.some(
              (item) =>
                (row.id && item.id === row.id) || item.name === row.name,
            )
          )
            next.push(row);
        }
        return next;
      });
      return pickerChoices(ready);
    },
    [bank, searchTransGlCodes, data, baseCurrency],
  );
  const sums = useMemo(() => unitBalances(data, v.date), [data, v.date]);
  const expense = bank ? bankExpense(v) : null;

  // Build the posting on every change. Its error is the hint in the footer.
  function prepare() {
    if (!can("Transfers", record.id ? "Edit" : "Create"))
      throw Error("Editing permission required.");
    return bank ? buildBankTransfer(v, data) : buildTransfer(v, accounts);
  }
  let draft,
    message = "";
  if (!posted) {
    try {
      draft = prepare();
      if (!can("Transfers", "Post")) message = "Posting permission required.";
      else if ((data.Calendar[v.date.slice(0, 7)] || "Open") !== "Open")
        message = "This accounting period is not open.";
    } catch (err) {
      message = err.message;
    }
  }
  const preview = bank && (posted ? record : draft);

  // Every setter builds on the latest state: two updates can land before one
  // render (a blur padding an amount, then a pick in another field).
  const change = (patch) => {
    warn("");
    set((prev) => ({ ...prev, ...patch }));
  };
  function changeLine(side, index, patch) {
    warn("");
    set((prev) => patchLine(prev, { bank, side, index, patch }));
  }
  function addLine(side) {
    const key = side + "s";
    const line = { ...blankLine, uiKey: "new-" + nextKey.current++ };
    set((prev) => ({ ...prev, [key]: [...prev[key], line] }));
    const added = lines[key].length;
    requestAnimationFrame(() =>
      form.current
        ?.querySelectorAll(".transfer-line." + side + " input[role=combobox]")
        [added]?.focus(),
    );
  }
  const removeLine = (side, index) =>
    set((prev) => ({
      ...prev,
      [side + "s"]: prev[side + "s"].filter((_, i) => i !== index),
    }));

  // Two different banks: hide the one already chosen on the other side.
  const optionsFor = (side) =>
    bank
      ? accounts.filter(
          (item) =>
            item.name !== v[side === "credit" ? "debit" : "credit"].account,
        )
      : choices;

  const save = (transfer) =>
    attempt(() =>
      commit({
        ...transfer,
        id: record.id,
        apiId: record.apiId,
        transferLines: record.transferLines,
        actor,
      }),
    );
  function submit(e) {
    e.preventDefault();
    if (posted || message) return;
    const transfer = prepare();
    // Keep each opening balance, so a posted voucher always shows the same.
    const built = voucherLines(transfer);
    for (const { side, sign } of sides) {
      const list = built[side + "s"];
      list.forEach((line, i) => {
        line.opening = openingUnits(sums, list, i, sign);
      });
    }
    save(transfer);
  }
  function onKeyDown(e) {
    if (e.key !== "Enter") return;
    if (e.repeat) return e.preventDefault();
    if (e.nativeEvent.isComposing || e.target.tagName === "BUTTON") return;
    e.preventDefault();
    focusNext(e.target);
  }

  return (
    <Modal
      wide
      title={
        bank ? "Interbank transfer · JV" : "Transfer · Double-entry voucher"
      }
      close={close}
    >
      <form
        ref={form}
        className="transfer-form"
        onKeyDown={onKeyDown}
        onSubmit={submit}
      >
        {posted ? (
          <TransferDetails record={v} />
        ) : (
          <>
            <TransferHeader
              number={proposedId}
              date={v.date}
              baseCurrency={baseCurrency}
              onDate={(date) => change({ date })}
            />
            <small>
              {bank
                ? "Debit the receiving bank and credit the sending bank. Search by name or GL code."
                : "Search by account name or code."}{" "}
              Press Enter to select and move to the next field.
            </small>
            {sides.map(({ side, label, sign }) => {
              const list = lines[side + "s"];
              return (
                <React.Fragment key={side}>
                  {list.map((line, index) => (
                    <TransferLine
                      key={line.uiKey ?? index}
                      side={side}
                      label={index ? label + " " + (index + 1) : label}
                      line={line}
                      account={accounts.find((a) => a.name === line.account)}
                      choices={optionsFor(side)}
                      opening={openingUnits(sums, list, index, sign)}
                      expense={side === "credit" ? expense : null}
                      posted={false}
                      fixedCurrency={bank}
                      linked={side === "credit" && isMirrored(v, bank)}
                      currencyOptions={currencyCodes(data, line.currency)}
                      baseCurrency={baseCurrency}
                      search={
                        !bank && searchTransGlCodes ? searchAccounts : undefined
                      }
                      onChange={(patch) => changeLine(side, index, patch)}
                      removeLabel={"Remove " + side + " line " + (index + 1)}
                      onRemove={
                        list.length > 1 ? () => removeLine(side, index) : null
                      }
                    />
                  ))}
                  {!bank && (
                    <button
                      type="button"
                      className="outline add-transfer-line"
                      onClick={() => addLine(side)}
                    >
                      <Plus /> Add {side} line
                    </button>
                  )}
                </React.Fragment>
              );
            })}
            <div className={bank ? "fields" : ""}>
              <Field
                label={bank ? "Description" : "Narration (optional)"}
                optional
                placeholder="Reference or reason for transfer"
                value={v.note}
                onChange={(note) => change({ note })}
              />
              {bank && (
                <Field
                  label={
                    "Bank expense (optional) · " +
                    (v.credit.currency || "sending currency")
                  }
                  optional
                  disabled={!v.credit.account}
                  type="amount"
                  value={v.expense?.amount || ""}
                  onChange={(amount) => change({ expense: { amount } })}
                />
              )}
            </div>
          </>
        )}
        {preview && !posted && <BankPostings transfer={preview} />}
        <UsdTotals
          debit={totalUsd(lines.debits) + (expense?.usd || 0)}
          credit={totalUsd(lines.credits) + (expense?.usd || 0)}
        />
        <footer>
          {posted ? (
            <>
              <small>Posted by {record.actor}</small>
              {can("Transfers", "Cancel") && (
                <CancelButton
                  busy={busy}
                  onCancel={() =>
                    save({ ...record, ...v, status: "Cancelled" })
                  }
                />
              )}
            </>
          ) : (
            <>
              <small>
                {saveError || message || "Balanced in USD · Ready to post"}
              </small>
              <button
                className="outline"
                type="button"
                disabled={busy}
                onClick={close}
              >
                Cancel
              </button>
              {(record.id || record.apiId) && can("Transfers", "Cancel") && (
                <CancelButton
                  busy={busy}
                  onCancel={() =>
                    save({ ...record, ...v, status: "Cancelled" })
                  }
                />
              )}
              <button
                type="button"
                className="outline"
                disabled={!draft || busy}
                onClick={() => save({ ...draft, status: "Draft" })}
              >
                Save draft
              </button>
              <button
                className="primary"
                type="submit"
                disabled={!!message || busy}
              >
                Post transfer
              </button>
            </>
          )}
        </footer>
      </form>
    </Modal>
  );
}
