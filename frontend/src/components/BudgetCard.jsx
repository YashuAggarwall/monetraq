import { useState } from "react";
import { apiRequest, formatPaise, paiseToInput, rupeesToPaise } from "../api.js";

function BudgetBadge({ status }) {
  if (status === "EXCEEDED") {
    return <span className="badge badge-owe">Over Budget</span>;
  }
  if (status === "WARNING") {
    return <span className="badge badge-warning">Near Limit</span>;
  }
  return <span className="badge badge-receive">On Track</span>;
}

export default function BudgetCard({ summary, onUpdated }) {
  const [editing, setEditing] = useState(false);
  const [budgetInput, setBudgetInput] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const hasBudget =
    summary?.monthlyBudget !== null && summary?.monthlyBudget !== undefined;
  const used = summary?.combinedTotal || 0;
  const budget = summary?.monthlyBudget || 0;
  const remaining = summary?.budgetRemaining ?? 0;
  const percent = summary?.budgetUsedPercent ?? 0;
  const status = summary?.budgetStatus || "OK";

  function openEditor() {
    setBudgetInput(hasBudget ? paiseToInput(budget) : "");
    setError("");
    setEditing(true);
  }

  async function handleSave(e) {
    e.preventDefault();
    setError("");
    const parsed = rupeesToPaise(budgetInput);
    if (!parsed) {
      setError("Enter a valid positive budget amount.");
      return;
    }

    setSaving(true);
    try {
      await apiRequest("/api/personal-expenses/budget", {
        method: "PUT",
        body: { monthlyBudget: parsed },
      });
      setEditing(false);
      await onUpdated();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function handleClear() {
    setError("");
    setSaving(true);
    try {
      await apiRequest("/api/personal-expenses/budget", {
        method: "PUT",
        body: { monthlyBudget: null },
      });
      setEditing(false);
      await onUpdated();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  const barClass =
    status === "EXCEEDED"
      ? "budget-fill-danger"
      : status === "WARNING"
      ? "budget-fill-warning"
      : "budget-fill-ok";

  return (
    <div className="card" style={{ marginBottom: 24 }}>
      <div className="card-header" style={{ marginBottom: editing || hasBudget ? 12 : 0 }}>
        <div className="legend-left" style={{ gap: 10 }}>
          <h2 className="card-title">Monthly Budget</h2>
          {hasBudget && !editing && <BudgetBadge status={status} />}
        </div>

        {!editing && (
          <button
            type="button"
            className={`btn btn-sm ${hasBudget ? "btn-secondary" : "btn-primary"}`}
            onClick={openEditor}
          >
            {hasBudget ? "Edit Budget" : "Set Budget"}
          </button>
        )}
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      {editing ? (
        <form className="inline-form" onSubmit={handleSave}>
          <input
            type="text"
            inputMode="decimal"
            placeholder="Monthly limit in ₹ (e.g. 15000)"
            value={budgetInput}
            onChange={(e) => setBudgetInput(e.target.value)}
            required
          />
          <button className="btn btn-primary btn-sm" type="submit" disabled={saving}>
            {saving ? "Saving..." : "Save"}
          </button>
          {hasBudget && (
            <button
              className="btn btn-danger-ghost"
              type="button"
              onClick={handleClear}
              disabled={saving}
            >
              Remove
            </button>
          )}
          <button
            className="btn btn-ghost"
            type="button"
            onClick={() => {
              setEditing(false);
              setError("");
            }}
          >
            Cancel
          </button>
        </form>
      ) : !hasBudget ? (
        <p className="list-meta" style={{ marginTop: 8 }}>
          Set a monthly spending limit to track your personal expenses and group shares
          together.
        </p>
      ) : (
        <div>
          <div className="budget-meta">
            <span>
              <strong className="money">{formatPaise(used)}</strong> spent of{" "}
              <strong className="money">{formatPaise(budget)}</strong>
            </span>
            <span className={`money ${remaining < 0 ? "money-neg" : "money-pos"}`}>
              {remaining < 0
                ? `Over by ${formatPaise(-remaining)}`
                : `${formatPaise(remaining)} left`}
            </span>
          </div>

          <div className="budget-track">
            <div
              className={`budget-fill ${barClass}`}
              style={{ width: `${Math.min(100, Math.max(0, percent))}%` }}
            />
          </div>

          <div className="list-meta" style={{ marginTop: 8 }}>
            {percent}% of monthly budget used (personal + group expense share)
          </div>
        </div>
      )}
    </div>
  );
}
