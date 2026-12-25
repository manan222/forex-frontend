import React from "react";
import { Download, Paperclip } from "lucide-react";
import { downloadPdf } from "../supportingFile.js";

export function SupportingFile({ attachment, onChoose, onRemove }) {
  return (
    <div className="company-file">
      <label>
        <Paperclip />
        Supporting PDF (optional)
        <input
          type="file"
          accept=".pdf,application/pdf"
          onChange={(e) => onChoose(e.target.files[0])}
        />
      </label>
      <small>
        Incorporation certificate or other supporting document. Stored in this
        browser only.
      </small>
      {attachment && (
        <div className="flex">
          <button type="button" onClick={() => downloadPdf(attachment)}>
            <Download />
            {attachment.name}
          </button>
          <button type="button" onClick={onRemove}>
            Remove
          </button>
        </div>
      )}
    </div>
  );
}
