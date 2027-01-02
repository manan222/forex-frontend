import React, { useState } from "react";
import { useApp } from "../../app/AppContext.js";
import { PageHeading } from "../../components/PageHeading.jsx";
import { NewTransferButton } from "./components/NewTransferButton.jsx";
import { TransfersPanel } from "./components/TransfersPanel.jsx";

export function TransfersContainer() {
  const { title } = useApp();
  const [kind, setKind] = useState("JV");
  return (
    <>
      <PageHeading title={title} fast>
        <NewTransferButton transferType={kind} />
      </PageHeading>
      <TransfersPanel kind={kind} onKind={setKind} />
    </>
  );
}
