import React, { useState } from "react";
import { useApp, usePageData } from "../../app/AppContext.js";
import { VIEW } from "../../app/views.js";
import { AddButton } from "../../components/AddButton.jsx";
import { Modal } from "../../components/Modal.jsx";
import { notifyError } from "../../components/notify.js";
import { PageHeading } from "../../components/PageHeading.jsx";
import { useBusy } from "../../components/useBusy.js";
import { TransactionList } from "../transactions/components/TransactionList.jsx";
import { DeskTicket } from "./components/DeskTicket.jsx";
import { NoDeskAccount } from "./components/NoDeskAccount.jsx";
import { TicketToolbar } from "./components/TicketToolbar.jsx";
import { AREA, canEditTicket, isPeriodOpen } from "./deskRules.js";

// The list of desk tickets. Adding or editing one opens the form in a dialog.
export function ForexDeskContainer() {
  const app = useApp();
  const { can, commit, loading } = app;
  const data = usePageData("Banks");
  // Null closes the dialog, {} is a new ticket, a record the one being edited.
  const [ticket, setTicket] = useState(null),
    [cancelling, run] = useBusy();
  const banks = data.Banks.filter(
    (b) =>
      (b.Status === "Active" && b.Use === "Desk") ||
      // Keep the account of an old ticket, even after it was switched off.
      (ticket?.bank && b.Name === ticket.bank),
  );
  const editable = (row) => canEditTicket(row, can);

  const closeForm = () => setTicket(null);
  async function open(row) {
    // Without the right to edit, a row opens as a read-only record.
    if (!editable(row)) return app.open(row);
    const record = await app.readTransaction(row, {
      title: "Edit forex dealer desk",
    });
    if (record) setTicket(record);
  }
  async function save(record) {
    await commit(record);
    // Leave a ticket that was opened while this one was still saving.
    setTicket((open) => (open === ticket ? null : open));
  }
  const cancel = () =>
    run(async () => {
      try {
        if (!isPeriodOpen(data, ticket.date))
          throw Error("This accounting period is not open.");
        await save({ ...ticket, status: "Cancelled" });
      } catch (err) {
        notifyError(err.message);
      }
    });

  return (
    <>
      <PageHeading title="Forex Dealer Desk">
        {can(AREA, "Create") && (
          <AddButton onClick={() => setTicket({})}>
            Add forex dealer desk
          </AddButton>
        )}
      </PageHeading>
      {!can(AREA, "Create") && (
        <p>Your role does not have the Create right for Forex desk.</p>
      )}
      <TransactionList
        view={VIEW.forexDesk}
        rows={app.deskRows}
        open={open}
        editable={editable}
        go={app.go}
        exportable={can(AREA, "Print")}
        busy={loading}
      />
      {ticket && (
        <Modal
          title={ticket.id ? "Edit forex dealer desk" : "Add forex dealer desk"}
          close={closeForm}
        >
          <div className="dealer">
            <TicketToolbar
              busy={cancelling}
              onView={
                ticket.status === "Posted"
                  ? () => {
                      // The record opens in its own dialog, so close this one.
                      closeForm();
                      app.show({ trade: ticket });
                    }
                  : null
              }
              onCancel={ticket.id && can(AREA, "Cancel") ? cancel : null}
            />
            {!loading && !banks.length && (
              <NoDeskAccount
                onOpenBanks={can("Banks") ? () => app.go(VIEW.banks) : null}
              />
            )}
            <DeskTicket
              record={ticket}
              data={data}
              banks={banks}
              save={save}
              canPost={can(AREA, "Post")}
            />
          </div>
        </Modal>
      )}
    </>
  );
}
