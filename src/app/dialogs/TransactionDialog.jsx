import React from "react";
import { nextId } from "../../pages/transactions/transactionConfig.js";
import { OtherRecord } from "../../pages/transactions/components/OtherRecord.jsx";
import { Trade } from "../../pages/transactions/components/Trade.jsx";
import { TTPayment } from "../../pages/payments/components/TTPayment.jsx";
import { Transfer } from "../../pages/transfers/components/Transfer.jsx";
import { useApp } from "../AppContext.js";

// The form for a transaction: TT payments and double-entry transfers have their
// own. Older one-rate transfers, saved without debit lines, still use Trade.
function formFor(record) {
  if (record.other) return OtherRecord;
  if (record.type === "TT payment") return TTPayment;
  if (record.type === "Bank transfer") {
    const doubleEntry = !record.id || record.debit || record.debits;
    return doubleEntry ? Transfer : Trade;
  }
  // Server transfers always use the double-entry form, including View.
  if (record.type === "Transfer")
    return !record.id || record.apiId || record.debit || record.debits
      ? Transfer
      : Trade;
  return Trade;
}

// Transactions open from many pages, so their dialog lives in the shell. It must
// stay a direct child of .app: the print styles hide everything else there.
export function TransactionDialog() {
  const app = useApp();
  const { modal, close, data, can, user, commit, addBeneficiary } = app;
  const { api, catalogs, lists } = app;
  const record = modal?.trade;
  if (!record) return null;
  const Form = formFor(record);
  // The form reads banks from GenericList, kept on the Banks list as well as the workspace.
  const banks = lists.Banks?.length ? lists.Banks : data.Banks;
  return (
    <Form
      record={record}
      data={{ ...data, Banks: banks }}
      can={can}
      actor={user.Username}
      proposedId={record.id || nextId(data.rows)}
      close={close}
      commit={commit}
      searchAccounts={api ? catalogs.searchAccounts : undefined}
      searchTransGlCodes={api ? catalogs.searchTransGlCodes : undefined}
      // Keep the payment open after adding a beneficiary from inside it.
      add={(beneficiary) => addBeneficiary(beneficiary, true)}
    />
  );
}
