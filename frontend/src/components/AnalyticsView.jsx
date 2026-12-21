import { useCallback, useEffect, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { CATEGORIES, apiRequest, formatPaise } from "../api.js";

function TrendTooltip({ active, payload, label }) {
  if (!active || !payload || payload.length === 0) return null;
  const row = payload[0]?.payload;
  const combined = (row?.personalTotal || 0) + (row?.groupShareTotal || 0);

  return (
    <div className="chart-tooltip">
      <div className="chart-tooltip-label">{label}</div>
      {payload.map((item) => (
        <div className="chart-tooltip-row" key={item.dataKey}>
          <span className="legend-dot" style={{ background: item.color }} />
          <span>{item.name}:</span>
          <strong className="money">{formatPaise(item.value)}</strong>
        </div>
      ))}
      <div
        className="chart-tooltip-row"
        style={{
          marginTop: 5,
          paddingTop: 5,
          borderTop: "1px solid #334155",
        }}
      >
        <span>Combined:</span>
        <strong className="money">{formatPaise(combined)}</strong>
      </div>
    </div>
  );
}

function CompareTooltip({ active, payload, label }) {
  if (!active || !payload || payload.length === 0) return null;
  return (
    <div className="chart-tooltip">
      <div className="chart-tooltip-label">{label}</div>
      {payload.map((item) => (
        <div className="chart-tooltip-row" key={item.dataKey}>
          <span className="legend-dot" style={{ background: item.color }} />
          <span>{item.name}:</span>
          <strong className="money">{formatPaise(item.value)}</strong>
        </div>
      ))}
    </div>
  );
}

function formatDeltaBadge(current, previous) {
  const diff = current - previous;
  if (diff === 0) {
    return <span className="badge badge-settled">No change</span>;
  }
  if (previous === 0) {
    return (
      <span className="badge badge-owe">New spend ({formatPaise(current)})</span>
    );
  }
  const pct = ((diff / previous) * 100).toFixed(1);
  if (diff > 0) {
    return <span className="badge badge-owe">&#9650; +{pct}% vs Month A</span>;
  }
  return <span className="badge badge-receive">&#9660; {pct}% vs Month A</span>;
}

export default function AnalyticsView() {
  const [monthsCount, setMonthsCount] = useState(6);
  const [data, setData] = useState(null);
  const [monthAKey, setMonthAKey] = useState("");
  const [monthBKey, setMonthBKey] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadAnalytics = useCallback(async (range) => {
    setError("");
    setLoading(true);
    try {
      const res = await apiRequest(`/api/personal-expenses/analytics?months=${range}`);
      setData(res);
      const list = res.months || [];
      if (list.length >= 2) {
        setMonthAKey(list[list.length - 2].key);
        setMonthBKey(list[list.length - 1].key);
      } else if (list.length === 1) {
        setMonthAKey(list[0].key);
        setMonthBKey(list[0].key);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAnalytics(monthsCount);
  }, [monthsCount, loadAnalytics]);

  const months = data?.months || [];
  const monthA = months.find((m) => m.key === monthAKey) || months[Math.max(0, months.length - 2)];
  const monthB = months.find((m) => m.key === monthBKey) || months[months.length - 1];

  const comparisonRows = [];
  if (monthA && monthB) {
    for (const cat of CATEGORIES) {
      const aVal = monthA.byCategory?.[cat] || 0;
      const bVal = monthB.byCategory?.[cat] || 0;
      if (aVal > 0 || bVal > 0) {
        comparisonRows.push({
          label: cat,
          monthA: aVal,
          monthB: bVal,
          diff: bVal - aVal,
        });
      }
    }
    if (monthA.groupShareTotal > 0 || monthB.groupShareTotal > 0) {
      comparisonRows.push({
        label: "GROUP SHARE",
        monthA: monthA.groupShareTotal,
        monthB: monthB.groupShareTotal,
        diff: monthB.groupShareTotal - monthA.groupShareTotal,
      });
    }
  }

  const hasAnySpend = months.some((m) => m.combinedTotal > 0);
  const diffTotal = monthA && monthB ? monthB.combinedTotal - monthA.combinedTotal : 0;

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Analytics</h1>
          <p className="page-subtitle">
            Compare your spending across months—personal expenses and group shares
            together.
          </p>
        </div>

        <div className="group-tabs" style={{ marginBottom: 0 }}>
          {[3, 6, 12].map((range) => (
            <button
              key={range}
              type="button"
              className={`group-tab-btn ${monthsCount === range ? "active" : ""}`}
              onClick={() => setMonthsCount(range)}
            >
              {range}M
            </button>
          ))}
        </div>
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      {loading ? (
        <div className="empty-state">Loading monthly analytics...</div>
      ) : (
        <>
          {/* KPI Summary Cards */}
          <div className="stats-grid">
            <div className="stat-card">
              <div className="stat-label">{monthB?.label || "Selected Month"}</div>
              <div className="stat-value">
                {formatPaise(monthB?.combinedTotal || 0)}
              </div>
              <div className="stat-meta">
                {monthA && monthB
                  ? formatDeltaBadge(monthB.combinedTotal, monthA.combinedTotal)
                  : null}
              </div>
            </div>

            <div className="stat-card">
              <div className="stat-label">Average Monthly Spend ({monthsCount}M)</div>
              <div className="stat-value">
                {formatPaise(data?.averageMonthlySpend || 0)}
              </div>
              <div className="list-meta">
                Total {formatPaise(data?.totalWindowSpend || 0)}
              </div>
            </div>

            <div className="stat-card">
              <div className="stat-label">Highest Month</div>
              <div className="stat-value">
                {data?.highestMonth
                  ? formatPaise(data.highestMonth.combinedTotal)
                  : "—"}
              </div>
              <div className="list-meta">
                {data?.highestMonth?.label || "No spending yet"}
              </div>
            </div>

            <div className="stat-card">
              <div className="stat-label">Top Category ({monthsCount}M)</div>
              <div className="stat-value" style={{ fontSize: "1.3rem" }}>
                {data?.topCategory?.category || "—"}
              </div>
              <div className="list-meta">
                {data?.topCategory
                  ? formatPaise(data.topCategory.total)
                  : "No personal expenses yet"}
              </div>
            </div>
          </div>

          {/* Full-width Monthly Spending Trend */}
          <div className="card" style={{ marginBottom: 24 }}>
            <div className="card-header">
              <h2 className="card-title">
                Monthly Spending Trend (Last {monthsCount} Months)
              </h2>
              <div className="mini-legend">
                <span>
                  <i style={{ background: "#7c3aed" }} /> Personal
                </span>
                <span>
                  <i style={{ background: "#059669" }} /> Group Share
                </span>
                {data?.monthlyBudget && (
                  <span>
                    <i style={{ background: "#d97706" }} /> Budget (
                    {formatPaise(data.monthlyBudget)})
                  </span>
                )}
              </div>
            </div>

            {!hasAnySpend ? (
              <div className="empty-state">
                Add personal or group expenses to see your monthly spending trend.
              </div>
            ) : (
              <div className="chart-wrap">
                <ResponsiveContainer width="100%" height={290}>
                  <BarChart
                    data={months}
                    margin={{ top: 10, right: 16, left: 4, bottom: 4 }}
                  >
                    <CartesianGrid
                      strokeDasharray="3 3"
                      stroke="#e2e8f0"
                      vertical={false}
                    />
                    <XAxis
                      dataKey="label"
                      tick={{ fontSize: 12, fill: "#64748b" }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      tickFormatter={(v) => `₹${Math.round(v / 100)}`}
                      tick={{ fontSize: 12, fill: "#64748b" }}
                      axisLine={false}
                      tickLine={false}
                      width={68}
                    />
                    <Tooltip content={<TrendTooltip />} cursor={{ fill: "#f1f5f9" }} />
                    <Bar
                      dataKey="personalTotal"
                      name="Personal"
                      stackId="spend"
                      fill="#7c3aed"
                      maxBarSize={48}
                    />
                    <Bar
                      dataKey="groupShareTotal"
                      name="Group Share"
                      stackId="spend"
                      fill="#059669"
                      radius={[6, 6, 0, 0]}
                      maxBarSize={48}
                    />
                    {data?.monthlyBudget && (
                      <ReferenceLine
                        y={data.monthlyBudget}
                        stroke="#d97706"
                        strokeDasharray="5 5"
                        strokeWidth={2}
                      />
                    )}
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>

          {/* Month A vs Month B Selector */}
          {monthA && monthB && (
            <>
              <div className="card" style={{ marginBottom: 20 }}>
                <div className="compare-bar">
                  <div className="compare-picker">
                    <span className="stat-label" style={{ margin: 0 }}>
                      Month A
                    </span>
                    <select
                      aria-label="Select Month A"
                      value={monthAKey}
                      onChange={(e) => setMonthAKey(e.target.value)}
                    >
                      {months.map((m) => (
                        <option key={m.key} value={m.key}>
                          {m.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <span className="list-meta" style={{ fontWeight: 600 }}>
                    vs
                  </span>

                  <div className="compare-picker">
                    <span className="stat-label" style={{ margin: 0 }}>
                      Month B
                    </span>
                    <select
                      aria-label="Select Month B"
                      value={monthBKey}
                      onChange={(e) => setMonthBKey(e.target.value)}
                    >
                      {months.map((m) => (
                        <option key={m.key} value={m.key}>
                          {m.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="compare-summary">
                    <span className="list-meta">Difference:</span>
                    <span
                      className={`money ${
                        diffTotal > 0
                          ? "money-neg"
                          : diffTotal < 0
                          ? "money-pos"
                          : "money-zero"
                      }`}
                    >
                      {diffTotal > 0 ? "+" : ""}
                      {formatPaise(diffTotal)}
                    </span>
                  </div>
                </div>
              </div>

              <div className="two-col">
                <div className="card">
                  <div className="card-header">
                    <h2 className="card-title">
                      {monthA.label} vs {monthB.label}
                    </h2>
                  </div>

                  {comparisonRows.length === 0 ? (
                    <div className="empty-state">
                      No spending recorded in either selected month.
                    </div>
                  ) : (
                    <div className="chart-wrap">
                      <ResponsiveContainer width="100%" height={270}>
                        <BarChart
                          data={comparisonRows}
                          margin={{ top: 8, right: 12, left: 0, bottom: 4 }}
                        >
                          <CartesianGrid
                            strokeDasharray="3 3"
                            stroke="#e2e8f0"
                            vertical={false}
                          />
                          <XAxis
                            dataKey="label"
                            tick={{ fontSize: 11, fill: "#64748b" }}
                            axisLine={false}
                            tickLine={false}
                          />
                          <YAxis
                            tickFormatter={(v) => `₹${Math.round(v / 100)}`}
                            tick={{ fontSize: 12, fill: "#64748b" }}
                            axisLine={false}
                            tickLine={false}
                            width={64}
                          />
                          <Tooltip
                            content={<CompareTooltip />}
                            cursor={{ fill: "#f1f5f9" }}
                          />
                          <Legend wrapperStyle={{ fontSize: "0.82rem" }} />
                          <Bar
                            dataKey="monthA"
                            name={monthA.label}
                            fill="#94a3b8"
                            radius={[5, 5, 0, 0]}
                            maxBarSize={28}
                          />
                          <Bar
                            dataKey="monthB"
                            name={monthB.label}
                            fill="#059669"
                            radius={[5, 5, 0, 0]}
                            maxBarSize={28}
                          />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  )}
                </div>

                <div className="card card-flush">
                  <div className="card-header">
                    <h2 className="card-title">Category Breakdown</h2>
                  </div>

                  {comparisonRows.length === 0 ? (
                    <div className="empty-state">Nothing to compare yet.</div>
                  ) : (
                    <div className="table-wrap">
                      <table className="data-table">
                        <thead>
                          <tr>
                            <th>Category</th>
                            <th className="num">{monthA.label}</th>
                            <th className="num">{monthB.label}</th>
                            <th className="num">Change</th>
                          </tr>
                        </thead>
                        <tbody>
                          {comparisonRows.map((row) => (
                            <tr key={row.label}>
                              <td>
                                <strong>{row.label}</strong>
                              </td>
                              <td className="num money">
                                {formatPaise(row.monthA)}
                              </td>
                              <td className="num money">
                                {formatPaise(row.monthB)}
                              </td>
                              <td
                                className={`num money ${
                                  row.diff > 0
                                    ? "money-neg"
                                    : row.diff < 0
                                    ? "money-pos"
                                    : "money-zero"
                                }`}
                              >
                                {row.diff === 0
                                  ? "—"
                                  : `${row.diff > 0 ? "+" : ""}${formatPaise(
                                      row.diff
                                    )}`}
                              </td>
                            </tr>
                          ))}
                          <tr className="table-total-row">
                            <td>
                              <strong>Total</strong>
                            </td>
                            <td className="num money">
                              {formatPaise(monthA.combinedTotal)}
                            </td>
                            <td className="num money">
                              {formatPaise(monthB.combinedTotal)}
                            </td>
                            <td
                              className={`num money ${
                                diffTotal > 0
                                  ? "money-neg"
                                  : diffTotal < 0
                                  ? "money-pos"
                                  : "money-zero"
                              }`}
                            >
                              {diffTotal === 0
                                ? "—"
                                : `${diffTotal > 0 ? "+" : ""}${formatPaise(
                                    diffTotal
                                  )}`}
                            </td>
                          </tr>
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </div>
            </>
          )}
        </>
      )}
    </div>
  );
}
