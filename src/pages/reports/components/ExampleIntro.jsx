import React from "react";
import { ArrowRight } from "lucide-react";
import { REPORT } from "../reportTypes.js";

// Introduction to an example book, by its position in `books`.
const examples = {
  1: {
    title: "Seven days at the FX desk",
    text: "Atlas Motors sends USD 500 with a charge of UGX 25,000 at 3,800 UGX per USD. After a UGX 500,000 collection, the amount due is UGX 1,425,000 (USD 375). See EX-003 and JV-003.",
    action: "Explore example journal",
    report: REPORT.journal,
  },
  2: {
    title: "Client collections",
    text: "Victoria Logistics has a partial payment and open debits across three age bands. Follow its balance from the oldest debit through the most recent payment.",
    action: "Review receivables",
    report: REPORT.receivables,
  },
};

export function ExampleIntro({ book, onOpen }) {
  const example = examples[book];
  if (!example) return null;
  return (
    <section className="example">
      <h2>{example.title}</h2>
      <p>{example.text}</p>
      <button className="link" onClick={() => onOpen(example.report)}>
        {example.action} <ArrowRight />
      </button>
    </section>
  );
}
