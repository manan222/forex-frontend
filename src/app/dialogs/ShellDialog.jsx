import React from "react";
import { Modal } from "../../components/Modal.jsx";
import { useApp } from "../AppContext.js";
import { ChangePassword } from "./ChangePassword.jsx";
import { ExchangeRates } from "./ExchangeRates.jsx";
import { NewTransaction } from "./NewTransaction.jsx";
import { Profile } from "./Profile.jsx";
import { WorkspaceSearch } from "./WorkspaceSearch.jsx";

// Dialogs any page can open by name with show("search"), show("rates") …
const dialogs = {
  new: ["New transaction", NewTransaction],
  rates: ["Exchange rates", ExchangeRates],
  profile: ["Demo workspace", Profile],
  search: ["Search workspace", WorkspaceSearch],
};

export function ShellDialog() {
  const { modal, close } = useApp();
  if (modal === "password") return <ChangePassword />; // Brings its own dialog.
  if (typeof modal !== "string" || !dialogs[modal]) return null;
  const [title, Content] = dialogs[modal];
  return (
    <Modal title={title} close={close}>
      <Content />
    </Modal>
  );
}
