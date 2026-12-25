import React from "react";
import { Check } from "lucide-react";

const steps = ["Payment details", "Client debit", "USD funding"];

export function Steps({ step }) {
  return (
    <div className="tt-steps">
      {steps.map((s, i) => (
        <span key={s} className={i <= step ? "done" : ""}>
          <b>{i < step ? <Check /> : i + 1}</b>
          {s}
        </span>
      ))}
    </div>
  );
}
