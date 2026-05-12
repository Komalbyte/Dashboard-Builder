"use client";
import { useEffect, useState, useRef, useCallback } from "react";
import { useRouter, useParams } from "next/navigation";
import { dashboardApi, widgetApi, datasourceApi } from "@/lib/api";
import { useAuthStore } from "@/store/auth";
import {
  BarChart, Bar, LineChart, Line, PieChart, Pie, Cell, AreaChart, Area,
  ScatterChart, Scatter, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend
} from "recharts";
import { ResponsiveGridLayout, useContainerWidth } from "react-grid-layout";
import { io, Socket } from "socket.io-client";
const COLORS = ["#6c5ce7", "#a29bfe", "#00b894", "#fdcb6e", "#ff6b6b", "#74b9ff", "#fd79a8", "#55efc4"];
const CHART_TYPES = ["BAR", "LINE", "PIE", "AREA", "SCATTER", "KPI_CARD", "TABLE"];

// Demo data for widgets without data sources
const DEMO_DATA = [
  { name: "Jan", value: 4000, revenue: 2400, users: 2400 },
  { name: "Feb", value: 3000, revenue: 1398, users: 2210 },
  { name: "Mar", value: 2000, revenue: 9800, users: 2290 },
  { name: "Apr", value: 2780, revenue: 3908, users: 2000 },
  { name: "May", value: 1890, revenue: 4800, users: 2181 },
  { name: "Jun", value: 2390, revenue: 3800, users: 2500 },
  { name: "Jul", value: 3490, revenue: 4300, users: 2100 },
];

interface Widget {
  id: string; type: string; title: string; config: any; position: any;
  dataSourceId?: string; dataSource?: any;
}
interface PresenceUser { userId: string; name: string; cursor: { x: number; y: number } }

export default function DashboardPage() {
  const params = useParams();
  const router = useRouter();
  const dashboardId = params.id as string;
  const { user, loadFromStorage } = useAuthStore();

  const [dashboard, setDashboard] = useState<any>(null);
  const [widgets, setWidgets] = useState<Widget[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAddWidget, setShowAddWidget] = useState(false);
  const [showUploadCSV, setShowUploadCSV] = useState(false);
  const [showShareModal, setShowShareModal] = useState(false);
  const [newWidgetType, setNewWidgetType] = useState("BAR");
  const [newWidgetTitle, setNewWidgetTitle] = useState("");
  const [dataSources, setDataSources] = useState<any[]>([]);
  const [selectedDS, setSelectedDS] = useState("");
  const [widgetData, setWidgetData] = useState<Record<string, any[]>>({});
  const [presenceUsers, setPresenceUsers] = useState<PresenceUser[]>([]);
  const socketRef = useRef<Socket | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const containerWidth = useContainerWidth(containerRef);

  useEffect(() => {
    loadFromStorage();
    const token = localStorage.getItem("token");
    if (!token) { router.push("/login"); return; }
    loadDashboard();
  }, [dashboardId]);

  // Socket.io connection
  useEffect(() => {
    if (!dashboard || !user) return;
    const socket = io(process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000");
    socketRef.current = socket;

    socket.emit("dashboard:join", { dashboardId, userId: user.id, name: user.name || user.email });

    socket.on("presence:broadcast", (users: PresenceUser[]) => {
      setPresenceUsers(users.filter(u => u.userId !== user.id));
    });
    socket.on("widget:created", ({ widget }: { widget: Widget }) => {
      setWidgets(prev => [...prev, widget]);
    });
    socket.on("widget:updated", ({ widgetId, changes }: any) => {
      setWidgets(prev => prev.map(w => w.id === widgetId ? { ...w, ...changes } : w));
    });
    socket.on("widget:deleted", ({ widgetId }: any) => {
      setWidgets(prev => prev.filter(w => w.id !== widgetId));
    });
    socket.on("layout:updated", ({ layout }: any) => {
      // Update widget positions from layout
    });

    // Track cursor
    const handleMouseMove = (e: MouseEvent) => {
      socket.emit("presence:update", {
        dashboardId, cursor: { x: e.clientX, y: e.clientY }, userId: user.id, name: user.name || user.email
      });
    };
    window.addEventListener("mousemove", handleMouseMove);

    return () => {
      socket.emit("dashboard:leave", { dashboardId });
      socket.disconnect();
      window.removeEventListener("mousemove", handleMouseMove);
    };
  }, [dashboard, user]);

  const loadDashboard = async () => {
    try {
      const res = await dashboardApi.get(dashboardId);
      setDashboard(res.data);
      setWidgets(res.data.widgets || []);
      // Load data for widgets with data sources
      for (const w of res.data.widgets || []) {
        if (w.dataSourceId) {
          try {
            const dataRes = await datasourceApi.data(w.dataSourceId);
            setWidgetData(prev => ({ ...prev, [w.id]: dataRes.data }));
          } catch { /* ignore */ }
        }
      }
      // Load data sources for workspace
      if (res.data.workspaceId) {
        try {
          const dsRes = await datasourceApi.list(res.data.workspaceId);
          setDataSources(dsRes.data);
        } catch { /* ignore */ }
      }
    } catch { router.push("/workspaces"); }
    finally { setLoading(false); }
  };

  const addWidget = async () => {
    if (!newWidgetTitle.trim()) return;
    try {
      const res = await dashboardApi.addWidget(dashboardId, {
        type: newWidgetType, title: newWidgetTitle.trim(),
        config: { xKey: "name", yKey: "value" },
        position: { x: 0, y: Infinity, w: 6, h: 4 },
        dataSourceId: selectedDS || null
      });
      setWidgets([...widgets, res.data]);
      socketRef.current?.emit("widget:create", { dashboardId, widget: res.data });
      // Load data if has data source
      if (selectedDS) {
        const dataRes = await datasourceApi.data(selectedDS);
        setWidgetData(prev => ({ ...prev, [res.data.id]: dataRes.data }));
      }
      setShowAddWidget(false);
      setNewWidgetTitle("");
      setSelectedDS("");
    } catch (err: any) { alert(err.message); }
  };

  const deleteWidget = async (id: string) => {
    try {
      await widgetApi.delete(id);
      setWidgets(widgets.filter(w => w.id !== id));
      socketRef.current?.emit("widget:delete", { dashboardId, widgetId: id });
    } catch { /* ignore */ }
  };

  const handleLayoutChange = useCallback((layout: any[]) => {
    const updates = layout.map(l => ({
      id: l.i, position: { x: l.x, y: l.y, w: l.w, h: l.h }
    }));
    updates.forEach(u => {
      widgetApi.update(u.id, { position: u.position }).catch(() => {});
    });
    socketRef.current?.emit("layout:update", { dashboardId, layout, updatedBy: user?.name });
  }, [dashboardId, user]);

  const toggleShare = async () => {
    try {
      const res = await dashboardApi.share(dashboardId);
      setDashboard({ ...dashboard, isPublic: res.data.isPublic, shareToken: res.data.shareToken });
    } catch { /* ignore */ }
  };

  const handleCSVUpload = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    formData.append("workspaceId", dashboard.workspaceId);
    try {
      const res = await datasourceApi.upload(formData);
      if (res.success) {
        setDataSources([res.data.dataSource, ...dataSources]);
        setShowUploadCSV(false);
        alert(`CSV uploaded! ${res.data.totalRows} rows, ${res.data.columns.length} columns detected.`);
      }
    } catch (err: any) { alert(err.message); }
  };

  const renderChart = (widget: Widget) => {
    const data = widgetData[widget.id] || DEMO_DATA;
    const config = widget.config || {};
    const xKey = config.xKey || (data[0] ? Object.keys(data[0])[0] : "name");
    const yKey = config.yKey || (data[0] ? Object.keys(data[0]).find(k => typeof data[0][k] === "number") || "value" : "value");

    switch (widget.type) {
      case "BAR":
        return (
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data}><CartesianGrid strokeDasharray="3 3" stroke="#2a2a5a" />
              <XAxis dataKey={xKey} stroke="#9090b0" fontSize={11} /><YAxis stroke="#9090b0" fontSize={11} />
              <Tooltip contentStyle={{ background: "#1a1a3e", border: "1px solid #2a2a5a", borderRadius: 8, fontSize: 12 }} />
              <Bar dataKey={yKey} fill="#6c5ce7" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        );
      case "LINE":
        return (
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={data}><CartesianGrid strokeDasharray="3 3" stroke="#2a2a5a" />
              <XAxis dataKey={xKey} stroke="#9090b0" fontSize={11} /><YAxis stroke="#9090b0" fontSize={11} />
              <Tooltip contentStyle={{ background: "#1a1a3e", border: "1px solid #2a2a5a", borderRadius: 8, fontSize: 12 }} />
              <Line type="monotone" dataKey={yKey} stroke="#a29bfe" strokeWidth={2} dot={{ fill: "#6c5ce7", r: 4 }} />
            </LineChart>
          </ResponsiveContainer>
        );
      case "PIE":
        return (
          <ResponsiveContainer width="100%" height="100%">
            <PieChart><Pie data={data} dataKey={yKey} nameKey={xKey} cx="50%" cy="50%" outerRadius="70%" label={{ fontSize: 11 }}>
              {data.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
            </Pie><Tooltip contentStyle={{ background: "#1a1a3e", border: "1px solid #2a2a5a", borderRadius: 8, fontSize: 12 }} />
              <Legend wrapperStyle={{ fontSize: 11 }} />
            </PieChart>
          </ResponsiveContainer>
        );
      case "AREA":
        return (
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={data}><CartesianGrid strokeDasharray="3 3" stroke="#2a2a5a" />
              <XAxis dataKey={xKey} stroke="#9090b0" fontSize={11} /><YAxis stroke="#9090b0" fontSize={11} />
              <Tooltip contentStyle={{ background: "#1a1a3e", border: "1px solid #2a2a5a", borderRadius: 8, fontSize: 12 }} />
              <Area type="monotone" dataKey={yKey} stroke="#6c5ce7" fill="rgba(108,92,231,0.2)" strokeWidth={2} />
            </AreaChart>
          </ResponsiveContainer>
        );
      case "SCATTER":
        return (
          <ResponsiveContainer width="100%" height="100%">
            <ScatterChart><CartesianGrid strokeDasharray="3 3" stroke="#2a2a5a" />
              <XAxis dataKey={xKey} stroke="#9090b0" fontSize={11} type="number" /><YAxis dataKey={yKey} stroke="#9090b0" fontSize={11} type="number" />
              <Tooltip contentStyle={{ background: "#1a1a3e", border: "1px solid #2a2a5a", borderRadius: 8, fontSize: 12 }} />
              <Scatter data={data} fill="#a29bfe" />
            </ScatterChart>
          </ResponsiveContainer>
        );
      case "KPI_CARD":
        const total = data.reduce((sum, d) => sum + (Number(d[yKey]) || 0), 0);
        return (
          <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", height: "100%" }}>
            <div className="kpi-value">{total.toLocaleString()}</div>
            <div className="kpi-label">Total {yKey}</div>
          </div>
        );
      case "TABLE":
        if (!data.length) return <div style={{ color: "var(--text-secondary)", padding: 16 }}>No data</div>;
        const cols = Object.keys(data[0]).slice(0, 6);
        return (
          <div style={{ overflow: "auto", height: "100%", width: "100%" }}>
            <table className="data-table"><thead><tr>
              {cols.map(c => <th key={c}>{c}</th>)}
            </tr></thead><tbody>
              {data.slice(0, 20).map((row, i) => <tr key={i}>{cols.map(c => <td key={c}>{String(row[c] ?? "")}</td>)}</tr>)}
            </tbody></table>
          </div>
        );
      default:
        return <div style={{ color: "var(--text-secondary)" }}>Unknown chart type</div>;
    }
  };

  if (loading) return <div className="auth-container"><div style={{ color: "var(--text-secondary)" }}>Loading dashboard...</div></div>;
  if (!dashboard) return null;

  const gridLayout = widgets.map(w => ({
    i: w.id, x: w.position?.x || 0, y: w.position?.y || 0,
    w: w.position?.w || 6, h: w.position?.h || 4, minW: 3, minH: 3
  }));

  const shareUrl = dashboard.shareToken ? `${window.location.origin}/share/${dashboard.shareToken}` : null;

  return (
    <div style={{ display: "flex", flexDirection: "column", minHeight: "100vh" }}>
      {/* Top toolbar */}
      <div className="toolbar">
        <button className="toolbar-btn" onClick={() => router.push("/workspaces")}>← Back</button>
        <div style={{ flex: 1 }}>
          <h1 style={{ fontSize: 18, fontWeight: 700 }}>{dashboard.title}</h1>
        </div>

        {/* Presence avatars */}
        <div style={{ display: "flex", gap: -8 }}>
          {presenceUsers.map((u, i) => (
            <div key={i} className="presence-dot pulse-glow" style={{ background: COLORS[i % COLORS.length], marginLeft: i > 0 ? -8 : 0 }}
              title={u.name}>{u.name?.[0]?.toUpperCase()}</div>
          ))}
          {presenceUsers.length > 0 && (
            <span className="badge badge-live" style={{ marginLeft: 8 }}>🟢 {presenceUsers.length + 1} online</span>
          )}
        </div>

        <button className="toolbar-btn" onClick={() => setShowUploadCSV(true)}>📁 Upload CSV</button>
        <button className="toolbar-btn" onClick={() => { setShowAddWidget(true); setNewWidgetTitle(""); }}>+ Add Widget</button>
        <button className="toolbar-btn" onClick={() => setShowShareModal(true)}>
          {dashboard.isPublic ? "🔗 Shared" : "🔒 Private"}
        </button>
      </div>

      {/* Canvas */}
      <div style={{ flex: 1, padding: 24, background: "var(--bg-primary)", overflowY: "auto" }}>
        {widgets.length > 0 ? (
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(450px, 1fr))", gap: 20 }}>
            {widgets.map(widget => (
              <div key={widget.id} className="widget-card" style={{ height: 360 }}>
                <div className="widget-header" style={{ cursor: "grab" }}>
                  <span>{widget.title} <span style={{ opacity: 0.5, fontSize: 11 }}>({widget.type})</span></span>
                  <button onClick={() => deleteWidget(widget.id)}
                    style={{ background: "none", border: "none", color: "var(--danger)", cursor: "pointer", fontSize: 14 }}>✕</button>
                </div>
                <div className="widget-body">{renderChart(widget)}</div>
              </div>
            ))}
          </div>
        ) : (
          <div className="empty-state">
            <div style={{ fontSize: 64, marginBottom: 16 }}>📈</div>
            <h3 style={{ fontSize: 20, fontWeight: 600, marginBottom: 8, color: "var(--text-primary)" }}>Empty Canvas</h3>
            <p>Add widgets to start building your dashboard</p>
            <button className="btn-primary" style={{ marginTop: 24 }} onClick={() => { setShowAddWidget(true); setNewWidgetTitle(""); }}>
              + Add Your First Widget
            </button>
          </div>
        )}
      </div>

      {/* Remote cursors */}
      {presenceUsers.map((u, i) => (
        <div key={i} className="remote-cursor" style={{ left: u.cursor.x, top: u.cursor.y }}>
          <svg width="16" height="16" viewBox="0 0 16 16" fill={COLORS[i % COLORS.length]}>
            <path d="M0 0 L16 6 L6 16 Z" />
          </svg>
          <div className="cursor-label" style={{ background: COLORS[i % COLORS.length] }}>{u.name}</div>
        </div>
      ))}

      {/* Add Widget Modal */}
      {showAddWidget && (
        <div className="modal-overlay" onClick={() => setShowAddWidget(false)}>
          <div className="modal-content animate-in" onClick={e => e.stopPropagation()}>
            <h2 style={{ fontSize: 20, fontWeight: 700, marginBottom: 20 }}>Add Widget</h2>
            <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
              <input className="input-field" placeholder="Widget title" value={newWidgetTitle}
                onChange={e => setNewWidgetTitle(e.target.value)} autoFocus />
              <div>
                <label style={{ fontSize: 12, color: "var(--text-secondary)", display: "block", marginBottom: 6 }}>Chart Type</label>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 8 }}>
                  {CHART_TYPES.map(type => (
                    <button key={type} onClick={() => setNewWidgetType(type)}
                      style={{
                        padding: "10px 8px", borderRadius: 8, border: `1px solid ${newWidgetType === type ? "var(--accent)" : "var(--border)"}`,
                        background: newWidgetType === type ? "rgba(108,92,231,0.15)" : "var(--bg-card)",
                        color: newWidgetType === type ? "var(--accent-light)" : "var(--text-secondary)",
                        cursor: "pointer", fontSize: 11, fontWeight: 600, fontFamily: "inherit"
                      }}>{type === "KPI_CARD" ? "KPI" : type}</button>
                  ))}
                </div>
              </div>
              {dataSources.length > 0 && (
                <div>
                  <label style={{ fontSize: 12, color: "var(--text-secondary)", display: "block", marginBottom: 6 }}>Data Source (optional)</label>
                  <select className="select-field" value={selectedDS} onChange={e => setSelectedDS(e.target.value)}>
                    <option value="">Demo data</option>
                    {dataSources.map(ds => <option key={ds.id} value={ds.id}>{ds.name} ({ds.type})</option>)}
                  </select>
                </div>
              )}
            </div>
            <div style={{ display: "flex", gap: 12, marginTop: 24, justifyContent: "flex-end" }}>
              <button className="btn-secondary" onClick={() => setShowAddWidget(false)}>Cancel</button>
              <button className="btn-primary" onClick={addWidget}>Add Widget</button>
            </div>
          </div>
        </div>
      )}

      {/* Upload CSV Modal */}
      {showUploadCSV && (
        <div className="modal-overlay" onClick={() => setShowUploadCSV(false)}>
          <div className="modal-content animate-in" onClick={e => e.stopPropagation()}>
            <h2 style={{ fontSize: 20, fontWeight: 700, marginBottom: 20 }}>Upload CSV</h2>
            <form onSubmit={handleCSVUpload} style={{ display: "flex", flexDirection: "column", gap: 16 }}>
              <input className="input-field" name="name" placeholder="Data source name" required />
              <input type="file" name="file" accept=".csv" required
                style={{ padding: 12, background: "var(--bg-card)", border: "1px solid var(--border)", borderRadius: 12, color: "var(--text-primary)" }} />
              <div style={{ display: "flex", gap: 12, justifyContent: "flex-end" }}>
                <button type="button" className="btn-secondary" onClick={() => setShowUploadCSV(false)}>Cancel</button>
                <button type="submit" className="btn-primary">Upload</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Share Modal */}
      {showShareModal && (
        <div className="modal-overlay" onClick={() => setShowShareModal(false)}>
          <div className="modal-content animate-in" onClick={e => e.stopPropagation()}>
            <h2 style={{ fontSize: 20, fontWeight: 700, marginBottom: 20 }}>Share Dashboard</h2>
            <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <span>Public sharing</span>
                <button className={dashboard.isPublic ? "btn-danger" : "btn-primary"} onClick={toggleShare}
                  style={{ padding: "8px 20px" }}>
                  {dashboard.isPublic ? "Disable" : "Enable"}
                </button>
              </div>
              {shareUrl && (
                <div>
                  <label style={{ fontSize: 12, color: "var(--text-secondary)", display: "block", marginBottom: 6 }}>Share link</label>
                  <div style={{ display: "flex", gap: 8 }}>
                    <input className="input-field" value={shareUrl} readOnly style={{ fontSize: 12 }} />
                    <button className="btn-primary" style={{ padding: "8px 16px", whiteSpace: "nowrap" }}
                      onClick={() => { navigator.clipboard.writeText(shareUrl); alert("Link copied!"); }}>
                      Copy
                    </button>
                  </div>
                </div>
              )}
            </div>
            <div style={{ display: "flex", justifyContent: "flex-end", marginTop: 20 }}>
              <button className="btn-secondary" onClick={() => setShowShareModal(false)}>Close</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
