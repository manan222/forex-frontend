import React from "react";
import { Building2, Download, UserRound } from "lucide-react";
import { downloadPdf } from "../supportingFile.js";
import { Wallets } from "./Wallets.jsx";

export function CompanyCard({ company, wallets, balances, onEdit }) {
  const individual = company.Type === "Individual";
  return (
    <div className="company-card">
      <div className="company-info">
        <span className="company-icon">
          {individual ? <UserRound /> : <Building2 />}
        </span>
        <div>
          <h2>{company.Name}</h2>
          <small>
            {company.Code} · {individual ? "Individual" : "Company"}
          </small>
        </div>
        <div>
          <b>{company.Customer || company.Director}</b>
          <small>
            {[company.Mobile, company.Country].filter(Boolean).join(" · ")}
          </small>
        </div>
        <div className="flex">
          {company.attachment && (
            <button
              aria-label={"Download PDF for " + company.Name}
              data-tooltip={company.attachment.name}
              onClick={() => downloadPdf(company.attachment)}
            >
              <Download />
              PDF
            </button>
          )}
          {onEdit && (
            <button className="outline" onClick={() => onEdit(company)}>
              Edit account
            </button>
          )}
        </div>
      </div>
      <Wallets name={company.Name} wallets={wallets} balances={balances} />
    </div>
  );
}
