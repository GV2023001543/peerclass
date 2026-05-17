import { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import api from "../api";

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ email: "", password: "" });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      const { data } = await api.post("/api/auth/login", form);
      login(data.token, data.user);
      navigate("/dashboard");
    } catch (err) {
      setError(err.response?.data?.message || "Login failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={styles.page}>
      <div style={styles.left}>
        <div style={styles.brand}>
          <span style={styles.logo}>⬡</span>
          <h1 style={styles.brandName}>PeerClass</h1>
        </div>
        <h2 style={styles.tagline}>Teach. Learn.<br />Together.</h2>
        <p style={styles.sub}>Voice + whiteboard sessions by students, for students.</p>
      </div>

      <div style={styles.right}>
        <div className="card" style={styles.formCard}>
          <h2 style={styles.formTitle}>Sign in</h2>
          <p style={{ color: "var(--text-muted)", marginBottom: 28, fontSize: 14 }}>
            No account? <Link to="/register" style={{ color: "var(--accent)" }}>Create one</Link>
          </p>

          <form onSubmit={handleSubmit} style={styles.form}>
            <div style={styles.field}>
              <label style={styles.label}>Email</label>
              <input className="input" name="email" type="email" placeholder="you@email.com" value={form.email} onChange={handleChange} />
            </div>
            <div style={styles.field}>
              <label style={styles.label}>Password</label>
              <input className="input" name="password" type="password" placeholder="Your password" value={form.password} onChange={handleChange} />
            </div>
            {error && <p className="error">{error}</p>}
            <button className="btn-primary" type="submit" disabled={loading} style={{ width: "100%", marginTop: 8 }}>
              {loading ? "Signing in..." : "Sign In"}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}

const styles = {
  page: { display: "flex", minHeight: "100vh" },
  left: {
    flex: 1, background: "var(--surface)", display: "flex", flexDirection: "column",
    justifyContent: "center", padding: "60px", gap: 24, borderRight: "1px solid var(--border)"
  },
  brand: { display: "flex", alignItems: "center", gap: 12, marginBottom: 16 },
  logo: { fontSize: 32, color: "var(--accent)" },
  brandName: { fontFamily: "var(--font-display)", fontSize: 28, fontWeight: 800 },
  tagline: { fontFamily: "var(--font-display)", fontSize: 52, fontWeight: 800, lineHeight: 1.1 },
  sub: { color: "var(--text-muted)", fontSize: 16, maxWidth: 320 },
  right: { flex: 1, display: "flex", alignItems: "center", justifyContent: "center", padding: 32 },
  formCard: { width: "100%", maxWidth: 400 },
  formTitle: { fontFamily: "var(--font-display)", fontSize: 26, fontWeight: 700, marginBottom: 4 },
  form: { display: "flex", flexDirection: "column", gap: 16 },
  field: { display: "flex", flexDirection: "column", gap: 6 },
  label: { fontSize: 13, color: "var(--text-muted)", fontWeight: 500 },
};
