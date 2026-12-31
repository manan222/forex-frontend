import React from "react";
import { FileX } from "lucide-react";
import { PageMessage } from "../../../components/PageMessage.jsx";

// In place of a report that cannot be shown. `title` is its name when it is
// assigned to the user but this app does not have it, else null.
export function ReportMissing({ title, back }) {
  return (
    <PageMessage
      Icon={FileX}
      title={title || "Report not available"}
      text={
        title
          ? "This report is not available in the app yet."
          : "This report is not assigned to you, or your reports could not be loaded. Reload the page or ask an administrator to check your role."
      }
    >
      <button className="primary" onClick={back}>
        Back to reports
      </button>
    </PageMessage>
  );
}
