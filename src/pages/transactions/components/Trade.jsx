import React, { useState } from "react";
import { Printer } from "lucide-react";
import { fmt, kinds } from "../../../staticData/data.js";
import { Letterhead } from "../../../documents/Letterhead.jsx";
import { Modal } from "../../../components/Modal.jsx";
import { toastOnFail } from "../../../components/notify.js";
import { useBusy } from "../../../components/useBusy.js";
import { moduleFor } from "../transactionConfig.js";
import { initialTrade, tradeProblem, tradeShape } from "../tradeRules.js";
import { TradeDetails } from "./TradeDetails.jsx";
import { TradeFields } from "./TradeFields.jsx";

// Form and record view for desk trades, expenses, loan receipts and older
// one-rate transfers.
export function Trade({ data, record, commit, can, close }) {
  const [r, setRecord] = useState(() => initialTrade(record)),
    [error, setError] = useState(""),
    [busy, run] = useBusy();
  const fail = toastOnFail(setError);
  const kind = kinds.indexOf(r.type);
  const shape = tradeShape(r, kind);
  const { fx, exchange, needRate, baseCents } = shape;
  const allowed = (right) => can(moduleFor(r.type), right);
  const edit = !r.id || (r.status === "Draft" && allowed("Edit"));
  const beneficiaries = data.Beneficiaries.filter(
      (b) => b.Company === r.company,
    ),
    beneficiary = beneficiaries.find((b) => b.Name === r.beneficiary);

  function save(status) {
    if (edit && !allowed(r.id ? "Edit" : "Create"))
      return fail("Insufficient permissions");
    const period = data.Calendar[r.date.slice(0, 7)];
    if (period && period !== "Open")
      return fail("This accounting period is not open.");
    if (edit && status !== "Cancelled") {
      const problem = tradeProblem(r, shape, beneficiary);
      if (problem) return fail(problem);
    }
    return run(async () => {
      try {
        await commit({ ...r, status });
      } catch (err) {
        fail(err.message);
      }
    });
  }
  return (
    <Modal title={r.type + (r.id ? " · " + r.id : "")} close={close}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          // The clicked button carries the status to save.
          const status = e.nativeEvent.submitter?.value;
          if (status) save(status);
        }}
      >
        {edit ? (
          <TradeFields
            record={r}
            setRecord={setRecord}
            kind={kind}
            shape={shape}
            data={data}
            beneficiaries={beneficiaries}
            beneficiary={beneficiary}
          />
        ) : (
          <>
            <Letterhead label="Transaction record · Demo" />
            <TradeDetails record={r} exchange={exchange} />
          </>
        )}
        {edit && needRate && (
          <div className="summary">
            Base amount
            <strong>
              {baseCents > 0 ? "USD " + fmt(baseCents / 100) : "—"}
            </strong>
          </div>
        )}
        {exchange && (
          <div className="summary">
            {fx ? "UGX equivalent" : "Settlement including charges"}
            <strong>
              {r.target} {fmt(r.amount * r.rate + Number(r.fee || 0))}
            </strong>
          </div>
        )}
        {error && <p role="alert">{error}</p>}
        <footer>
          {!edit && allowed("Print") && (
            <button type="button" onClick={() => window.print()}>
              <Printer />
              Print
            </button>
          )}
          {r.id &&
            ["Draft", "Pending", "Posted"].includes(r.status) &&
            allowed("Cancel") && (
              <button
                type="button"
                className="red"
                disabled={busy}
                onClick={() => save("Cancelled")}
              >
                Cancel transaction
              </button>
            )}
          {edit && (
            <>
              <button className="outline" value="Draft" disabled={busy}>
                Save draft
              </button>
              {allowed("Post") && (
                <button className="primary" value="Posted" disabled={busy}>
                  Post transaction
                </button>
              )}
            </>
          )}
        </footer>
      </form>
    </Modal>
  );
}
