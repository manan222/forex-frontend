// Build the customer submission PDF now and return a function that downloads
// it, so the file is only offered after the payment has been saved.
export async function prepareSubmission(payment) {
  const { submissionPDF, logoBytes } =
    await import("../../documents/documentPDF.js");
  const pdf = submissionPDF(payment, await logoBytes());
  const bytes = pdf.output("blob");
  return () => {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(bytes);
    a.download = "Delta-TT-submission-" + payment.id + ".pdf";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 30000);
  };
}
