import React from "react";
import { Plus } from "lucide-react";
import { useApp } from "../../../app/AppContext.js";

// Opens the form directly when the page has one transaction type, otherwise a
// chooser. Hidden when the user's roles cannot create any of them.
export function NewTransactionButton({
  label = "New transaction",
  className = "primary",
}) {
  const { allowedTypes, create, show } = useApp();
  if (!allowedTypes.length) return null;
  return (
    <button
      className={className}
      onClick={() =>
        allowedTypes.length === 1 ? create(allowedTypes[0]) : show("new")
      }
    >
      <Plus />
      {label}
    </button>
  );
}
