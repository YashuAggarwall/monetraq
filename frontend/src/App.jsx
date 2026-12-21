import { useCallback, useEffect, useState } from "react";
import { apiRequest } from "./api.js";
import AuthView from "./components/AuthView.jsx";
import DashboardView from "./components/DashboardView.jsx";
import GroupView from "./components/GroupView.jsx";
import PersonalView from "./components/PersonalView.jsx";
import AnalyticsView from "./components/AnalyticsView.jsx";
import AssistantView from "./components/AssistantView.jsx";

export default function App() {
  const [user, setUser] = useState(null);
  const [checkingAuth, setCheckingAuth] = useState(true);

  const [view, setView] = useState({ type: "dashboard" });
  const [groups, setGroups] = useState([]);
  const [balances, setBalances] = useState(null);
  const [monthlySummary, setMonthlySummary] = useState(null);
  const [chatMessages, setChatMessages] = useState([]);

  const loadWorkspace = useCallback(async () => {
    const now = new Date();
    const month = now.getUTCMonth() + 1;
    const year = now.getUTCFullYear();

    const [gRes, bRes, mRes] = await Promise.all([
      apiRequest("/api/groups"),
      apiRequest("/api/users/me/balances"),
      apiRequest(`/api/personal-expenses/summary?month=${month}&year=${year}`),
    ]);

    setGroups(gRes.groups);
    setBalances(bRes);
    setMonthlySummary(mRes);
  }, []);

  useEffect(() => {
    async function checkSession() {
      try {
        const data = await apiRequest("/api/users/me");
        setUser(data.user);
        await loadWorkspace();
      } catch {
        setUser(null);
      } finally {
        setCheckingAuth(false);
      }
    }
    checkSession();
  }, [loadWorkspace]);

  async function handleAuthSuccess(loggedInUser) {
    setUser(loggedInUser);
    setView({ type: "dashboard" });
    await loadWorkspace();
  }

  async function handleLogout() {
    try {
      await apiRequest("/api/auth/logout", { method: "POST" });
    } catch {
      // Clear local session regardless
    }
    setUser(null);
    setGroups([]);
    setBalances(null);
    setMonthlySummary(null);
    setChatMessages([]);
    setView({ type: "dashboard" });
  }

  if (checkingAuth) {
    return <div className="center-screen">Loading Monetraq...</div>;
  }

  if (!user) {
    return <AuthView onAuthSuccess={handleAuthSuccess} />;
  }

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand-mark">
          <span className="brand-dot">M</span>
          <span>Monetraq</span>
        </div>

        <nav className="sidebar-nav">
          <div className="nav-label">Overview</div>
          <button
            type="button"
            className={`nav-item ${view.type === "dashboard" ? "active" : ""}`}
            onClick={() => setView({ type: "dashboard" })}
          >
            <span>Dashboard</span>
          </button>
          <button
            type="button"
            className={`nav-item ${view.type === "personal" ? "active" : ""}`}
            onClick={() => setView({ type: "personal" })}
          >
            <span>Monthly Expenses</span>
          </button>
          <button
            type="button"
            className={`nav-item ${view.type === "analytics" ? "active" : ""}`}
            onClick={() => setView({ type: "analytics" })}
          >
            <span>Analytics</span>
          </button>
          <button
            type="button"
            className={`nav-item ${view.type === "assistant" ? "active" : ""}`}
            onClick={() => setView({ type: "assistant" })}
          >
            <span>AI Insights</span>
          </button>
        </nav>

        <nav className="sidebar-nav">
          <div className="nav-label">Groups</div>
          {groups.length === 0 ? (
            <div style={{ padding: "0 12px", fontSize: "0.82rem", color: "#64748b" }}>
              No groups yet
            </div>
          ) : (
            groups.map((group) => (
              <button
                key={group.id}
                type="button"
                className={`nav-item ${
                  view.type === "group" && view.groupId === group.id ? "active" : ""
                }`}
                onClick={() => setView({ type: "group", groupId: group.id })}
              >
                <span className="nav-truncate">{group.name}</span>
                <span className="nav-count">{group._count?.members || 0}</span>
              </button>
            ))
          )}
        </nav>

        <div className="sidebar-footer">
          <div className="user-chip">
            <div className="user-chip-name">{user.name}</div>
            <div className="user-chip-email">{user.email}</div>
          </div>
          <button type="button" className="btn btn-sidebar" onClick={handleLogout}>
            Logout
          </button>
        </div>
      </aside>

      <main className="main-content">
        {view.type === "dashboard" && (
          <DashboardView
            user={user}
            groups={groups}
            balances={balances}
            monthlySummary={monthlySummary}
            onSelectGroup={(groupId) => setView({ type: "group", groupId })}
            onOpenPersonal={() => setView({ type: "personal" })}
            onRefresh={loadWorkspace}
          />
        )}

        {view.type === "group" && (
          <GroupView
            groupId={view.groupId}
            currentUser={user}
            onBack={() => setView({ type: "dashboard" })}
            onGlobalRefresh={loadWorkspace}
          />
        )}

        {view.type === "personal" && (
          <PersonalView onGlobalRefresh={loadWorkspace} />
        )}

        {view.type === "analytics" && <AnalyticsView />}

        {view.type === "assistant" && (
          <AssistantView messages={chatMessages} setMessages={setChatMessages} />
        )}
      </main>
    </div>
  );
}
