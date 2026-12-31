import React from "react";
import { ArrowRight, Landmark } from "lucide-react";
import { reportCards } from "../reportTypes.js";

const cardOf = (name) => reportCards.find((card) => card.name === name);

// Reports assigned to the signed-in user. `reports` is GenericList/GetUserReports
// in a server session. `labelOf` names a report in a demo session.
export function ReportCards({ reports, labelOf, onOpen }) {
  const rows = reports
    ? reports.map((row) => ({
        name: row.Report,
        label: row.Display?.trim() || row.Report,
      }))
    : reportCards
        .map(({ name }) => {
          const label = labelOf(name);
          return label ? { name, label } : null;
        })
        .filter(Boolean);
  return (
    <div className="report-grid">
      {rows.map(({ name, label }) => {
        const card = cardOf(name);
        const Icon = card?.Icon || Landmark;
        return (
          <section key={name}>
            <h2>
              <Icon />
              {label}
            </h2>
            {card?.about && <p>{card.about}</p>}
            <button
              className="outline"
              onClick={() => onOpen(name)}
              aria-label={"View " + label}
            >
              View <ArrowRight />
            </button>
          </section>
        );
      })}
    </div>
  );
}
