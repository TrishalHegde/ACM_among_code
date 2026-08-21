"use client";

import { useState, useEffect } from "react";

interface ScoreEntry {
  rank: number;
  playerNumber: number;
  playerName: string;
  round1: number;
  round2: number;
  round3: number;
  total: number;
  isDead: boolean;
}

export default function Leaderboard() {
  const [scores, setScores] = useState<ScoreEntry[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function fetchScores() {
      try {
        const res = await fetch("/api/admin/scores");
        if (res.ok) {
          const data = await res.json();
          setScores(data.scores || []);
        }
      } catch {
        // retry
      } finally {
        setLoading(false);
      }
    }

    fetchScores();
    const interval = setInterval(fetchScores, 10000);
    return () => clearInterval(interval);
  }, []);

  if (loading) {
    return (
      <div className="space-bg scanline">
        <main className="flex min-h-screen items-center justify-center">
          <div className="hud-panel p-10 text-center animate-fade-in">
            <div className="status-dot status-dot-online mx-auto mb-4" style={{ width: 12, height: 12 }} />
            <p className="font-display text-sm tracking-[0.15em] uppercase" style={{ color: "var(--text-muted)" }}>
              Loading Scoreboard...
            </p>
          </div>
        </main>
      </div>
    );
  }

  function rankColors(rank: number) {
    if (rank === 1) return { color: "var(--accent-yellow)", bg: "var(--accent-yellow-dim)", label: "★" };
    if (rank === 2) return { color: "#C0C0C0", bg: "#C0C0C015", label: "☆" };
    if (rank === 3) return { color: "#CD7F32", bg: "#CD7F3215", label: "☆" };
    return { color: "var(--text-muted)", bg: "var(--bg-surface)", label: "" };
  }

  return (
    <div className="space-bg scanline">
      <main className="min-h-screen p-4 max-w-2xl mx-auto relative z-10">
        {/* Title */}
        <div className="text-center mb-8 animate-fade-in">
          <h1 className="font-display text-3xl font-bold tracking-widest uppercase" style={{ color: "var(--text-primary)" }}>
            Mission Scoreboard
          </h1>
          <p className="font-display text-xs tracking-[0.2em] uppercase mt-2" style={{ color: "var(--text-muted)" }}>
            Among Code — The Four Stations
          </p>
        </div>

        {/* Score Cards */}
        <div className="space-y-3">
          {scores.map((s, idx) => {
            const rc = rankColors(s.rank);
            return (
              <div
                key={s.playerNumber}
                className={`hud-panel p-5 animate-slide-up ${
                  idx === 0 ? "glow-cyan" : ""
                }`}
                style={{
                  animationDelay: `${idx * 80}ms`,
                  borderColor:
                    idx === 0
                      ? "var(--accent-yellow)40"
                      : undefined,
                }}
              >
                <div className="flex items-center gap-4">
                  {/* Rank Badge */}
                  <div
                    className="w-12 h-12 rounded-lg flex items-center justify-center font-display text-xl font-bold shrink-0"
                    style={{ background: rc.bg, color: rc.color }}
                  >
                    {s.rank}
                  </div>

                  {/* Player Info */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-mono text-base font-bold" style={{ color: "var(--text-primary)" }}>
                        P{String(s.playerNumber).padStart(2, "0")}
                      </span>
                      <span className="text-sm" style={{ color: "var(--text-secondary)" }}>
                        {s.playerName}
                      </span>
                      {s.isDead && (
                        <span className="badge-dead">Eliminated</span>
                      )}
                    </div>

                    {/* Round Scores */}
                    <div className="flex gap-4 mt-1.5">
                      <span className="font-mono text-xs" style={{ color: "var(--text-muted)" }}>
                        R1 <span style={{ color: "var(--text-secondary)" }}>{s.round1}</span>
                      </span>
                      <span className="font-mono text-xs" style={{ color: "var(--text-muted)" }}>
                        R2 <span style={{ color: "var(--text-secondary)" }}>{s.round2}</span>
                      </span>
                      <span className="font-mono text-xs" style={{ color: "var(--text-muted)" }}>
                        R3 <span style={{ color: "var(--text-secondary)" }}>{s.round3}</span>
                      </span>
                    </div>
                  </div>

                  {/* Total */}
                  <div className="text-right shrink-0">
                    <div
                      className="font-mono text-2xl font-bold"
                      style={{ color: idx === 0 ? "var(--accent-yellow)" : "var(--accent-cyan)" }}
                    >
                      {s.total}
                    </div>
                    <div className="section-label text-right" style={{ fontSize: "0.55rem", marginBottom: 0 }}>
                      Total
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {scores.length === 0 && (
          <div className="hud-panel p-10 text-center animate-fade-in">
            <p className="font-display text-sm tracking-widest uppercase" style={{ color: "var(--text-muted)" }}>
              No scores available
            </p>
          </div>
        )}
      </main>
    </div>
  );
}
