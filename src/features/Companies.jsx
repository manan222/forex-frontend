import { lov } from "../domain/lists.js";
import { documentStore } from "../services/companyFiles.js";
import React, { useState, useMemo } from "react";
import {
  Building2,
  UserRound,
  Paperclip,
  Download,
  Check,
  ChevronDown,
  X,
} from "lucide-react";
import { codes, rates, dateKey, fmt, accountLabel } from "../demo/data.js";
import { journal, balances, clientName } from "../domain/ledger.js";
import { CardSkeleton } from "../components/Loaders.jsx";
import { notifyError, toastOnFail } from "../components/notify.js";

const frequent = ["USD", "UGX", "AED", "EUR", "GBP", "CNY", "JPY"];
const names = new Intl.DisplayNames(["en"], { type: "currency" });
async function download(attachment) {
  try {
    if (/^https?:\/\//i.test(attachment?.filePath || "")) {
      window.open(attachment.filePath, "_blank", "noopener,noreferrer");
      return;
    }
    const keys = [attachment?.id, attachment?.fileId, attachment?.filePath].filter(
      (key, index, list) => key && list.indexOf(key) === index,
    );
    let file = null;
    for (const key of keys) {
      file = await documentStore("get", key);
      if (file) break;
    }
    if (!file) throw Error();
    const link = document.createElement("a");
    link.href = URL.createObjectURL(file);
    link.download = attachment.name;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 30000);
  } catch {
    notifyError("This PDF is unavailable in this browser.");
  }
}
function nextCode(list) {
  let n = list.length + 1;
  while (
    list.some(
      (c) =>
        c.Code.toUpperCase() === "DELTA-CUST-" + String(n).padStart(3, "0"),
    )
  )
    n++;
  return "DELTA-CUST-" + String(n).padStart(3, "0");
}
export function CompanyForm({
  data,
  row = {},
  Modal,
  Field,
  close,
  update,
  save,
}) {
  const editing = !!(row.id || row.companyId || row.Name);
  const [v, set] = useState(() => ({
    ...row,
    Type: row.Type === "Business" ? "Company" : row.Type,
    Customer: row.Customer || row.Director || "",
    "Credit limit":
      row["Credit limit"] != null &&
      row["Credit limit"] !== "" &&
      row.limitCurrency !== "USD"
        ? +(row["Credit limit"] / 3675.5).toFixed(2)
        : row["Credit limit"],
    limitCurrency: "USD",
    Code: row.Code || nextCode(data.Companies),
    "Opening date": row["Opening date"] || dateKey(),
    Currencies: row.Currencies || [],
    files: row.files || [],
    attachment: row.attachment || row.files?.[0] || null,
  }));
  const [file, attach] = useState(null),
    [error, setError] = useState(""),
    warn = toastOnFail(setError),
    [busy, wait] = useState(false);
  function change(k, value) {
    set({ ...v, [k]: value });
    warn("");
  }
  const field = (key, label, props = {}) => (
    <Field
      label={label}
      optional={key === "Email" || key === "Credit limit"}
      value={v[key]}
      onChange={(x) => change(key, x)}
      {...props}
    />
  );
  const fixed = (c) => row.Currencies?.some((x) => x.currency === c);
  const chosen = (c) => v.Currencies.some((x) => x.currency === c);
  function toggle(currency) {
    if (!currency || fixed(currency)) return;
    change(
      "Currencies",
      chosen(currency)
        ? v.Currencies.filter((x) => x.currency !== currency)
        : [...v.Currencies, { currency, balance: 0 }],
    );
  }
  async function submit(e) {
    e.preventDefault();
    if (busy) return;
    const company = Object.fromEntries(
      Object.entries(v).map(([k, x]) => [
        k,
        typeof x === "string" ? x.trim() : x,
      ]),
    );
    if (
      ["Name", "Customer", "Address", "Country", "Mobile", "Type"].some(
        (k) => !company[k],
      )
    )
      return warn("Complete all required customer details.");
    if (
      !/^[+()\d. -]+$/.test(company.Mobile) ||
      company.Mobile.replace(/\D/g, "").length < 6
    )
      return warn("Enter a valid mobile number.");
    if (
      data.Companies.some(
        (c) =>
          c !== row &&
          c.Name.trim().toLowerCase() === company.Name.toLowerCase(),
      )
    )
      return warn("This account name is already registered.");
    if (!company.Currencies.length)
      return warn("Select at least one currency.");
    wait(true);
    let id;
    try {
      if (file) {
        if (
          !/\.pdf$/i.test(file.name) ||
          !(await file.slice(0, 5).text()).startsWith("%PDF-")
        ) {
          warn("Choose a valid PDF file.");
          return;
        }
        id = crypto.randomUUID();
        await documentStore("put", id, file);
        company.attachment = { id, name: file.name };
      }
      if (save) await save({ ...row, ...company }, editing);
      else
        update(
          {
            Companies: editing
              ? data.Companies.map((c) => (c === row ? company : c))
              : [company, ...data.Companies],
          },
          editing
            ? "Account updated"
            : company.Currencies.length === 1
              ? "Account created"
              : company.Currencies.length + " currency accounts created",
        );
      if (row.attachment && row.attachment.id !== company.attachment?.id)
        documentStore("delete", row.attachment.id).catch(() => {});
    } catch (err) {
      if (id) documentStore("delete", id).catch(() => {});
      warn(
        err.message ||
          "Unable to save locally. Check browser storage and try again.",
      );
    } finally {
      wait(false);
    }
  }
  const remaining = codes.filter((c) => !chosen(c)).sort();
  return (
    <Modal
      wide
      title={editing ? "Edit Company Account" : "Create company account"}
      close={() => !busy && close()}
    >
      <form className="company-form" onSubmit={submit}>
        <div className="company-intro">
          <h3>Customer details</h3>
          <small>{v.Code}</small>
        </div>
        <div className="fields">
          {field("Type", "Account type", {
            options: lov(
              data,
              "Account type",
              row.Type === "Business" ? "Company" : row.Type,
            ),
          })}
          {field("Name", "Account name", {
            readOnly: editing,
            placeholder: "Company or individual name",
          })}
          {field("Customer", "Customer name", { placeholder: "Full name" })}
          {field("Mobile", "Mobile number", {
            type: "tel",
            placeholder: "+256 700 000 000",
          })}
          {field("Address", "Address", {
            placeholder: "Street, building and city",
          })}
          {field("Country", "Country", {
            options: lov(data, "Country", row.Country),
          })}
          {field("Email", "Email (optional)", { type: "email" })}
          {field("Credit limit", "Credit limit · USD (optional)", {
            type: "amount",
          })}
        </div>
        <div className="company-intro">
          <h3>Currency accounts</h3>
          <small>{v.Currencies.length} selected</small>
        </div>
        <div className="currency-bar">
          {frequent.map((c) => (
            <button
              type="button"
              key={c}
              aria-pressed={chosen(c)}
              disabled={fixed(c)}
              onClick={() => toggle(c)}
            >
              {chosen(c) && <Check />}
              {c}
            </button>
          ))}
          <select
            aria-label="Add currency"
            value=""
            disabled={!remaining.length}
            onChange={(e) => toggle(e.target.value)}
          >
            <option value="">More currencies</option>
            {remaining.map((c) => (
              <option value={c} key={c}>
                {c} · {names.of(c)}
              </option>
            ))}
          </select>
        </div>
        <div className="company-preview" aria-live="polite">
          {!v.Currencies.length ? (
            <small>
              Select one or more currencies to open separate accounts.
            </small>
          ) : (
            v.Currencies.map(({ currency: c }) => (
              <span key={c}>
                {accountLabel(v.Name?.trim() || "Account name", c)}
                {!fixed(c) && (
                  <button
                    type="button"
                    aria-label={"Remove " + c}
                    onClick={() => toggle(c)}
                  >
                    <X />
                  </button>
                )}
              </span>
            ))
          )}
        </div>
        <div className="company-file">
          <label>
            <Paperclip />
            Supporting PDF (optional)
            <input
              type="file"
              accept=".pdf,application/pdf"
              onChange={(e) => {
                attach(e.target.files[0]);
                warn("");
              }}
            />
          </label>
          <small>
            Incorporation certificate or other supporting document. Stored in
            this browser only.
          </small>
          {v.attachment && (
            <div className="flex">
              <button type="button" onClick={() => download(v.attachment)}>
                <Download />
                {v.attachment.name}
              </button>
              <button type="button" onClick={() => change("attachment", null)}>
                Remove
              </button>
            </div>
          )}
        </div>
        {error && <p role="alert">{error}</p>}
        <footer>
          <button
            type="button"
            className="outline"
            onClick={close}
            disabled={busy}
          >
            Cancel
          </button>
          <button className="primary" disabled={busy}>
            {busy
              ? "Saving…"
              : editing
                ? "Edit account"
                : v.Currencies.length > 1
                  ? "Create " + v.Currencies.length + " accounts"
                  : "Create account"}
          </button>
        </footer>
      </form>
    </Modal>
  );
}
export function Companies({ data, can, edit, busy }) {
  const [query, search] = useState(""),
    [currency, filter] = useState("");
  const sums = useMemo(
    () => balances(journal(data).filter((l) => l.date <= dateKey())),
    [data],
  );
  const q = query.trim().toLowerCase();
  const list = data.Companies.map((c) => ({
    ...c,
    profile: c,
    wallets: (c.Currencies || []).filter(
      (x) =>
        (!currency || currency === x.currency) &&
        [
          c.Code,
          c.Name,
          c.Customer || c.Director,
          c.Mobile,
          c.Email,
          c.Country,
          accountLabel(c.Name, x.currency),
        ]
          .join(" ")
          .toLowerCase()
          .includes(q),
    ),
  })).filter(
    (c) =>
      c.wallets.length ||
      (!currency &&
        !(c.Currencies || []).length &&
        [c.Code, c.Name, c.Customer || c.Director, c.Mobile, c.Email, c.Country]
          .join(" ")
          .toLowerCase()
          .includes(q)),
  );
  return (
    <section className="company-list">
      <header>
        <input
          aria-label="Search companies"
          type="search"
          placeholder="Search accounts, name or mobile…"
          value={query}
          onChange={(e) => search(e.target.value)}
        />
        <select
          aria-label="Filter currency"
          value={currency}
          onChange={(e) => filter(e.target.value)}
        >
          <option value="">All currencies</option>
          {[...codes].sort().map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
      </header>
      {busy ? (
        <CardSkeleton />
      ) : (
      list.map((c) => (
        <div className="company-card" key={c.id || c.Code}>
          <div className="company-info">
            <span className="company-icon">
              {c.Type === "Individual" ? <UserRound /> : <Building2 />}
            </span>
            <div>
              <h2>{c.Name}</h2>
              <small>
                {c.Code} · {c.Type === "Individual" ? "Individual" : "Company"}
              </small>
            </div>
            <div>
              <b>{c.Customer || c.Director}</b>
              <small>{[c.Mobile, c.Country].filter(Boolean).join(" · ")}</small>
            </div>
            <div className="flex">
              {c.attachment && (
                <button
                  aria-label={"Download PDF for " + c.Name}
                  title={c.attachment.name}
                  onClick={() => download(c.attachment)}
                >
                  <Download />
                  PDF
                </button>
              )}
              {can("Companies", "Edit") && (
                <button className="outline" onClick={() => edit(c.profile)}>
                  Edit account
                </button>
              )}
            </div>
          </div>
          <Wallets key={query + currency} company={c} sums={sums} />
        </div>
      ))
      )}
      {!busy && !list.length && <p>No matching accounts.</p>}
    </section>
  );
}
function Wallets({ company: c, sums }) {
  const [all, expand] = useState(false);
  return (
    <>
      <div className="company-wallets">
        {c.wallets.slice(0, all ? undefined : 3).map(({ currency }) => {
          const amount =
            sums.find(
              (l) =>
                l.account === clientName(c.Name) && l.currency === currency,
            )?.units || 0;
          return (
            <div key={currency}>
              <small>{accountLabel(c.Name, currency)}</small>
              <strong>
                {currency} {fmt(Math.abs(amount) / 100)}
                {amount < 0 ? " Cr" : amount > 0 ? " Dr" : ""}
              </strong>
            </div>
          );
        })}
      </div>
      {c.wallets.length > 3 && (
        <button
          className="more-wallets"
          aria-expanded={all}
          onClick={() => expand(!all)}
        >
          {all ? "Show fewer" : "View all " + c.wallets.length + " accounts"}
          <ChevronDown />
        </button>
      )}
    </>
  );
}
