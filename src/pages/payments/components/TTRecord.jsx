import React from "react";
import {
  cost,
  customerCopy,
  price as priceOf,
} from "../../../commonFunctions/tt.js";
import { DocumentTotals, Letterhead } from "../../../documents/Letterhead.jsx";
import { DebitCurrency } from "./DebitCurrency.jsx";
import { BankFunding } from "./BankFunding.jsx";
import { InternalValuation } from "./InternalValuation.jsx";
import { PaymentSummary } from "./PaymentSummary.jsx";
import { PostingHistory } from "./PostingHistory.jsx";

// A submitted payment: the customer copy, then the panel for its next
// authorisation. `authoriser` decides whether staff-only panels show at all.
// `onTarget` is given when the currency of the client debit is not known.
export function TTRecord({
  payment: r,
  data,
  authoriser,
  valued,
  field,
  onTarget,
}) {
  const copy = customerCopy(r),
    price = priceOf(r),
    fund = cost(r);
  const waiting = r.status === "Pending" || r.status === "Funding";
  const heading =
    r.status === "Approved"
      ? "TT payment confirmation"
      : r.status === "Funding"
        ? "Funding pending"
        : r.status;
  return (
    <>
      <Letterhead label={heading + " · Demo"} />
      <DocumentTotals items={copy.highlights} />
      <PaymentSummary copy={copy} />
      <small>Demo only. No funds were transferred.</small>
      {onTarget && waiting && authoriser && (
        <DebitCurrency payment={r} data={data} onChange={onTarget} />
      )}
      {waiting && authoriser && r.target && !valued && (
        <InternalValuation payment={r} price={price} field={field} />
      )}
      {r.status === "Pending" && authoriser && (
        <>
          <p>
            First authorisation debits {r.company} by {copy.total} and opens TT
            clearing. No bank is credited yet.
          </p>
        </>
      )}
      {r.status === "Funding" && authoriser && (
        <BankFunding
          payment={r}
          data={data}
          price={price}
          fund={fund}
          field={field}
        />
      )}
      {r.status === "Approved" && r.ttVersion === 2 && authoriser && (
        <PostingHistory payment={r} fund={fund} />
      )}
    </>
  );
}
