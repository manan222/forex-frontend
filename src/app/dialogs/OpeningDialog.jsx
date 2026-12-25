import React from "react";
import { Spinner } from "../../components/Loaders.jsx";
import { Modal } from "../../components/Modal.jsx";

// Stands in for a dialog while its record loads. The form then replaces it.
export function OpeningDialog({ title, wide, close }) {
  return (
    <Modal title={title} wide={wide} close={close}>
      <div className="modal-busy">
        <Spinner label="Loading record" />
      </div>
    </Modal>
  );
}
