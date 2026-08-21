"use client";

import { useState, useEffect, useCallback } from "react";

interface Meeting {
  id: string;
  meeting_number: number;
  status: string;
  eligiblePlayers?: { id: string; player_number: number; name: string }[];
}

interface Player {
  id: string;
  player_number: number;
  name: string;
  role: string;
  status: string;
}

interface GameState {
  status: string;
  current_phase: string | null;
  current_cycle: number;
  current_station_code: string | null;
}

export default function ParticipantMeeting() {
  const [meeting, setMeeting] = useState<Meeting | null>(null);
  const [player, setPlayer] = useState<Player | null>(null);
  const [selectedTarget, setSelectedTarget] = useState("");
  const [voted, setVoted] = useState(false);
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(true);
  const [game, setGame] = useState<GameState | null>(null);

  const playerId = typeof window !== "undefined" ? sessionStorage.getItem("playerId") : null;
  const playerToken = typeof window !== "undefined" ? sessionStorage.getItem("playerToken") : null;

  const fetchState = useCallback(async () => {
    if (!playerId) return;

    try {
      const res = await fetch(`/api/player/state?playerId=${playerId}`);
      if (res.ok) {
        const data = await res.json();
        setPlayer(data.player);
        setGame(data.game);
        if (data.meeting) {
          setMeeting(data.meeting);
        } else {
          setMeeting(null);
        }
      }
    } catch {
      // retry
    } finally {
      setLoading(false);
    }
  }, [playerId]);

  useEffect(() => {
    fetchState();
    const interval = setInterval(fetchState, 3000);
    return () => clearInterval(interval);
  }, [fetchState]);

  async function handleVote() {
    if (!meeting || !selectedTarget || !playerId) return;

    try {
      const res = await fetch("/api/votes", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(playerToken ? { Authorization: `Bearer ${playerToken}` } : {}),
        },
        body: JSON.stringify({
          meetingId: meeting.id,
          voterId: playerId,
          targetPlayerId: selectedTarget,
        }),
      });

      if (res.ok) {
        setVoted(true);
        setMessage("Vote submitted successfully!");
      } else {
        const data = await res.json();
        setMessage(data.error || "Vote failed");
      }
    } catch {
      setMessage("Connection error");
    }
  }

  if (loading) {
    return (
      <div className="space-bg scanline">
        <main className="flex min-h-screen items-center justify-center p-4">
          <div className="hud-panel p-10 text-center animate-fade-in max-w-md w-full">
            <div className="status-dot status-dot-online mx-auto mb-6" style={{ width: 14, height: 14 }} />
            <h1 className="font-display text-xl font-bold tracking-widest uppercase" style={{ color: "var(--accent-cyan)" }}>
              Initiating Emergency Protocol...
            </h1>
            <p className="text-sm mt-3" style={{ color: "var(--text-muted)" }}>
              Establishing connection to meeting room
            </p>
          </div>
        </main>
      </div>
    );
  }

  if (!meeting && game?.current_phase !== "MEETING") {
    return (
      <div className="space-bg scanline">
        <main className="flex min-h-screen items-center justify-center p-4">
          <div className="hud-panel p-10 text-center animate-fade-in max-w-md w-full">
            <h1 className="font-display text-xl font-bold tracking-widest uppercase" style={{ color: "var(--accent-cyan)" }}>
              No Active Meeting
            </h1>
            <a href="/participant/game" className="btn-mission inline-block mt-6">
              RETURN TO STATION
            </a>
          </div>
        </main>
      </div>
    );
  }

  if (!meeting) {
    return (
      <div className="space-bg scanline">
        <main className="flex min-h-screen items-center justify-center p-4">
          <div className="hud-panel p-10 text-center animate-fade-in max-w-md w-full">
            <div className="status-dot status-dot-online mx-auto mb-6" style={{ width: 14, height: 14 }} />
            <h1 className="font-display text-xl font-bold tracking-widest uppercase" style={{ color: "var(--accent-cyan)" }}>
              Standing By...
            </h1>
            <p className="text-sm mt-3" style={{ color: "var(--text-muted)" }}>
              Waiting for meeting data
            </p>
          </div>
        </main>
      </div>
    );
  }
  return (
    <div className="space-bg scanline">
      <main className="min-h-screen p-4 max-w-lg mx-auto relative z-10">
        {/* Meeting Header Panel */}
        {meeting.status === "DISCUSSION" && (
          <div className="animate-fade-in">
            <div className="hud-panel hud-panel-red p-8 text-center mb-6 relative overflow-hidden">
              <div className="absolute inset-0 animate-emergency" style={{ background: "var(--accent-red)" }} />
              <div className="relative z-10">
                <h1 className="font-display text-2xl font-bold tracking-widest uppercase" style={{ color: "var(--accent-red)" }}>
                  ⚠ Emergency Meeting
                </h1>
                <p className="font-display text-xs tracking-[0.2em] uppercase mt-2" style={{ color: "var(--text-secondary)" }}>
                  All Stations Locked
                </p>
                <p className="text-sm mt-4" style={{ color: "var(--text-muted)" }}>
                  Crewmates report to the meeting room
                </p>
              </div>
            </div>
            <div className="hud-panel p-5 text-center animate-slide-up">
              <div className="section-label">Meeting #{meeting.meeting_number}</div>
              <p className="text-sm" style={{ color: "var(--text-secondary)" }}>
                Discussion phase. Stand by for voting.
              </p>
            </div>
          </div>
        )}

        {meeting.status === "VOTING" && (
          <div className="animate-fade-in">
            <div className="hud-panel hud-panel-red p-6 text-center mb-6">
              <h1 className="font-display text-2xl font-bold tracking-widest uppercase" style={{ color: "var(--accent-red)" }}>
                Who is the Imposter?
              </h1>
              <p className="font-display text-xs tracking-[0.2em] uppercase mt-2" style={{ color: "var(--text-muted)" }}>
                Select a suspect to eliminate
              </p>
            </div>

            {voted ? (
              <div className="hud-panel glow-green p-6 text-center animate-slide-up">
                <div className="inline-block badge-crewmate mb-3" style={{ background: "var(--accent-green-dim)", color: "var(--accent-green)", borderColor: "#35D07F40" }}>
                  ✓ Vote Transmitted
                </div>
                <p className="text-sm" style={{ color: "var(--text-secondary)" }}>
                  Your vote has been securely logged. Awaiting other crewmates.
                </p>
              </div>
            ) : (
              <div className="hud-panel p-6 animate-slide-up">
                <div className="section-label">Select Suspect</div>
                <div className="space-y-2 mb-5">
                  {(meeting.eligiblePlayers || [])
                    .filter((p) => p.id !== playerId)
                    .map((p) => (
                      <button
                        key={p.id}
                        onClick={() => setSelectedTarget(p.id)}
                        className={`player-card w-full text-left flex items-center gap-3 ${
                          selectedTarget === p.id ? "glow-cyan" : ""
                        }`}
                        style={
                          selectedTarget === p.id
                            ? { borderColor: "var(--accent-cyan-mid)" }
                            : {}
                        }
                      >
                        <div
                          className="w-8 h-8 rounded-md flex items-center justify-center font-mono text-xs font-bold"
                          style={{
                            background: selectedTarget === p.id ? "var(--accent-cyan-dim)" : "var(--bg-surface)",
                            color: selectedTarget === p.id ? "var(--accent-cyan)" : "var(--text-muted)",
                          }}
                        >
                          {String(p.player_number).padStart(2, "0")}
                        </div>
                        <div>
                          <div className="font-mono text-sm font-semibold" style={{ color: "var(--text-primary)" }}>
                            P{String(p.player_number).padStart(2, "0")}
                          </div>
                          <div className="text-xs" style={{ color: "var(--text-secondary)" }}>
                            {p.name}
                          </div>
                        </div>
                        {selectedTarget === p.id && (
                          <div className="ml-auto">
                            <span className="badge-crewmate">Selected</span>
                          </div>
                        )}
                      </button>
                    ))}
                </div>
                <button
                  onClick={handleVote}
                  disabled={!selectedTarget}
                  className="btn-emergency w-full"
                >
                  Submit Vote
                </button>
              </div>
            )}

            {message && (
              <div className="hud-panel glow-red p-4 text-center mt-4 animate-fade-in">
                <p className="text-sm font-semibold" style={{ color: "var(--accent-red)" }}>
                  {message}
                </p>
              </div>
            )}
          </div>
        )}

        {meeting.status === "LOCKED" && (
          <div className="animate-fade-in">
            <div className="hud-panel p-10 text-center">
              <div
                className="inline-block font-display text-2xl font-bold tracking-widest uppercase mb-3"
                style={{ color: "var(--accent-yellow)" }}
              >
                Vote Locked
              </div>
              <div className="section-label" style={{ color: "var(--accent-yellow)" }}>
                Meeting #{meeting.meeting_number}
              </div>
              <p className="text-sm mt-2" style={{ color: "var(--text-muted)" }}>
                Awaiting result revelation...
              </p>
            </div>
          </div>
        )}

        {meeting.status === "REVEALED" && (
          <div className="animate-fade-in">
            <div className="hud-panel p-10 text-center">
              <div
                className="inline-block font-display text-2xl font-bold tracking-widest uppercase mb-3"
                style={{ color: "var(--accent-green)" }}
              >
                Results Revealed
              </div>
              <div className="section-label" style={{ color: "var(--accent-green)" }}>
                Meeting #{meeting.meeting_number}
              </div>
              <p className="text-sm mt-2" style={{ color: "var(--text-secondary)" }}>
                Check the admin panel for full results.
              </p>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
