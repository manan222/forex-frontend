import React from "react";
import { ArrowRightLeft } from "lucide-react";
import { useApp } from "../../../app/AppContext.js";

const labels = {
  JV: "Journal Voucher",
  BT: "Bank Transfer",
  BR: "Inter-Branch",
};

// Quick access to a journal voucher, shown on Dashboard and Transfers.
export function NewTransferButton({ transferType = "JV" }) {
  const { allowedTypes, create } = useApp();
  if (!allowedTypes.includes("Transfer") && transferType === "JV") return null;
  if (
    transferType !== "JV" &&
    !allowedTypes.includes("Transfer") &&
    !allowedTypes.includes("Bank transfer")
  )
    return null;
  const type = transferType === "JV" ? "Transfer" : "Bank transfer";
  return (
    <button
      className="primary"
      onClick={() => create(type, { transferType })}
    >
      <ArrowRightLeft />
      {labels[transferType] || labels.JV}
    </button>
  );
}
