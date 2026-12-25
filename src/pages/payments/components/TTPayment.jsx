import React, { useState } from "react";
import {
  authorise,
  beneficiaryDetails,
  price as priceOf,
} from "../../../commonFunctions/tt.js";
import { countries } from "../../../services/banks.js";
import { Field } from "../../../components/Field.jsx";
import { Modal } from "../../../components/Modal.jsx";
import { notifySuccess, toastOnFail } from "../../../components/notify.js";
import { useBusy } from "../../../components/useBusy.js";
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
  senderOptions,
  shownRate,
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
  record,
  proposedId,
  data,
  can,
  actor,
  close,
  commit,
  add,
}) {
  const [r, setPayment] = useState(() => initialPayment(record, data)),
    // The user types what is sent. `r.amount` keeps what is received.
    [sendAmount, setSendAmount] = useState(() => initialSendAmount(record)),
    [review, setReview] = useState(null),
    [adding, setAdding] = useState(false),
    [error, setError] = useState(""),
    [busy, run] = useBusy();
  const warn = toastOnFail(setError);

  const waiting = r.status === "Pending" || r.status === "Funding",
    approved = r.status === "Approved";
  const edit = !r.id || (r.status === "Draft" && can("Payments", "Edit"));
  const authoriser = can("Approvals") && can("Approvals", "Approve");
  const country = countries[r.destination];
  const senders = senderOptions(data, r.date);
  const beneficiaries = data.Beneficiaries.filter(
      (b) =>
        b.Company === r.company &&
        b.Country === country?.[0] &&
        b.Currency === r.currency,
    ),
    beneficiary = beneficiaries.find((b) => b.Name === r.beneficiary);
  const price = priceOf(r);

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
    const next = { ...r, company: account.company, beneficiary: "" };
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
  const field = (key, label, props = {}) => (
    <Field
      label={label}
      value={r[key]}
      onChange={(value) => change(key, value)}
      {...props}
    />
  );

  // Run one save and show its error in the form.
  const attempt = (task, fallback) =>
    run(async () => {
      try {
        await task();
      } catch (err) {
        warn(fallback || err.message);
      }
    });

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
    if (!senders.includes(r.sender))
      throw Error("Choose an active bank account title for the sender.");
    if (
      r.fee === "" ||
      price.principal <= 0 ||
      !Number.isSafeInteger(price.total)
    )
      throw Error("Check the amount and conversion rates.");
    return {
      ...r,
      ...beneficiaryDetails(beneficiary),
      countryCode: r.destination,
      invoice: r.invoice?.trim() || "",
      status,
      ttVersion: 2,
      bank: undefined, // Chosen at the second authorisation.
    };
  }
  function submit(e) {
    e.preventDefault();
    const action = e.nativeEvent.submitter?.value;
    attempt(async () => {
      if (action === "authorise" && authoriser && waiting)
        return commit(authorise(record, r, data, actor));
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
      (await prepareSubmission(record))();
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
              savedMode={record.mode}
              onChange={change}
              onDebit={chooseDebit}
              onSendAmount={changeSendAmount}
              onRate={changeRate}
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
            field={field}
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
