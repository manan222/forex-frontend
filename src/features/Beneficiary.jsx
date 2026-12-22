import { Req } from "../components/Form.jsx";
import { toastOnFail } from "../components/notify.js";
import React, { useState, useEffect, useMemo, useRef } from "react";
import { ArrowLeft, Search, Landmark, Check } from "lucide-react";
import { codes } from "../demo/data.js";
import {
  countries,
  canonical,
  validBic,
  bankMatches,
  lookupBank,
} from "../services/banks.js";

let loading;
function directory() {
  return (loading ??= Promise.all([
    fetch("/bic/branches.gz").then((r) => r.arrayBuffer()),
    import("fflate"),
  ])
    .then(([buffer, { gunzipSync, strFromU8 }]) => {
      const bytes = new Uint8Array(buffer);
      return JSON.parse(strFromU8(bytes[0] === 31 ? gunzipSync(bytes) : bytes));
    })
    .catch(() => {
      loading = null;
      return null;
    }));
}
const empty = {
  SWIFT: "",
  Bank: "",
  Branch: "",
  City: "",
  "Bank address": "",
  "Country code": "",
  Country: "",
};
const options = Object.entries(countries).sort((a, b) =>
  a[1][0].localeCompare(b[1][0]),
);
export function BeneficiaryForm({
  data,
  company,
  save,
  back,
  Field,
  destination,
  receiving,
  record,
}) {
  const [v, set] = useState({
    ...empty,
    "Country code": destination || record?.SWIFT?.slice(4, 6) || "",
    Company: company || "",
    Currency: receiving || "",
    ...record,
  });
  const [code, filter] = useState(
    destination || record?.["Country code"] || record?.SWIFT?.slice(4, 6) || "",
  );
  const [query, search] = useState(record?.SWIFT || ""),
    [rows, load] = useState([]),
    [err, setError] = useState(""),
    warn = toastOnFail(setError);
  const [open, toggle] = useState(false),
    [page, move] = useState(0),
    [active, highlight] = useState(-1);
  const [results, show] = useState([]),
    [busy, wait] = useState(false),
    [source, mark] = useState(record ? "Saved details" : "");
  const ref = useRef();
  const q = query.trim().toUpperCase();
  useEffect(() => {
    directory().then(load);
  }, []);
  const matches = useMemo(
    () => bankMatches(rows || [], code, q),
    [rows, code, q],
  );
  const size = 5;
  useEffect(() => {
    if (!open || q.length < 3) return;
    let current = true;
    const subset = matches.slice(page * size, page * size + size);
    show(subset);
    wait(true);
    const timer = setTimeout(async () => {
      await Promise.all(
        subset.map(async (b) => {
          const info = await lookupBank(b);
          if (current)
            show((list) =>
              list.map((x) =>
                x.SWIFT === b.SWIFT ? info || { ...b, missing: true } : x,
              ),
            );
        }),
      );
      if (current) wait(false);
    }, 350);
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [matches, page, open]);
  function changeQuery(text) {
    search(text);
    move(0);
    highlight(-1);
    show([]);
    toggle(true);
    mark("");
    warn("");
    set({ ...v, ...empty, Currency: receiving || "" });
  }
  function select(b) {
    if (!b || (!b.live && !b.missing)) return;
    const { missing, live, ...details } = b;
    set({ ...v, ...details });
    search(b.SWIFT);

    toggle(false);
    warn("");
    mark(
      live
        ? "Directory match"
        : b.Bank
          ? "Saved directory snapshot · Check the bank details"
          : "Manual entry",
    );
  }
  function field(key, label = key, props = {}) {
    return (
      <Field
        label={label}
        value={v[key]}
        onChange={(value) => set({ ...v, [key]: value })}
        {...props}
      />
    );
  }
  async function submit(e) {
    e.preventDefault();
    if (!source) return warn("Choose a bank from the search results.");
    const values = Object.fromEntries(
      Object.entries(v).map(([k, x]) => [
        k,
        typeof x === "string" ? x.trim() : x,
      ]),
    );
    if (
      !validBic(values.SWIFT) ||
      values.SWIFT.slice(4, 6) !== values["Country code"]
    )
      return warn("Check the bank country and SWIFT code.");
    if (
      [
        "Name",
        "Address",
        "City",
        "Bank",
        "Branch",
        "Account number",
        "Company",
        "Currency",
      ].some((k) => !values[k])
    )
      return warn("Complete the beneficiary and receiving bank details.");
    if (
      data.Beneficiaries.some(
        (b) =>
          b !== record &&
          !(record?.id && b.id === record.id) &&
          b.Company === values.Company &&
          (b.Name.toLowerCase() === values.Name.toLowerCase() ||
            (canonical(b.SWIFT) === canonical(values.SWIFT) &&
              b["Account number"] === values["Account number"])),
      )
    )
      return warn(
        "This client already has a beneficiary with that name or bank account.",
      );
    try {
      await save(values);
    } catch (err) {
      warn(err.message);
    }
  }
  const visible = open && q.length >= 3;
  return (
    <form
      className="tt beneficiary-form"
      onSubmit={submit}
      onChange={() => warn("")}
    >
      {back && (
        <button type="button" onClick={back}>
          <ArrowLeft />
          Back to payment
        </button>
      )}
      <h3 className="tt-heading">Receiving bank</h3>
      <div className="fields">
        {field("Company", "Company", {
          options: data.Companies.map((c) => c.Name),
          disabled: !!company || !!record,
        })}
        <label>
          Beneficiary bank country
          <select
            disabled={!!destination}
            value={source ? v["Country code"] : code}
            onChange={(e) => {
              filter(e.target.value);
              changeQuery("");
            }}
          >
            <option value="">All countries</option>
            {options.map(([k, [name]]) => (
              <option key={k} value={k}>
                {name}
              </option>
            ))}
          </select>
        </label>
        <div
          className="full bic-search"
          onBlur={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget)) toggle(false);
          }}
        >
          <label>
            <span className="label-text">
              Search SWIFT/BIC or bank name
              <Req />
            </span>
            <span>
              <Search />
              <input
                ref={ref}
                required
                role="combobox"
                aria-autocomplete="list"
                aria-expanded={visible}
                aria-controls="bic-options"
                aria-activedescendant={
                  visible && active >= 0 ? "bic-" + active : undefined
                }
                autoComplete="off"
                placeholder="Enter a SWIFT code or bank name"
                value={query}
                onFocus={() => {
                  if (!source) toggle(true);
                }}
                onChange={(e) => changeQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Escape" && open) {
                    e.preventDefault();
                    toggle(false);
                  }
                  if (["ArrowUp", "ArrowDown"].includes(e.key)) {
                    e.preventDefault();
                    toggle(true);
                    const i = Math.max(
                      0,
                      Math.min(
                        results.length - 1,
                        active + (e.key === "ArrowDown" ? 1 : -1),
                      ),
                    );
                    highlight(i);
                    document
                      .getElementById("bic-" + i)
                      ?.scrollIntoView({ block: "nearest" });
                  }
                  if (e.key === "Enter") {
                    e.preventDefault();
                    if (visible) select(results[active]);
                  }
                }}
              />
            </span>
          </label>
          {visible && (
            <div
              className="bic-dropdown"
              onMouseDown={(e) => e.preventDefault()}
            >
              <div role="listbox" id="bic-options">
                {results.map((b, i) => (
                  <button
                    key={b.SWIFT}
                    id={"bic-" + i}
                    role="option"
                    aria-selected={i === active}
                    type="button"
                    className="bic-match"
                    disabled={!b.live && !b.missing}
                    onClick={() => select(b)}
                  >
                    <Landmark />
                    <span>
                      <b>{b.SWIFT}</b> ·{" "}
                      {b.Bank || "Code outside local directory"}
                      <small>
                        {[b.Branch, b.City, b.Country]
                          .filter(Boolean)
                          .join(" · ")}
                      </small>
                      <small>
                        {b.blocked
                          ? "Inactive BIC · Choose another branch"
                          : b.live
                            ? b["Bank address"] || "Street address unavailable"
                            : b.missing
                              ? b.Bank
                                ? "Offline directory · Confirm details"
                                : "No live match · Enter bank details manually"
                              : "Looking up branch address…"}
                      </small>
                    </span>
                  </button>
                ))}
              </div>
              <div className="bic-pages">
                <small role="status">
                  {!results.length
                    ? rows === null
                      ? "Directory unavailable. Enter a full BIC."
                      : "No matches. Check the country or enter a full BIC."
                    : busy
                      ? "Checking directory…"
                      : matches.length +
                        (matches.length === 1 ? " result" : " results")}
                </small>
                {matches.length > size && (
                  <>
                    <button
                      type="button"
                      disabled={!page}
                      onClick={() => {
                        highlight(-1);
                        move(page - 1);
                      }}
                    >
                      Previous
                    </button>
                    <button
                      type="button"
                      disabled={(page + 1) * size >= matches.length}
                      onClick={() => {
                        highlight(-1);
                        move(page + 1);
                      }}
                    >
                      Next
                    </button>
                  </>
                )}
              </div>
            </div>
          )}
          <small>
            Enter at least 3 characters. Data by{" "}
            <a
              href="https://bicswiftcode.com/en/api/"
              target="_blank"
              rel="noreferrer"
            >
              BICSwiftCode
            </a>{" "}
            and{" "}
            <a href="/bic/SOURCE.txt" target="_blank" rel="noreferrer">
              ListBase
            </a>
            . Confirm routing details with the bank.
          </small>
        </div>
      </div>
      {source && (
        <>
          <div className="bank-selection">
            <Check />
            {source}
            <button
              type="button"
              onClick={() => {
                filter(destination || "");
                changeQuery("");
                ref.current.focus();
              }}
            >
              Change bank
            </button>
          </div>
          <div className="fields">
            {field("Bank", "Bank name")}
            {field("SWIFT", "SWIFT / BIC", { readOnly: true })}
            {field("Country", "Country", { readOnly: true })}
            {field("Country code", "Country code", { readOnly: true })}
            {field("City")}
            {field("Branch")}
            <div className="full">
              {field("Bank address", "Bank address (optional)", {
                optional: true,
                placeholder:
                  "Address unavailable · Enter the bank address if known",
              })}
            </div>
          </div>
          <h3 className="tt-heading">Beneficiary details</h3>
          <div className="fields">
            {field("Currency", "Account currency", {
              options: codes,
              disabled: !!receiving,
            })}
            {field("Name", "Beneficiary name", { readOnly: !!record })}
            {field("Account number")}
            {field("IBAN", "IBAN (optional)", { optional: true })}
            <div className="full">
              {field("Address", "Beneficiary address")}
            </div>
          </div>
        </>
      )}
      {err && <p role="alert">{err}</p>}
      <footer>
        <button disabled={!source} className="primary">
          Save beneficiary
        </button>
      </footer>
    </form>
  );
}
