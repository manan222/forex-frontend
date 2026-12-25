import React from "react";
import { childrenOf, lineage } from "../../../commonFunctions/chart.js";
import { Modal } from "../../../components/Modal.jsx";
import { LevelGrid } from "./LevelGrid.jsx";

// Level 5 accounts under one level 4 account. Only these take postings.
export function PostingAccounts({ parent, data, close, ...grid }) {
  return (
    <Modal
      wide
      title={"Level 5 · " + parent.Code + " " + parent.Name}
      close={close}
    >
      <div className="fields lineage">
        {lineage(data, parent.Code).map((account) => (
          <label key={account.Code}>
            <span className="label-text">Level {account.Level}</span>
            <input readOnly value={account.Code + " · " + account.Name} />
          </label>
        ))}
      </div>
      <LevelGrid
        level={5}
        parent={parent}
        rows={childrenOf(data, parent.Code)}
        filters
        {...grid}
      />
      <footer>
        <button type="button" onClick={close}>
          Close
        </button>
      </footer>
    </Modal>
  );
}
