"use client";

import { useState, useEffect, useCallback } from "react";

interface Player {
  id: string;
  player_number: number;
  name: string;
  role: string;
  status: string;
  group_code: string;
  questions_solved: number;
  current_station_id: string | null;
}

interface GameState {
  id: string;
  status: string;
  current_phase: string | null;
  current_cycle: number;
  current_station_code: string | null;
  started_at: string | null;
  ended_at: string | null;
}

interface ScoreEntry {
  playerId: string;
  playerNumber: number;
  playerName: string;
  round1: number;
  round2: number;
  round3: number;
  total: number;
  rank: number;
  isDead: boolean;
}

const STATIONS = ["A", "B", "C", "D"];
const STATION_TOPICS: Record<string, string> = {
  A: "Stack / Queue",
  B: "Array / String",
  C: "Linked List",
  D: "Binary Tree",
};
const ROTATION: Record<string, string[]> = {
  A: ["A", "B", "C", "D"],
  B: ["B", "C", "D", "A"],
  C: ["C", "D", "A", "B"],
  D: ["D", "A", "B", "C"],
};

export default function AdminDashboard() {
  const [game, setGame] = useState<GameState | null>(null);
  const [players, setPlayers] = useState<Player[]>([]);
  const [scores, setScores] = useState<ScoreEntry[]>([]);
  const [activeTab, setActiveTab] = useState<"status" | "stations" | "imposter" | "meeting" | "scores" | "audit">("status");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(true);

  const [playerNumbers, setPlayerNumbers] = useState("1,2,3,4,5,6,7,8,9,10,11,12");
  const [imposterNumbers, setImposterNumbers] = useState("");
  const [stationCode, setStationCode] = useState("A");
  const [questionText, setQuestionText] = useState("");
  const [answerKey, setAnswerKey] = useState("");
  const [verifySubmissionId, setVerifySubmissionId] = useState("");
  const [verifyStatus, setVerifyStatus] = useState<"CORRECT" | "INCORRECT">("CORRECT");

  const token = typeof window !== "undefined" ? sessionStorage.getItem("adminToken") : null;

  const fetchState = useCallback(async () => {
    try {
      const [gameRes, playersRes] = await Promise.all([
        fetch("/api/admin/state"),
        fetch("/api/admin/players"),
      ]);

      if (gameRes.ok) {
        const gData = await gameRes.json();
        setGame(gData.game);
      }
      if (playersRes.ok) {
        const pData = await playersRes.json();
        setPlayers(pData.players || []);
      }
    } catch {
      // retry
    }
  }, []);

  const fetchScores = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/scores");
      if (res.ok) {
        const data = await res.json();
        setScores(data.scores || []);
      }
    } catch {
      // retry
    }
  }, []);

  useEffect(() => {
    fetchState();
    setLoading(false);
    const interval = setInterval(fetchState, 3000);
    return () => clearInterval(interval);
  }, [fetchState]);

  useEffect(() => {
    if (activeTab === "scores") fetchScores();
  }, [activeTab, fetchScores]);

  async function gameAction(action: string, extra: Record<string, unknown> = {}) {
    setMessage("");
    try {
      const res = await fetch("/api/game", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ action, ...extra }),
      });
      const data = await res.json();
      if (!res.ok) {
        setMessage(`Error: ${data.error}`);
        return;
      }
      setMessage(`Success: ${action}`);
      fetchState();
    } catch {
      setMessage("Connection error");
    }
  }

  async function handleInitialize() {
    const nums = playerNumbers.split(",").map((n) => parseInt(n.trim())).filter((n) => !isNaN(n));
    await gameAction("initialize", { playerNumbers: nums });
  }

  async function handleAssignRoles() {
    const nums = imposterNumbers.split(",").map((n) => parseInt(n.trim())).filter((n) => !isNaN(n));
    if (nums.length !== 2) {
      setMessage("Select exactly 2 imposter numbers");
      return;
    }
    await gameAction("assign_roles", { imposterNumbers: nums });
  }

  async function handleReleaseQuestion() {
    setMessage("");
    try {
      const stationRes = await fetch("/api/admin/stations");
      const stationData = await stationRes.json();
      const station = stationData.stations?.find((s: { code: string }) => s.code === stationCode);

      if (!station) {
        setMessage("Station not found");
        return;
      }

      const res = await fetch("/api/stations", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          action: "release_question",
          stationId: station.id,
          questionText,
          answerKey,
        }),
      });

      if (res.ok) {
        setMessage("Question released!");
        setQuestionText("");
        setAnswerKey("");
      } else {
        const data = await res.json();
        setMessage(`Error: ${data.error}`);
      }
    } catch {
      setMessage("Failed to release question");
    }
  }

  async function handleVerify(submissionId: string, status: string) {
    setMessage("");
    try {
      const res = await fetch("/api/admin/verify", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          submissionId,
          status,
          points: status === "CORRECT" ? 10 : 0,
        }),
      });

      if (res.ok) {
        setMessage("Verified!");
      } else {
        const data = await res.json();
        setMessage(`Error: ${data.error}`);
      }
    } catch {
      setMessage("Failed to verify");
    }
  }

  function getStatusDotClass(status: string) {
    switch (status) {
      case "ACTIVE": return "status-dot status-dot-online";
      case "DEAD": return "status-dot";
      case "VOTED_OUT": return "status-dot";
      case "INACTIVE": return "status-dot status-dot-idle";
      default: return "status-dot";
    }
  }

  function getStatusBadge(status: string) {
    switch (status) {
      case "DEAD":
        return <span className="badge-dead">DEAD</span>;
      case "VOTED_OUT":
        return <span className="badge-voted-out">VOTED OUT</span>;
      default:
        return null;
    }
  }

  function getRoleBadge(role: string) {
    if (role === "IMPOSTER") {
      return <span className="badge-imposter">IMPOSTER</span>;
    }
    return <span className="badge-crewmate">CREWMATE</span>;
  }

  function getGameStatusDot() {
    if (!game) return "status-dot status-dot-alert";
    switch (game.status) {
      case "RUNNING": return "status-dot status-dot-online";
      case "PAUSED": return "status-dot status-dot-idle";
      case "WAITING": return "status-dot status-dot-alert";
      default: return "status-dot";
    }
  }

  if (loading) {
    return (
      <main className="space-bg flex min-h-screen items-center justify-center">
        <div className="hud-panel glow-cyan p-8 text-center animate-fade-in">
          <p className="section-label">INITIALIZING</p>
          <p className="text-[var(--text-secondary)] font-display text-lg tracking-wide">Loading Mission Control...</p>
        </div>
      </main>
    );
  }

  const totalPlayers = players.length;
  const aliveCount = players.filter((p) => p.status === "ACTIVE" || p.status === "INACTIVE").length;
  const deadCount = players.filter((p) => p.status === "DEAD" || p.status === "VOTED_OUT").length;
  const imposterCount = players.filter((p) => p.role === "IMPOSTER").length;

  return (
    <main className="space-bg min-h-screen">
      {/* ═══════════════ TOP HEADER BAR ═══════════════ */}
      <header className="hud-panel rounded-none border-x-0 border-t-0 px-6 py-4">
        <div className="flex items-center justify-between flex-wrap gap-4">
          {/* Left: Title */}
          <div>
            <h1 className="font-display text-2xl font-bold tracking-wide">
              <span style={{ color: "var(--accent-red)" }}>AMONG</span>{" "}
              <span style={{ color: "var(--accent-cyan)" }}>CODE</span>
            </h1>
            <p className="section-label mt-0.5">MISSION CONTROL</p>
          </div>

          {/* Center: Game Status */}
          <div className="flex items-center gap-3 hud-panel px-5 py-2.5 rounded-full">
            <span className={getGameStatusDot()}></span>
            <span className="font-display text-sm font-semibold tracking-wider" style={{ color: "var(--text-primary)" }}>
              {game?.status || "NO GAME"}
            </span>
            {game && (
              <>
                <span className="text-[var(--text-muted)]">|</span>
                <span className="font-mono text-xs" style={{ color: "var(--accent-cyan)" }}>
                  PHASE: {game.current_phase || "N/A"}
                </span>
                <span className="text-[var(--text-muted)]">|</span>
                <span className="font-mono text-xs" style={{ color: "var(--accent-cyan)" }}>
                  CYCLE: {game.current_cycle}
                </span>
              </>
            )}
          </div>

          {/* Right: Quick Stats */}
          <div className="flex items-center gap-4">
            <div className="text-center">
              <div className="font-mono text-lg font-bold" style={{ color: "var(--text-primary)" }}>{totalPlayers}</div>
              <div className="section-label">CREW</div>
            </div>
            <div className="w-px h-8" style={{ background: "var(--border-subtle)" }}></div>
            <div className="text-center">
              <div className="font-mono text-lg font-bold" style={{ color: "var(--accent-green)" }}>{aliveCount}</div>
              <div className="section-label">ALIVE</div>
            </div>
            <div className="w-px h-8" style={{ background: "var(--border-subtle)" }}></div>
            <div className="text-center">
              <div className="font-mono text-lg font-bold" style={{ color: "var(--accent-red)" }}>{deadCount}</div>
              <div className="section-label">LOST</div>
            </div>
            <div className="w-px h-8" style={{ background: "var(--border-subtle)" }}></div>
            <div className="text-center">
              <div className="font-mono text-lg font-bold" style={{ color: "var(--accent-yellow)" }}>{imposterCount}</div>
              <div className="section-label">IMPS</div>
            </div>
          </div>
        </div>
      </header>

      {/* ═══════════════ GAME CONTROLS BAR ═══════════════ */}
      <div className="hud-panel rounded-none border-x-0 px-6 py-3" style={{ borderTop: "1px solid var(--border-dim)" }}>
        <div className="flex items-center gap-3 flex-wrap">
          {(!game || game.status === "WAITING") && (
            <button onClick={handleInitialize} className="btn-mission text-xs px-4 py-2">
              INITIALIZE CREW
            </button>
          )}
          {game?.status === "ROLE_ASSIGNED" && (
            <button onClick={() => gameAction("start")} className="btn-success-mission text-xs px-4 py-2">
              LAUNCH MISSION
            </button>
          )}
          {game?.status === "RUNNING" && (
            <>
              <button onClick={() => gameAction("pause")} className="btn-emergency text-xs px-4 py-2">
                HOLD MISSION
              </button>
              <button onClick={() => gameAction("next_cycle")} className="btn-ghost text-xs px-4 py-2">
                ADVANCE STATION
              </button>
              <button onClick={() => gameAction("end")} className="btn-emergency text-xs px-4 py-2">
                TERMINATE
              </button>
            </>
          )}
          {game?.status === "PAUSED" && (
            <>
              <button onClick={() => gameAction("resume")} className="btn-success-mission text-xs px-4 py-2">
                RESUME MISSION
              </button>
              <button onClick={() => gameAction("end")} className="btn-emergency text-xs px-4 py-2">
                TERMINATE
              </button>
            </>
          )}
        </div>
      </div>

      {/* ═══════════════ MESSAGE BAR ═══════════════ */}
      {message && (
        <div className={`animate-fade-in mx-6 mt-4 hud-panel px-4 py-3 text-sm font-mono tracking-wide ${
          message.startsWith("Error")
            ? "glow-red border-[var(--accent-red-mid)]"
            : "glow-green border-[#35D07F40]"
        }`}
          style={{ color: message.startsWith("Error") ? "var(--accent-red)" : "var(--accent-green)" }}
        >
          {message}
        </div>
      )}

      {/* ═══════════════ TABS ═══════════════ */}
      <div className="px-6 mt-4 flex gap-1 overflow-x-auto">
        {([
          { key: "status", label: "OVERVIEW" },
          { key: "stations", label: "STATIONS" },
          { key: "imposter", label: "IMPOSTERS" },
          { key: "meeting", label: "EMERGENCY" },
          { key: "scores", label: "SCOREBOARD" },
          { key: "audit", label: "SYSTEM LOG" },
        ] as const).map((tab) => (
          <button
            key={tab.key}
            onClick={() => setActiveTab(tab.key)}
            className={`nav-tab ${activeTab === tab.key ? "nav-tab-active" : ""}`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* ═══════════════ TAB CONTENT ═══════════════ */}
      <div className="px-6 py-6 animate-fade-in">

        {/* ──────────── OVERVIEW TAB ──────────── */}
        {activeTab === "status" && (
          <div className="space-y-6">
            {/* Role Assignment */}
            {game?.status === "WAITING" && (
              <div className="hud-panel glow-cyan p-5">
                <p className="section-label">ROLE ASSIGNMENT</p>
                <p className="text-xs mb-3" style={{ color: "var(--text-secondary)" }}>
                  Active crew roster: <span className="font-mono" style={{ color: "var(--accent-cyan)" }}>{playerNumbers}</span>
                </p>
                <div className="flex gap-3 items-end flex-wrap">
                  <div className="flex-1 min-w-[200px]">
                    <label className="section-label block mb-1">IMPOSTER DESIGNATION</label>
                    <input
                      type="text"
                      value={imposterNumbers}
                      onChange={(e) => setImposterNumbers(e.target.value)}
                      placeholder="e.g. 3,7"
                      className="input-mission w-full text-sm"
                    />
                  </div>
                  <button onClick={handleAssignRoles} className="btn-emergency text-xs px-5 py-2.5">
                    DESIGNATE IMPOSTERS
                  </button>
                </div>
              </div>
            )}

            {/* Station Map */}
            <div>
              <p className="section-label mb-1">STATION MAP</p>
              <p className="text-xs mb-3" style={{ color: "var(--text-muted)" }}>
                Note: Map displays planned rotation. Real-time DB assignments govern actual logic.
              </p>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {STATIONS.map((code) => {
                  const cycleIdx = game?.current_cycle ? game.current_cycle - 1 : 0;
                  const stationPlayers = players.filter(
                    (p) => ROTATION[p.group_code]?.[cycleIdx] === code
                  );
                  const activeCount = stationPlayers.filter(
                    (p) => p.status === "ACTIVE" || p.status === "INACTIVE"
                  ).length;

                  return (
                    <div key={code} className={`station-card station-card-${code.toLowerCase()}`}>
                      <div className="flex items-center justify-between mb-3">
                        <h3 className="font-display text-base font-bold tracking-wider" style={{ color: "var(--text-primary)" }}>
                          STATION {code}
                        </h3>
                        <span className="font-mono text-xs" style={{ color: "var(--text-secondary)" }}>
                          {STATION_TOPICS[code]}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 mb-3">
                        <span className="font-mono text-sm font-bold" style={{ color: "var(--accent-cyan)" }}>
                          {activeCount}
                        </span>
                        <span className="font-mono text-xs" style={{ color: "var(--text-muted)" }}>/</span>
                        <span className="font-mono text-sm" style={{ color: "var(--text-secondary)" }}>
                          {stationPlayers.length}
                        </span>
                        <span className="section-label mb-0 ml-1">PLAYERS</span>
                      </div>
                      <div className="space-y-1.5">
                        {stationPlayers.map((p) => (
                          <div key={p.id} className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                              <span className={getStatusDotClass(p.status)}></span>
                              <span className={`font-mono text-sm font-bold ${p.status === "DEAD" || p.status === "VOTED_OUT" ? "line-through opacity-50" : ""}`} style={{ color: "var(--text-primary)" }}>
                                P{String(p.player_number).padStart(2, "0")}
                              </span>
                              <span className="font-mono text-xs" style={{ color: "var(--text-muted)" }}>
                                {p.name}
                              </span>
                            </div>
                            <div>
                              {getStatusBadge(p.status) || (
                                <span className="font-mono text-xs" style={{ color: "var(--accent-green)" }}>
                                  {p.status}
                                </span>
                              )}
                            </div>
                          </div>
                        ))}
                        {stationPlayers.length === 0 && (
                          <p className="text-xs" style={{ color: "var(--text-muted)" }}>No players assigned</p>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* All Crew */}
            <div>
              <p className="section-label mb-3">ALL CREW</p>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3">
                {players.map((p) => {
                  const cycleIdx = game?.current_cycle ? game.current_cycle - 1 : 0;
                  const currentStation = ROTATION[p.group_code]?.[cycleIdx] || "?";
                  const isDead = p.status === "DEAD" || p.status === "VOTED_OUT";
                  return (
                    <div key={p.id} className={`player-card ${isDead ? "player-card-dead" : ""}`}>
                      <div className="flex items-center justify-between mb-2">
                        <span className="font-mono text-sm font-bold" style={{ color: "var(--text-primary)" }}>
                          P{String(p.player_number).padStart(2, "0")}
                        </span>
                        <span className={getStatusDotClass(p.status)}></span>
                      </div>
                      <div className="mb-2">{getRoleBadge(p.role)}</div>
                      <div className="font-mono text-xs space-y-0.5" style={{ color: "var(--text-secondary)" }}>
                        <div className="flex justify-between">
                          <span>GRP</span>
                          <span style={{ color: "var(--text-primary)" }}>{p.group_code}</span>
                        </div>
                        <div className="flex justify-between">
                          <span>STA</span>
                          <span style={{ color: "var(--text-primary)" }}>{currentStation}</span>
                        </div>
                        <div className="flex justify-between">
                          <span>SOLVED</span>
                          <span style={{ color: "var(--accent-cyan)" }}>{p.questions_solved}</span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* ──────────── STATIONS TAB ──────────── */}
        {activeTab === "stations" && (
          <div className="space-y-6">
            {/* Question Deployment */}
            <div className="hud-panel glow-cyan p-5">
              <p className="section-label">QUESTION DEPLOYMENT</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 mb-4">
                <div>
                  <label className="section-label block mb-1">TARGET STATION</label>
                  <select
                    value={stationCode}
                    onChange={(e) => setStationCode(e.target.value)}
                    className="input-mission w-full text-sm"
                  >
                    {STATIONS.map((s) => (
                      <option key={s} value={s}>Station {s} — {STATION_TOPICS[s]}</option>
                    ))}
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <label className="section-label block mb-1">QUESTION TEXT</label>
                  <input
                    type="text"
                    value={questionText}
                    onChange={(e) => setQuestionText(e.target.value)}
                    placeholder="Enter the question for crew..."
                    className="input-mission w-full text-sm"
                  />
                </div>
                <div>
                  <label className="section-label block mb-1">ANSWER KEY</label>
                  <input
                    type="text"
                    value={answerKey}
                    onChange={(e) => setAnswerKey(e.target.value)}
                    placeholder="Correct answer"
                    className="input-mission w-full text-sm"
                  />
                </div>
              </div>
              <button onClick={handleReleaseQuestion} className="btn-mission text-xs px-5 py-2.5">
                DEPLOY QUESTION
              </button>
            </div>

            {/* Station Status */}
            <div>
              <p className="section-label mb-3">STATION STATUS</p>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {STATIONS.map((code) => {
                  const cycleIdx = game?.current_cycle ? game.current_cycle - 1 : 0;
                  const stationPlayers = players.filter(
                    (p) => ROTATION[p.group_code]?.[cycleIdx] === code
                  );

                  return (
                    <div key={code} className={`station-card station-card-${code.toLowerCase()}`}>
                      <div className="flex items-center justify-between mb-3">
                        <h3 className="font-display text-base font-bold tracking-wider" style={{ color: "var(--text-primary)" }}>
                          STATION {code}
                        </h3>
                        <span className="font-mono text-xs" style={{ color: "var(--text-secondary)" }}>
                          {STATION_TOPICS[code]}
                        </span>
                      </div>
                      <div className="space-y-2">
                        {stationPlayers.map((p) => {
                          const isDead = p.status === "DEAD" || p.status === "VOTED_OUT";
                          return (
                            <div key={p.id} className="flex items-center justify-between px-3 py-2 rounded-lg" style={{ background: "var(--bg-surface)" }}>
                              <div className="flex items-center gap-2">
                                <span className={getStatusDotClass(p.status)}></span>
                                <span className={`font-mono text-sm font-bold ${isDead ? "line-through opacity-50" : ""}`} style={{ color: "var(--text-primary)" }}>
                                  P{String(p.player_number).padStart(2, "0")}
                                </span>
                                <span className="font-mono text-xs" style={{ color: "var(--text-muted)" }}>
                                  {p.name}
                                </span>
                              </div>
                              <div className="flex items-center gap-2">
                                <span className="font-mono text-xs" style={{ color: "var(--accent-cyan)" }}>
                                  SOLVED: {p.questions_solved}
                                </span>
                                {getStatusBadge(p.status)}
                              </div>
                            </div>
                          );
                        })}
                        {stationPlayers.length === 0 && (
                          <p className="text-xs py-2" style={{ color: "var(--text-muted)" }}>No players assigned</p>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* ──────────── IMPOSTERS TAB ──────────── */}
        {activeTab === "imposter" && (
          <div className="space-y-6">
            <p className="section-label">IMPOSTER STATUS</p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {players
                .filter((p) => p.role === "IMPOSTER")
                .map((p) => {
                  const isDead = p.status === "DEAD" || p.status === "VOTED_OUT";
                  const killAbilities = p.questions_solved >= 4 ? "2" : p.questions_solved >= 2 ? "1" : "0";
                  return (
                    <div key={p.id} className={`hud-panel glow-red p-5 ${isDead ? "opacity-50" : ""}`}>
                      <div className="flex items-center justify-between mb-3">
                        <div className="flex items-center gap-3">
                          <span className="font-mono text-xl font-bold" style={{ color: "var(--accent-red)" }}>
                            P{String(p.player_number).padStart(2, "0")}
                          </span>
                          <span className="badge-imposter">IMPOSTER</span>
                        </div>
                        <span className={getStatusDotClass(p.status)}></span>
                      </div>
                      <div className="grid grid-cols-3 gap-3">
                        <div className="text-center" style={{ background: "var(--bg-surface)", borderRadius: "8px", padding: "10px" }}>
                          <div className="font-mono text-lg font-bold" style={{ color: isDead ? "var(--text-muted)" : "var(--accent-green)" }}>
                            {p.questions_solved}/4
                          </div>
                          <div className="section-label">TASKS</div>
                        </div>
                        <div className="text-center" style={{ background: "var(--bg-surface)", borderRadius: "8px", padding: "10px" }}>
                          <div className="font-mono text-lg font-bold" style={{ color: killAbilities !== "0" ? "var(--accent-red)" : "var(--text-muted)" }}>
                            {killAbilities}
                          </div>
                          <div className="section-label">KILLS</div>
                        </div>
                        <div className="text-center" style={{ background: "var(--bg-surface)", borderRadius: "8px", padding: "10px" }}>
                          <div className="font-mono text-sm font-bold" style={{ color: isDead ? "var(--accent-red)" : "var(--accent-green)" }}>
                            {isDead ? "ELIMINATED" : "ACTIVE"}
                          </div>
                          <div className="section-label">STATUS</div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              {players.filter((p) => p.role === "IMPOSTER").length === 0 && (
                <div className="hud-panel p-8 text-center">
                  <p className="text-sm" style={{ color: "var(--text-muted)" }}>Roles not yet assigned</p>
                </div>
              )}
            </div>

            {/* Kill Protocol */}
            <div className="hud-panel glow-red p-5">
              <p className="section-label">KILL PROTOCOL</p>
              <ul className="space-y-2 text-xs" style={{ color: "var(--text-secondary)" }}>
                <li className="flex items-start gap-2">
                  <span style={{ color: "var(--accent-red)" }}>&#x25B8;</span>
                  <span>Imposters earn kill abilities by solving station tasks</span>
                </li>
                <li className="flex items-start gap-2">
                  <span style={{ color: "var(--accent-red)" }}>&#x25B8;</span>
                  <span>2 tasks solved = 1 kill ability unlocked</span>
                </li>
                <li className="flex items-start gap-2">
                  <span style={{ color: "var(--accent-red)" }}>&#x25B8;</span>
                  <span>4 tasks solved = 2 kill abilities maximum</span>
                </li>
                <li className="flex items-start gap-2">
                  <span style={{ color: "var(--accent-red)" }}>&#x25B8;</span>
                  <span>Kill actions are processed through Station Masters</span>
                </li>
              </ul>
            </div>
          </div>
        )}

        {/* ──────────── EMERGENCY TAB ──────────── */}
        {activeTab === "meeting" && (
          <div className="space-y-6">
            {/* Emergency Protocol */}
            <div className="hud-panel glow-red p-5">
              <p className="section-label">EMERGENCY PROTOCOL</p>
              <p className="text-xs mb-4" style={{ color: "var(--text-secondary)" }}>
                Open meetings for discussion and voting. Control the flow of emergency sessions.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  onClick={() => gameAction("open_meeting", { meetingNumber: 1 })}
                  className="btn-emergency text-xs px-5 py-2.5"
                >
                  OPEN MEETING 1
                </button>
                <button
                  onClick={() => gameAction("open_meeting", { meetingNumber: 2 })}
                  className="btn-emergency text-xs px-5 py-2.5"
                >
                  OPEN FINAL MEETING
                </button>
              </div>
            </div>

            {/* Meeting Active Panel */}
            {game?.current_phase === "MEETING" && (
              <div className="hud-panel glow-red p-5 animate-fade-in">
                <div className="flex items-center gap-3 mb-3">
                  <span className="status-dot status-dot-alert"></span>
                  <p className="font-display text-base font-bold tracking-wider" style={{ color: "var(--accent-yellow)" }}>
                    MEETING ACTIVE
                  </p>
                </div>
                <p className="text-xs mb-4" style={{ color: "var(--text-secondary)" }}>
                  A meeting is currently in session. Manage voting flow using the controls below.
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <button
                    onClick={() => gameAction("start_voting", { meetingId: "latest" })}
                    className="btn-success-mission text-xs px-5 py-2.5"
                  >
                    INITIATE VOTE
                  </button>
                  <button
                    onClick={() => gameAction("lock_meeting", { meetingId: "latest" })}
                    className="btn-emergency text-xs px-5 py-2.5"
                  >
                    LOCK &amp; TALLY
                  </button>
                </div>
              </div>
            )}

            {/* Meeting Protocols */}
            <div className="hud-panel p-5">
              <p className="section-label">MEETING PROTOCOLS</p>
              <ul className="space-y-2">
                {[
                  "Dead players may attend Meeting 1",
                  "Each eligible voter submits exactly one vote",
                  "Highest-voted player is eliminated",
                  "Correct vote for Imposter: +10 to voter",
                  "Wrong vote for Crewmate: +10 to each surviving Imposter",
                  "Ties: no elimination (defence/revote)",
                ].map((rule, i) => (
                  <li key={i} className="flex items-start gap-2 text-xs" style={{ color: "var(--text-secondary)" }}>
                    <span style={{ color: "var(--accent-cyan)" }}>&#x25B8;</span>
                    <span>{rule}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        )}

        {/* ──────────── SCOREBOARD TAB ──────────── */}
        {activeTab === "scores" && (
          <div className="space-y-6">
            {/* Header */}
            <div className="flex items-center justify-between">
              <p className="section-label mb-0">MISSION SCOREBOARD</p>
              <div className="flex gap-2">
                <button onClick={fetchScores} className="btn-ghost text-xs px-4 py-2">
                  REFRESH
                </button>
                <a
                  href="/api/admin/export"
                  className="btn-mission text-xs px-4 py-2 inline-flex items-center no-underline"
                  download
                >
                  EXPORT CSV
                </a>
              </div>
            </div>

            {/* Score Table */}
            <div className="hud-panel overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr style={{ borderBottom: "1px solid var(--border-subtle)" }}>
                      {["RANK", "CREW", "R1", "R2", "R3", "TOTAL", "STATUS"].map((col) => (
                        <th
                          key={col}
                          className="px-4 py-3 text-left font-display text-xs font-semibold tracking-wider"
                          style={{ color: "var(--text-muted)" }}
                        >
                          {col}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {scores.map((s) => (
                      <tr
                        key={s.playerId}
                        style={{ borderBottom: "1px solid var(--border-dim)" }}
                        className="hover:bg-[var(--bg-panel-hover)] transition-colors"
                      >
                        <td className="px-4 py-3 font-mono font-bold" style={{ color: "var(--accent-cyan)" }}>
                          #{s.rank}
                        </td>
                        <td className="px-4 py-3">
                          <span className="font-mono font-bold" style={{ color: "var(--text-primary)" }}>
                            P{String(s.playerNumber).padStart(2, "0")}
                          </span>
                          <span className="font-mono text-xs ml-2" style={{ color: "var(--text-muted)" }}>
                            {s.playerName}
                          </span>
                        </td>
                        <td className="px-4 py-3 font-mono text-right" style={{ color: "var(--text-secondary)" }}>
                          {s.round1}
                        </td>
                        <td className="px-4 py-3 font-mono text-right" style={{ color: "var(--text-secondary)" }}>
                          {s.round2}
                        </td>
                        <td className="px-4 py-3 font-mono text-right" style={{ color: "var(--text-secondary)" }}>
                          {s.round3}
                        </td>
                        <td className="px-4 py-3 font-mono text-right font-bold" style={{ color: "var(--accent-yellow)" }}>
                          {s.total}
                        </td>
                        <td className="px-4 py-3">
                          {s.isDead ? (
                            <span className="badge-dead">ELIMINATED</span>
                          ) : (
                            <span className="badge-crewmate">ACTIVE</span>
                          )}
                        </td>
                      </tr>
                    ))}
                    {scores.length === 0 && (
                      <tr>
                        <td colSpan={7} className="px-4 py-8 text-center text-xs" style={{ color: "var(--text-muted)" }}>
                          No score data available yet
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Score Summary Cards */}
            <div className="grid grid-cols-3 gap-4">
              <div className="hud-panel glow-cyan p-5 text-center">
                <div className="font-mono text-3xl font-bold" style={{ color: "var(--accent-cyan)" }}>
                  {scores.filter((s) => !s.isDead).length}
                </div>
                <div className="section-label mt-1">ACTIVE CREW</div>
              </div>
              <div className="hud-panel glow-red p-5 text-center">
                <div className="font-mono text-3xl font-bold" style={{ color: "var(--accent-red)" }}>
                  {scores.filter((s) => s.isDead).length}
                </div>
                <div className="section-label mt-1">ELIMINATED</div>
              </div>
              <div className="hud-panel p-5 text-center" style={{ borderColor: "var(--accent-yellow-dim)" }}>
                <div className="font-mono text-3xl font-bold" style={{ color: "var(--accent-yellow)" }}>
                  {scores[0]?.total || 0}
                </div>
                <div className="section-label mt-1">TOP SCORE</div>
              </div>
            </div>
          </div>
        )}

        {/* ──────────── SYSTEM LOG TAB ──────────── */}
        {activeTab === "audit" && <AuditLog />}
      </div>
    </main>
  );
}

/* ═══════════════════════════════════════════════════
   AUDIT LOG — separate component, preserves all logic
   ═══════════════════════════════════════════════════ */
function AuditLog() {
  const [logs, setLogs] = useState<Array<{ id: string; action: string; entity_type: string; entity_id: string | null; metadata: Record<string, unknown>; created_at: string }>>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function fetchLogs() {
      try {
        const auditToken = typeof window !== "undefined" ? sessionStorage.getItem("adminToken") : null;
        const res = await fetch("/api/admin/audit", {
          headers: auditToken ? { Authorization: `Bearer ${auditToken}` } : {},
        });
        if (res.ok) {
          const data = await res.json();
          setLogs(data.logs || []);
        }
      } catch {
        // retry
      } finally {
        setLoading(false);
      }
    }
    fetchLogs();
  }, []);

  if (loading) {
    return (
      <div className="hud-panel p-8 text-center">
        <p className="text-sm font-mono" style={{ color: "var(--text-muted)" }}>Loading audit log...</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="hud-panel p-5">
        <p className="section-label">SYSTEM AUDIT LOG</p>
        <p className="text-xs mb-4" style={{ color: "var(--text-secondary)" }}>
          All game-critical actions are recorded with timestamps for mission integrity.
        </p>
        {logs.length === 0 ? (
          <div className="py-8 text-center">
            <p className="text-sm" style={{ color: "var(--text-muted)" }}>No audit events recorded yet.</p>
          </div>
        ) : (
          <div className="space-y-0 max-h-[32rem] overflow-y-auto rounded-lg" style={{ background: "var(--bg-surface)", border: "1px solid var(--border-dim)" }}>
            {logs.map((log) => (
              <div
                key={log.id}
                className="flex items-start gap-3 px-4 py-2.5 text-xs font-mono"
                style={{ borderBottom: "1px solid var(--border-dim)" }}
              >
                <span className="whitespace-nowrap" style={{ color: "var(--text-muted)" }}>
                  {new Date(log.created_at).toLocaleTimeString()}
                </span>
                <span className="whitespace-nowrap font-semibold" style={{ color: "var(--accent-cyan)" }}>
                  {log.action}
                </span>
                <span style={{ color: "var(--text-secondary)" }}>
                  {log.entity_type}
                  {log.entity_id ? ` (${log.entity_id.slice(0, 8)}...)` : ""}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
