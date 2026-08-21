"use client";

import { useState, useEffect, useCallback } from "react";

interface Player {
  id: string;
  player_number: number;
  name: string;
  status: string;
  questions_solved: number;
  group_code: string;
}

interface GameState {
  status: string;
  current_phase: string | null;
  current_cycle: number;
  current_station_code: string | null;
}

interface Submission {
  id: string;
  player_id: string;
  answer: string;
  verification_status: string;
  submitted_at: string;
}

interface Question {
  id: string;
  question_text: string;
  answer_key: string;
  active: boolean;
}

const STATION_TOPICS: Record<string, string> = {
  A: "Stack / Queue",
  B: "Array / String",
  C: "Linked List",
  D: "Binary Tree",
};

export default function StationMasterControl() {
  const stationCode = typeof window !== "undefined" ? sessionStorage.getItem("stationCode") || "A" : "A";
  const stationMasterToken = typeof window !== "undefined" ? sessionStorage.getItem("stationMasterToken") : null;
  const [game, setGame] = useState<GameState | null>(null);
  const [players, setPlayers] = useState<Player[]>([]);
  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [question, setQuestion] = useState<Question | null>(null);
  const [stationId, setStationId] = useState<string | null>(null);
  const [timer, setTimer] = useState(300);
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(true);

  const fetchState = useCallback(async () => {
    try {
      const [gameRes, stationsRes] = await Promise.all([
        fetch("/api/admin/state"),
        fetch("/api/admin/stations"),
      ]);

      const gameData = gameRes.ok ? await gameRes.json() : null;
      const stationsData = stationsRes.ok ? await stationsRes.json() : null;

      if (gameData?.game) setGame(gameData.game);

      if (stationsData?.stations) {
        const station = stationsData.stations.find(
          (s: { code: string }) => s.code === stationCode
        );
        if (station) {
          setStationId(station.id);

          const playersRes = await fetch(`/api/station-master/players?stationId=${station.id}`);
          if (playersRes.ok) {
            const pData = await playersRes.json();
            setPlayers(pData.players || []);
          }

          const questionsRes = await fetch(`/api/station-master/questions?stationId=${station.id}`);
          if (questionsRes.ok) {
            const qData = await questionsRes.json();
            if (qData.questions?.length) {
              setQuestion(qData.questions[qData.questions.length - 1]);
            }
          }

          const subsRes = await fetch(`/api/station-master/submissions?stationId=${station.id}`);
          if (subsRes.ok) {
            const sData = await subsRes.json();
            setSubmissions(sData.submissions || []);
          }
        }
      }
    } catch {
      // retry
    } finally {
      setLoading(false);
    }
  }, [stationCode]);

  useEffect(() => {
    fetchState();
    const interval = setInterval(fetchState, 3000);
    return () => clearInterval(interval);
  }, [fetchState]);

  useEffect(() => {
    if (game?.status !== "RUNNING" || game?.current_phase !== "STATION_PHASE") return;
    setTimer(300);
    const interval = setInterval(() => {
      setTimer((prev) => (prev <= 1 ? (clearInterval(interval), 0) : prev - 1));
    }, 1000);
    return () => clearInterval(interval);
  }, [game?.current_cycle, game?.status, game?.current_phase]);

  async function handleVerify(submissionId: string, status: string) {
    try {
      const res = await fetch("/api/admin/verify", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(stationMasterToken ? { Authorization: `Bearer ${stationMasterToken}` } : {}),
        },
        body: JSON.stringify({
          submissionId,
          status,
          points: status === "CORRECT" ? 10 : 0,
        }),
      });

      if (res.ok) {
        setMessage(`Submission verified as ${status}`);
        fetchState();
      } else {
        const data = await res.json();
        setMessage(`Error: ${data.error}`);
      }
    } catch {
      setMessage("Verification failed");
    }
  }

  async function handleKillRequest(imposterId: string, victimId: string) {
    try {
      const res = await fetch("/api/kills", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(stationMasterToken ? { Authorization: `Bearer ${stationMasterToken}` } : {}),
        },
        body: JSON.stringify({
          imposterId,
          victimId,
          stationId,
          verifierId: "station_master",
        }),
      });

      if (res.ok) {
        setMessage("Kill confirmed!");
        fetchState();
      } else {
        const data = await res.json();
        setMessage(`Error: ${data.error}`);
      }
    } catch {
      setMessage("Kill request failed");
    }
  }

  function formatTime(seconds: number) {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m}:${s.toString().padStart(2, "0")}`;
  }

  if (loading) {
    return (
      <main className="space-bg flex min-h-screen items-center justify-center">
        <div className="hud-panel p-8 text-center animate-fade-in">
          <p className="glow-cyan font-display text-lg tracking-widest">
            INITIALIZING STATION INTERFACE...
          </p>
        </div>
      </main>
    );
  }

  const alivePlayers = players.filter(
    (p) => p.status !== "DEAD" && p.status !== "VOTED_OUT"
  );

  const timerClass =
    timer <= 60
      ? "timer-display timer-critical"
      : timer <= 120
        ? "timer-display timer-warning"
        : "timer-display timer-normal";

  return (
    <main className="space-bg min-h-screen w-full p-4 space-y-4 animate-fade-in">
      {/* ─── TOP HEADER ─── */}
      <header className={`hud-panel ${`station-card-${stationCode.toLowerCase()}`} p-6`}>
        <div className="flex items-start justify-between">
          <div>
            <h1 className="font-display text-3xl md:text-4xl font-bold glow-cyan tracking-wide">
              STATION {stationCode}
            </h1>
            <p className="font-mono text-sm glow-cyan mt-1 opacity-80">
              {STATION_TOPICS[stationCode]}
            </p>
          </div>
          <div className={timerClass}>
            {formatTime(timer)}
          </div>
        </div>
        <div className="mt-3 border-t border-white/10 pt-2">
          <p className="font-mono text-xs tracking-widest opacity-60">
            CYCLE {game?.current_cycle || 0} &bull; {(game?.current_phase || "N/A").replace("_", " ")}
          </p>
        </div>
      </header>

      {/* ─── MESSAGE BAR ─── */}
      {message && (
        <div className="hud-panel p-3 flex items-center justify-between border border-cyan-500/30 glow-cyan animate-fade-in">
          <span className="font-mono text-sm">{message}</span>
          <button
            onClick={() => setMessage("")}
            className="btn-ghost text-xs ml-4"
          >
            CLOSE
          </button>
        </div>
      )}

      {/* ─── SECTION 1: CREW MANIFEST ─── */}
      <section className="hud-panel p-5 animate-fade-in">
        <div className="flex items-center justify-between mb-4">
          <p className="section-label">CREW MANIFEST</p>
          <p className="font-mono text-xs opacity-60">
            {players.length} CREW MEMBER{players.length !== 1 ? "S" : ""} DEPLOYED
          </p>
        </div>

        {players.length === 0 ? (
          <p className="font-mono text-xs opacity-40 py-6 text-center">
            No crew members detected at this station
          </p>
        ) : (
          <div className="grid gap-2">
            {players.map((p) => {
              const isDead = p.status === "DEAD" || p.status === "VOTED_OUT";
              const dotClass =
                p.status === "ACTIVE"
                  ? "status-dot status-dot-online"
                  : p.status === "DEAD"
                    ? "status-dot status-dot-alert"
                    : "status-dot";

              return (
                <div
                  key={p.id}
                  className={`${isDead ? "player-card-dead" : "player-card"} flex items-center justify-between`}
                >
                  <div className="flex items-center gap-3">
                    <span className="font-mono text-xl font-bold glow-cyan">
                      {String(p.player_number).padStart(2, "0")}
                    </span>
                    <span className="badge-crewmate text-xs">
                      {p.group_code}
                    </span>
                    <span className="flex items-center gap-1.5">
                      <span className={dotClass} />
                      <span
                        className={`font-mono text-xs ${
                          p.status === "ACTIVE"
                            ? "glow-green"
                            : p.status === "DEAD"
                              ? "glow-red"
                              : "opacity-50"
                        }`}
                      >
                        {p.status}
                      </span>
                    </span>
                  </div>
                  <span className="font-mono text-xs opacity-60">
                    {p.questions_solved} TASK{p.questions_solved !== 1 ? "S" : ""}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* ─── SECTION 2: TASK SUBMISSIONS ─── */}
      <section className="hud-panel p-5 animate-fade-in">
        <p className="section-label mb-4">TASK SUBMISSIONS</p>

        {submissions.length === 0 ? (
          <p className="font-mono text-xs opacity-40 py-6 text-center">
            No task submissions received
          </p>
        ) : (
          <div className="grid gap-3">
            {submissions.map((s) => {
              const player = players.find((p) => p.id === s.player_id);
              const statusBadge =
                s.verification_status === "CORRECT"
                  ? "badge-crewmate"
                  : s.verification_status === "INCORRECT"
                    ? "badge-imposter"
                    : "badge-dead";

              return (
                <div key={s.id} className="player-card">
                  <div className="flex items-center justify-between mb-2">
                    <span className="font-mono text-sm font-bold glow-cyan">
                      P{String(player?.player_number || 0).padStart(2, "0")}
                    </span>
                    <span className={`${statusBadge} text-xs`}>
                      {s.verification_status}
                    </span>
                  </div>
                  <p className="font-mono text-xs opacity-80 mb-3 leading-relaxed">
                    {s.answer}
                  </p>
                  {s.verification_status === "PENDING" && (
                    <div className="flex gap-2">
                      <button
                        onClick={() => handleVerify(s.id, "CORRECT")}
                        className="btn-success-mission text-xs"
                      >
                        VERIFY
                      </button>
                      <button
                        onClick={() => handleVerify(s.id, "INCORRECT")}
                        className="btn-emergency text-xs"
                      >
                        REJECT
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* ─── SECTION 3: EMERGENCY PROTOCOL ─── */}
      <section className="hud-panel p-5 border border-red-500/30 animate-fade-in">
        <p className="section-label glow-red mb-1">EMERGENCY PROTOCOL</p>
        <p className="font-mono text-xs opacity-50 mb-4">
          Process elimination requests. Verify crew presence before confirming.
        </p>

        {alivePlayers.length < 2 ? (
          <p className="font-mono text-xs opacity-40 py-6 text-center">
            No crew members available for protocol
          </p>
        ) : (
          <div className="grid gap-3">
            {alivePlayers.map((actor) => (
              <div
                key={actor.id}
                className="player-card border-red-500/20"
              >
                <div className="flex items-center gap-3 mb-3">
                  <span className="font-mono text-xl font-bold glow-red">
                    {String(actor.player_number).padStart(2, "0")}
                  </span>
                  <span className="badge-imposter text-xs">ACTOR</span>
                </div>
                <div className="flex items-center gap-2">
                  <select
                    className="input-mission font-mono text-xs flex-1"
                    id={`target-${actor.id}`}
                  >
                    <option value="">Select target...</option>
                    {alivePlayers
                      .filter((t) => t.id !== actor.id)
                      .map((target) => (
                        <option key={target.id} value={target.id}>
                          P{String(target.player_number).padStart(2, "0")} &mdash; Group {target.group_code}
                        </option>
                      ))}
                  </select>
                  <button
                    onClick={() => {
                      const select = document.getElementById(
                        `target-${actor.id}`
                      ) as HTMLSelectElement;
                      if (select?.value) {
                        handleKillRequest(actor.id, select.value);
                      }
                    }}
                    className="btn-emergency text-xs"
                  >
                    EXECUTE
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
