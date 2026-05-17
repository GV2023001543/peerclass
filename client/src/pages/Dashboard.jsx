import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import api from "../api";

const BRANCHES = ["All", "CSE", "ECE", "EEE", "IoT", "MECH", "CIVIL", "OTHER"];
const DEGREES = ["All", "B.Tech", "M.Tech"];

export default function Dashboard() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [sessions, setSessions] = useState([]);
  const [hostStats, setHostStats] = useState({ total: 0, totalHours: 0, sessions: [] });
  const [branch, setBranch] = useState("All");
  const [degree, setDegree] = useState("All");
  const [searchQuery, setSearchQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [hostLoading, setHostLoading] = useState(true);

  const fetchSessions = async () => {
    try {
      const params = {};
      if (branch !== "All") params.branch = branch;
      if (degree !== "All") params.degree = degree;
      if (searchQuery.trim()) params.q = searchQuery.trim();
      const { data } = await api.get("/api/sessions", { params });
      setSessions(data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const fetchHostSessions = async () => {
    try {
      const { data } = await api.get("/api/sessions/host");
      setHostStats({
        total: data.total || 0,
        totalHours: data.totalHours || 0,
        sessions: data.sessions || [],
      });
    } catch (err) {
      console.error(err);
    } finally {
      setHostLoading(false);
    }
  };

  useEffect(() => {
    fetchSessions();
    fetchHostSessions();
    const interval = setInterval(fetchSessions, 10000); // refresh every 10s
    return () => clearInterval(interval);
  }, [branch, degree]);

  const handleLogout = () => {
    logout();
    navigate("/login");
  };

  return (
    <div style={styles.page}>
      {/* Navbar */}
      <nav style={styles.nav}>
        <div style={styles.navBrand}>
          <span style={{ fontSize: 22, color: "var(--accent)" }}>⬡</span>
          <span style={styles.navName}>PeerClass</span>
        </div>
        <div style={styles.navRight}>
          <span style={styles.userChip}>{user?.branch} · {user?.degree}</span>
          <button className="btn-primary" onClick={() => navigate("/create")} style={{ padding: "9px 20px", fontSize: 14 }}>
            + Host Session
          </button>
          <button className="btn-ghost" onClick={handleLogout} style={{ padding: "9px 16px", fontSize: 14 }}>
            Logout
          </button>
        </div>
      </nav>

      <div style={styles.main}>
        {/* Header */}
        <div style={styles.headerRow}>
          <div>
            <h1 style={styles.title}>Live Sessions</h1>
            <p style={{ color: "var(--text-muted)", marginTop: 4 }}>
              Hey {user?.name.split(" ")[0]}, join a session or host your own
            </p>
          </div>
          <div style={styles.refreshBtn}>
            <button onClick={fetchSessions} style={{ background: "none", border: "1px solid var(--border)", borderRadius: 8, padding: "8px 14px", color: "var(--text-muted)", fontSize: 13, cursor: "pointer" }}>
              ↻ Refresh
            </button>
          </div>
        </div>

        <div style={styles.hostStatsContainer}>
          <div style={styles.hostStatsCard}>
            <div style={styles.hostStatsLabel}>Sessions you created</div>
            <div style={styles.hostStatsValue}>{hostLoading ? "..." : hostStats.total}</div>
          </div>
          <div style={styles.hostStatsCard}>
            <div style={styles.hostStatsLabel}>Total hours hosted</div>
            <div style={styles.hostStatsValue}>{hostLoading ? "..." : hostStats.totalHours.toFixed(1)}h</div>
          </div>
          <div style={styles.hostStatsCard}>
            <div style={styles.hostStatsLabel}>Most recent topic</div>
            <div style={styles.hostStatsValue}>{hostLoading ? "..." : hostStats.sessions[0]?.title || "None yet"}</div>
          </div>
        </div>

        {/* Host session history */}
        <div style={styles.hostHistoryHeader}>
          <h2 style={{ fontFamily: "var(--font-display)", fontSize: 24, margin: 0 }}>Your Session History</h2>
          <p style={{ color: "var(--text-muted)", margin: 0, fontSize: 13 }}>Includes topic names, time & date, total hours, and ratings.</p>
        </div>
        {hostLoading ? (
          <div style={styles.empty}>Loading your sessions...</div>
        ) : hostStats.sessions.length === 0 ? (
          <div style={styles.emptyState}>
            <div style={styles.emptyIcon}>📘</div>
            <h3 style={{ fontFamily: "var(--font-display)", marginBottom: 8 }}>You haven't hosted any sessions yet</h3>
            <p style={{ color: "var(--text-muted)", marginBottom: 20 }}>Create a session to see it here.</p>
          </div>
        ) : (
          <div style={styles.hostHistoryGrid}>
            {hostStats.sessions.map((session) => (
              <div key={session._id} className="card" style={styles.historyCard}>
                <div style={styles.historyRow}>
                  <div>
                    <h3 style={{ margin: 0, fontSize: 18 }}>{session.title}</h3>
                    <p style={{ margin: "6px 0 0", color: "var(--text-muted)", fontSize: 13 }}>{new Date(session.createdAt).toLocaleString()}</p>
                  </div>
                  <span style={{ ...styles.badge, background: session.status === "live" ? "rgba(74,222,128,0.1)" : "rgba(124,106,247,0.1)", color: session.status === "live" ? "var(--live)" : "var(--accent)" }}>
                    {session.status.toUpperCase()}
                  </span>
                </div>
                <p style={{ color: "var(--text-muted)", margin: "12px 0 0", fontSize: 14 }}>{session.description || "No description provided."}</p>
                <div style={styles.historyFooter}>
                  <span style={{ color: "var(--text-muted)", fontSize: 13 }}>Branch: {session.branch}</span>
                  <span style={{ color: "var(--text-muted)", fontSize: 13 }}>Participants: {session.participantCount}</span>
                  <span style={{ color: "var(--text-muted)", fontSize: 13 }}>Hours: {((session.durationMinutes || 0) / 60).toFixed(1)}</span>
                  <span style={{ color: "var(--text-muted)", fontSize: 13 }}>Rating: {session.ratingCount ? `${session.averageRating.toFixed(1)} ⭐ (${session.ratingCount})` : "No ratings"}</span>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Filters */}
        <div style={styles.filters}>
          <div style={styles.searchBox}>
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && fetchSessions()}
              placeholder="Search session topics or descriptions"
              style={styles.searchInput}
            />
            <button onClick={fetchSessions} style={styles.searchButton}>Search</button>
          </div>
          <div style={styles.filterGroup}>
            <span style={styles.filterLabel}>Branch</span>
            <div style={styles.chips}>
              {BRANCHES.map(b => (
                <button key={b} onClick={() => setBranch(b)}
                  style={{ ...styles.chip, ...(branch === b ? styles.chipActive : {}) }}>
                  {b}
                </button>
              ))}
            </div>
          </div>
          <div style={styles.filterGroup}>
            <span style={styles.filterLabel}>Degree</span>
            <div style={styles.chips}>
              {DEGREES.map(d => (
                <button key={d} onClick={() => setDegree(d)}
                  style={{ ...styles.chip, ...(degree === d ? styles.chipActive : {}) }}>
                  {d}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Sessions grid */}
        {loading ? (
          <div style={styles.empty}>Loading sessions...</div>
        ) : sessions.length === 0 ? (
          <div style={styles.emptyState}>
            <div style={styles.emptyIcon}>📡</div>
            <h3 style={{ fontFamily: "var(--font-display)", marginBottom: 8 }}>No live sessions right now</h3>
            <p style={{ color: "var(--text-muted)", marginBottom: 20 }}>Be the first — host a session for your peers</p>
            <button className="btn-primary" onClick={() => navigate("/create")}>Host a Session</button>
          </div>
        ) : (
          <div style={styles.grid}>
            {sessions.map(session => (
              <div key={session._id} className="card" style={styles.sessionCard}>
                <div style={styles.cardTop}>
                  <div style={styles.badges}>
                    <span style={styles.badge}>{session.branch}</span>
                    <span style={styles.badge}>{session.degree}</span>
                  </div>
                  <div style={styles.liveTag}>
                    <span className="live-dot" />
                    <span style={{ fontSize: 12, color: "var(--live)", marginLeft: 6 }}>LIVE</span>
                  </div>
                </div>
                <h3 style={styles.sessionTitle}>{session.title}</h3>
                {session.description && (
                  <p style={styles.sessionDesc}>{session.description}</p>
                )}
                <div style={styles.cardBottom}>
                  <div style={styles.host}>
                    <div style={styles.avatar}>{session.hostName[0].toUpperCase()}</div>
                    <span style={{ color: "var(--text-muted)", fontSize: 13 }}>{session.hostName}</span>
                  </div>
                  <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                    <span style={{ color: "var(--text-muted)", fontSize: 13 }}>
                      👤 {session.participantCount}
                    </span>
                    <button className="btn-primary" onClick={() => navigate(`/room/${session.roomId}`)}
                      style={{ padding: "8px 18px", fontSize: 13 }}>
                      Join →
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

const styles = {
  page: { minHeight: "100vh", background: "var(--bg)" },
  nav: {
    display: "flex", alignItems: "center", justifyContent: "space-between",
    padding: "16px 32px", borderBottom: "1px solid var(--border)",
    background: "var(--surface)", position: "sticky", top: 0, zIndex: 100,
  },
  navBrand: { display: "flex", alignItems: "center", gap: 10 },
  navName: { fontFamily: "var(--font-display)", fontWeight: 700, fontSize: 20 },
  navRight: { display: "flex", alignItems: "center", gap: 12 },
  userChip: { background: "var(--surface2)", border: "1px solid var(--border)", borderRadius: 20, padding: "4px 12px", fontSize: 13, color: "var(--text-muted)" },
  main: { maxWidth: 1100, margin: "0 auto", padding: "40px 24px" },
  header: { display: "flex", alignItems: "flex-start", justifyContent: "space-between", marginBottom: 32 },
  title: { fontFamily: "var(--font-display)", fontSize: 34, fontWeight: 800 },
  refreshBtn: {},
  filters: { display: "flex", flexDirection: "column", gap: 16, marginBottom: 36 },
  hostStatsContainer: { display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: 16, marginBottom: 32 },
  hostStatsCard: { padding: 20, borderRadius: 18, background: "var(--surface)", border: "1px solid var(--border)", minHeight: 100, display: "flex", flexDirection: "column", justifyContent: "space-between" },
  hostStatsLabel: { fontSize: 12, color: "var(--text-muted)", textTransform: "uppercase", letterSpacing: "0.08em" },
  hostStatsValue: { marginTop: 12, fontSize: 24, fontWeight: 700, lineHeight: 1.2 },
  hostHistoryHeader: { display: "flex", flexDirection: "column", gap: 4, marginBottom: 20 },
  hostHistoryGrid: { display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(320px, 1fr))", gap: 20, marginBottom: 36 },
  historyCard: { padding: 20, display: "flex", flexDirection: "column", gap: 14 },
  historyRow: { display: "flex", justifyContent: "space-between", gap: 16, alignItems: "flex-start" },
  historyFooter: { display: "flex", justifyContent: "space-between", gap: 12, marginTop: 16, flexWrap: "wrap" },
  headerRow: { display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 16, marginBottom: 20 },
  filterGroup: { display: "flex", alignItems: "center", gap: 12 },
  filterLabel: { fontSize: 13, color: "var(--text-muted)", minWidth: 50, fontWeight: 500 },
  chips: { display: "flex", gap: 8, flexWrap: "wrap" },
  chip: { padding: "6px 14px", borderRadius: 20, background: "var(--surface2)", border: "1px solid var(--border)", color: "var(--text-muted)", fontSize: 13, cursor: "pointer", transition: "all 0.2s" },
  chipActive: { background: "var(--accent)", border: "1px solid var(--accent)", color: "#fff" },
  searchBox: { display: "flex", gap: 8, marginBottom: 16, width: "100%", flexWrap: "wrap" },
  searchInput: { flex: 1, minWidth: 220, background: "var(--surface2)", border: "1px solid var(--border)", borderRadius: 12, padding: "12px 14px", color: "var(--text)" },
  searchButton: { background: "var(--accent)", border: "none", borderRadius: 12, color: "#fff", padding: "12px 18px", cursor: "pointer" },
  grid: { display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(300px, 1fr))", gap: 20 },
  sessionCard: { display: "flex", flexDirection: "column", gap: 12, transition: "border-color 0.2s", cursor: "default" },
  cardTop: { display: "flex", justifyContent: "space-between", alignItems: "center" },
  badges: { display: "flex", gap: 6 },
  badge: { background: "var(--surface2)", border: "1px solid var(--border)", borderRadius: 6, padding: "3px 10px", fontSize: 12, color: "var(--text-muted)" },
  liveTag: { display: "flex", alignItems: "center" },
  sessionTitle: { fontFamily: "var(--font-display)", fontSize: 18, fontWeight: 700, lineHeight: 1.3 },
  sessionDesc: { color: "var(--text-muted)", fontSize: 14, lineHeight: 1.5 },
  cardBottom: { display: "flex", alignItems: "center", justifyContent: "space-between", marginTop: 8, paddingTop: 12, borderTop: "1px solid var(--border)" },
  host: { display: "flex", alignItems: "center", gap: 8 },
  avatar: { width: 28, height: 28, borderRadius: "50%", background: "var(--accent)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 13, fontWeight: 700, color: "#fff" },
  empty: { color: "var(--text-muted)", textAlign: "center", padding: 60 },
  emptyState: { textAlign: "center", padding: "80px 20px", display: "flex", flexDirection: "column", alignItems: "center" },
  emptyIcon: { fontSize: 48, marginBottom: 16 },
};
