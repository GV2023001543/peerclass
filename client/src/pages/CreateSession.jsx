import { useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../api";

export default function CreateSession() {
  const navigate = useNavigate();
  const [form, setForm] = useState({ title: "", description: "", branch: "", degree: "" });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [createdRoomId, setCreatedRoomId] = useState(null);
  const [copied, setCopied] = useState(false);

  const handleChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.title || !form.branch || !form.degree) return setError("Title, branch and degree are required");
    setLoading(true);
    setError("");
    try {
      const { data } = await api.post("/api/sessions/create", form);
      setCreatedRoomId(data.roomId);
    } catch (err) {
      setError(err.response?.data?.message || "Failed to create session");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={styles.page}>
      <div style={styles.container}>
        <button onClick={() => navigate("/dashboard")} style={styles.back}>← Back</button>

        <div className="card" style={styles.card}>
          <h2 style={styles.title}>Host a Session</h2>
          <p style={{ color: "var(--text-muted)", marginBottom: 28, fontSize: 14 }}>
            Your session will go live instantly. Others can join and listen.
          </p>

          <form onSubmit={handleSubmit} style={styles.form}>
            <div style={styles.field}>
              <label style={styles.label}>Session Topic *</label>
              <input className="input" name="title" placeholder="e.g. OS - Deadlock Prevention" value={form.title} onChange={handleChange} />
            </div>

            <div style={styles.field}>
              <label style={styles.label}>Description (optional)</label>
              <textarea className="input" name="description" placeholder="Brief overview of what you'll cover..." value={form.description} onChange={handleChange}
                rows={3} style={{ resize: "vertical" }} />
            </div>

            <div style={styles.row}>
              <div style={{ ...styles.field, flex: 1 }}>
                <label style={styles.label}>Branch *</label>
                <select className="input" name="branch" value={form.branch} onChange={handleChange}>
                  <option value="">Select branch</option>
                  {["CSE", "ECE", "EEE", "IoT", "MECH", "CIVIL", "OTHER"].map(b => <option key={b}>{b}</option>)}
                </select>
              </div>
              <div style={{ ...styles.field, flex: 1 }}>
                <label style={styles.label}>Degree *</label>
                <select className="input" name="degree" value={form.degree} onChange={handleChange}>
                  <option value="">Select degree</option>
                  <option>B.Tech</option>
                  <option>M.Tech</option>
                </select>
              </div>
            </div>

            <div style={styles.infoBox}>
              <span style={{ fontSize: 20 }}>🎙️</span>
              <div>
                <strong style={{ fontSize: 14 }}>You'll be the host</strong>
                <p style={{ color: "var(--text-muted)", fontSize: 13, marginTop: 2 }}>
                  You can speak and draw on the whiteboard. Others join as listeners.
                </p>
              </div>
            </div>

            {error && <p className="error">{error}</p>}
            {!createdRoomId ? (
              <button className="btn-primary" type="submit" disabled={loading} style={{ width: "100%", padding: "14px" }}>
                {loading ? "Creating..." : "🚀 Go Live"}
              </button>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                <div style={{ background: "var(--surface2)", padding: 12, borderRadius: 8, border: "1px solid var(--border)" }}>
                  <strong style={{ fontSize: 13 }}>Share this link</strong>
                  <p style={{ marginTop: 8, display: "flex", gap: 8 }}>
                    <input readOnly value={`${window.location.origin}/room/${createdRoomId}`} style={{ flex: 1, background: "transparent", color: "var(--text)", border: "none" }} />
                    <button className="btn-ghost" onClick={async () => { await navigator.clipboard.writeText(`${window.location.origin}/room/${createdRoomId}`); setCopied(true); setTimeout(() => setCopied(false), 2000); }}>
                      {copied ? "Copied" : "Copy"}
                    </button>
                  </p>
                </div>
                <div style={{ display: "flex", gap: 8 }}>
                  <button className="btn-primary" onClick={() => navigate(`/room/${createdRoomId}`)}>Go to room</button>
                  <button className="btn-ghost" onClick={() => navigate('/dashboard')}>Done</button>
                </div>
              </div>
            )}
          </form>
        </div>
      </div>
    </div>
  );
}

const styles = {
  page: { minHeight: "100vh", background: "var(--bg)", display: "flex", alignItems: "center", justifyContent: "center", padding: 24 },
  container: { width: "100%", maxWidth: 520 },
  back: { background: "none", border: "none", color: "var(--text-muted)", fontSize: 14, cursor: "pointer", marginBottom: 20, padding: 0 },
  card: { width: "100%" },
  title: { fontFamily: "var(--font-display)", fontSize: 26, fontWeight: 800, marginBottom: 6 },
  form: { display: "flex", flexDirection: "column", gap: 18 },
  field: { display: "flex", flexDirection: "column", gap: 6 },
  label: { fontSize: 13, color: "var(--text-muted)", fontWeight: 500 },
  row: { display: "flex", gap: 12 },
  infoBox: {
    display: "flex", gap: 14, alignItems: "flex-start",
    background: "var(--surface2)", border: "1px solid var(--border)", borderRadius: 10, padding: 16
  },
};
