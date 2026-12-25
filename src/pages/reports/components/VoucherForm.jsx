import React, { useState } from "react";
import { accountLabel, codes, fmt } from "../../../staticData/data.js";
import { Letterhead } from "../../../documents/Letterhead.jsx";
import { Field } from "../../../components/Field.jsx";
import { Modal } from "../../../components/Modal.jsx";
import { toastOnFail } from "../../../components/notify.js";
import { useBusy } from "../../../components/useBusy.js";
import {
  newVoucher,
  voucherAccounts,
  voucherProblem,
  voucherUsd,
} from "../voucher.js";

const clientPrefix = "Client · ";

// One debit and one credit of the same amount.
export function VoucherForm({ data, post, close }) {
  const [v, set] = useState(newVoucher),
    [error, setError] = useState(""),
    warn = toastOnFail(setError),
    [busy, run] = useBusy();
  const accounts = voucherAccounts(data, v.currency);
  const accountOptions = {
    options: accounts,
    formatOption: (name) =>
      name.startsWith(clientPrefix)
        ? accountLabel(name.slice(clientPrefix.length), v.currency)
        : name,
  };
  const change = (key, value) =>
    set({
      ...v,
      [key]: value,
      // Another currency needs its own rate. It is never filled in silently.
      ...(key === "currency" ? { rate: value === "USD" ? 1 : "" } : {}),
    });
  const field = (key, label, props) => (
    <Field
      label={label}
      value={v[key]}
      onChange={(value) => change(key, value)}
      {...props}
    />
  );
  function submit(e) {
    e.preventDefault();
    const problem = voucherProblem(v, data, accounts);
    if (problem) return warn(problem);
    run(async () => {
      try {
        await post(v);
      } catch (err) {
        warn(err.message);
      }
    });
  }
  const usd = voucherUsd(v);
  return (
    <Modal title="Double-entry voucher" close={close}>
      <form onSubmit={submit}>
        <Letterhead label="Double-entry voucher · Demo" />
        <div className="fields">
          {field("date", "Voucher date", { type: "date" })}
          {field("currency", "Currency", { options: codes })}
          {field("debit", "Debit account", accountOptions)}
          {field("credit", "Credit account", accountOptions)}
          {field("amount", "Amount", { type: "amount", min: 0.01 })}
          {field("rate", v.currency + " per USD", {
            type: "number",
            min: 0.000001,
            readOnly: v.currency === "USD",
          })}
          <div className="full">{field("note", "Narration")}</div>
        </div>
        <div className="summary">
          Debit and credit
          <strong>USD {usd ? fmt(usd / 100) : "—"}</strong>
        </div>
        {error && <p role="alert">{error}</p>}
        <footer>
          <button type="button" disabled={busy} onClick={close}>
            Cancel
          </button>
          <button className="primary" disabled={busy}>
            {busy ? "Posting…" : "Post voucher"}
          </button>
        </footer>
      </form>
    </Modal>
  );
}
