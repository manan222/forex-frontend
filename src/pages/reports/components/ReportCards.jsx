import React from "react";
import { ArrowRight } from "lucide-react";
import { reportCards } from "../reportTypes.js";

// Reports the user's roles grant. `labelOf` returns the name their role gives a
// report, or null when it is not granted.
export function ReportCards({ labelOf, onOpen }) {
  return (
    <div className="report-grid">
      {reportCards.map(({ name, Icon, about }) => {
        const label = labelOf(name);
        return (
          label && (
            <section key={name}>
              <h2>
                <Icon />
                {label}
              </h2>
              <p>{about}</p>
              <button
                className="outline"
                onClick={() => onOpen(name)}
                aria-label={"Open " + label}
              >
                Open report <ArrowRight />
              </button>
            </section>
          )
        );
      })}
    </div>
  );
}
