import React from "react";

const stages = [
  [
    "01 · Client debit",
    "Authorise the customer quote and open TT clearing.",
  ],
  ["02 · USD funding", "Select the bank and approve the final USD cost."],
];

// The two authorisation stages, shown above the TT lists.
export function TTGuide() {
  return (
    <section className="tt-guide">
      {stages.map(([title, text]) => (
        <div key={title}>
          <b>{title}</b>
          <small>{text}</small>
        </div>
      ))}
    </section>
  );
}
