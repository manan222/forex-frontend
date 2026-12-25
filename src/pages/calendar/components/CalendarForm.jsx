import React, { useState } from "react";
import { Field } from "../../../components/Field.jsx";
import { Modal } from "../../../components/Modal.jsx";
import { toastOnFail } from "../../../components/notify.js";
import { useBusy } from "../../../components/useBusy.js";
import { initialCalendar } from "../calendarForm.js";
import { CalendarPeriods } from "./CalendarPeriods.jsx";

// A field the server fills in. It is empty until the calendar is saved.
function Assigned({ label, value, type = "text" }) {
  return (
    <Field
      label={label}
      type={value ? type : "text"}
      value={value}
      placeholder="Assigned on save"
      onChange={() => {}}
      readOnly
    />
  );
}

// A new calendar needs only a description. Saving it fills in the other fields
// and the periods, and the form stays open to set the period statuses.
export function CalendarForm({ row, save, close, canEdit }) {
  const [v, set] = useState(() => initialCalendar(row)),
    [error, setError] = useState(""),
    warn = toastOnFail(setError),
    [busy, run] = useBusy();
  const saved = !!v.id,
    locked = saved && !canEdit;

  function submit(e) {
    e.preventDefault();
    const Description = v.Description.trim();
    if (!Description) return warn("Enter a calendar description.");
    run(async () => {
      try {
        set(initialCalendar(await save({ ...v, Description })));
      } catch (err) {
        warn(err.message);
      }
    });
  }
  return (
    <Modal
      wide
      title={saved ? "Edit calendar" : "Add calendar"}
      close={close}
    >
      <form className="calendar-form" onSubmit={submit}>
        <div className="calendar-header">
          <div className="fields">
            <Assigned label="Code" value={v.Code} />
            <label className="check">
              Closed
              <input type="checkbox" checked={!!v.Closed} disabled readOnly />
            </label>
          </div>
          <Field
            label="Description"
            value={v.Description}
            readOnly={locked || busy}
            onChange={(Description) => {
              set({ ...v, Description });
              warn("");
            }}
          />
          <div className="calendar-dates">
            <Assigned label="Fiscal year" value={v.FiscalYear} />
            <Assigned label="Start date" type="date" value={v.StartDate} />
            <Assigned label="End date" type="date" value={v.EndDate} />
          </div>
        </div>
        {v.lines.length > 0 ? (
          <CalendarPeriods
            lines={v.lines}
            disabled={locked || busy}
            onStatus={(index, Status) =>
              set({
                ...v,
                lines: v.lines.map((line, i) =>
                  i === index ? { ...line, Status } : line,
                ),
              })
            }
          />
        ) : (
          <p>The calendar periods appear here after you save.</p>
        )}
        {error && <p role="alert">{error}</p>}
        <footer>
          <button type="button" disabled={busy} onClick={close}>
            Close
          </button>
          {!locked && (
            <button className="primary" disabled={busy}>
              {busy ? "Saving…" : saved ? "Save changes" : "Save"}
            </button>
          )}
        </footer>
      </form>
    </Modal>
  );
}
