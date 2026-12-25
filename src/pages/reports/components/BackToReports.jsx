import React from "react";
import { ArrowLeft } from "lucide-react";

export function BackToReports({ onClick }) {
  return (
    <button className="back" onClick={onClick}>
      <ArrowLeft />
      Accounts reports
    </button>
  );
}
