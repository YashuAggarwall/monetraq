import { useCallback, useEffect, useState } from "react";
import {
  apiRequest,
  formatDate,
  formatPaise,
  paiseToInput,
  percentToBasisPoints,
  rupeesToPaise,
  toDateInputValue,
} from "../api.js";
import { DonutChartCard } from "./Charts.jsx";

function StatusBadge({ status }) {
  const cls =
    status === "RECEIVE"
      ? "badge-receive"
      : status === "OWE"
      ? "badge-owe"
      : "badge-settled";
  return <span className={`badge ${cls}`}>{status}</span>;
}

function initials(name) {
  if (!name) return "?";
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || "")
    .join("");
}

function ExpenseModal({ group, currentUser, editingExpense, onClose, onSaved }) {
  const members = group.members.map((m) => m.user);

  const [description, setDescription] = useState(editingExpense?.description || "");
  const [amountInput, setAmountInput] = useState(
    editingExpense ? paiseToInput(editingExpense.amount) : ""
  );
  const [paidById, setPaidById] = useState(
    editingExpense?.paidById || currentUser.id
  );
  const [expenseDate, setExpenseDate] = useState(
    toDateInputValue(editingExpense?.expenseDate)
  );
  const [splitType, setSplitType] = useState(editingExpense?.splitType || "EQUAL");

  const [selectedIds, setSelectedIds] = useState(() => {
    if (editingExpense) {
      return editingExpense.participants.map((p) => p.userId);
    }
    return members.map((m) => m.id);
  });

  const [exactValues, setExactValues] = useState(() => {
    const map = {};
    if (editingExpense && editingExpense.splitType === "EXACT") {
      for (const p of editingExpense.participants) {
        map[p.userId] = paiseToInput(p.shareAmount);
      }
    }
    return map;
  });

  const [percentValues, setPercentValues] = useState(() => {
    const map = {};
    if (editingExpense && editingExpense.splitType === "PERCENTAGE") {
      for (const p of editingExpense.participants) {
        map[p.userId] = paiseToInput(p.percentage || 0);
      }
    }
    return map;
  });

  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const amountPaise = rupeesToPaise(amountInput) || 0;

  function toggleMember(userId) {
    setSelectedIds((prev) =>
      prev.includes(userId) ? prev.filter((id) => id !== userId) : [...prev, userId]
    );
  }

  let exactSum = 0;
  let percentSum = 0;
  if (splitType === "EXACT") {
    for (const id of selectedIds) {
      exactSum += rupeesToPaise(exactValues[id]) || 0;
    }
  } else if (splitType === "PERCENTAGE") {
    for (const id of selectedIds) {
      percentSum += percentToBasisPoints(percentValues[id]) || 0;
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");

    const parsedAmount = rupeesToPaise(amountInput);
    if (!parsedAmount) {
      setError("Enter a valid positive amount (up to 2 decimal places).");
      return;
    }

    if (selectedIds.length === 0) {
      setError("Select at least one participant.");
      return;
    }

    const payload = {
      description: description.trim(),
      amount: parsedAmount,
      paidById: Number(paidById),
      splitType,
      expenseDate,
    };

    if (splitType === "EQUAL") {
      payload.participantIds = selectedIds;
    } else if (splitType === "EXACT") {
      const splits = [];
      for (const userId of selectedIds) {
        const shareAmount = rupeesToPaise(exactValues[userId]);
        if (!shareAmount) {
          setError("Enter a valid positive amount for every selected participant.");
          return;
        }
        splits.push({ userId, shareAmount });
      }
      payload.splits = splits;
    } else {
      const splits = [];
      for (const userId of selectedIds) {
        const percentage = percentToBasisPoints(percentValues[userId]);
        if (!percentage) {
          setError("Enter a valid positive percentage for every selected participant.");
          return;
        }
        splits.push({ userId, percentage });
      }
      payload.splits = splits;
    }

    setSaving(true);
    try {
      const url = editingExpense
        ? `/api/groups/${group.id}/expenses/${editingExpense.id}`
        : `/api/groups/${group.id}/expenses`;
      const method = editingExpense ? "PATCH" : "POST";
      await apiRequest(url, { method, body: payload });
      await onSaved();
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="card-header">
          <h2 className="card-title">
            {editingExpense ? "Edit Expense" : "Add Group Expense"}
          </h2>
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            Close
          </button>
        </div>

        {error && <div className="alert alert-error">{error}</div>}

        <form className="form" onSubmit={handleSubmit}>
          <div className="field">
            <label htmlFor="exp-desc">Description</label>
            <input
              id="exp-desc"
              type="text"
              placeholder="Dinner at beach shack"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              required
            />
          </div>

          <div className="form-row">
            <div className="field">
              <label htmlFor="exp-amount">Amount (₹)</label>
              <input
                id="exp-amount"
                type="text"
                inputMode="decimal"
                placeholder="100.00"
                value={amountInput}
                onChange={(e) => setAmountInput(e.target.value)}
                required
              />
            </div>

            <div className="field">
              <label htmlFor="exp-date">Date</label>
              <input
                id="exp-date"
                type="date"
                value={expenseDate}
                onChange={(e) => setExpenseDate(e.target.value)}
                required
              />
            </div>
          </div>

          <div className="form-row">
            <div className="field">
              <label htmlFor="exp-payer">Paid By</label>
              <select
                id="exp-payer"
                value={paidById}
                onChange={(e) => setPaidById(Number(e.target.value))}
              >
                {members.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name} ({m.id === currentUser.id ? "You" : m.email})
                  </option>
                ))}
              </select>
            </div>

            <div className="field">
              <label htmlFor="exp-split">Split Type</label>
              <select
                id="exp-split"
                value={splitType}
                onChange={(e) => setSplitType(e.target.value)}
              >
                <option value="EQUAL">Equal</option>
                <option value="EXACT">Exact (₹)</option>
                <option value="PERCENTAGE">Percentage (%)</option>
              </select>
            </div>
          </div>

          <div className="field">
            <label>Participants</label>
            <div className="split-list">
              {members.map((m) => {
                const checked = selectedIds.includes(m.id);
                return (
                  <div className="split-row" key={m.id}>
                    <label className="split-check">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleMember(m.id)}
                      />
                      <span>{m.name}</span>
                    </label>

                    {checked && splitType === "EXACT" && (
                      <input
                        type="text"
                        inputMode="decimal"
                        className="split-input"
                        placeholder="₹ amount"
                        value={exactValues[m.id] || ""}
                        onChange={(e) =>
                          setExactValues((prev) => ({
                            ...prev,
                            [m.id]: e.target.value,
                          }))
                        }
                      />
                    )}

                    {checked && splitType === "PERCENTAGE" && (
                      <input
                        type="text"
                        inputMode="decimal"
                        className="split-input"
                        placeholder="% share"
                        value={percentValues[m.id] || ""}
                        onChange={(e) =>
                          setPercentValues((prev) => ({
                            ...prev,
                            [m.id]: e.target.value,
                          }))
                        }
                      />
                    )}
                  </div>
                );
              })}

              {splitType === "EXACT" && (
                <div className="split-hint">
                  <span>Assigned total</span>
                  <span
                    className={`money ${
                      exactSum === amountPaise && amountPaise > 0
                        ? "money-pos"
                        : "money-neg"
                    }`}
                  >
                    {formatPaise(exactSum)} / {formatPaise(amountPaise)}
                  </span>
                </div>
              )}

              {splitType === "PERCENTAGE" && (
                <div className="split-hint">
                  <span>Percentage total</span>
                  <span
                    className={`money ${
                      percentSum === 10000 ? "money-pos" : "money-neg"
                    }`}
                  >
                    {(percentSum / 100).toFixed(2)}% / 100.00%
                  </span>
                </div>
              )}
            </div>
          </div>

          <div className="modal-actions">
            <button type="button" className="btn btn-secondary" onClick={onClose}>
              Cancel
            </button>
            <button className="btn btn-primary" type="submit" disabled={saving}>
              {saving
                ? "Saving..."
                : editingExpense
                ? "Save Changes"
                : "Add Expense"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function SettleModal({ groupId, debt, onClose, onSaved }) {
  const [amountInput, setAmountInput] = useState(paiseToInput(debt.amount));
  const [note, setNote] = useState("");
  const [idempotencyKey] = useState(() =>
    typeof crypto !== "undefined" && crypto.randomUUID
      ? crypto.randomUUID()
      : `settle-${groupId}-${Date.now()}-${Math.random().toString(36).slice(2)}`
  );
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");

    const amount = rupeesToPaise(amountInput);
    if (!amount) {
      setError("Enter a valid positive amount (up to 2 decimal places).");
      return;
    }

    setSaving(true);
    try {
      await apiRequest(`/api/groups/${groupId}/settlements`, {
        method: "POST",
        body: {
          fromUserId: debt.from.id,
          toUserId: debt.to.id,
          amount,
          idempotencyKey,
          note: note.trim() || undefined,
        },
      });
      await onSaved();
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="card-header">
          <h2 className="card-title">Record Settlement</h2>
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            Close
          </button>
        </div>

        <div className="debt-card" style={{ marginBottom: 16 }}>
          <div>
            <strong>{debt.from.name}</strong>
            <span className="debt-arrow">&rarr;</span>
            <strong>{debt.to.name}</strong>
          </div>
          <span className="money money-neg">Due {formatPaise(debt.amount)}</span>
        </div>

        {error && <div className="alert alert-error">{error}</div>}

        <form className="form" onSubmit={handleSubmit}>
          <div className="field">
            <label htmlFor="settle-amount">Payment Amount (₹)</label>
            <input
              id="settle-amount"
              type="text"
              inputMode="decimal"
              value={amountInput}
              onChange={(e) => setAmountInput(e.target.value)}
              required
            />
          </div>

          <div className="field">
            <label htmlFor="settle-note">Note (optional)</label>
            <input
              id="settle-note"
              type="text"
              placeholder="Paid via UPI"
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          </div>

          <div className="modal-actions">
            <button type="button" className="btn btn-secondary" onClick={onClose}>
              Cancel
            </button>
            <button className="btn btn-primary" type="submit" disabled={saving}>
              {saving ? "Recording..." : "Confirm Payment"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function EditGroupModal({ group, onClose, onSaved }) {
  const [name, setName] = useState(group.name);
  const [description, setDescription] = useState(group.description || "");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setSaving(true);
    try {
      await apiRequest(`/api/groups/${group.id}`, {
        method: "PATCH",
        body: { name: name.trim(), description: description.trim() },
      });
      await onSaved();
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="card-header">
          <h2 className="card-title">Edit Group Details</h2>
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            Close
          </button>
        </div>

        {error && <div className="alert alert-error">{error}</div>}

        <form className="form" onSubmit={handleSubmit}>
          <div className="field">
            <label htmlFor="edit-group-name">Group Name</label>
            <input
              id="edit-group-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
          </div>
          <div className="field">
            <label htmlFor="edit-group-desc">Description</label>
            <input
              id="edit-group-desc"
              type="text"
              placeholder="Optional description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>
          <div className="modal-actions">
            <button type="button" className="btn btn-secondary" onClick={onClose}>
              Cancel
            </button>
            <button className="btn btn-primary" type="submit" disabled={saving}>
              {saving ? "Saving..." : "Save Changes"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function GroupView({ groupId, currentUser, onBack, onGlobalRefresh }) {
  const [group, setGroup] = useState(null);
  const [expenses, setExpenses] = useState([]);
  const [settlements, setSettlements] = useState([]);
  const [balanceData, setBalanceData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState("expenses");

  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const [memberEmail, setMemberEmail] = useState("");
  const [addingMember, setAddingMember] = useState(false);

  const [showExpenseModal, setShowExpenseModal] = useState(false);
  const [editingExpense, setEditingExpense] = useState(null);
  const [settlingDebt, setSettlingDebt] = useState(null);
  const [showEditGroupModal, setShowEditGroupModal] = useState(false);

  const loadGroupData = useCallback(async () => {
    setError("");
    try {
      const [gRes, eRes, bRes, sRes] = await Promise.all([
        apiRequest(`/api/groups/${groupId}`),
        apiRequest(`/api/groups/${groupId}/expenses`),
        apiRequest(`/api/groups/${groupId}/balances`),
        apiRequest(`/api/groups/${groupId}/settlements`),
      ]);
      setGroup(gRes.group);
      setExpenses(eRes.expenses);
      setBalanceData(bRes);
      setSettlements(sRes.settlements);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [groupId]);

  useEffect(() => {
    setLoading(true);
    setNotice("");
    setActiveTab("expenses");
    loadGroupData();
  }, [loadGroupData]);

  async function refreshAll() {
    await Promise.all([loadGroupData(), onGlobalRefresh()]);
  }

  async function handleAddMember(e) {
    e.preventDefault();
    setError("");
    setNotice("");
    setAddingMember(true);
    try {
      await apiRequest(`/api/groups/${groupId}/members`, {
        method: "POST",
        body: { email: memberEmail },
      });
      setMemberEmail("");
      setNotice("Member added to the group.");
      await refreshAll();
    } catch (err) {
      setError(err.message);
    } finally {
      setAddingMember(false);
    }
  }

  async function handleRemoveMember(userId) {
    setError("");
    setNotice("");
    try {
      await apiRequest(`/api/groups/${groupId}/members/${userId}`, {
        method: "DELETE",
      });
      setNotice("Member removed.");
      await refreshAll();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleDeleteExpense(expenseId) {
    setError("");
    setNotice("");
    try {
      await apiRequest(`/api/groups/${groupId}/expenses/${expenseId}`, {
        method: "DELETE",
      });
      setNotice("Expense deleted.");
      await refreshAll();
    } catch (err) {
      setError(err.message);
    }
  }

  if (loading) {
    return <div className="empty-state">Loading group...</div>;
  }

  if (!group) {
    return (
      <div>
        {error && <div className="alert alert-error">{error}</div>}
        <button className="btn btn-secondary" onClick={onBack}>
          &larr; Back to Dashboard
        </button>
      </div>
    );
  }

  const paidTotalsMap = new Map();
  let groupTotalSpent = 0;
  for (const exp of expenses) {
    groupTotalSpent += exp.amount;
    const label = exp.paidBy?.name || `User ${exp.paidById}`;
    paidTotalsMap.set(label, (paidTotalsMap.get(label) || 0) + exp.amount);
  }
  const paidChartData = Array.from(paidTotalsMap.entries()).map(([label, value]) => ({
    label,
    value,
  }));

  const balanceByUserId = new Map(
    (balanceData?.balances || []).map((entry) => [entry.user.id, entry])
  );
  const myBalance = balanceByUserId.get(currentUser.id) || {
    netBalance: 0,
    status: "SETTLED",
  };
  const simplifiedDebts = balanceData?.simplifiedDebts || [];

  return (
    <div>
      {/* Header */}
      <div className="page-header">
        <div>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            style={{ marginBottom: 4, paddingLeft: 0 }}
            onClick={onBack}
          >
            &larr; Dashboard
          </button>
          <h1>{group.name}</h1>
          {group.description && <p className="page-subtitle">{group.description}</p>}
        </div>
        <div className="row-actions">
          <button
            className="btn btn-secondary"
            onClick={() => setShowEditGroupModal(true)}
          >
            Edit Group
          </button>
          <button
            className="btn btn-primary"
            onClick={() => {
              setEditingExpense(null);
              setShowExpenseModal(true);
            }}
          >
            + Add Expense
          </button>
        </div>
      </div>

      {error && <div className="alert alert-error">{error}</div>}
      {notice && <div className="alert alert-success">{notice}</div>}

      {/* Compact KPI Summary Strip */}
      <div className="stats-grid">
        <div className="stat-card">
          <div className="stat-label">Total Group Spend</div>
          <div className="stat-value">{formatPaise(groupTotalSpent)}</div>
          <div className="list-meta">
            {expenses.length} {expenses.length === 1 ? "expense" : "expenses"}
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-label">Your Balance</div>
          <div
            className={`stat-value ${
              myBalance.netBalance > 0
                ? "money-pos"
                : myBalance.netBalance < 0
                ? "money-neg"
                : "money-zero"
            }`}
          >
            {formatPaise(myBalance.netBalance)}
          </div>
          <div className="stat-meta">
            <StatusBadge status={myBalance.status} />
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-label">Pending Settlements</div>
          <div className="stat-value">{simplifiedDebts.length}</div>
          <div className="list-meta">
            {group.members.length}{" "}
            {group.members.length === 1 ? "member" : "members"} in group
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="group-tabs" role="tablist">
        <button
          type="button"
          className={`group-tab-btn ${activeTab === "expenses" ? "active" : ""}`}
          onClick={() => setActiveTab("expenses")}
        >
          <span>Expenses</span>
          <span className="tab-badge">{expenses.length}</span>
        </button>
        <button
          type="button"
          className={`group-tab-btn ${activeTab === "balances" ? "active" : ""}`}
          onClick={() => setActiveTab("balances")}
        >
          <span>Balances &amp; Settle</span>
          {simplifiedDebts.length > 0 && (
            <span className="tab-badge">{simplifiedDebts.length}</span>
          )}
        </button>
        <button
          type="button"
          className={`group-tab-btn ${activeTab === "members" ? "active" : ""}`}
          onClick={() => setActiveTab("members")}
        >
          <span>Members</span>
          <span className="tab-badge">{group.members.length}</span>
        </button>
      </div>

      {/* Tab 1: Expenses */}
      {activeTab === "expenses" && (
        <div className="card card-flush">
          <div className="card-header">
            <h2 className="card-title">All Expenses</h2>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => {
                setEditingExpense(null);
                setShowExpenseModal(true);
              }}
            >
              + Add Expense
            </button>
          </div>

          {expenses.length === 0 ? (
            <div className="empty-state">
              No expenses yet. Click &ldquo;+ Add Expense&rdquo; to split your first bill.
            </div>
          ) : (
            <div>
              {expenses.map((expense) => (
                <div className="expense-row" key={expense.id}>
                  <div>
                    <div className="list-primary">
                      {expense.description}{" "}
                      <span className="badge badge-neutral">{expense.splitType}</span>
                    </div>
                    <div className="list-meta">
                      Paid by <strong>{expense.paidBy?.name}</strong> &middot;{" "}
                      {formatDate(expense.expenseDate)}
                    </div>
                    <div className="expense-splits">
                      {expense.participants.map((p) => (
                        <span className="split-chip" key={p.userId}>
                          {p.user?.name}: {formatPaise(p.shareAmount)}
                          {p.percentage ? ` (${(p.percentage / 100).toFixed(2)}%)` : ""}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div className="expense-right">
                    <span className="money expense-amount">
                      {formatPaise(expense.amount)}
                    </span>
                    <div className="row-actions">
                      <button
                        type="button"
                        className="btn btn-ghost"
                        onClick={() => {
                          setEditingExpense(expense);
                          setShowExpenseModal(true);
                        }}
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        className="btn btn-danger-ghost"
                        onClick={() => handleDeleteExpense(expense.id)}
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Tab 2: Balances & Settle */}
      {activeTab === "balances" && (
        <div className="two-col">
          <div className="stack">
            <div className="card">
              <div className="card-header">
                <h2 className="card-title">Who Owes Whom (Simplified)</h2>
              </div>
              {simplifiedDebts.length === 0 ? (
                <div className="empty-state">Everyone is completely settled up!</div>
              ) : (
                <div className="stack" style={{ gap: 10 }}>
                  {simplifiedDebts.map((debt, idx) => (
                    <div className="debt-card" key={idx}>
                      <div>
                        <strong>{debt.from.name}</strong>
                        <span className="debt-arrow">&rarr;</span>
                        <strong>{debt.to.name}</strong>
                      </div>
                      <div className="row-actions">
                        <span className="money money-neg">
                          {formatPaise(debt.amount)}
                        </span>
                        <button
                          type="button"
                          className="btn btn-primary btn-sm"
                          onClick={() => setSettlingDebt(debt)}
                        >
                          Mark Paid
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="card">
              <div className="card-header">
                <h2 className="card-title">
                  Settlement History ({settlements.length})
                </h2>
              </div>
              {settlements.length === 0 ? (
                <div className="empty-state">No payments recorded yet.</div>
              ) : (
                <div className="list">
                  {settlements.map((s) => (
                    <div className="list-row" key={s.id}>
                      <div>
                        <div className="list-primary">
                          {s.fromUser?.name} &rarr; {s.toUser?.name}
                        </div>
                        <div className="list-meta">
                          {formatDate(s.settledAt)}
                          {s.note ? ` · ${s.note}` : ""}
                        </div>
                      </div>
                      <span className="money money-pos">{formatPaise(s.amount)}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="stack">
            <div className="card">
              <div className="card-header">
                <h2 className="card-title">Member Balances</h2>
              </div>
              <div className="list">
                {(balanceData?.balances || []).map((entry) => (
                  <div className="list-row" key={entry.user.id}>
                    <div>
                      <div className="list-primary">{entry.user.name}</div>
                      <div className="list-meta">{entry.user.email}</div>
                    </div>
                    <div className="row-actions">
                      <StatusBadge status={entry.status} />
                      <span
                        className={`money ${
                          entry.netBalance > 0
                            ? "money-pos"
                            : entry.netBalance < 0
                            ? "money-neg"
                            : "money-zero"
                        }`}
                      >
                        {formatPaise(entry.netBalance)}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <DonutChartCard
              title="Who Paid How Much"
              centerLabel="Group Total"
              centerValue={formatPaise(groupTotalSpent)}
              data={paidChartData}
              emptyText="Add an expense to see who paid what."
            />
          </div>
        </div>
      )}

      {/* Tab 3: Members */}
      {activeTab === "members" && (
        <div className="stack">
          <div className="card">
            <h2 className="card-title" style={{ marginBottom: 12 }}>
              Add a Member
            </h2>
            <form className="inline-form" onSubmit={handleAddMember}>
              <input
                type="email"
                placeholder="Enter registered user's email address"
                value={memberEmail}
                onChange={(e) => setMemberEmail(e.target.value)}
                required
              />
              <button
                className="btn btn-primary"
                type="submit"
                disabled={addingMember}
              >
                {addingMember ? "Adding..." : "+ Add Member"}
              </button>
            </form>
          </div>

          <div className="card card-flush">
            <div className="card-header">
              <h2 className="card-title">
                Group Members ({group.members.length})
              </h2>
            </div>
            <div>
              {group.members.map(({ user, joinedAt }) => {
                const entry = balanceByUserId.get(user.id) || {
                  netBalance: 0,
                  status: "SETTLED",
                };
                return (
                  <div className="member-row" key={user.id}>
                    <div className="member-info">
                      <div className="avatar">{initials(user.name)}</div>
                      <div>
                        <div className="list-primary">
                          {user.name} {user.id === currentUser.id ? "(You)" : ""}
                        </div>
                        <div className="list-meta">
                          {user.email} &middot; Joined {formatDate(joinedAt)}
                        </div>
                      </div>
                    </div>

                    <div className="row-actions">
                      <StatusBadge status={entry.status} />
                      <span
                        className={`money ${
                          entry.netBalance > 0
                            ? "money-pos"
                            : entry.netBalance < 0
                            ? "money-neg"
                            : "money-zero"
                        }`}
                        style={{ marginRight: 6 }}
                      >
                        {formatPaise(entry.netBalance)}
                      </span>
                      <button
                        type="button"
                        className="btn btn-danger-ghost"
                        onClick={() => handleRemoveMember(user.id)}
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {showExpenseModal && (
        <ExpenseModal
          group={group}
          currentUser={currentUser}
          editingExpense={editingExpense}
          onClose={() => setShowExpenseModal(false)}
          onSaved={refreshAll}
        />
      )}

      {settlingDebt && (
        <SettleModal
          groupId={group.id}
          debt={settlingDebt}
          onClose={() => setSettlingDebt(null)}
          onSaved={async () => {
            setNotice("Settlement recorded.");
            await refreshAll();
          }}
        />
      )}

      {showEditGroupModal && (
        <EditGroupModal
          group={group}
          onClose={() => setShowEditGroupModal(false)}
          onSaved={async () => {
            setNotice("Group details updated.");
            await refreshAll();
          }}
        />
      )}
    </div>
  );
}
