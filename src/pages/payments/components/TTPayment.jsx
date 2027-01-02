import React, { useState } from "react";
import {
  authorise,
  baseOf,
  beneficiaryDetails,
  price as priceOf,
  remitterBankOf,
  remitterBanks,
  remitterChoices,
  remitterFields,
} from "../../../commonFunctions/tt.js";
import { isIn } from "../../../commonFunctions/countryCurrencies.js";
import { countryOf } from "../../../services/banks.js";
import { fieldsOf } from "../../../components/Field.jsx";
import { Modal } from "../../../components/Modal.jsx";
import { notifySuccess } from "../../../components/notify.js";
import { useAttempt } from "../../../components/useAttempt.js";
import { BeneficiaryForm } from "../../beneficiaries/components/BeneficiaryForm.jsx";
import { prepareSubmission } from "../submission.js";
import {
  changePayment,
  debitAccounts,
  eligibleCompanies,
  initialPayment,
  initialSendAmount,
  isPeriodOpen,
  receiveAmount,
  shownRate,
  withBeneficiary,
} from "../ttForm.js";
import { Steps } from "./Steps.jsx";
import { TTActions } from "./TTActions.jsx";
import { TTEntry } from "./TTEntry.jsx";
import { TTRecipient } from "./TTRecipient.jsx";
import { TTRecord } from "./TTRecord.jsx";
import { TTReview } from "./TTReview.jsx";

// TT payment through its whole life: entry, review, client debit, USD funding
// and the final confirmation. Rules and pricing are in commonFunctions/tt.js.
export function TTPayment({
  record: opened,
  proposedId,
  data,
  can,
  actor,
  close,
  commit,
  add,
}) {
  const [record] = useState(() => withBeneficiary(opened, data));
  const [r, setPayment] = useState(() => initialPayment(record, data)),
    // The user types what is sent. `r.amount` keeps what is received.
    [sendAmount, setSendAmount] = useState(() => initialSendAmount(record)),
    [review, setReview] = useState(null),
    [adding, setAdding] = useState(false);
  const { error, warn, busy, attempt } = useAttempt();

  const waiting = r.status === "Pending" || r.status === "Funding",
    approved = r.status === "Approved";
  const edit = !r.id || (r.status === "Draft" && can("Payments", "Edit"));
  const authoriser = can("Approvals") && can("Approvals", "Approve");
  const country = countryOf(data, r.destination);
  const senders = remitterChoices(data, r.date);
  const beneficiaries = data.Beneficiaries.filter(
      (b) =>
        b.Company === r.company &&
        isIn(b, r.destination, data) &&
        b.Currency === r.currency,
    ),
    beneficiary = beneficiaries.find((b) => b.Name === r.beneficiary);
  const price = priceOf(r);
  // The saved payment with the currency chosen here, if it had none.
  const paid = { ...record, target: r.target, targetUnsure: !r.target };

  function change(key, value) {
    if (value === r[key]) return;
    const next = changePayment(r, key, value, data);
    if (next.amount !== r.amount) setSendAmount("");
    setPayment(next);
    warn("");
  }
  function chooseDebit(value) {
    const account = debitAccounts(data, r.target).find(
      (row) => row.value === value,
    );
    if (!account) return;
    const next = {
      ...r,
      company: account.company,
      companyId: 0, // Belongs to the company chosen before.
      beneficiary: "",
      beneficiaryId: 0,
    };
    // Another client in the same currency keeps the quote already entered.
    if (account.currency !== r.target) {
      Object.assign(next, {
        target: account.currency,
        rate: account.currency === r.currency ? 1 : "",
        fee: "",
        amount: "",
        internalRate: account.currency === "USD" ? 1 : "",
      });
      setSendAmount("");
    }
    setPayment(next);
    warn("");
  }
  // The dropdown carries the GL account. The payment keeps it, the bank name and
  // the account title that prints as the sender.
  function chooseRemitter(accountId) {
    const bank = remitterBanks(data, r.date).find(
      (b) => String(b.accountId) === accountId,
    );
    setPayment({ ...r, ...remitterFields(bank) });
    warn("");
  }
  function changeSendAmount(value) {
    setSendAmount(value);
    setPayment((prev) => ({
      ...prev,
      amount: receiveAmount(value, shownRate(prev), prev.currency),
    }));
  }
  function changeRate(value) {
    const shown =
      r.currency === r.target ? 1 : Number(value) > 0 ? Number(value) : "";
    setPayment({
      ...r,
      rate: shown === "" ? "" : 1 / shown,
      amount: receiveAmount(sendAmount, shown, r.currency),
    });
  }
  const field = fieldsOf(r, change);

  // Check the entry and return the instruction to save. Throws the reason.
  function buildInstruction(status) {
    if (
      !edit ||
      !["Draft", "Pending"].includes(status) ||
      !can("Payments", r.id ? "Edit" : "Create") ||
      (status === "Pending" && !can("Payments", "Post"))
    )
      throw Error("This action is unavailable.");
    if (!isPeriodOpen(data, r.date))
      throw Error("This accounting period is not open.");
    if (
      !beneficiary ||
      !eligibleCompanies(data, r.target).some((c) => c.Name === r.company)
    )
      throw Error("Select a registered company and beneficiary.");
    const remitter = remitterBankOf(data, r, r.date);
    if (!remitter)
      throw Error(
        "Choose an active " + baseOf(data) + " TT account as the remitter.",
      );
    if (!r.invoice?.trim()) throw Error("Enter an invoice reference.");
    if (
      r.fee === "" ||
      price.principal <= 0 ||
      !Number.isSafeInteger(price.total)
    )
      throw Error("Check the amount and conversion rates.");
    return {
      ...r,
      ...beneficiaryDetails(beneficiary),
      // The remitter is the account that funds the payment as well, so its id
      // is saved as FundingBank from entry onwards.
      ...remitterFields(remitter),
      countryCode: r.destination,
      invoice: r.invoice?.trim() || "",
      status,
      targetUnsure: false,
      ttVersion: 2,
    };
  }
  function submit(e) {
    e.preventDefault();
    const action = e.nativeEvent.submitter?.value;
    attempt(async () => {
      if (action === "authorise" && authoriser && waiting)
        return commit(authorise(paid, r, data, actor));
      const instruction = buildInstruction(action);
      if (action === "Draft") return commit(instruction);
      warn("");
      setReview({ ...instruction, id: proposedId });
    });
  }
  const confirm = () =>
    attempt(async () => {
      // Build the PDF first, so a failure there submits nothing.
      const download = await prepareSubmission(review);
      await commit(review);
      download();
    });
  const cancel = () =>
    attempt(async () => {
      if (!isPeriodOpen(data, r.date))
        throw Error("This accounting period is not open.");
      await commit({ ...record, status: "Cancelled" });
    });
  const submissionPDF = () =>
    attempt(async () => {
      (await prepareSubmission(paid))();
      notifySuccess("Submission PDF downloaded");
    }, "Could not download the submission PDF. Please try again.");
  const receiptPDF = () =>
    attempt(async () => {
      const { downloadReceipt } =
        await import("../../../documents/documentPDF.js");
      await downloadReceipt(r);
      notifySuccess("Confirmation PDF downloaded");
    }, "Unable to generate the confirmation.");

  if (review)
    return (
      <TTReview
        payment={review}
        busy={busy}
        error={error}
        onBack={() => {
          warn("");
          setReview(null);
        }}
        onConfirm={confirm}
      />
    );
  if (adding)
    return (
      <Modal
        key="beneficiary"
        wide
        title="Add beneficiary"
        close={() => setAdding(false)}
      >
        <BeneficiaryForm
          data={data}
          company={r.company}
          destination={r.destination}
          receiving={r.currency}
          back={() => setAdding(false)}
          save={async (saved) => {
            await add(saved);
            setPayment({ ...r, beneficiary: saved.Name });
            setAdding(false);
          }}
        />
      </Modal>
    );
  return (
    <Modal
      key="payment"
      wide
      title={
        (approved ? "TT payment confirmation" : "TT payment") +
        (r.id ? " · " + r.id : "")
      }
      close={close}
    >
      <form onSubmit={submit} className="tt" onChange={() => warn("")}>
        {!edit && waiting && <Steps step={r.status === "Pending" ? 1 : 2} />}
        {edit ? (
          <>
            <TTEntry
              payment={r}
              data={data}
              field={field}
              sendAmount={sendAmount}
              senders={senders}
              price={price}
              onChange={change}
              onDebit={chooseDebit}
              onSendAmount={changeSendAmount}
              onRate={changeRate}
              onRemitter={chooseRemitter}
            />
            <TTRecipient
              payment={r}
              field={field}
              country={country}
              beneficiaries={beneficiaries}
              beneficiary={beneficiary}
              onAdd={
                can("Beneficiaries", "Create") ? () => setAdding(true) : null
              }
            />
          </>
        ) : (
          <TTRecord
            payment={r}
            data={data}
            authoriser={authoriser}
            valued={record.internalRate > 0}
            field={field}
            onTarget={
              record.targetUnsure
                ? (target) =>
                    setPayment({
                      ...r,
                      target,
                      internalRate: target === "USD" ? 1 : "",
                    })
                : null
            }
          />
        )}
        {error && <p role="alert">{error}</p>}
        <TTActions
          payment={r}
          edit={edit}
          authoriser={authoriser}
          can={can}
          busy={busy}
          onCancel={cancel}
          onSubmissionPDF={submissionPDF}
          onReceiptPDF={receiptPDF}
        />
      </form>
    </Modal>
  );
}
