import React from "react";
import { Trash2 } from "lucide-react";
import { fmt } from "../../../staticData/data.js";
import {
  AMOUNT_DECIMALS,
  conversion,
} from "../../../commonFunctions/transfer.js";
import { Field } from "../../../components/Field.jsx";
import {
  accountTitle,
  blankLine,
  currencyOnPick,
  withCurrency,
  withEntered,
} from "../voucher.js";
import { AccountPicker } from "./AccountPicker.jsx";

// Balances are signed thousandths: positive is debit, negative is credit.
const balanceText = (units) =>
  fmt(Math.abs(units) / 1000, AMOUNT_DECIMALS) +
  (units < 0 ? " Cr" : units > 0 ? " Dr" : "");

// One debit or credit line: account, currency, amount, rate and USD.
export function TransferLine({
  side,
  label,
  line,
  account,
  choices,
  opening,
  posted,
  fixedCurrency,
  linked,
  currencyOptions,
  baseCurrency,
  search,
  onChange,
  onRemove,
  removeLabel,
}) {
  const result = conversion(line);
  // The typed figure is complete, see withEntered.
  const settle = () => line.working && onChange({ working: undefined });
  const sign = side === "debit" ? 1 : -1;
  const before = (opening || 0) * 10; // The ledger keeps hundredths.
  const closing = result ? before + sign * result.exactUnits : null;
  const lockedCurrency = posted || fixedCurrency || !!account?.lockedCurrency;
  const currencies = lockedCurrency
    ? [line.currency].filter(Boolean)
    : currencyOptions || account?.currencies || [];
  const amountLabel = line.currency
    ? label + " amount (" + line.currency + ")"
    : label + " amount";
  return (
    <div className={"transfer-line " + side}>
      <div className="transfer-grid">
        <b>{label.slice(0, 1)}r</b>
        {posted ? (
          <Field
            label={label + " account"}
            readOnly
            value={accountTitle(line)}
          />
        ) : (
          <AccountPicker
            label={label}
            accounts={choices}
            value={accountTitle(line)}
            search={search}
            choose={(item) =>
              onChange({
                ...blankLine,
                account: item?.name || "",
                accountId: item?.id,
                ...withCurrency(currencyOnPick(item, baseCurrency)),
              })
            }
          />
        )}
        <Field
          label={label + " currency"}
          options={posted ? [line.currency] : currencies}
          disabled={!account || posted || lockedCurrency}
          value={line.currency}
          onChange={(currency) => onChange(withCurrency(currency, line.amount))}
        />
        <Field
          label={amountLabel}
          type="amount"
          decimals={AMOUNT_DECIMALS}
          readOnly={posted || linked}
          value={line.amount}
          onChange={(amount) => onChange(withEntered(line, "amount", amount))}
          onBlur={settle}
        />
        <Field
          label="Units per USD"
          aria-label={label + " rate"}
          type="text"
          inputMode="decimal"
          readOnly={posted || linked || line.currency === "USD"}
          value={line.rate}
          onChange={(rate) => onChange(withEntered(line, "rate", rate))}
          onBlur={settle}
        />
        <Field
          label="USD amount"
          type="amount"
          decimals={AMOUNT_DECIMALS}
          readOnly={posted || linked}
          value={line.usdAmount}
          onBlur={settle}
          onChange={(usdAmount) =>
            onChange(withEntered(line, "usdAmount", usdAmount))
          }
        />
      </div>
      <div className="transfer-balance">
        <span>{account?.code || line.code || "Account code"}</span>
        <span>
          Balance <b>{line.account ? balanceText(before) : "—"}</b>
        </span>
        <span>
          Closing{" "}
          <b>
            {closing !== null && line.account ? balanceText(closing || 0) : "—"}
          </b>
        </span>
        {onRemove && (
          <button
            type="button"
            className="remove-transfer-line"
            aria-label={removeLabel}
            onClick={onRemove}
          >
            <Trash2 /> Remove
          </button>
        )}
      </div>
    </div>
  );
}
