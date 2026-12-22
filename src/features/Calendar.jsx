import React, { useMemo, useState } from "react";
import { Pager, usePages } from "../components/Form.jsx";
import { TableBusy } from "../components/Loaders.jsx";
import { toastOnFail } from "../components/notify.js";
import {
  buildPeriods,
  newCalendarDraft,
  periodStatuses,
} from "../domain/calendar.js";
import { day } from "../demo/data.js";

const showDate = (value) => (value ? day(value) : "—");

export function CalendarList({ rows, can, edit, busy }) {
  const [q, set] = useState("");
  const list = rows.filter((row) =>
    JSON.stringify(row).toLowerCase().includes(q.toLowerCase()),
  );
  const { rows: visible, pager, reset } = usePages(list);
  return (
    <section>
      <header>
        <input
          type="search"
          placeholder="Search calendars…"
          value={q}
          onChange={(e) => {
            set(e.target.value);
            reset();
          }}
        />
        {busy ? "Loading…" : list.length + " records"}
      </header>
      <div className="scroll">
        <table>
          <thead>
            <tr>
              {["Code", "Description", "Fiscal year", "Start date", "End date", "Status"].map(
                (column) => (
                  <th key={column}>{column}</th>
                ),
              )}
              <th />
            </tr>
          </thead>
          <tbody>
            {busy ? (
              <TableBusy columns={7} />
            ) : (
              <>
                {visible.map((row) => (
                  <tr key={row.id || row.Code || row.Description}>
                    <td>{row.Code || "—"}</td>
                    <td>{row.Description}</td>
                    <td>{row.FiscalYear}</td>
                    <td>{showDate(row.StartDate)}</td>
                    <td>{showDate(row.EndDate)}</td>
                    <td>{row.Closed ? "Closed" : "Open"}</td>
                    <td>
                      {can("Calendar", "Edit") ? (
                        <button type="button" onClick={() => edit(row)}>
                          Edit
                        </button>
                      ) : (
                        "—"
                      )}
                    </td>
                  </tr>
                ))}
                {!list.length && (
                  <tr>
                    <td colSpan={7} className="empty">
                      No records
                    </td>
                  </tr>
                )}
              </>
            )}
          </tbody>
        </table>
      </div>
      <Pager {...pager} label="calendars" />
    </section>
  );
}

export function CalendarForm({ row, save, close, Field }) {
  const editing = !!(row.id || row.calendarId);
  const [v, set] = useState(() => {
    const draft = { ...newCalendarDraft(), ...row };
    return {
      ...draft,
      lines:
        draft.lines?.length
          ? draft.lines
          : buildPeriods(draft.FiscalYear, draft.StartDate, draft.EndDate),
    };
  });
  const [err, setError] = useState("");
  const [busy, wait] = useState(false);
  const warn = toastOnFail(setError);
  const change = (key, value) => {
    const next = { ...v, [key]: value };
    if (!editing && (key === "FiscalYear" || key === "StartDate" || key === "EndDate")) {
      const year = String(next.FiscalYear || "").slice(0, 4);
      if (key === "FiscalYear" && /^\d{4}$/.test(year)) {
        next.StartDate = year + "-01-01";
        next.EndDate = year + "-12-31";
        if (!v.Description || v.Description === "FINANCIAL YEAR " + v.FiscalYear)
          next.Description = "FINANCIAL YEAR " + year;
      }
      next.lines = buildPeriods(next.FiscalYear, next.StartDate, next.EndDate).map(
        (line) => ({
          ...line,
          Status:
            v.lines.find((item) => item.Period.slice(0, 3) === line.Period.slice(0, 3))
              ?.Status || line.Status,
        }),
      );
    }
    set(next);
    warn("");
  };
  const lines = useMemo(() => v.lines || [], [v.lines]);
  async function submit(e) {
    e.preventDefault();
    if (!v.Description?.trim()) return warn("Enter a calendar description.");
    if (!/^\d{4}$/.test(String(v.FiscalYear || "")))
      return warn("Enter a four-digit fiscal year.");
    if (!v.StartDate || !v.EndDate || v.StartDate > v.EndDate)
      return warn("Check the calendar start and end dates.");
    wait(true);
    try {
      await save({
        ...v,
        Description: v.Description.trim(),
        FiscalYear: String(v.FiscalYear),
      });
    } catch (error) {
      warn(error.message);
    } finally {
      wait(false);
    }
  }
  return (
    <form className="calendar-form" onSubmit={submit}>
      <div className="calendar-header">
        <div className="fields">
          <Field
            label="Code"
            value={v.Code || (editing ? "" : "Assigned on save")}
            onChange={() => {}}
            readOnly
          />
          <label className="check">
            Closed
            <input type="checkbox" checked={!!v.Closed} disabled readOnly />
          </label>
        </div>
        <Field
          label="Description"
          value={v.Description}
          onChange={(value) => change("Description", value)}
        />
        <div className="calendar-dates">
          <Field
            label="Fiscal year"
            value={v.FiscalYear}
            onChange={(value) => change("FiscalYear", value)}
            readOnly={editing}
          />
          <Field
            label="Start date"
            type="date"
            value={v.StartDate}
            onChange={(value) => change("StartDate", value)}
            readOnly={editing}
          />
          <Field
            label="End date"
            type="date"
            value={v.EndDate}
            onChange={(value) => change("EndDate", value)}
            readOnly={editing}
          />
        </div>
      </div>
      <div className="scroll calendar-periods">
        <table>
          <thead>
            <tr>
              {["Period", "Status", "Start date", "End date", "Quarter"].map(
                (column) => (
                  <th key={column}>{column}</th>
                ),
              )}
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
                    onChange={(e) =>
                      set({
                        ...v,
                        lines: lines.map((item, index) =>
                          index === i ? { ...item, Status: e.target.value } : item,
                        ),
                      })
                    }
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
      {err && <p role="alert">{err}</p>}
      <footer>
        <button type="button" onClick={close}>
          Close
        </button>
        <button className="primary" disabled={busy}>
          Save
        </button>
      </footer>
    </form>
  );
}
