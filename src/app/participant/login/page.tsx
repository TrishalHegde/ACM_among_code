"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export default function ParticipantLogin() {
  const router = useRouter();
  const [playerNumber, setPlayerNumber] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);

    const num = parseInt(playerNumber);
    if (isNaN(num) || num < 1 || num > 12) {
      setError("Enter a valid player number (1-12)");
      setLoading(false);
      return;
    }

    try {
      const res = await fetch("/api/auth/participant", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ playerNumber: num }),
      });

      const data = await res.json();

      if (!res.ok) {
        setError(data.error || "Login failed");
        setLoading(false);
        return;
      }

      sessionStorage.setItem("playerToken", data.token);
      sessionStorage.setItem("playerId", data.player.id);
      sessionStorage.setItem("playerNumber", String(data.player.player_number));
      sessionStorage.setItem("playerName", data.player.name);

      router.push("/participant/game");
    } catch {
      setError("Connection failed. Try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="space-bg flex min-h-screen items-center justify-center p-4">
      <div className="hud-panel glow-cyan w-full max-w-md animate-fade-in">
        <div className="text-center mb-8">
          <h1 className="font-display text-3xl font-bold tracking-tight">
            <span className="text-[var(--accent-red)]">AMONG</span>{" "}
            <span className="text-[var(--accent-cyan)]">CODE</span>
          </h1>
          <p className="section-label mt-3 tracking-[0.25em] text-xs text-[var(--text-secondary)]">
            CREW ACCESS PORTAL
          </p>
        </div>

        <form onSubmit={handleLogin} className="space-y-6">
          <div>
            <label className="block section-label mb-3 text-xs tracking-[0.2em] text-[var(--text-secondary)]">
              ENTER YOUR CREW ID
            </label>
            <input
              type="number"
              min={1}
              max={12}
              value={playerNumber}
              onChange={(e) => setPlayerNumber(e.target.value)}
              placeholder="1 - 12"
              className="input-mission font-mono text-center text-4xl w-full"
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
            disabled={loading || !playerNumber}
            className="btn-mission w-full"
          >
            {loading ? "CONNECTING..." : "BOARD THE SHIP"}
          </button>
        </form>
      </div>
    </main>
  );
}
