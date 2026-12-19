import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { formatPaise } from "../api.js";

const CHART_COLORS = [
  "#059669", // emerald
  "#0284c7", // sky
  "#7c3aed", // violet
  "#d97706", // amber
  "#e11d48", // rose
  "#0d9488", // teal
  "#4f46e5", // indigo
  "#64748b", // slate
];

export const CATEGORY_COLOR_MAP = {
  FOOD: "#059669",
  RENT: "#7c3aed",
  TRAVEL: "#0284c7",
  BILLS: "#d97706",
  SHOPPING: "#e11d48",
  HEALTH: "#0d9488",
  ENTERTAINMENT: "#4f46e5",
  OTHER: "#64748b",
};

function RupeeTooltip({ active, payload, label }) {
  if (!active || !payload || payload.length === 0) return null;
  const item = payload[0];
  return (
    <div className="chart-tooltip">
      {label !== undefined && <div className="chart-tooltip-label">{label}</div>}
      <div className="chart-tooltip-row">
        <span
          className="legend-dot"
          style={{ background: item.payload?.color || item.color || "#059669" }}
        />
        <span>{item.payload?.label || item.name}:</span>
        <strong className="money">{formatPaise(item.value)}</strong>
      </div>
    </div>
  );
}

export function DonutChartCard({
  title,
  centerLabel,
  centerValue,
  data,
  emptyText = "No data yet.",
}) {
  const nonZero = data.filter((d) => d.value > 0);
  const total = nonZero.reduce((sum, d) => sum + d.value, 0);

  return (
    <div className="card">
      <div className="card-header">
        <h2 className="card-title">{title}</h2>
      </div>

      {nonZero.length === 0 ? (
        <div className="empty-state">{emptyText}</div>
      ) : (
        <>
          <div className="donut-wrap">
            <ResponsiveContainer width="100%" height={220}>
              <PieChart>
                <Pie
                  data={nonZero}
                  dataKey="value"
                  nameKey="label"
                  cx="50%"
                  cy="50%"
                  innerRadius={64}
                  outerRadius={92}
                  paddingAngle={nonZero.length > 1 ? 3 : 0}
                  strokeWidth={0}
                >
                  {nonZero.map((entry, idx) => (
                    <Cell
                      key={entry.label}
                      fill={entry.color || CHART_COLORS[idx % CHART_COLORS.length]}
                    />
                  ))}
                </Pie>
                <Tooltip content={<RupeeTooltip />} />
              </PieChart>
            </ResponsiveContainer>
            <div className="donut-center">
              <div className="donut-center-label">{centerLabel}</div>
              <div className="donut-center-value money">{centerValue}</div>
            </div>
          </div>

          <div className="chart-legend">
            {nonZero.map((entry, idx) => {
              const color = entry.color || CHART_COLORS[idx % CHART_COLORS.length];
              const pct = total > 0 ? Math.round((entry.value / total) * 100) : 0;
              return (
                <div className="legend-row" key={entry.label}>
                  <div className="legend-left">
                    <span className="legend-dot" style={{ background: color }} />
                    <span className="legend-name">{entry.label}</span>
                    <span className="legend-pct">{pct}%</span>
                  </div>
                  <span className="money">{formatPaise(entry.value)}</span>
                </div>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}

export function BalanceBarChartCard({ title, data, emptyText = "No balances yet." }) {
  const chartData = data.map((entry) => ({
    label: entry.label,
    value: entry.value,
    color: entry.value > 0 ? "#059669" : entry.value < 0 ? "#e11d48" : "#94a3b8",
  }));

  const hasNonZero = chartData.some((d) => d.value !== 0);

  return (
    <div className="card">
      <div className="card-header">
        <h2 className="card-title">{title}</h2>
        <div className="mini-legend">
          <span>
            <i style={{ background: "#059669" }} /> Receive
          </span>
          <span>
            <i style={{ background: "#e11d48" }} /> Owe
          </span>
        </div>
      </div>

      {chartData.length === 0 || !hasNonZero ? (
        <div className="empty-state">{emptyText}</div>
      ) : (
        <div className="chart-wrap">
          <ResponsiveContainer width="100%" height={Math.max(190, chartData.length * 46)}>
            <BarChart
              data={chartData}
              layout="vertical"
              margin={{ top: 4, right: 20, left: 10, bottom: 4 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />
              <XAxis
                type="number"
                tickFormatter={(v) => `₹${Math.round(v / 100)}`}
                tick={{ fontSize: 12, fill: "#64748b" }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                type="category"
                dataKey="label"
                width={96}
                tick={{ fontSize: 12, fill: "#334155", fontWeight: 500 }}
                axisLine={false}
                tickLine={false}
              />
              <ReferenceLine x={0} stroke="#94a3b8" strokeWidth={1.5} />
              <Tooltip content={<RupeeTooltip />} cursor={{ fill: "#f1f5f9" }} />
              <Bar dataKey="value" radius={[4, 4, 4, 4]} barSize={22}>
                {chartData.map((entry) => (
                  <Cell key={entry.label} fill={entry.color} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}

export function DailySpendingChartCard({ title, expenses }) {
  const byDay = new Map();
  for (const exp of expenses) {
    const day = new Date(exp.expenseDate).getUTCDate();
    byDay.set(day, (byDay.get(day) || 0) + exp.amount);
  }

  const chartData = Array.from(byDay.entries())
    .sort((a, b) => a[0] - b[0])
    .map(([day, value]) => ({
      day: `Day ${day}`,
      label: `Day ${day}`,
      value,
      color: "#059669",
    }));

  return (
    <div className="card">
      <div className="card-header">
        <h2 className="card-title">{title}</h2>
      </div>

      {chartData.length === 0 ? (
        <div className="empty-state">Add expenses this month to see your daily trend.</div>
      ) : (
        <div className="chart-wrap">
          <ResponsiveContainer width="100%" height={220}>
            <BarChart
              data={chartData}
              margin={{ top: 8, right: 12, left: 0, bottom: 4 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
              <XAxis
                dataKey="day"
                tick={{ fontSize: 12, fill: "#64748b" }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                tickFormatter={(v) => `₹${Math.round(v / 100)}`}
                tick={{ fontSize: 12, fill: "#64748b" }}
                axisLine={false}
                tickLine={false}
                width={60}
              />
              <Tooltip content={<RupeeTooltip />} cursor={{ fill: "#f1f5f9" }} />
              <Bar dataKey="value" fill="#059669" radius={[6, 6, 0, 0]} maxBarSize={38} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}
