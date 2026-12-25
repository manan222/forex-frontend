import React from "react";
import { dateKey } from "../../../staticData/data.js";
import { Field } from "../../../components/Field.jsx";

export function TransferHeader({ number, date, readOnly, onDate }) {
  return (
    <div className="transfer-meta">
      <div>
        <small>Voucher number</small>
        <b>{number}</b>
      </div>
      <div>
        <small>Base currency</small>
        <b>USD</b>
      </div>
      <Field
        label="Transaction date"
        type="date"
        value={date}
        max={dateKey()}
        readOnly={readOnly}
        onChange={onDate}
      />
    </div>
  );
}
