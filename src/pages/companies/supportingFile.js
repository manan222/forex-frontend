import { documentStore } from "../../services/companyFiles.js";
import { notifyError } from "../../components/notify.js";

// Supporting PDFs are kept in this browser (IndexedDB). The server stores only
// their name and path.

// Store a chosen file and return the attachment to save with the company.
export async function storePdf(file) {
  // Check the content too: any file can be renamed to .pdf.
  const isPdf =
    /\.pdf$/i.test(file.name) &&
    (await file.slice(0, 5).text()).startsWith("%PDF-");
  if (!isPdf) throw Error("Choose a valid PDF file.");
  const id = crypto.randomUUID();
  await documentStore("put", id, file);
  return { id, name: file.name };
}

// Cleaning up a file must never fail the save it belongs to.
export const removePdf = (id) => documentStore("delete", id).catch(() => {});

export async function downloadPdf(attachment) {
  try {
    if (/^https?:\/\//i.test(attachment.filePath || "")) {
      window.open(attachment.filePath, "_blank", "noopener,noreferrer");
      return;
    }
    // Once saved, the server may return the local key as its file path.
    const keys = new Set(
      [attachment.id, attachment.fileId, attachment.filePath].filter(Boolean),
    );
    let file = null;
    for (const key of keys) {
      file = await documentStore("get", key);
      if (file) break;
    }
    if (!file) throw Error("File not found");
    const link = document.createElement("a");
    link.href = URL.createObjectURL(file);
    link.download = attachment.name;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 30000);
  } catch {
    notifyError("This PDF is unavailable in this browser.");
  }
}
