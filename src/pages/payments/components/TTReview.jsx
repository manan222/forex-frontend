import React from "react";
import { ArrowLeft, Download } from "lucide-react";
import { customerCopy } from "../../../commonFunctions/tt.js";
import { DocumentTotals } from "../../../documents/Letterhead.jsx";
import { Modal } from "../../../components/Modal.jsx";
import { PaymentSummary } from "./PaymentSummary.jsx";

// Last check before a payment is submitted for approval.
export function TTReview({ payment, busy, error, onBack, onConfirm }) {
  const copy = customerCopy(payment);
  const back = () => !busy && onBack();
  return (
    <Modal wide title="Review TT payment" close={back}>
      <div className="tt tt-review">
        <DocumentTotals items={copy.highlights} />
        <PaymentSummary copy={copy} />
        <small>
          Confirm to submit for approval and download the customer PDF. No funds
          will be transferred.
        </small>
        {error && <p role="alert">{error}</p>}
        <footer>
          <button className="outline" disabled={busy} onClick={back}>
            <ArrowLeft />
            Edit details
          </button>
          <button className="primary" disabled={busy} onClick={onConfirm}>
            <Download />
            {busy ? "Preparing PDF…" : "Confirm & download PDF"}
          </button>
        </footer>
      </div>
    </Modal>
  );
}
