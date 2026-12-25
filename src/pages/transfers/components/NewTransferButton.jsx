import React from "react";
import { ArrowRightLeft } from "lucide-react";
import { useApp } from "../../../app/AppContext.js";

// Quick access to a double-entry transfer, shown on Dashboard and Transfers.
export function NewTransferButton() {
  const { allowedTypes, create } = useApp();
  if (!allowedTypes.includes("Transfer")) return null;
  return (
    <button className="primary" onClick={() => create("Transfer")}>
      <ArrowRightLeft />
      New transfer
    </button>
  );
}
