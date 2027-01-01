import React from "react";
import { useApp, usePageData } from "../../app/AppContext.js";
import { detailsOr, requireDetails } from "../../app/hooks/optional.js";
import { useRecordForm } from "../../app/hooks/useRecordForm.js";
import {
  buildPeriods,
  nextFiscalYear,
  periodMap,
} from "../../commonFunctions/calendar.js";
import {
  getCalendar,
  getNextCalendar,
  saveCalendar,
} from "../../services/deltaApi.js";
import { AddButton } from "../../components/AddButton.jsx";
import { PageHeading } from "../../components/PageHeading.jsx";
import { newCalendar } from "./calendarForm.js";
import { CalendarForm } from "./components/CalendarForm.jsx";
import { CalendarList } from "./components/CalendarList.jsx";

export function CalendarContainer() {
  const app = useApp();
  const { api, title, can, modal, close, catalogs } = app;
  const data = usePageData("Calendars");
  const rows = data.Calendars || [];
  const statuses = () => catalogs.lookups([], ["Period status"]);
  const form = useRecordForm("Calendars");

  const add = () =>
    form.open("Add calendar", async () => {
      const [calendar] = await Promise.all([
        api
          ? // The server assigns the year and dates. Never guess them here.
            detailsOr(getNextCalendar(), {}, false)
          : { ...nextFiscalYear(rows), "Operating unit": "DF" },
        statuses(),
      ]);
      return newCalendar(calendar);
    });
  // The list has no period lines. Read them with the calendar.
  const edit = (calendar) =>
    form.open("Edit calendar", async () => {
      const [record] = await Promise.all([
        api && calendar.id
          ? detailsOr(getCalendar(calendar.id), calendar, false)
          : calendar,
        statuses(),
      ]);
      return record;
    });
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
    requireDetails(modal.row);
    const adding = !calendar.id;
    const saved = api
      ? await saveCalendar(calendar, app.userId)
      : saveLocal(calendar);
    form.store(
      modal.row,
      saved,
      adding ? "Calendar saved" : "Calendar updated",
      {
        keepOpen: adding, // Shows the values assigned to the new calendar.
        // Posting forms read the open or closed state of a month from here.
        also: (all, current) => ({
          Calendar: { ...current.Calendar, ...periodMap(all) },
        }),
      },
    );
    return saved;
  }
  return (
    <>
      <PageHeading title={title}>
        {can("Calendar", "Create") && (
          <AddButton onClick={add}>Add calendar</AddButton>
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
          data={data}
          save={save}
          close={close}
          canEdit={can("Calendar", "Edit") && !modal.row.unread}
        />
      )}
    </>
  );
}
