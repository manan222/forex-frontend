import React from "react";
import { ArrowLeft, ShieldAlert } from "lucide-react";
import { PageMessage } from "../../components/PageMessage.jsx";

// Shown inside the shell when the page exists but the user's roles do not
// grant it. `onBack` is null when the roles grant no page to go back to.
export function NoAccess({ page, onBack }) {
  return (
    <PageMessage
      Icon={ShieldAlert}
      title="Access denied"
      text={`Your role does not allow you to open ${page}. Ask your administrator if you need access.`}
    >
      {onBack && (
        <button type="button" className="primary" onClick={onBack}>
          <ArrowLeft /> Back to dashboard
        </button>
      )}
    </PageMessage>
  );
}
