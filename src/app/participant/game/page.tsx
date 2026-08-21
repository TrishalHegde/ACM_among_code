"use client";

import { useState, useEffect, useCallback, useRef } from "react";

interface PlayerState {
  id: string;
  player_number: number;
  name: string;
  role: string;
  status: string;
  current_station_id: string | null;
  questions_solved: number;
  group_code: string;
}

interface GameState {
  status: string;
  current_phase: string | null;
  current_cycle: number;
  current_station_code: string | null;
}

interface Question {
  id: string;
  question_text: string;
  active: boolean;
}

const ROTATION: Record<string, string[]> = {
  A: ["A", "B", "C", "D"],
  B: ["B", "C", "D", "A"],
  C: ["C", "D", "A", "B"],
  D: ["D", "A", "B", "C"],
};

const STATION_TOPICS: Record<string, string> = {
  A: "Stack / Queue",
  B: "Array / String",
  C: "Linked List",
  D: "Binary Tree",
};

export default function ParticipantGame() {
  const [player, setPlayer] = useState<PlayerState | null>(null);
  const [game, setGame] = useState<GameState | null>(null);
  const [question, setQuestion] = useState<Question | null>(null);
  const [answer, setAnswer] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [timer, setTimer] = useState(300);
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(true);
  const cycleRef = useRef<number>(0);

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
        if (data.question) setQuestion(data.question);
      }
    } catch {
      // retry
    }
  }, [playerId]);

  useEffect(() => {
    fetchState();
    setLoading(false);
    const interval = setInterval(fetchState, 3000);
    return () => clearInterval(interval);
  }, [fetchState]);

  useEffect(() => {
    if (game?.status !== "RUNNING" || game?.current_phase !== "STATION_PHASE") return;

    if (game.current_cycle !== cycleRef.current) {
      setTimer(300);
      cycleRef.current = game.current_cycle;
    }
    const interval = setInterval(() => {
      setTimer((prev) => {
        if (prev <= 1) {
          clearInterval(interval);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(interval);
  }, [game?.current_cycle, game?.status, game?.current_phase]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!answer.trim() || !question || !player || submitted) return;

    try {
      const res = await fetch("/api/submissions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(playerToken ? { Authorization: `Bearer ${playerToken}` } : {}),
        },
        body: JSON.stringify({
          playerId: player.id,
          questionId: question.id,
          stationId: player.current_station_id,
          answer: answer.trim(),
        }),
      });

      if (res.ok) {
        setSubmitted(true);
        setMessage("Answer submitted successfully!");
        setAnswer("");
      } else {
        const data = await res.json();
        setMessage(data.error || "Submission failed");
      }
    } catch {
      setMessage("Connection error. Try again.");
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
        <div className="hud-panel text-center animate-fade-in p-8">
          <div className="text-lg font-mono glow-cyan tracking-widest animate-pulse">
            INITIALIZING SHIP systems...
          </div>
        </div>
      </main>
    );
  }

  if (!player) {
    return (
      <main className="space-bg flex min-h-screen items-center justify-center p-4">
        <div className="hud-panel text-center max-w-md animate-fade-in">
          <h1 className="text-xl font-display glow-red mb-4">PLAYER SESSION NOT FOUND</h1>
          <a
            href="/participant/login"
            className="btn-mission inline-block mt-4"
          >
            RETURN TO AIRLOCK
          </a>
        </div>
      </main>
    );
  }

  if (player.status === "DEAD") {
    return (
      <main className="space-bg flex min-h-screen items-center justify-center p-4">
        <div className="hud-panel text-center max-w-md animate-fade-in opacity-70">
          <h1 className="text-2xl font-display glow-red mb-2 animate-pulse">
            ⚠ CRITICAL SYSTEM ALERT
          </h1>
          <p className="text-xl font-mono text-red-500 mt-4 mb-6 tracking-wider">
            LIFE SUPPORT: TERMINATED
          </p>
          <div className="mt-4 mb-4">
            <span className="badge-dead font-mono text-sm">
              PLAYER #{String(player.player_number).padStart(2, "0")}
            </span>
            <span className="badge-dead font-mono text-sm ml-2">
              GROUP {player.group_code}
            </span>
          </div>
          <div className="mt-6 space-y-2">
            <p className="text-sm glow-green">
              Your mission scores are preserved.
            </p>
            <p className="text-xs text-red-400">
              You can no longer interact with station tasks.
            </p>
          </div>
        </div>
      </main>
    );
  }

  if (player.status === "VOTED_OUT") {
    return (
      <main className="space-bg flex min-h-screen items-center justify-center p-4">
        <div className="hud-panel text-center max-w-md animate-fade-in opacity-80">
          <h1 className="text-2xl font-display mb-2" style={{ color: "var(--accent-yellow)" }}>
            ⚠ VOTE RESULT
          </h1>
          <p className="text-lg font-mono mt-4 mb-2 tracking-wider" style={{ color: "var(--accent-yellow)" }}>
            CREWMATE REMOVED BY VOTE
          </p>
          <div className="mt-4 mb-4">
            <span className="badge-voted-out font-mono text-sm">
              PLAYER #{String(player.player_number).padStart(2, "0")}
            </span>
          </div>
          <p className="text-xs text-red-400 mt-4">
            You have been ejected from the ship.
          </p>
        </div>
      </main>
    );
  }

  if (game?.status === "WAITING" || game?.status === "ROLE_ASSIGNED") {
    return (
      <main className="space-bg flex min-h-screen items-center justify-center p-4">
        <div className="hud-panel text-center max-w-md animate-fade-in">
          <h1 className="text-xl font-display glow-cyan mb-4">
            STANDING BY
          </h1>
          <div className="space-y-2 mb-4">
            <span className="badge-crewmate font-mono text-sm">
              PLAYER #{String(player.player_number).padStart(2, "0")}
            </span>
            <span className="badge-crewmate font-mono text-sm ml-2">
              GROUP {player.group_code}
            </span>
          </div>
          <p className="text-sm text-[var(--text-secondary)] mt-2">
            Mission will commence shortly...
          </p>
          <p className="text-xs text-[var(--text-muted)] mt-2">
            Role will be revealed upon mission start
          </p>
          <div className="mt-6 flex items-center justify-center gap-2">
            <span className="status-dot status-dot-online animate-pulse" />
            <span className="text-xs font-mono text-[var(--text-muted)]">AWAITING ORDERS</span>
          </div>
        </div>
      </main>
    );
  }

  if (game?.status === "ENDED") {
    return (
      <main className="space-bg flex min-h-screen items-center justify-center p-4">
        <div className="hud-panel text-center max-w-md animate-fade-in">
          <div className="text-6xl mb-4">🏆</div>
          <h1 className="text-xl font-display mb-2" style={{ color: "var(--accent-yellow)" }}>
            MISSION COMPLETE
          </h1>
          <p className="text-sm text-[var(--text-secondary)]">
            Final scores have been locked
          </p>
        </div>
      </main>
    );
  }

  const stationCode = ROTATION[player.group_code]?.[game?.current_cycle ? game.current_cycle - 1 : 0] || game?.current_station_code || "";
  const stationClass = `station-card-${stationCode.toLowerCase()}` as string;
  const timerClass =
    timer > 120
      ? "timer-normal"
      : timer > 60
        ? "timer-warning"
        : "timer-critical";

  return (
    <main className="space-bg min-h-screen p-4 max-w-lg mx-auto">
      {/* Header bar */}
      <div className="hud-panel animate-slide-up p-3 mb-4 flex items-center justify-between flex-wrap gap-2">
        <div className="flex items-center gap-2">
          <span className="font-mono text-sm glow-cyan">
            P{String(player.player_number).padStart(2, "0")}
          </span>
          <span className="badge-crewmate font-mono text-xs">
            GROUP {player.group_code}
          </span>
        </div>
        <div className="flex items-center gap-2">
          {player.role === "IMPOSTER" ? (
            <span className="badge-imposter font-mono text-xs">IMPOSTER</span>
          ) : (
            <span className="badge-crewmate font-mono text-xs">CREWMATE</span>
          )}
          <span className="text-xs font-mono text-[var(--text-muted)]">
            SOLVED {player.questions_solved}/4
          </span>
        </div>
      </div>

      {/* Meeting state */}
      {game?.current_phase === "MEETING" && (
        <div className="hud-panel animate-fade-in p-4 mb-4 text-center">
          <p className="font-display text-lg glow-red animate-pulse">
            ⚠ EMERGENCY IN PROGRESS
          </p>
        </div>
      )}

      {/* Station panel */}
      {game?.current_cycle && game.current_phase === "STATION_PHASE" && (
        <div className={`${stationClass} animate-slide-up p-4 mb-4`}>
          <div className="flex items-center justify-between mb-3">
            <div>
              <h2 className="font-display text-lg" style={{ color: "var(--text-primary)" }}>
                Station {stationCode}
              </h2>
              <p className="text-xs text-[var(--text-secondary)]">
                {STATION_TOPICS[stationCode] || ""}
              </p>
            </div>
            <div className={`timer-display ${timerClass} font-mono text-3xl font-bold`}>
              {formatTime(timer)}
            </div>
          </div>
          {timer <= 60 && timer > 0 && (
            <p className="text-sm font-mono text-center mt-2" style={{ color: "var(--accent-yellow)" }}>
              ⚠ TIME CRITICAL
            </p>
          )}
        </div>
      )}

      {/* Task panel: Question */}
      {question && question.active ? (
        <div className="hud-panel animate-slide-up p-4 mb-4">
          <p className="section-label text-xs mb-2">CURRENT MISSION</p>
          <p className="text-[var(--text-primary)] whitespace-pre-wrap text-sm leading-relaxed">
            {question.question_text}
          </p>
        </div>
      ) : (
        <div className="hud-panel animate-fade-in p-4 mb-4 text-center">
          <p className="text-sm text-[var(--text-muted)]">
            {game?.current_phase === "MEETING"
              ? "⚠ Emergency meeting in progress..."
              : "Standing by for mission briefing..."}
          </p>
        </div>
      )}

      {/* Submission form */}
      {question?.active && !submitted && timer > 0 && player.status === "ACTIVE" && (
        <form onSubmit={handleSubmit} className="hud-panel animate-slide-up p-4 mb-4 space-y-3">
          <textarea
            value={answer}
            onChange={(e) => setAnswer(e.target.value)}
            placeholder="Enter your solution..."
            className="input-mission w-full h-24 resize-none"
            autoFocus
          />
          <button
            type="submit"
            disabled={!answer.trim()}
            className="btn-mission w-full"
          >
            TRANSMIT ANSWER
          </button>
        </form>
      )}

      {/* Submitted confirmation */}
      {submitted && (
        <div className="hud-panel animate-fade-in p-4 mb-4 text-center" style={{ borderColor: "var(--accent-green)" }}>
          <p className="font-mono text-sm glow-green">✓ {message}</p>
        </div>
      )}

      {/* Timer expired */}
      {timer === 0 && !submitted && (
        <div className="hud-panel animate-fade-in p-4 mb-4 text-center" style={{ borderColor: "var(--accent-yellow)" }}>
          <p className="font-mono text-sm" style={{ color: "var(--accent-yellow)" }}>
            ⚠ Time window closed. Submissions locked.
          </p>
        </div>
      )}

      {/* Error message */}
      {message && !submitted && (
        <div className="hud-panel animate-fade-in p-4 mb-4 text-center" style={{ borderColor: "var(--accent-red)" }}>
          <p className="font-mono text-sm glow-red">{message}</p>
        </div>
      )}
    </main>
  );
}
