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
  buildBankTransfer,
  balanceProblem,
  buildTransfer,
  exactUsdTotal,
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
  transferNumber,
  withUsdAmount,
} from "../voucher.js";
import { PostedBy } from "../../../components/PostedBy.jsx";
import { useAttempt } from "../../../components/useAttempt.js";
import { BankPostings } from "./BankPostings.jsx";
import { viewSideUsd } from "../viewAmounts.js";
import { TransferDetails } from "./TransferDetails.jsx";
import { TransferHeader } from "./TransferHeader.jsx";
import { TransferLine } from "./TransferLine.jsx";
import { UsdTotals } from "./UsdTotals.jsx";

const sides = [
  { side: "debit", label: "Debit", sign: 1 },
  { side: "credit", label: "Credit", sign: -1 },
];

// Double-entry voucher. A "Transfer" has any number of debit and credit lines.
// A "Bank transfer" has exactly one bank on each side.
export function Transfer({
  record,
  data,
  close,
  commit,
  can,
  actor,
  searchTransGlCodes,
}) {
  const transferType =
    record.transferType || (record.type === "Bank transfer" ? "BT" : "JV");
  const bank =
    record.type === "Bank transfer" ||
    transferType === "BT" ||
    transferType === "BR";
  const status = String(record.status || "").toLowerCase();
  const settled = status === "posted" || status === "cancelled";
  // Settled transfers open the details card, and so does a draft without the
  // Edit right. Other drafts and a new transfer open the edit form.
  const existing = !!(record.id || record.apiId);
  const viewing = settled || (existing && !can("Transfers", "Edit"));
  const { error: saveError, warn, busy, attempt } = useAttempt();
  const baseCurrency = data.baseCurrency || "USD";
  const [extraAccounts, setExtraAccounts] = useState([]);
  const [v, set] = useState(() => {
    const initial = record.id
      ? record
      : {
          date: dateKey(),
          debit: blankLine,
          credit: blankLine,
          note: "",
          transferType,
        };
    const ready = (line = {}) => withUsdAmount(line);
    if (bank)
      return {
        ...initial,
        debit: ready(initial.debit),
        credit: ready(initial.credit),
      };
    const lines = voucherLines(initial);
    const filled = (list) =>
      (list?.length ? list : [blankLine]).filter(Boolean).map(ready);
    return {
      ...initial,
      debits: filled(lines.debits),
      credits: filled(lines.credits),
    };
  });
  const lines = voucherLines(v); // { debits, credits }
  const form = useRef(),
    nextKey = useRef(0);
  useLayoutEffect(() => {
    if (!viewing)
      requestAnimationFrame(() =>
        form.current?.querySelector('input[role="combobox"]')?.focus(),
      );
  }, []);

  const accounts = useMemo(() => {
    const listed =
      !bank && data.TransGlCodes?.length
        ? [...data.TransGlCodes, ...extraAccounts]
        : transferAccounts(data, bank, transferType);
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
  }, [data, bank, extraAccounts, v, baseCurrency, transferType]);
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

  // Build the posting on every change. Its error is the hint in the footer.
  function prepare() {
    if (!can("Transfers", record.id ? "Edit" : "Create"))
      throw Error("Editing permission required.");
    return bank
      ? buildBankTransfer({ ...v, expense: undefined }, data)
      : buildTransfer(v, accounts);
  }
  let draft,
    message = "";
  if (!viewing) {
    try {
      draft = prepare();
      if (!can("Transfers", "Post")) message = "Posting permission required.";
      else if ((data.Calendar[v.date.slice(0, 7)] || "Open") !== "Open")
        message = "This accounting period is not open.";
      else message = balanceProblem(draft);
    } catch (err) {
      message = err.message;
    }
  }
  const preview = bank && draft;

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
        transNum: record.transNum,
        transferLines: record.transferLines,
        actor,
      }),
    );
  // Cancel what was saved, never figures half typed in the form.
  const cancel = () => save({ ...record, status: "Cancelled" });
  function submit(e) {
    e.preventDefault();
    if (viewing || message) return;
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
        transferType === "BR"
          ? "Inter-Branch"
          : transferType === "BT"
            ? "Bank Transfer"
            : "Journal Voucher"
      }
      close={close}
    >
      <form
        ref={form}
        className="transfer-form"
        onKeyDown={onKeyDown}
        onSubmit={submit}
      >
        {viewing ? (
          <TransferDetails record={v} baseCurrency={baseCurrency} />
        ) : (
          <>
            {/* The server numbers a transfer on save, so a new one is blank. */}
            <TransferHeader
              number={record.apiId ? transferNumber(record) : ""}
              date={v.date}
              baseCurrency={baseCurrency}
              transferType={v.transferType || transferType}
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
                      account={
                        accounts.find((a) => a.name === line.account) ||
                        accounts.find(
                          (a) =>
                            line.accountId &&
                            Number(a.id) === Number(line.accountId),
                        )
                      }
                      choices={optionsFor(side)}
                      opening={openingUnits(sums, list, index, sign)}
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
            {/* A row of its own, so the narration has the whole width. */}
            <Field
              label="Narration"
              placeholder="Reference or reason for transfer"
              value={v.note}
              onChange={(note) => change({ note })}
            />
          </>
        )}
        {preview && <BankPostings transfer={preview} />}
        <UsdTotals
          debit={
            viewing
              ? viewSideUsd(lines.debits, "debit")
              : exactUsdTotal(lines.debits)
          }
          credit={
            viewing
              ? viewSideUsd(lines.credits, "credit")
              : exactUsdTotal(lines.credits)
          }
          currency={baseCurrency}
        />
        <footer>
          {viewing ? (
            <>
              {settled && (
                <PostedBy
                  status={record.status}
                  actor={record.actor}
                  actedOn={record.actedOn}
                />
              )}
              {can("Transfers", "Cancel") && (
                <CancelButton busy={busy} onCancel={() => cancel()} />
              )}
            </>
          ) : (
            <>
              <small>{saveError || message || "Ready to post"}</small>
              <button
                className="outline"
                type="button"
                disabled={busy}
                onClick={close}
              >
                Cancel
              </button>
              {existing && can("Transfers", "Cancel") && (
                <CancelButton busy={busy} onCancel={() => cancel()} />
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
