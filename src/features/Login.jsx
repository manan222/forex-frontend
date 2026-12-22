import React, { useState } from "react";
import { Eye, EyeOff, LogIn } from "lucide-react";
import { Logo } from "../documents/Letterhead.jsx";
import { Field } from "../components/Form.jsx";
import { signIn } from "../services/auth.js";
import { Spinner } from "../components/Loaders.jsx";
import { toastOnFail } from "../components/notify.js";

export function Login({ data, onSignIn }) {
  const [username, setUsername] = useState(""),
    [password, setPassword] = useState(""),
    [visible, setVisible] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    fail = toastOnFail(setError);
  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    try {
      await onSignIn(await signIn(data, username, password));
    } catch (err) {
      fail(err.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <main className="login">
      <section>
        <Logo />
        <h2>Sign in</h2>
        <form onSubmit={submit} onChange={() => fail("")}>
          <Field
            label="Email or username"
            value={username}
            onChange={setUsername}
            autoComplete="username"
            inputMode="email"
            autoCapitalize="none"
            spellCheck={false}
            autoFocus
          />
          <div className="password">
            <Field
              label="Password"
              type={visible ? "text" : "password"}
              value={password}
              onChange={setPassword}
              autoComplete="current-password"
            />
            <button
              type="button"
              aria-label={visible ? "Hide password" : "Show password"}
              aria-pressed={visible}
              onClick={() => setVisible(!visible)}
            >
              {visible ? <EyeOff /> : <Eye />}
            </button>
          </div>
          {error && <p role="alert">{error}</p>}
          <button className="primary" disabled={busy}>
            {busy ? <Spinner label="Signing in" /> : <LogIn />}
            {busy ? "Signing in…" : "Sign in"}
          </button>
        </form>
        <footer>Delta Forex Bureau Limited · Demo</footer>
      </section>
    </main>
  );
}
