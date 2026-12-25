import React from "react";

export function LoginTiming({ restricted, field, onRestrict }) {
  const time = {
    type: "time",
    optional: !restricted,
    disabled: !restricted,
  };
  return (
    <fieldset className="login-timing">
      <legend>Login timing</legend>
      <label className="check">
        <input
          type="checkbox"
          checked={restricted}
          onChange={(e) => onRestrict(e.target.checked)}
        />
        Restrict login hours
      </label>
      <div className="fields">
        {field("StartTime", "Start time", time)}
        {field("EndTime", "End time", time)}
      </div>
      <small>Demo only. The server must enforce login hours.</small>
    </fieldset>
  );
}
