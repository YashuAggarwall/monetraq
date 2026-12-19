import { useCallback, useEffect, useState } from "react";
import {
  CATEGORIES,
  MONTHS,
  apiRequest,
  formatDate,
  formatPaise,
  paiseToInput,
  rupeesToPaise,
  toDateInputValue,
} from "../api.js";
import {
  CATEGORY_COLOR_MAP,
  DailySpendingChartCard,
  DonutChartCard,
} from "./Charts.jsx";
import BudgetCard from "./BudgetCard.jsx";

export default function PersonalView({ onGlobalRefresh }) {
  const now = new Date();
  const [month, setMonth] = useState(now.getUTCMonth() + 1);
  const [year, setYear] = useState(now.getUTCFullYear());
  const [categoryFilter, setCategoryFilter] = useState("");

  const [expenses, setExpenses] = useState([]);
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const [editingId, setEditingId] = useState(null);
  const [description, setDescription] = useState("");
  const [amountInput, setAmountInput] = useState("");
  const [category, setCategory] = useState("FOOD");
  const [expenseDate, setExpenseDate] = useState(toDateInputValue());
  const [saving, setSaving] = useState(false);

  const loadData = useCallback(async () => {
    setError("");
    try {
      const catQuery = categoryFilter ? `&category=${categoryFilter}` : "";
      const [expRes, sumRes] = await Promise.all([
        apiRequest(`/api/personal-expenses?month=${month}&year=${year}${catQuery}`),
        apiRequest(`/api/personal-expenses/summary?month=${month}&year=${year}`),
      ]);
      setExpenses(expRes.expenses);
      setSummary(sumRes);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [month, year, categoryFilter]);

  useEffect(() => {
    setLoading(true);
    loadData();
  }, [loadData]);

  function resetForm() {
    setEditingId(null);
    setDescription("");
    setAmountInput("");
    setCategory("FOOD");
    setExpenseDate(toDateInputValue());
  }

  function startEdit(item) {
    setEditingId(item.id);
    setDescription(item.description);
    setAmountInput(paiseToInput(item.amount));
    setCategory(item.category);
    setExpenseDate(toDateInputValue(item.expenseDate));
    setError("");
    setNotice("");
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setNotice("");

    const amount = rupeesToPaise(amountInput);
    if (!amount) {
      setError("Enter a valid positive amount (up to 2 decimal places).");
      return;
    }

    setSaving(true);
    try {
      const url = editingId
        ? `/api/personal-expenses/${editingId}`
        : "/api/personal-expenses";
      const method = editingId ? "PATCH" : "POST";
      await apiRequest(url, {
        method,
        body: { description: description.trim(), amount, category, expenseDate },
      });
      setNotice(editingId ? "Personal expense updated." : "Personal expense added.");
      resetForm();
      await Promise.all([loadData(), onGlobalRefresh()]);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id) {
    setError("");
    setNotice("");
    try {
      await apiRequest(`/api/personal-expenses/${id}`, { method: "DELETE" });
      if (editingId === id) resetForm();
      setNotice("Personal expense deleted.");
      await Promise.all([loadData(), onGlobalRefresh()]);
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Monthly Expenses</h1>
          <p className="page-subtitle">
            Track your personal spending combined with your share of group bills.
          </p>
        </div>
        <div className="inline-form">
          <select
            aria-label="Month"
            value={month}
            onChange={(e) => setMonth(Number(e.target.value))}
          >
            {MONTHS.map((label, idx) => (
              <option key={label} value={idx + 1}>
                {label}
              </option>
            ))}
          </select>
          <select
            aria-label="Year"
            value={year}
            onChange={(e) => setYear(Number(e.target.value))}
          >
            {[2024, 2025, 2026, 2027, 2028].map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
        </div>
      </div>

      {error && <div className="alert alert-error">{error}</div>}
      {notice && <div className="alert alert-success">{notice}</div>}

      <div className="stats-grid">
        <div className="stat-card">
          <div className="stat-label">Combined Monthly Spend</div>
          <div className="stat-value">
            {formatPaise(summary?.combinedTotal || 0)}
          </div>
          <div className="list-meta">
            {MONTHS[month - 1]} {year}
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Personal Expenses</div>
          <div className="stat-value money-neg">
            {formatPaise(summary?.personalTotal || 0)}
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Your Group Expense Share</div>
          <div className="stat-value">
            {formatPaise(summary?.groupShareTotal || 0)}
          </div>
        </div>
      </div>

      <BudgetCard
        summary={summary}
        onUpdated={async () => {
          await Promise.all([loadData(), onGlobalRefresh()]);
        }}
      />

      <div className="charts-grid">
        <DonutChartCard
          title="Spending by Category"
          centerLabel="Personal"
          centerValue={formatPaise(summary?.personalTotal || 0)}
          data={(summary?.byCategory || []).map((item) => ({
            label: item.category,
            value: item.total,
            color: CATEGORY_COLOR_MAP[item.category] || "#64748b",
          }))}
          emptyText="Add a personal expense to see category breakdown."
        />

        <DailySpendingChartCard
          title={`Daily Spending (${MONTHS[month - 1]})`}
          expenses={expenses}
        />
      </div>

      <div className="two-col">
        <div className="stack">
          <div className="card">
            <div className="card-header">
              <h2 className="card-title">
                {editingId ? "Edit Personal Expense" : "Add Personal Expense"}
              </h2>
              {editingId && (
                <button type="button" className="btn btn-ghost" onClick={resetForm}>
                  Cancel Edit
                </button>
              )}
            </div>
            <form className="form" onSubmit={handleSubmit}>
              <div className="field">
                <label htmlFor="p-desc">Description</label>
                <input
                  id="p-desc"
                  type="text"
                  placeholder="Monthly Wi-Fi bill"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  required
                />
              </div>

              <div className="form-row">
                <div className="field">
                  <label htmlFor="p-amount">Amount (₹)</label>
                  <input
                    id="p-amount"
                    type="text"
                    inputMode="decimal"
                    placeholder="999.00"
                    value={amountInput}
                    onChange={(e) => setAmountInput(e.target.value)}
                    required
                  />
                </div>
                <div className="field">
                  <label htmlFor="p-date">Date</label>
                  <input
                    id="p-date"
                    type="date"
                    value={expenseDate}
                    onChange={(e) => setExpenseDate(e.target.value)}
                    required
                  />
                </div>
              </div>

              <div className="field">
                <label htmlFor="p-cat">Category</label>
                <select
                  id="p-cat"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                >
                  {CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>

              <button className="btn btn-primary" type="submit" disabled={saving}>
                {saving
                  ? "Saving..."
                  : editingId
                  ? "Save Changes"
                  : "Add Expense"}
              </button>
            </form>
          </div>

          <div className="card">
            <div className="card-header">
              <h2 className="card-title">
                {MONTHS[month - 1]} Expenses ({expenses.length})
              </h2>
              <select
                aria-label="Filter by category"
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                style={{
                  padding: "6px 10px",
                  borderRadius: 8,
                  border: "1px solid var(--border)",
                  background: "var(--surface)",
                  fontSize: "0.85rem",
                }}
              >
                <option value="">All Categories</option>
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            {loading ? (
              <div className="empty-state">Loading expenses...</div>
            ) : expenses.length === 0 ? (
              <div className="empty-state">
                No personal expenses recorded for this month.
              </div>
            ) : (
              <div className="list">
                {expenses.map((item) => (
                  <div className="list-row" key={item.id}>
                    <div>
                      <div className="list-primary">
                        {item.description}{" "}
                        <span className="badge badge-neutral">{item.category}</span>
                      </div>
                      <div className="list-meta">{formatDate(item.expenseDate)}</div>
                    </div>
                    <div className="row-actions">
                      <span className="money" style={{ marginRight: 6 }}>
                        {formatPaise(item.amount)}
                      </span>
                      <button
                        type="button"
                        className="btn btn-ghost"
                        onClick={() => startEdit(item)}
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        className="btn btn-danger-ghost"
                        onClick={() => handleDelete(item.id)}
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <h2 className="card-title">Monthly Mix</h2>
          </div>
          <div className="list">
            <div className="list-row">
              <div className="list-primary">Personal Expenses</div>
              <span className="money">{formatPaise(summary?.personalTotal || 0)}</span>
            </div>
            <div className="list-row">
              <div className="list-primary">Group Share</div>
              <span className="money">{formatPaise(summary?.groupShareTotal || 0)}</span>
            </div>
            <div className="list-row">
              <div className="list-primary">Combined Total</div>
              <span className="money money-neg">
                {formatPaise(summary?.combinedTotal || 0)}
              </span>
            </div>
          </div>
          {(summary?.byCategory || []).length > 0 && (
            <div style={{ marginTop: 18 }}>
              <div className="stat-label" style={{ marginBottom: 10 }}>
                Entries by Category
              </div>
              <div className="list">
                {summary.byCategory.map((item) => (
                  <div className="list-row" key={item.category}>
                    <div className="legend-left">
                      <span
                        className="legend-dot"
                        style={{
                          background: CATEGORY_COLOR_MAP[item.category] || "#64748b",
                        }}
                      />
                      <span className="list-primary">{item.category}</span>
                      <span className="list-meta">({item.count})</span>
                    </div>
                    <span className="money">{formatPaise(item.total)}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
