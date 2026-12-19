import { useState } from "react";
import { apiRequest } from "../api.js";

export default function AuthView({ onAuthSuccess }) {
  const [mode, setMode] = useState("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setSubmitting(true);

    try {
      const path = mode === "login" ? "/api/auth/login" : "/api/auth/register";
      const body = mode === "login" ? { email, password } : { name, email, password };
      const data = await apiRequest(path, { method: "POST", body });
      onAuthSuccess(data.user);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  function switchMode(nextMode) {
    setMode(nextMode);
    setError("");
  }

  return (
    <div className="auth-page">
      <section className="auth-hero">
        <div className="brand-mark">
          <span className="brand-dot">M</span>
          <span>Monetraq</span>
        </div>

        <div>
          <h1>Split group bills and track every rupee you spend.</h1>
          <p>
            A simple, accurate expense-sharing platform powered by integer paise math,
            HTTP-only JWT auth, and PostgreSQL.
          </p>
          <div className="auth-features">
            <div>
              <span className="auth-feature-dot" />
              <span>Equal, exact, and percentage expense splitting</span>
            </div>
            <div>
              <span className="auth-feature-dot" />
              <span>Automatic net balances and simplified debts</span>
            </div>
            <div>
              <span className="auth-feature-dot" />
              <span>Personal monthly tracker with combined summaries</span>
            </div>
          </div>
        </div>

        <p style={{ fontSize: "0.84rem", color: "#94a3b8" }}>
          Monetraq 2.0 &middot; Node.js, Express, Prisma &amp; PostgreSQL
        </p>
      </section>

      <section className="auth-panel">
        <div className="auth-card">
          <h2>{mode === "login" ? "Welcome back" : "Create your account"}</h2>
          <p className="auth-subtitle">
            {mode === "login"
              ? "Sign in to manage your groups and monthly expenses."
              : "Start tracking shared bills and personal spending."}
          </p>

          <div className="tabs">
            <button
              type="button"
              className={`tab-btn ${mode === "login" ? "active" : ""}`}
              onClick={() => switchMode("login")}
            >
              Login
            </button>
            <button
              type="button"
              className={`tab-btn ${mode === "register" ? "active" : ""}`}
              onClick={() => switchMode("register")}
            >
              Register
            </button>
          </div>

          {error && <div className="alert alert-error">{error}</div>}

          <form className="form" onSubmit={handleSubmit}>
            {mode === "register" && (
              <div className="field">
                <label htmlFor="auth-name">Name</label>
                <input
                  id="auth-name"
                  type="text"
                  placeholder="Alice Sharma"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                />
              </div>
            )}

            <div className="field">
              <label htmlFor="auth-email">Email</label>
              <input
                id="auth-email"
                type="email"
                placeholder="alice@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>

            <div className="field">
              <label htmlFor="auth-password">Password</label>
              <input
                id="auth-password"
                type="password"
                placeholder={mode === "register" ? "Minimum 6 characters" : "Your password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                minLength={mode === "register" ? 6 : undefined}
              />
            </div>

            <button className="btn btn-primary btn-full" type="submit" disabled={submitting}>
              {submitting
                ? "Please wait..."
                : mode === "login"
                ? "Sign in"
                : "Create account"}
            </button>
          </form>
        </div>
      </section>
    </div>
  );
}
