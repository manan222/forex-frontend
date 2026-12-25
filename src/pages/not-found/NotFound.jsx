import React from "react";
import { ArrowLeft, SearchX } from "lucide-react";
import { PageMessage } from "../../components/PageMessage.jsx";

// Shown inside the shell when the address belongs to no page.
export function NotFound({ onBack }) {
  return (
    <PageMessage
      Icon={SearchX}
      title="Page not found"
      text="The address you entered does not exist. Check it and try again."
    >
      <button type="button" className="primary" onClick={onBack}>
        <ArrowLeft /> Back to dashboard
      </button>
    </PageMessage>
  );
}
