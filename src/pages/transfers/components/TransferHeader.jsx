import React from "react";
import { dateKey } from "../../../staticData/data.js";
import { Field } from "../../../components/Field.jsx";

const typeNames = {
  JV: "JV · Journal",
  BT: "BT · Bank Transfer",
  BR: "BR · Inter-Branch",
};

export function TransferHeader({
  number,
  date,
  baseCurrency = "USD",
  transferType = "JV",
  readOnly,
  onDate,
}) {
  return (
    <div className="transfer-meta">
      <div>
        <small>Transaction #</small>
        <b>{number}</b>
      </div>
      <div>
        <small>Transfer Type</small>
        <b>{typeNames[transferType] || transferType}</b>
      </div>
      <div>
        <small>Base currency</small>
        <b>{baseCurrency}</b>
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
