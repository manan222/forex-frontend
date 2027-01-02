import React from "react";
import { Modal } from "../../../components/Modal.jsx";
import { day } from "../../../staticData/data.js";
import { money } from "../transactionConfig.js";
import { RecordCard } from "./RecordCard.jsx";

// A transaction of a type the app has no screen for. Only what the Transactions
// listing holds is known, so it can be viewed and nothing else.
export function OtherRecord({ record, close }) {
  return (
    <Modal title={record.type} close={close}>
      <RecordCard
        amount={money(record)}
        state={record.status}
        facts={[
          ["Trans type", record.type],
          ["Transaction date", record.date && day(record.date)],
          ["Document No.", record.transNum],
          ["Narration", record.note],
        ]}
      />
    </Modal>
  );
}
