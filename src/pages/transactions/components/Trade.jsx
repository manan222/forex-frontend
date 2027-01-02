import React, { useState } from "react";
import { Printer } from "lucide-react";
import { fmt, kinds } from "../../../staticData/data.js";
import { Letterhead } from "../../../documents/Letterhead.jsx";
import { CancelButton } from "../../../components/CancelButton.jsx";
import { Modal } from "../../../components/Modal.jsx";
import { PostedBy } from "../../../components/PostedBy.jsx";
import { useAttempt } from "../../../components/useAttempt.js";
import { moduleFor } from "../transactionConfig.js";
import { initialTrade, tradeProblem, tradeShape } from "../tradeRules.js";
import { EntryCard } from "./EntryCard.jsx";
import { ForexCard } from "./ForexCard.jsx";
import { TradeDetails } from "./TradeDetails.jsx";
import { TradeFields } from "./TradeFields.jsx";

// Form and record view for desk trades, expenses, loan receipts and older
// one-rate transfers.
export function Trade({ data, record, commit, can, close, searchAccounts }) {
  const [r, setRecord] = useState(() => initialTrade(record));
  const { error, warn, busy, attempt } = useAttempt();
  const kind = kinds.indexOf(r.type);
  const shape = tradeShape(r, kind);
  const { fx, exchange, needRate, summed, baseCents } = shape;
  const allowed = (right) => can(moduleFor(r.type), right);
  // A new record or a draft opens the form. Posted and cancelled records open
  // the details card.
  const edit = !r.id || (r.status === "Draft" && allowed("Edit"));
  const beneficiaries = data.Beneficiaries.filter(
      (b) => b.Company === r.company,
    ),
    beneficiary = beneficiaries.find((b) => b.Name === r.beneficiary);

  function save(status) {
    if (edit && !allowed(r.id ? "Edit" : "Create"))
      return warn("Insufficient permissions");
    const period = data.Calendar[r.date.slice(0, 7)];
    if (period && period !== "Open")
      return warn("This accounting period is not open.");
    if (edit && status !== "Cancelled") {
      const problem = tradeProblem(r, shape, beneficiary, data);
      if (problem) return warn(problem);
    }
    return attempt(() => commit({ ...r, status }));
  }
  return (
    <Modal
      title={summed ? r.type : r.type + (r.id ? " · " + r.id : "")}
      close={close}
    >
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
            searchAccounts={searchAccounts}
          />
        ) : (
          <>
            <Letterhead
              label="Transaction record · Demo"
              printOnly={summed || fx}
            />
            {summed ? (
              <EntryCard record={r} baseCents={baseCents} />
            ) : fx ? (
              <ForexCard record={r} />
            ) : (
              <TradeDetails record={r} exchange={exchange} />
            )}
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
        {exchange && (edit || !fx) && (
          <div className="summary">
            {fx ? "UGX equivalent" : "Settlement including charges"}
            <strong>
              {r.target} {fmt(r.amount * r.rate + Number(r.fee || 0))}
            </strong>
          </div>
        )}
        {error && <p role="alert">{error}</p>}
        <footer>
          {!edit && ["Posted", "Cancelled"].includes(r.status) && (
            <PostedBy status={r.status} actor={r.actor} actedOn={r.actedOn} />
          )}
          {!edit && allowed("Print") && (
            <button type="button" onClick={() => window.print()}>
              <Printer />
              Print
            </button>
          )}
          {r.id &&
            ["Draft", "Pending", "Posted"].includes(r.status) &&
            allowed("Cancel") && (
              <CancelButton busy={busy} onCancel={() => save("Cancelled")} />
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
