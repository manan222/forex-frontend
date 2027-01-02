import React from "react";
import { useApp } from "../../app/AppContext.js";
import { PageHeading } from "../../components/PageHeading.jsx";
import { TTGuide } from "../payments/components/TTGuide.jsx";
import { TTPaymentsPanel } from "../payments/components/TTPaymentsPanel.jsx";

// TT payments by approval status, in the same columns as the Payments listing.
// Opening one shows its next authorisation.
export function ApprovalsContainer() {
  const { title } = useApp();
  return (
    <>
      <PageHeading title={title} />
      <TTGuide />
      <TTPaymentsPanel />
    </>
  );
}
