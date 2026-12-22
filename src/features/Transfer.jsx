import React, { useMemo, useState, useRef, useLayoutEffect } from "react";
import { Pager, usePages } from "../components/Form.jsx";
import { toastOnFail } from "../components/notify.js";
import { Plus, Trash2 } from "lucide-react";
import { accountLabel, dateKey, fmt } from "../demo/data.js";
import { journal, balances } from "../domain/ledger.js";
import {
  voucherLines,
  totalUsd,
  transferEntries,
  buildBankTransfer,
  bankExpense,
  transferAccounts,
  conversion,
  buildTransfer,
} from "../domain/transfer.js";

function advance(el) {
  const fields = Array.from(
    el.form.querySelectorAll(
      'input:not([readonly]),select,button[type="submit"]',
    ),
  ).filter((x) => !x.disabled);
  const next = fields[fields.indexOf(el) + 1];
  next?.focus();
  if (next?.type === "text") next.select();
}
function Account({ label, accounts, value, choose }) {
  const id = React.useId();
  const [query, setQuery] = useState(null),
    [index, highlight] = useState(0);
  const matches = accounts.filter((a) =>
    (a.code + " " + a.name + " " + (a.display || ""))
      .toLowerCase()
      .includes((query || "").toLowerCase()),
  );
  const list = useRef();
  useLayoutEffect(() => {
    list.current?.children[index]?.scrollIntoView({ block: "nearest" });
  }, [index, query]);
  function pick(a) {
    if (a) {
      choose(a);
      setQuery(null);
      highlight(0);
    }
  }
  return (
    <div className="account-picker">
      <label>
        {label} account
        <input
          role="combobox"
          aria-autocomplete="list"
          aria-controls={id + "-options"}
          aria-expanded={query !== null}
          aria-activedescendant={
            query !== null && matches[index] ? id + index : undefined
          }
          autoComplete="off"
          placeholder="Name or code"
          value={query ?? value}
          onFocus={(e) => e.target.select()}
          onClick={() => {
            if (query === null) setQuery("");
          }}
          onBlur={() => {
            setQuery(null);
            highlight(0);
          }}
          onChange={(e) => {
            if (value) choose(null);
            setQuery(e.target.value);
            highlight(0);
          }}
          onKeyDown={(e) => {
            if (e.nativeEvent.isComposing) return;
            if (e.key === "Escape" && query !== null) {
              e.preventDefault();
              e.stopPropagation();
              setQuery(null);
            }
            if (["ArrowDown", "ArrowUp"].includes(e.key)) {
              e.preventDefault();
              if (query === null) {
                setQuery("");
                highlight(0);
              } else
                highlight(
                  Math.max(
                    0,
                    Math.min(
                      matches.length - 1,
                      index + (e.key === "ArrowDown" ? 1 : -1),
                    ),
                  ),
                );
            }
            if (e.key === "Enter" && (query !== null || !value)) {
              e.preventDefault();
              e.stopPropagation();
              if (query === null) return setQuery("");
              if (matches[index]) {
                const el = e.target;
                pick(matches[index]);
                requestAnimationFrame(() => {
                  if (document.activeElement === el) advance(el);
                });
              }
            }
          }}
        />
      </label>
      {query !== null && (
        <div role="listbox" id={id + "-options"} ref={list}>
          {matches.map((a, i) => (
            <div
              role="option"
              id={id + i}
              aria-selected={index === i}
              key={a.display || a.name}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => pick(a)}
            >
              {a.display || a.name} <small>{a.code}</small>
            </div>
          ))}
          {!matches.length && <small>No matching accounts</small>}
        </div>
      )}
    </div>
  );
}
const blank = { account: "", currency: "", amount: "", rate: "" };
export default function Transfer({
  record,
  data,
  proposedId,
  close,
  commit,
  can,
  actor,
  Modal,
  Field,
}) {
  const bank = record.type === "Bank transfer";
  const posted = !!record.id && record.status !== "Draft";
  const [saveError, setSaveError] = useState(""),
    warn = toastOnFail(setSaveError);
  const [v, set] = useState(() => {
    const initial = record.id
      ? record
      : { date: dateKey(), debit: blank, credit: blank, note: "" };
    return bank ? initial : { ...initial, ...voucherLines(initial) };
  });
  const { debits, credits } = voucherLines(v);
  const nextKey = useRef(0);
  const ref = useRef();
  useLayoutEffect(() => {
    if (!posted)
      requestAnimationFrame(() =>
        ref.current?.querySelector('input[role="combobox"]')?.focus(),
      );
  }, []);
  const accounts = useMemo(() => transferAccounts(data, bank), [data, bank]);
  const choices = useMemo(
    () =>
      accounts.flatMap((a) =>
        a.name.startsWith("Client · ")
          ? a.currencies.map((c) => ({
              ...a,
              display: accountLabel(a.name.slice(9), c),
              selected: c,
            }))
          : a,
      ),
    [accounts],
  );
  const sums = useMemo(
    () => balances(journal(data).filter((l) => l.date <= v.date)),
    [data, v.date],
  );
  const expense = bank ? bankExpense(v) : null;
  const mirrored =
    bank && !!v.debit.currency && v.debit.currency === v.credit.currency;
  const dr = totalUsd(debits) + (expense?.usd || 0),
    cr = totalUsd(credits) + (expense?.usd || 0);
  const editable = can("Transfers", record.id ? "Edit" : "Create");
  function prepare() {
    if (!editable) throw Error("Editing permission required.");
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
  const journalLines = preview ? transferEntries(preview) : [];
  const { rows: journalPage, pager: journalPager } = usePages(journalLines);
  const journalStart = (journalPager.page - 1) * journalPager.size;
  function opening(lines, index, sign) {
    const l = lines[index];
    const matches = (s) => s.account === l.account && s.currency === l.currency;
    return (
      (sums.find(matches)?.units || 0) +
      sign *
        lines
          .slice(0, index)
          .filter(matches)
          .reduce((n, prev) => n + (conversion(prev)?.units || 0), 0)
    );
  }
  function section(side, label, lines) {
    const key = side + "s";
    return (
      <React.Fragment key={side}>
        {lines.map((line, index) =>
          row(side, index ? label + " " + (index + 1) : label, lines, index),
        )}
        {!bank && !posted && (
          <button
            type="button"
            className="outline add-transfer-line"
            onClick={() => {
              const line = { ...blank, uiKey: "new-" + nextKey.current++ };
              set((prev) => ({ ...prev, [key]: [...prev[key], line] }));
              requestAnimationFrame(() =>
                ref.current
                  ?.querySelectorAll(
                    ".transfer-line." + side + " input[role=combobox]",
                  )
                  [lines.length]?.focus(),
              );
            }}
          >
            <Plus /> Add {side} line
          </button>
        )}
      </React.Fragment>
    );
  }
  function row(side, label, lines, index) {
    const l = lines[index],
      a = accounts.find((a) => a.name === l.account);
    const linked = side === "credit" && mirrored;
    const display = l.account.startsWith("Client · ")
      ? accountLabel(l.account.slice(9), l.currency)
      : l.account;
    // Build on the latest state: several updates can land before a render
    // (a blur padding one amount, then a pick in another field), and a copy
    // of an older render would drop the earlier change.
    const setLine = (patch) =>
      set((prev) => {
        if (!bank) {
          const key = side + "s";
          return {
            ...prev,
            [key]: prev[key].map((item, i) =>
              i === index ? { ...item, ...patch } : item,
            ),
          };
        }
        const next = { ...prev, [side]: { ...prev[side], ...patch } };
        if (bank) {
          const wasMirrored =
            !!prev.debit.currency &&
            prev.debit.currency === prev.credit.currency;
          if (side === "credit" && "account" in patch) next.expense = undefined;
          if (
            next.debit.currency &&
            next.debit.currency === next.credit.currency
          )
            next.credit = {
              ...next.credit,
              amount: next.debit.amount,
              rate: next.debit.rate,
            };
          else if (wasMirrored && side === "debit")
            next.credit = { ...next.credit, amount: "" };
        }
        return next;
      });
    const currency = (c) => ({
      currency: c,
      rate: c === "USD" ? "1" : "",
    });
    const balance = posted
      ? l.opening
      : opening(lines, index, side === "debit" ? 1 : -1);
    const result = conversion(l);
    const show = (n) =>
      fmt(Math.abs(n) / 100) + (n < 0 ? " Cr" : n > 0 ? " Dr" : "");
    return (
      <div key={l.uiKey ?? index} className={"transfer-line " + side}>
        <div className="transfer-grid">
          <b>{label.slice(0, 1)}r</b>
          {posted ? (
            <Field label={label + " account"} readOnly value={display} />
          ) : (
            <Account
              label={label}
              accounts={
                bank
                  ? accounts.filter(
                      (item) =>
                        item.name !==
                        v[side === "credit" ? "debit" : "credit"].account,
                    )
                  : choices
              }
              value={display}
              choose={(item) =>
                setLine({
                  ...blank,
                  account: item?.name || "",
                  ...currency(item?.selected || item?.currencies[0] || ""),
                })
              }
            />
          )}
          <Field
            label={label + " currency"}
            options={posted ? [l.currency] : a?.currencies || []}
            disabled={!a || posted || bank}
            value={l.currency}
            onChange={(c) => setLine(currency(c))}
          />
          <Field
            label={label + " amount"}
            type="amount"
            readOnly={posted || linked}
            value={l.amount}
            onChange={(amount) => setLine({ amount })}
          />
          <Field
            label={(l.currency || "Units") + " per USD"}
            aria-label={label + " rate"}
            type="text"
            inputMode="decimal"
            readOnly={posted || linked || l.currency === "USD"}
            value={l.rate}
            onChange={(rate) => setLine({ rate })}
          />
          <label>
            USD amount
            <strong>
              {result
                ? fmt(
                    (result.usd + (side === "credit" ? expense?.usd || 0 : 0)) /
                      100,
                  )
                : "—"}
            </strong>
          </label>
        </div>
        <div className="transfer-balance">
          <span>{a?.code || l.code || "Account code"}</span>
          <span>
            Balance <b>{l.account ? show(balance) : "—"}</b>
          </span>
          <span>
            Closing{" "}
            <b>
              {result && l.account
                ? show(
                    balance +
                      (side === "debit" ? 1 : -1) * result.units -
                      (side === "credit" ? expense?.units || 0 : 0),
                  )
                : "—"}
            </b>
          </span>
          {!posted && lines.length > 1 && (
            <button
              type="button"
              className="remove-transfer-line"
              aria-label={"Remove " + side + " line " + (index + 1)}
              onClick={() => {
                const key = side + "s";
                set((prev) => ({
                  ...prev,
                  [key]: prev[key].filter((_, i) => i !== index),
                }));
              }}
            >
              <Trash2 /> Remove
            </button>
          )}
        </div>
      </div>
    );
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
        ref={ref}
        className="transfer-form"
        onKeyDown={(e) => {
          if (e.key === "Enter" && e.repeat) return e.preventDefault();
          if (
            e.key === "Enter" &&
            !e.nativeEvent.isComposing &&
            e.target.tagName !== "BUTTON"
          ) {
            e.preventDefault();
            advance(e.target);
          }
        }}
        onSubmit={async (e) => {
          e.preventDefault();
          if (posted || message) return;
          const r = prepare();
          const sides = voucherLines(r);
          for (const lines of [sides.debits, sides.credits])
            lines.forEach((line, i) => {
              line.opening = opening(lines, i, lines === sides.debits ? 1 : -1);
            });
          try {
            await commit({ ...r, id: record.id, actor });
          } catch (err) {
            warn(err.message);
          }
        }}
      >
        <div className="transfer-meta">
          <div>
            <small>Voucher number</small>
            <b>{proposedId}</b>
          </div>
          <div>
            <small>Base currency</small>
            <b>USD</b>
          </div>
          <Field
            label="Transaction date"
            type="date"
            value={v.date}
            max={dateKey()}
            readOnly={posted}
            onChange={(date) => set((prev) => ({ ...prev, date }))}
          />
        </div>
        {!posted && (
          <small>
            {bank
              ? "Debit the receiving bank and credit the sending bank. Search by name or GL code."
              : "Search by account name or code."}{" "}
            Press Enter to select and move to the next field.
          </small>
        )}
        {section("debit", "Debit", debits)}
        {section("credit", "Credit", credits)}
        <div className={bank ? "fields" : ""}>
          <Field
            label={bank ? "Description" : "Narration (optional)"}
            optional
            readOnly={posted}
            placeholder="Reference or reason for transfer"
            value={v.note}
            onChange={(note) => set((prev) => ({ ...prev, note }))}
          />
          {bank && (
            <Field
              label={
                "Bank expense (optional) · " +
                (v.credit.currency || "sending currency")
              }
              optional
              readOnly={posted}
              disabled={!v.credit.account}
              type="amount"
              value={v.expense?.amount || ""}
              onChange={(amount) =>
                set((prev) => ({ ...prev, expense: { amount } }))
              }
            />
          )}
        </div>
        {preview && (
          <div className="scroll bank-postings">
            <table aria-label="Bank journal entries">
              <thead>
                <tr>
                  <th>GL code</th>
                  <th>Account</th>
                  <th>Currency amount</th>
                  <th>Debit · USD</th>
                  <th>Credit · USD</th>
                </tr>
              </thead>
              <tbody>
                {journalPage.map((line, j) => {
                  const i = journalStart + j;
                  return (
                  <tr key={line.account}>
                    <td>
                      {[preview.debit.code, preview.credit.code][i] || "—"}
                    </td>
                    <td>{line.account}</td>
                    <td>
                      {line.currency} {fmt(Math.abs(line.units) / 100)}
                    </td>
                    <td>{line.usd > 0 ? fmt(line.usd / 100) : "—"}</td>
                    <td>{line.usd < 0 ? fmt(-line.usd / 100) : "—"}</td>
                  </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        {preview && <Pager {...journalPager} label="journal entries" />}
        <div className="transfer-summary" aria-live="polite">
          <div>
            <small>Debit · USD</small>
            <b>{fmt(dr / 100)}</b>
          </div>
          <div>
            <small>Credit · USD</small>
            <b>{fmt(cr / 100)}</b>
          </div>
          <div>
            <small>Difference · USD</small>
            <b className={dr !== cr ? "negative" : "green"}>
              {fmt(Math.abs(dr - cr) / 100)}
            </b>
          </div>
        </div>
        <footer>
          {posted ? (
            <small>Posted by {record.actor}</small>
          ) : (
            <>
              <small>
                {saveError || message || "Balanced in USD · Ready to post"}
              </small>
              <button className="outline" type="button" onClick={close}>
                Cancel
              </button>
              {bank && (
                <button
                  type="button"
                  className="outline"
                  disabled={!draft}
                  onClick={async () => {
                    try {
                      await commit({
                        ...draft,
                        id: record.id,
                        actor,
                        status: "Draft",
                      });
                    } catch (err) {
                      warn(err.message);
                    }
                  }}
                >
                  Save draft
                </button>
              )}
              <button className="primary" type="submit" disabled={!!message}>
                Post transfer
              </button>
            </>
          )}
        </footer>
      </form>
    </Modal>
  );
}
