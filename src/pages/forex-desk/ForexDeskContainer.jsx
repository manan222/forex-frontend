import React, { useState } from "react";
import { useApp, usePageData } from "../../app/AppContext.js";
import { VIEW } from "../../app/views.js";
import { AddButton } from "../../components/AddButton.jsx";
import { Modal } from "../../components/Modal.jsx";
import { notifyError } from "../../components/notify.js";
import { PageHeading } from "../../components/PageHeading.jsx";
import { useBusy } from "../../components/useBusy.js";
import { TransactionList } from "../transactions/components/TransactionList.jsx";
import { DeskRow, deskColumns, deskExport } from "./components/DeskRow.jsx";
import { DeskTicket } from "./components/DeskTicket.jsx";
import { NoDeskAccount } from "./components/NoDeskAccount.jsx";
import { TicketToolbar } from "./components/TicketToolbar.jsx";
import {
  AREA,
  bankKey,
  canEditTicket,
  foreignKey,
  isForeign,
  isPeriodOpen,
  isSettlement,
  settlementAccounts,
  settlementKey,
} from "./deskRules.js";

// The list of desk tickets. Adding or editing one opens the form in a dialog.
export function ForexDeskContainer() {
  const app = useApp();
  const { api, can, commit, loading } = app;
  const data = usePageData("Banks");
  // Null closes the dialog, {} is a new ticket, a record the one being edited.
  const [ticket, setTicket] = useState(null),
    [cancelling, run] = useBusy();
  // Keep the account of an old ticket, even after it was switched off.
  const offered = (allowed, saved) =>
    data.Banks.filter(
      (b) =>
        (b.Status !== "Inactive" && allowed(b)) ||
        (ticket?.id && bankKey(b) === saved),
    );
  const banks = offered(isForeign, foreignKey(ticket || {}));
  const settlementBanks = settlementAccounts(
    offered(isSettlement, settlementKey(ticket || {})),
    api,
  );
  const editable = (row) => canEditTicket(row, can);

  const closeForm = () => setTicket(null);
  async function add() {
    const ready = await app.load(
      async () => {
        await app.readLists("Forex buy");
        return true;
      },
      { title: "Add forex dealer desk" },
    );
    if (ready) setTicket({});
  }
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
          <AddButton onClick={add}>Add forex dealer desk</AddButton>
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
        headings={deskColumns}
        Row={DeskRow}
        fields={deskExport}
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
            {!loading && !(banks.length && settlementBanks.length) && (
              <NoDeskAccount
                foreign={!banks.length}
                settlement={!settlementBanks.length}
                onOpenBanks={can("Banks") ? () => app.go(VIEW.banks) : null}
              />
            )}
            <DeskTicket
              record={ticket}
              data={data}
              banks={banks}
              settlementBanks={settlementBanks}
              save={save}
              canPost={can(AREA, "Post")}
            />
          </div>
        </Modal>
      )}
    </>
  );
}
