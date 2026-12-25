import React from "react";
import { Download, Printer } from "lucide-react";

// Buttons for the payment's stage. Submit buttons carry the action in `value`.
export function TTActions({
  payment: r,
  edit,
  authoriser,
  can,
  busy,
  onCancel,
  onSubmissionPDF,
  onReceiptPDF,
}) {
  const waiting = ["Pending", "Funding"].includes(r.status);
  const cancellable =
    r.id &&
    ["Draft", "Pending"].includes(r.status) &&
    can("Payments", "Cancel");
  return (
    <footer>
      {cancellable && (
        <button type="button" disabled={busy} onClick={onCancel}>
          Cancel transaction
        </button>
      )}
      {edit && (
        <>
          <button className="outline" value="Draft" disabled={busy}>
            Save draft
          </button>
          {can("Payments", "Post") && (
            <button className="primary" value="Pending" disabled={busy}>
              Post for approval
            </button>
          )}
        </>
      )}
      {waiting && authoriser && (
        <button className="primary" value="authorise" disabled={busy}>
          {r.status === "Pending"
            ? "Authorise client debit"
            : "Authorise bank funding"}
        </button>
      )}
      {waiting && (can("Payments", "Print") || can("Payments", "Post")) && (
        <button
          type="button"
          className="outline"
          disabled={busy}
          onClick={onSubmissionPDF}
        >
          <Download />
          Submission PDF
        </button>
      )}
      {r.status === "Approved" && can("Payments", "Print") && (
        <>
          <button type="button" onClick={() => window.print()}>
            <Printer />
            Print
          </button>
          <button
            className="primary"
            type="button"
            disabled={busy}
            onClick={onReceiptPDF}
          >
            <Download />
            Confirmation PDF
          </button>
        </>
      )}
    </footer>
  );
}
