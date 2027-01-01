import React, { useState } from "react";
import { useApp, usePageData } from "../../app/AppContext.js";
import { useStatusList } from "../../app/hooks/useStatusList.js";
import { VIEW } from "../../app/views.js";
import { AddButton } from "../../components/AddButton.jsx";
import { CancelButton } from "../../components/CancelButton.jsx";
import { Modal } from "../../components/Modal.jsx";
import { notifyError } from "../../components/notify.js";
import { PageHeading } from "../../components/PageHeading.jsx";
import { useBusy } from "../../components/useBusy.js";
import { downloadDeskPDF } from "../../documents/listPDF.js";
import { currencyCodes } from "../../commonFunctions/currencies.js";
import { listForexDesks } from "../../services/deltaApi.js";
import { TransactionList } from "../transactions/components/TransactionList.jsx";
import { DeskRow, deskColumns, deskExport } from "./components/DeskRow.jsx";
import { DeskTicket } from "./components/DeskTicket.jsx";
import { NoDeskAccount } from "./components/NoDeskAccount.jsx";
import {
  AREA,
  bankKey,
  canEditTicket,
  deskStatuses,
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
  // Null closes the dialog, {} is a new ticket, a record the draft being edited.
  const [ticket, setTicket] = useState(null),
    [cancelling, run] = useBusy();
  const [from, setFrom] = useState(""),
    [to, setTo] = useState(""),
    [currency, setCurrency] = useState("");
  const currencies = currencyCodes(data, currency);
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

  const [filtering, readStatus] = useStatusList("desks", (status) =>
    listForexDesks(app.latest.current, status),
  );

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
    // Posted and cancelled tickets open as a read-only record.
    if (!editable(row)) return app.open(row);
    const record = await app.readTransaction(row, {
      title: "Edit forex dealer desk",
    });
    if (!record) return;
    // Someone else can have posted the draft since it was listed.
    if (editable(record)) setTicket(record);
    else app.show({ trade: record });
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
          <AddButton onClick={add}>New Transaction</AddButton>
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
        busy={loading || filtering}
        statuses={deskStatuses}
        onStatus={readStatus}
        headings={deskColumns}
        Row={DeskRow}
        fields={deskExport}
        match={(row) =>
          (!from || (row.date && row.date >= from)) &&
          (!to || (row.date && row.date <= to)) &&
          (!currency || row.currency === currency)
        }
        toolbar={
          <div className="filters">
            <label>
              From
              <input
                type="date"
                value={from}
                onChange={(e) => setFrom(e.target.value)}
              />
            </label>
            <label>
              To
              <input
                type="date"
                value={to}
                onChange={(e) => setTo(e.target.value)}
              />
            </label>
            <label>
              Currency
              <select
                value={currency}
                onChange={(e) => setCurrency(e.target.value)}
              >
                <option value="">All currencies</option>
                {currencies.map((code) => (
                  <option key={code} value={code}>
                    {code}
                  </option>
                ))}
              </select>
            </label>
            <button
              type="button"
              className="outline"
              disabled={!from && !to}
              onClick={() => {
                setFrom("");
                setTo("");
              }}
            >
              Clear dates
            </button>
          </div>
        }
        exportPdf={(rows) =>
          downloadDeskPDF(rows).catch((err) => notifyError(err.message))
        }
      />
      {ticket && (
        <Modal
          title={ticket.id ? "Edit forex dealer desk" : "Add forex dealer desk"}
          close={closeForm}
        >
          <div className="dealer">
            {ticket.id && can(AREA, "Cancel") && (
              <div className="desk-toolbar">
                <CancelButton busy={cancelling} onCancel={cancel} />
              </div>
            )}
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
