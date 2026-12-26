import React, { useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { AmountInput } from "./AmountInput.jsx";

// Visual marker only: the control's `required` attribute carries the meaning.
// The asterisk is drawn in CSS so it stays out of the label text.
export const Req = () => <span className="req" aria-hidden="true" />;

// One labelled control: text, number, date, password, amount or select.
export const Field = React.forwardRef(function Field(
  {
    label,
    value,
    onChange,
    options,
    type = "text",
    formatOption,
    optional = false,
    ...props
  },
  ref,
) {
  const [visible, setVisible] = useState(false);
  const secret = type === "password";
  const common = {
    value: value ?? "",
    required: !optional,
    onChange: (e) => onChange(e.target.value),
    ...props,
  };
  // Without this the browser shows the first option for a value that is not
  // offered, while the form still holds and saves the other one.
  const chosen = options?.some((o) => String(o) === String(common.value))
    ? common.value
    : "";
  const mandatory = common.required && !props.readOnly && !props.disabled;
  const input = (
    <input
      ref={ref}
      type={secret && visible ? "text" : type}
      min={type === "number" ? 0 : undefined}
      step="any"
      // The show/hide button sits inside the label, so name the input itself.
      aria-label={secret ? label : undefined}
      {...common}
    />
  );
  return (
    <label>
      <span className="label-text">
        {label}
        {mandatory && <Req />}
      </span>
      {type === "amount" ? (
        <AmountInput {...common} onValue={onChange} />
      ) : options ? (
        <select {...common} value={chosen}>
          <option value="" disabled={!optional}>
            Select…
          </option>
          {options.map((o) => (
            <option key={o} value={o}>
              {formatOption?.(o) ?? o}
            </option>
          ))}
        </select>
      ) : secret ? (
        <span className="password">
          {input}
          <button
            type="button"
            aria-label={visible ? "Hide password" : "Show password"}
            aria-pressed={visible}
            onClick={() => setVisible(!visible)}
          >
            {visible ? <EyeOff /> : <Eye />}
          </button>
        </span>
      ) : (
        input
      )}
    </label>
  );
});

// Shorthand for a form: `const field = fieldsOf(values, change)`, then
// field("Name", "Bank name", props) is the control for values.Name.
export const fieldsOf = (values, change) =>
  function field(key, label = key, props = {}) {
    return (
      <Field
        label={label}
        value={values[key]}
        onChange={(value) => change(key, value)}
        {...props}
      />
    );
  };
