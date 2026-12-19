import { useState } from "react";
import { apiRequest, formatPaise } from "../api.js";
import { BalanceBarChartCard, DonutChartCard } from "./Charts.jsx";
import BudgetCard from "./BudgetCard.jsx";

function StatusBadge({ status }) {
  const cls =
    status === "RECEIVE"
      ? "badge-receive"
      : status === "OWE"
      ? "badge-owe"
      : "badge-settled";
  return <span className={`badge ${cls}`}>{status}</span>;
}

export default function DashboardView({
  user,
  groups,
  balances,
  monthlySummary,
  onSelectGroup,
  onOpenPersonal,
  onRefresh,
}) {
  const [showCreate, setShowCreate] = useState(false);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [error, setError] = useState("");
  const [creating, setCreating] = useState(false);

  const balanceByGroup = new Map(
    (balances?.groups || []).map((item) => [item.groupId, item])
  );

  async function handleCreateGroup(e) {
    e.preventDefault();
    setError("");
    setCreating(true);

    try {
      const data = await apiRequest("/api/groups", {
        method: "POST",
        body: { name, description },
      });
      setName("");
      setDescription("");
      setShowCreate(false);
      await onRefresh();
      onSelectGroup(data.group.id);
    } catch (err) {
      setError(err.message);
    } finally {
      setCreating(false);
    }
  }

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Hi, {user.name}</h1>
          <p className="page-subtitle">
            Here is your balance across groups and this month&apos;s spending.
          </p>
        </div>
        <div className="row-actions">
          <button className="btn btn-secondary" onClick={onOpenPersonal}>
            Monthly Expenses
          </button>
          <button className="btn btn-primary" onClick={() => setShowCreate(true)}>
            + New Group
          </button>
        </div>
      </div>

      <div className="stats-grid">
        <div className="stat-card">
          <div className="stat-label">Overall Net Balance</div>
          <div
            className={`stat-value ${
              (balances?.netBalance || 0) > 0
                ? "money-pos"
                : (balances?.netBalance || 0) < 0
                ? "money-neg"
                : "money-zero"
            }`}
          >
            {formatPaise(balances?.netBalance || 0)}
          </div>
          <div className="stat-meta">
            <StatusBadge status={balances?.status || "SETTLED"} />
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-label">Total To Receive</div>
          <div className="stat-value money-pos">
            {formatPaise(balances?.totalToReceive || 0)}
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-label">Total You Owe</div>
          <div className="stat-value money-neg">
            {formatPaise(balances?.totalOwed || 0)}
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-label">This Month (Combined)</div>
          <div className="stat-value">
            {formatPaise(monthlySummary?.combinedTotal || 0)}
          </div>
          <div className="list-meta">
            Personal {formatPaise(monthlySummary?.personalTotal || 0)} + Group{" "}
            {formatPaise(monthlySummary?.groupShareTotal || 0)}
          </div>
        </div>
      </div>

      <BudgetCard summary={monthlySummary} onUpdated={onRefresh} />

      <div className="charts-grid">
        <DonutChartCard
          title="This Month Spending Mix"
          centerLabel="Combined"
          centerValue={formatPaise(monthlySummary?.combinedTotal || 0)}
          data={[
            {
              label: "Personal Expenses",
              value: monthlySummary?.personalTotal || 0,
              color: "#7c3aed",
            },
            {
              label: "Group Expense Share",
              value: monthlySummary?.groupShareTotal || 0,
              color: "#059669",
            },
          ]}
          emptyText="Record a personal or group expense to see your monthly mix."
        />

        <BalanceBarChartCard
          title="Net Balance by Group"
          data={(balances?.groups || []).map((g) => ({
            label: g.groupName,
            value: g.netBalance,
          }))}
          emptyText="All your groups are currently settled up."
        />
      </div>

      <div className="card">
        <div className="card-header">
          <h2 className="card-title">Your Groups ({groups.length})</h2>
        </div>

        {groups.length === 0 ? (
          <div className="empty-state">
            No groups yet. Create your first group to start splitting expenses.
          </div>
        ) : (
          <div className="group-grid">
            {groups.map((group) => {
              const info = balanceByGroup.get(group.id);
              const net = info?.netBalance || 0;
              const status = info?.status || "SETTLED";
              return (
                <button
                  key={group.id}
                  type="button"
                  className="group-card"
                  onClick={() => onSelectGroup(group.id)}
                >
                  <div>
                    <div className="group-card-name">{group.name}</div>
                    <div className="group-card-desc">
                      {group.description || "No description"}
                    </div>
                  </div>
                  <div className="list-meta">
                    {group._count?.members || 0}{" "}
                    {(group._count?.members || 0) === 1 ? "member" : "members"}
                  </div>
                  <div className="group-card-footer">
                    <StatusBadge status={status} />
                    <span
                      className={`money ${
                        net > 0 ? "money-pos" : net < 0 ? "money-neg" : "money-zero"
                      }`}
                    >
                      {formatPaise(net)}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {showCreate && (
        <div className="modal-backdrop" onClick={() => setShowCreate(false)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="card-header">
              <h2 className="card-title">Create Group</h2>
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => setShowCreate(false)}
              >
                Close
              </button>
            </div>
            {error && <div className="alert alert-error">{error}</div>}
            <form className="form" onSubmit={handleCreateGroup}>
              <div className="field">
                <label htmlFor="group-name">Group Name</label>
                <input
                  id="group-name"
                  type="text"
                  placeholder="Goa Trip"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                />
              </div>
              <div className="field">
                <label htmlFor="group-desc">Description (optional)</label>
                <input
                  id="group-desc"
                  type="text"
                  placeholder="Weekend expenses with friends"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                />
              </div>
              <div className="modal-actions">
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setShowCreate(false)}
                >
                  Cancel
                </button>
                <button className="btn btn-primary" type="submit" disabled={creating}>
                  {creating ? "Creating..." : "Create Group"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
