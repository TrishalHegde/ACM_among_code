"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export default function StationMasterLogin() {
  const router = useRouter();
  const [stationCode, setStationCode] = useState("A");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const res = await fetch("/api/auth/station-master", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ stationCode, password }),
      });

      const data = await res.json();

      if (!res.ok) {
        setError(data.error || "Login failed");
        setLoading(false);
        return;
      }

      sessionStorage.setItem("stationMasterToken", data.token);
      sessionStorage.setItem("stationCode", stationCode);
      router.push(`/station-master/control`);
    } catch {
      setError("Connection failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="space-bg flex min-h-screen items-center justify-center p-4">
      <div className="hud-panel w-full max-w-md animate-fade-in" style={{ boxShadow: "0 0 20px rgba(53, 208, 127, 0.15)" }}>
        <div className="text-center mb-8">
          <h1 className="font-display text-3xl font-bold tracking-tight">
            <span className="text-[var(--accent-green)]">STATION</span>{" "}
            <span className="text-[var(--accent-cyan)]">OPERATOR</span>
          </h1>
          <p className="section-label mt-3 tracking-[0.25em] text-xs text-[var(--text-secondary)]">
            STATION ACCESS
          </p>
        </div>

        <form onSubmit={handleLogin} className="space-y-6">
          <div>
            <label className="block section-label mb-3 text-xs tracking-[0.2em] text-[var(--text-secondary)]">
              SELECT STATION
            </label>
            <select
              value={stationCode}
              onChange={(e) => setStationCode(e.target.value)}
              className="input-mission w-full"
            >
              <option value="A">Station A — Stack / Queue</option>
              <option value="B">Station B — Array / String</option>
              <option value="C">Station C — Linked List</option>
              <option value="D">Station D — Binary Tree</option>
            </select>
          </div>

          <div>
            <label className="block section-label mb-3 text-xs tracking-[0.2em] text-[var(--text-secondary)]">
              STATION PASSWORD
            </label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter station password"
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
            className="btn-success-mission w-full"
          >
            {loading ? "CONNECTING..." : "ACCESS STATION"}
          </button>
        </form>
      </div>
    </main>
  );
}
