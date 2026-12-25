import React from "react";
import { useApp, usePageData } from "../../app/AppContext.js";
import { replaceRecord } from "../../app/records.js";
import {
  buildPeriods,
  nextFiscalYear,
  periodMap,
} from "../../commonFunctions/calendar.js";
import { getCalendar, saveCalendar } from "../../services/deltaApi.js";
import { AddButton } from "../../components/AddButton.jsx";
import { PageHeading } from "../../components/PageHeading.jsx";
import { newCalendar } from "./calendarForm.js";
import { CalendarForm } from "./components/CalendarForm.jsx";
import { CalendarList } from "./components/CalendarList.jsx";

export function CalendarContainer() {
  const app = useApp();
  const { api, title, can, modal, show, close } = app;
  const rows = usePageData("Calendars").Calendars || [];

  async function edit(calendar) {
    // The list has no period lines. Read them with the calendar.
    const row = await app.load(
      () => (api && calendar.id ? getCalendar(calendar.id) : calendar),
      { title: "Edit calendar", wide: true },
    );
    if (row) show({ row });
  }
  // Demo workspace: assign the values the server would return.
  const saveLocal = (calendar) =>
    calendar.id
      ? calendar
      : {
          ...calendar,
          id: Date.now(),
          Code: "CC-C" + String(rows.length + 1).padStart(2, "0"),
          lines: buildPeriods(
            calendar.FiscalYear,
            calendar.StartDate,
            calendar.EndDate,
          ),
        };
  // Returns the saved calendar, so the form can show the assigned values.
  async function save(calendar) {
    const adding = !calendar.id;
    const record = adding ? { ...calendar, ...nextFiscalYear(rows) } : calendar;
    const saved = api
      ? await saveCalendar(record, app.userId)
      : saveLocal(record);
    const Calendars = replaceRecord(rows, modal.row, saved);
    if (api) app.setList("Calendars", Calendars);
    app.update(
      (current) => ({
        Calendars,
        // Posting forms read the open or closed state of a month from here.
        Calendar: { ...current.Calendar, ...periodMap(Calendars) },
      }),
      adding ? "Calendar saved" : "Calendar updated",
      adding, // Keep the form open on the new calendar.
    );
    return saved;
  }
  return (
    <>
      <PageHeading title={title}>
        {can("Calendar", "Create") && (
          <AddButton onClick={() => show({ row: newCalendar() })}>
            Add calendar
          </AddButton>
        )}
      </PageHeading>
      <CalendarList
        rows={rows}
        busy={app.loading}
        onEdit={can("Calendar", "Edit") ? edit : null}
      />
      {modal?.row && (
        <CalendarForm
          row={modal.row}
          save={save}
          close={close}
          canEdit={can("Calendar", "Edit")}
        />
      )}
    </>
  );
}
