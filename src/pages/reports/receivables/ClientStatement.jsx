import React from "react";
import { FileDown } from "lucide-react";
import { day, fmt } from "../../../staticData/data.js";
import { bands, signed } from "../../../commonFunctions/ageing.js";
import { DocumentTotals, Letterhead } from "../../../documents/Letterhead.jsx";
import { Modal } from "../../../components/Modal.jsx";
import { MovementTable } from "./MovementTable.jsx";

// Debits when sign is 1, credits when it is -1, in the account's own currency.
const movementTotal = (account, sign) =>
  fmt(
    account.movements.reduce(
      (total, line) => total + Math.max(0, sign * line.units),
      0,
    ) / 100,
  );

function StatementAccount({ account }) {
  return (
    <div>
      <h2>{account.currency} statement</h2>
      <DocumentTotals
        items={[
          ["Opening", signed(account.opening)],
          ["Debits", movementTotal(account, 1)],
          ["Credits", movementTotal(account, -1)],
          ["Closing", signed(account.balance)],
        ]}
      />
      <MovementTable account={account} />
      <h2>Outstanding debits by age · {account.currency}</h2>
      <div className="statement-age">
        {bands.map((band, i) => (
          <div key={band}>
            <small>{band}</small>
            <b>{fmt(account.original[i] / 100)}</b>
          </div>
        ))}
      </div>
    </div>
  );
}

export function ClientStatement({
  client,
  from,
  to,
  error,
  busy,
  onDownload,
  close,
}) {
  return (
    <Modal wide title={client.name} close={close}>
      <div className="statement">
        <Letterhead label="Client statement · Demo" />
        <small>
          {client.code} · {client.country} · {day(from)} – {day(to)}
        </small>
        {client.accounts.map((account) => (
          <StatementAccount key={account.currency} account={account} />
        ))}
        {error && <p role="alert">{error}</p>}
        {onDownload && (
          <footer>
            <button
              className="primary"
              onClick={() => onDownload(client)}
              disabled={busy}
            >
              <FileDown />
              Download PDF
            </button>
          </footer>
        )}
      </div>
    </Modal>
  );
}
