import React from "react";
import { ChevronRight } from "lucide-react";
import { kinds } from "../../staticData/data.js";
import { typeIcons } from "../../pages/transactions/transactionConfig.js";
import { useApp } from "../AppContext.js";

export function NewTransaction() {
  const { allowedTypes, create } = useApp();
  return allowedTypes.map((type) => {
    const Icon = typeIcons[kinds.indexOf(type)];
    return (
      <button className="option" key={type} onClick={() => create(type)}>
        <Icon />
        {type === "Transfer"
          ? "Journal Voucher"
          : type === "Bank transfer"
            ? "Bank Transfer"
            : type}
        <ChevronRight />
      </button>
    );
  });
}
