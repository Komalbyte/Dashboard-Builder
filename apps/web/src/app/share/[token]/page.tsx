"use client";
import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import {
  BarChart, Bar, LineChart, Line, PieChart, Pie, Cell, AreaChart, Area,
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend
} from "recharts";

const COLORS = ["#6c5ce7", "#a29bfe", "#00b894", "#fdcb6e", "#ff6b6b", "#74b9ff", "#fd79a8", "#55efc4"];
const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000";

const DEMO_DATA = [
  { name: "Jan", value: 4000 }, { name: "Feb", value: 3000 }, { name: "Mar", value: 2000 },
  { name: "Apr", value: 2780 }, { name: "May", value: 1890 }, { name: "Jun", value: 2390 }, { name: "Jul", value: 3490 },
];

export default function SharePage() {
  const params = useParams();
  const token = params.token as string;
  const [dashboard, setDashboard] = useState<any>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    fetch(`${API_URL}/api/v1/dashboards/${token}?token=${token}`)
      .then(r => r.json()).then(res => {
        if (res.success) setDashboard(res.data);
        else setError("Dashboard not found or not public");
      }).catch(() => setError("Failed to load dashboard"));
  }, [token]);

  const renderChart = (widget: any) => {
    const data = DEMO_DATA;
    const config = widget.config || {};
    const xKey = config.xKey || "name";
    const yKey = config.yKey || "value";
    const tooltipStyle = { background: "#1a1a3e", border: "1px solid #2a2a5a", borderRadius: 8, fontSize: 12 };

    switch (widget.type) {
      case "BAR":
        return <ResponsiveContainer width="100%" height="100%"><BarChart data={data}><CartesianGrid strokeDasharray="3 3" stroke="#2a2a5a" /><XAxis dataKey={xKey} stroke="#9090b0" fontSize={11} /><YAxis stroke="#9090b0" fontSize={11} /><Tooltip contentStyle={tooltipStyle} /><Bar dataKey={yKey} fill="#6c5ce7" radius={[4, 4, 0, 0]} /></BarChart></ResponsiveContainer>;
      case "LINE":
        return <ResponsiveContainer width="100%" height="100%"><LineChart data={data}><CartesianGrid strokeDasharray="3 3" stroke="#2a2a5a" /><XAxis dataKey={xKey} stroke="#9090b0" fontSize={11} /><YAxis stroke="#9090b0" fontSize={11} /><Tooltip contentStyle={tooltipStyle} /><Line type="monotone" dataKey={yKey} stroke="#a29bfe" strokeWidth={2} /></LineChart></ResponsiveContainer>;
      case "PIE":
        return <ResponsiveContainer width="100%" height="100%"><PieChart><Pie data={data} dataKey={yKey} nameKey={xKey} cx="50%" cy="50%" outerRadius="70%" label={{ fontSize: 11 }}>{data.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}</Pie><Legend wrapperStyle={{ fontSize: 11 }} /></PieChart></ResponsiveContainer>;
      case "AREA":
        return <ResponsiveContainer width="100%" height="100%"><AreaChart data={data}><CartesianGrid strokeDasharray="3 3" stroke="#2a2a5a" /><XAxis dataKey={xKey} stroke="#9090b0" fontSize={11} /><YAxis stroke="#9090b0" fontSize={11} /><Tooltip contentStyle={tooltipStyle} /><Area type="monotone" dataKey={yKey} stroke="#6c5ce7" fill="rgba(108,92,231,0.2)" /></AreaChart></ResponsiveContainer>;
      case "KPI_CARD":
        const total = data.reduce((sum, d) => sum + (Number(d[yKey]) || 0), 0);
        return <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", height: "100%" }}><div className="kpi-value">{total.toLocaleString()}</div><div className="kpi-label">Total {yKey}</div></div>;
      default:
        return <div style={{ color: "var(--text-secondary)" }}>{widget.type}</div>;
    }
  };

  if (error) return <div className="auth-container"><div className="glass-card" style={{ padding: 48, textAlign: "center" }}><div style={{ fontSize: 48, marginBottom: 16 }}>🔒</div><h2>{error}</h2></div></div>;
  if (!dashboard) return <div className="auth-container"><div style={{ color: "var(--text-secondary)" }}>Loading shared dashboard...</div></div>;

  return (
    <div style={{ minHeight: "100vh", background: "var(--bg-primary)" }}>
      <div style={{ padding: "24px 32px", borderBottom: "1px solid var(--border)", display: "flex", alignItems: "center", gap: 12 }}>
        <span style={{ fontSize: 24 }}>📊</span>
        <h1 style={{ fontSize: 20, fontWeight: 700 }}>{dashboard.title}</h1>
        <span className="badge badge-shared">Public Dashboard</span>
      </div>
      <div style={{ padding: 32, display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(400px, 1fr))", gap: 20 }}>
        {(dashboard.widgets || []).map((widget: any) => (
          <div key={widget.id} className="widget-card" style={{ height: 320 }}>
            <div className="widget-header"><span>{widget.title}</span><span style={{ opacity: 0.5, fontSize: 11 }}>{widget.type}</span></div>
            <div className="widget-body">{renderChart(widget)}</div>
          </div>
        ))}
      </div>
    </div>
  );
}
