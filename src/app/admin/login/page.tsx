"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export default function AdminLogin() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const res = await fetch("/api/auth/admin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });

      const data = await res.json();

      if (!res.ok) {
        setError(data.error || "Invalid password");
        setLoading(false);
        return;
      }

      sessionStorage.setItem("adminToken", data.token);
      router.push("/admin/dashboard");
    } catch {
      setError("Connection failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="space-bg flex min-h-screen items-center justify-center p-4">
      <div className="hud-panel glow-red w-full max-w-md animate-fade-in">
        <div className="text-center mb-8">
          <h1 className="font-display text-3xl font-bold tracking-tight">
            <span className="text-[var(--accent-red)]">MISSION</span>{" "}
            <span className="text-[var(--accent-cyan)]">CONTROL</span>
          </h1>
          <p className="section-label mt-3 tracking-[0.25em] text-xs text-[var(--text-secondary)]">
            COMMAND ACCESS
          </p>
        </div>

        <form onSubmit={handleLogin} className="space-y-6">
          <div>
            <label className="block section-label mb-3 text-xs tracking-[0.2em] text-[var(--text-secondary)]">
              ADMIN PASSWORD
            </label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter admin password"
              className="input-mission w-full"
              autoFocus
            />
          </div>

          <div className="flex items-center justify-center gap-2 py-2">
            <span className={`status-dot ${loading ? "status-dot-alert" : "status-dot-online"}`} />
            <span className="font-mono text-xs tracking-wider text-[var(--text-secondary)]">
              {loading ? "ESTABLISHING CONNECTION..." : "AWAITING AUTHENTICATION"}
            </span>
          </div>

          {error && (
            <p className="text-[var(--accent-red)] text-sm text-center font-mono">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={loading || !password}
            className="btn-emergency w-full"
          >
            {loading ? "AUTHENTICATING..." : "AUTHENTICATE"}
          </button>
        </form>
      </div>
    </main>
  );
}
