import { useCallback, useEffect, useState } from "react";
import { apiRequest, formatPaise, paiseToInput, rupeesToPaise } from "../api.js";
import { DonutChartCard } from "./Charts.jsx";

function HoldingModal({ editingHolding, onClose, onSaved }) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState([]);
  const [searching, setSearching] = useState(false);
  const [selectedScheme, setSelectedScheme] = useState(
    editingHolding
      ? {
          schemeCode: editingHolding.schemeCode,
          schemeName: editingHolding.schemeName,
        }
      : null
  );

  const [units, setUnits] = useState(editingHolding ? String(editingHolding.units) : "");
  const [investedInput, setInvestedInput] = useState(
    editingHolding ? paiseToInput(editingHolding.investedAmount) : ""
  );
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (editingHolding || selectedScheme) return;
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setResults([]);
      return;
    }

    const timer = setTimeout(async () => {
      setSearching(true);
      try {
        const data = await apiRequest(
          `/api/mutual-funds/search?q=${encodeURIComponent(trimmed)}`
        );
        setResults(data.schemes || []);
      } catch (err) {
        setError(err.message);
      } finally {
        setSearching(false);
      }
    }, 350);

    return () => clearTimeout(timer);
  }, [query, editingHolding, selectedScheme]);

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");

    if (!selectedScheme) {
      setError("Search and select a mutual fund scheme first.");
      return;
    }

    const unitsStr = units.trim();
    if (!/^\d+(\.\d{1,4})?$/.test(unitsStr) || Number(unitsStr) <= 0) {
      setError("Enter valid positive units (up to 4 decimal places).");
      return;
    }

    const investedAmount = rupeesToPaise(investedInput);
    if (!investedAmount) {
      setError("Enter a valid positive invested amount (up to 2 decimal places).");
      return;
    }

    setSaving(true);
    try {
      if (editingHolding) {
        await apiRequest(`/api/mutual-funds/${editingHolding.id}`, {
          method: "PATCH",
          body: { units: unitsStr, investedAmount },
        });
      } else {
        await apiRequest("/api/mutual-funds", {
          method: "POST",
          body: {
            schemeCode: selectedScheme.schemeCode,
            units: unitsStr,
            investedAmount,
          },
        });
      }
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
            {editingHolding ? "Edit Mutual Fund Holding" : "Add Mutual Fund"}
          </h2>
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            Close
          </button>
        </div>

        {error && <div className="alert alert-error">{error}</div>}

        <form className="form" onSubmit={handleSubmit}>
          {!editingHolding && !selectedScheme && (
            <div className="field">
              <label htmlFor="mf-search">Search Mutual Fund (via mfapi.in)</label>
              <input
                id="mf-search"
                type="text"
                placeholder="e.g. Parag Parikh Flexi Cap"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setError("");
                }}
                autoComplete="off"
              />
              {searching && (
                <div className="list-meta" style={{ marginTop: 4 }}>
                  Searching schemes...
                </div>
              )}
              {results.length > 0 && (
                <div className="search-dropdown">
                  {results.map((item) => (
                    <button
                      type="button"
                      key={item.schemeCode}
                      className="search-option"
                      onClick={() => {
                        setSelectedScheme(item);
                        setResults([]);
                      }}
                    >
                      <span>{item.schemeName}</span>
                      <span className="list-meta">#{item.schemeCode}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {selectedScheme && (
            <div className="debt-card">
              <div>
                <div className="list-primary">{selectedScheme.schemeName}</div>
                <div className="list-meta">Scheme Code: {selectedScheme.schemeCode}</div>
              </div>
              {!editingHolding && (
                <button
                  type="button"
                  className="btn btn-ghost"
                  onClick={() => {
                    setSelectedScheme(null);
                    setQuery("");
                  }}
                >
                  Change
                </button>
              )}
            </div>
          )}

          <div className="form-row">
            <div className="field">
              <label htmlFor="mf-units">Units Held</label>
              <input
                id="mf-units"
                type="text"
                inputMode="decimal"
                placeholder="12.3456"
                value={units}
                onChange={(e) => setUnits(e.target.value)}
                required
              />
            </div>

            <div className="field">
              <label htmlFor="mf-invested">Total Invested (₹)</label>
              <input
                id="mf-invested"
                type="text"
                inputMode="decimal"
                placeholder="10000.00"
                value={investedInput}
                onChange={(e) => setInvestedInput(e.target.value)}
                required
              />
            </div>
          </div>

          <div className="modal-actions">
            <button type="button" className="btn btn-secondary" onClick={onClose}>
              Cancel
            </button>
            <button className="btn btn-primary" type="submit" disabled={saving}>
              {saving ? "Saving..." : editingHolding ? "Save Changes" : "Add Holding"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function MutualFundsView() {
  const [summary, setSummary] = useState(null);
  const [holdings, setHoldings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const [showModal, setShowModal] = useState(false);
  const [editingHolding, setEditingHolding] = useState(null);

  const loadPortfolio = useCallback(async (isRefresh = false) => {
    setError("");
    if (isRefresh) setRefreshing(true);
    try {
      const data = await apiRequest("/api/mutual-funds");
      setSummary(data.summary);
      setHoldings(data.holdings || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadPortfolio();
  }, [loadPortfolio]);

  async function handleDelete(id) {
    setError("");
    setNotice("");
    try {
      await apiRequest(`/api/mutual-funds/${id}`, { method: "DELETE" });
      setNotice("Holding removed.");
      await loadPortfolio();
    } catch (err) {
      setError(err.message);
    }
  }

  const totalInvested = summary?.totalInvested || 0;
  const totalCurrent = summary?.totalCurrentValue;
  const totalPnL = summary?.totalProfitLoss;
  const totalReturn = summary?.totalReturnPercent;

  const chartData = holdings
    .filter((h) => h.currentValue !== null && h.currentValue > 0)
    .map((h) => ({
      label: h.schemeName.length > 28 ? `${h.schemeName.slice(0, 28)}…` : h.schemeName,
      value: h.currentValue,
    }));

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Mutual Funds</h1>
          <p className="page-subtitle">
            Track your Indian mutual fund investments with live daily NAVs from mfapi.in.
          </p>
        </div>
        <div className="row-actions">
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => loadPortfolio(true)}
            disabled={refreshing}
          >
            {refreshing ? "Refreshing..." : "Refresh NAVs"}
          </button>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => {
              setEditingHolding(null);
              setShowModal(true);
            }}
          >
            + Add Fund
          </button>
        </div>
      </div>

      {error && <div className="alert alert-error">{error}</div>}
      {notice && <div className="alert alert-success">{notice}</div>}
      {summary?.navUnavailableCount > 0 && (
        <div className="alert alert-error">
          Live NAV could not be fetched for {summary.navUnavailableCount} fund(s). Try
          clicking Refresh NAVs.
        </div>
      )}

      <div className="stats-grid">
        <div className="stat-card">
          <div className="stat-label">Total Invested</div>
          <div className="stat-value">{formatPaise(totalInvested)}</div>
        </div>

        <div className="stat-card">
          <div className="stat-label">Current Value</div>
          <div className="stat-value">
            {totalCurrent !== null && totalCurrent !== undefined
              ? formatPaise(totalCurrent)
              : "—"}
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-label">Total Profit / Loss</div>
          <div
            className={`stat-value ${
              totalPnL > 0 ? "money-pos" : totalPnL < 0 ? "money-neg" : "money-zero"
            }`}
          >
            {totalPnL !== null && totalPnL !== undefined
              ? `${totalPnL > 0 ? "+" : ""}${formatPaise(totalPnL)}`
              : "—"}
          </div>
          {totalReturn !== null && totalReturn !== undefined && (
            <div className="stat-meta">
              <span
                className={`badge ${
                  totalReturn > 0
                    ? "badge-receive"
                    : totalReturn < 0
                    ? "badge-owe"
                    : "badge-settled"
                }`}
              >
                {totalReturn > 0 ? "+" : ""}
                {totalReturn}%
              </span>
            </div>
          )}
        </div>

        <div className="stat-card">
          <div className="stat-label">Funds Held</div>
          <div className="stat-value">{holdings.length}</div>
        </div>
      </div>

      <div className="two-col">
        <div className="card card-flush">
          <div className="card-header">
            <h2 className="card-title">Your Holdings ({holdings.length})</h2>
          </div>

          {loading ? (
            <div className="empty-state">Loading portfolio &amp; live NAVs...</div>
          ) : holdings.length === 0 ? (
            <div className="empty-state">
              No mutual funds added yet. Click &ldquo;+ Add Fund&rdquo; to search and
              track your first fund.
            </div>
          ) : (
            <div>
              {holdings.map((h) => (
                <div className="expense-row" key={h.id}>
                  <div>
                    <div className="list-primary">{h.schemeName}</div>
                    <div className="list-meta">
                      Code #{h.schemeCode} &middot; <strong>{h.units} units</strong>
                      {h.navDate ? ` · NAV ₹${h.latestNav} (${h.navDate})` : ""}
                    </div>
                    <div className="expense-splits">
                      <span className="split-chip">
                        Invested: {formatPaise(h.investedAmount)}
                      </span>
                      {h.navUnavailable ? (
                        <span className="badge badge-warning">NAV Unavailable</span>
                      ) : (
                        <span
                          className={`badge ${
                            h.profitLoss > 0
                              ? "badge-receive"
                              : h.profitLoss < 0
                              ? "badge-owe"
                              : "badge-settled"
                          }`}
                        >
                          {h.profitLoss > 0 ? "+" : ""}
                          {formatPaise(h.profitLoss)} ({h.returnPercent > 0 ? "+" : ""}
                          {h.returnPercent}%)
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="expense-right">
                    <span className="money expense-amount">
                      {h.currentValue !== null ? formatPaise(h.currentValue) : "—"}
                    </span>
                    <div className="row-actions">
                      <button
                        type="button"
                        className="btn btn-ghost"
                        onClick={() => {
                          setEditingHolding(h);
                          setShowModal(true);
                        }}
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        className="btn btn-danger-ghost"
                        onClick={() => handleDelete(h.id)}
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

        <DonutChartCard
          title="Portfolio Allocation"
          centerLabel="Current"
          centerValue={
            totalCurrent !== null && totalCurrent !== undefined
              ? formatPaise(totalCurrent)
              : "—"
          }
          data={chartData}
          emptyText="Add mutual funds to see allocation breakdown."
        />
      </div>

      {showModal && (
        <HoldingModal
          editingHolding={editingHolding}
          onClose={() => setShowModal(false)}
          onSaved={async () => {
            setNotice(editingHolding ? "Holding updated." : "Mutual fund added.");
            await loadPortfolio();
          }}
        />
      )}
    </div>
  );
}
