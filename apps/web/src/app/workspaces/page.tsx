"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { workspaceApi } from "@/lib/api";
import { useAuthStore } from "@/store/auth";

interface Workspace { id: string; name: string; slug: string; role: string; _count: { dashboards: number; members: number } }
interface Dashboard { id: string; title: string; slug: string; isPublic: boolean; updatedAt: string; _count: { widgets: number } }

export default function WorkspacesPage() {
  const [workspaces, setWorkspaces] = useState<Workspace[]>([]);
  const [selectedWs, setSelectedWs] = useState<Workspace | null>(null);
  const [dashboards, setDashboards] = useState<Dashboard[]>([]);
  const [showNewWs, setShowNewWs] = useState(false);
  const [showNewDb, setShowNewDb] = useState(false);
  const [newName, setNewName] = useState("");
  const [loading, setLoading] = useState(true);
  const router = useRouter();
  const { user, loadFromStorage, logout } = useAuthStore();

  useEffect(() => {
    loadFromStorage();
    const token = localStorage.getItem("token");
    if (!token) { router.push("/login"); return; }
    loadWorkspaces();
  }, []);

  const loadWorkspaces = async () => {
    try {
      const res = await workspaceApi.list();
      setWorkspaces(res.data);
      if (res.data.length > 0) selectWorkspace(res.data[0]);
    } catch { router.push("/login"); }
    finally { setLoading(false); }
  };

  const selectWorkspace = async (ws: Workspace) => {
    setSelectedWs(ws);
    const res = await workspaceApi.dashboards(ws.id);
    setDashboards(res.data);
  };

  const createWorkspace = async () => {
    if (!newName.trim()) return;
    const res = await workspaceApi.create(newName.trim());
    setWorkspaces([res.data, ...workspaces]);
    setSelectedWs(res.data);
    setDashboards([]);
    setNewName("");
    setShowNewWs(false);
  };

  const createDashboard = async () => {
    if (!newName.trim() || !selectedWs) return;
    const res = await workspaceApi.createDashboard(selectedWs.id, newName.trim());
    setDashboards([res.data, ...dashboards]);
    setNewName("");
    setShowNewDb(false);
  };

  if (loading) return <div className="auth-container"><div style={{ color: "var(--text-secondary)" }}>Loading...</div></div>;

  return (
    <div className="app-layout">
      {/* Sidebar */}
      <div className="sidebar">
        <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 32 }}>
          <span style={{ fontSize: 24 }}>📊</span>
          <span style={{ fontWeight: 700, fontSize: 16, background: "linear-gradient(135deg, var(--accent-light), var(--accent))", WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent" }}>
            Dashboard Builder
          </span>
        </div>

        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
          <span style={{ fontSize: 11, fontWeight: 600, textTransform: "uppercase", letterSpacing: 1, color: "var(--text-secondary)" }}>Workspaces</span>
          <button onClick={() => { setShowNewWs(true); setNewName(""); }} style={{ background: "none", border: "none", color: "var(--accent-light)", cursor: "pointer", fontSize: 18 }}>+</button>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 4, flex: 1, overflowY: "auto" }}>
          {workspaces.map(ws => (
            <button key={ws.id} onClick={() => selectWorkspace(ws)}
              style={{
                padding: "10px 14px", borderRadius: 10, border: "none", textAlign: "left", cursor: "pointer",
                background: selectedWs?.id === ws.id ? "rgba(108,92,231,0.15)" : "transparent",
                color: selectedWs?.id === ws.id ? "var(--accent-light)" : "var(--text-primary)",
                fontWeight: selectedWs?.id === ws.id ? 600 : 400, fontSize: 14, fontFamily: "inherit",
                transition: "all 0.2s ease"
              }}>
              <div>{ws.name}</div>
              <div style={{ fontSize: 11, color: "var(--text-secondary)", marginTop: 2 }}>
                {ws._count.dashboards} dashboards · {ws._count.members} members
              </div>
            </button>
          ))}
          {workspaces.length === 0 && <div style={{ color: "var(--text-secondary)", fontSize: 13, padding: 16 }}>No workspaces yet</div>}
        </div>

        <div style={{ borderTop: "1px solid var(--border)", paddingTop: 16, marginTop: 16 }}>
          <div style={{ fontSize: 13, color: "var(--text-secondary)", marginBottom: 8 }}>👋 {user?.name || user?.email}</div>
          <button onClick={() => { logout(); router.push("/login"); }} className="btn-secondary" style={{ width: "100%", fontSize: 12, padding: "8px 12px" }}>
            Sign Out
          </button>
        </div>
      </div>

      {/* Main */}
      <div className="main-content">
        {selectedWs ? (
          <>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 32 }}>
              <div>
                <h1 style={{ fontSize: 28, fontWeight: 800 }}>{selectedWs.name}</h1>
                <p style={{ color: "var(--text-secondary)", fontSize: 14, marginTop: 4 }}>
                  {dashboards.length} dashboard{dashboards.length !== 1 ? "s" : ""}
                </p>
              </div>
              <button className="btn-primary" onClick={() => { setShowNewDb(true); setNewName(""); }}>
                + New Dashboard
              </button>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(300px, 1fr))", gap: 20 }}>
              {dashboards.map((db, i) => (
                <div key={db.id} className="glass-card animate-in" style={{ padding: 24, cursor: "pointer", animationDelay: `${i * 0.05}s` }}
                  onClick={() => router.push(`/dashboard/${db.id}`)}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "start", marginBottom: 16 }}>
                    <h3 style={{ fontSize: 18, fontWeight: 700 }}>{db.title}</h3>
                    {db.isPublic && <span className="badge badge-shared">Shared</span>}
                  </div>
                  <div style={{ display: "flex", gap: 16, fontSize: 12, color: "var(--text-secondary)" }}>
                    <span>📦 {db._count.widgets} widgets</span>
                    <span>🕒 {new Date(db.updatedAt).toLocaleDateString()}</span>
                  </div>
                </div>
              ))}
            </div>

            {dashboards.length === 0 && (
              <div className="empty-state">
                <div style={{ fontSize: 64, marginBottom: 16 }}>📋</div>
                <h3 style={{ fontSize: 20, fontWeight: 600, marginBottom: 8, color: "var(--text-primary)" }}>No dashboards yet</h3>
                <p style={{ maxWidth: 400 }}>Create your first dashboard to start building charts and visualizations</p>
              </div>
            )}
          </>
        ) : (
          <div className="empty-state">
            <div style={{ fontSize: 64, marginBottom: 16 }}>🏢</div>
            <h3 style={{ fontSize: 20, fontWeight: 600, marginBottom: 8, color: "var(--text-primary)" }}>Create a workspace</h3>
            <p>Start by creating a workspace to organize your dashboards</p>
            <button className="btn-primary" style={{ marginTop: 24 }} onClick={() => { setShowNewWs(true); setNewName(""); }}>
              + Create Workspace
            </button>
          </div>
        )}
      </div>

      {/* Modals */}
      {(showNewWs || showNewDb) && (
        <div className="modal-overlay" onClick={() => { setShowNewWs(false); setShowNewDb(false); }}>
          <div className="modal-content animate-in" onClick={e => e.stopPropagation()}>
            <h2 style={{ fontSize: 20, fontWeight: 700, marginBottom: 20 }}>
              {showNewWs ? "New Workspace" : "New Dashboard"}
            </h2>
            <input className="input-field" placeholder={showNewWs ? "Workspace name" : "Dashboard title"}
              value={newName} onChange={e => setNewName(e.target.value)} autoFocus
              onKeyDown={e => e.key === "Enter" && (showNewWs ? createWorkspace() : createDashboard())} />
            <div style={{ display: "flex", gap: 12, marginTop: 20, justifyContent: "flex-end" }}>
              <button className="btn-secondary" onClick={() => { setShowNewWs(false); setShowNewDb(false); }}>Cancel</button>
              <button className="btn-primary" onClick={showNewWs ? createWorkspace : createDashboard}>Create</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
