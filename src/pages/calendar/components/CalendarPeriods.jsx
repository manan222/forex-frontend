import React from "react";
import { day } from "../../../staticData/data.js";
import { periodStatuses } from "../../../commonFunctions/calendar.js";

const columns = ["Period", "Status", "Start date", "End date", "Quarter"];
const showDate = (value) => (value ? day(value) : "—");

// The twelve months and the adjusting period. Only the status can change.
export function CalendarPeriods({ lines, disabled, onStatus }) {
  return (
    <div className="scroll calendar-periods">
      <table>
        <thead>
          <tr>
            {columns.map((title) => (
              <th key={title}>{title}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {lines.map((line, i) => (
            <tr key={line.lineId || line.Period || i}>
              <td>{line.Period}</td>
              <td>
                <select
                  aria-label={line.Period + " status"}
                  value={line.Status}
                  disabled={disabled}
                  onChange={(e) => onStatus(i, e.target.value)}
                >
                  {periodStatuses.map((status) => (
                    <option key={status}>{status}</option>
                  ))}
                </select>
              </td>
              <td>{showDate(line["Start date"])}</td>
              <td>{showDate(line["End date"])}</td>
              <td>{line.Quarter}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
