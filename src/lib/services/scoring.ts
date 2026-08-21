import { createServiceClient } from "@/lib/supabase/service";
import { POINTS, ROUND1_SCORE, ROUND2_SCORE } from "@/lib/utils/constants";
import { logAuditEvent } from "./game";
import { v4 as uuidv4 } from "uuid";

export interface PlayerScore {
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

export async function calculateRound3Scores(): Promise<PlayerScore[]> {
  const supabase = createServiceClient();

  // Get all players
  const { data: players } = await supabase
    .from("players")
    .select("*")
    .order("player_number");

  if (!players) return [];

  const scores: PlayerScore[] = [];

  for (const player of players) {
    // Sum station score events
    const { data: stationEvents } = await supabase
      .from("score_events")
      .select("points, type")
      .eq("player_id", player.id)
      .eq("type", "STATION_CORRECT");

    const stationPoints = (stationEvents || []).reduce(
      (sum, e) => sum + e.points,
      0
    );

    // Sum bonus score events
    const { data: bonusEvents } = await supabase
      .from("score_events")
      .select("points, type")
      .eq("player_id", player.id)
      .in("type", [
        "CORRECT_VOTE",
        "WRONG_VOTE_IMPOSTER_BONUS",
        "KILL_BONUS",
        "COMPLETION_BONUS",
      ]);

    const bonusPoints = (bonusEvents || []).reduce(
      (sum, e) => sum + e.points,
      0
    );

    // Check completion bonus eligibility
    const isAlive = player.status !== "DEAD" && player.status !== "VOTED_OUT";
    const completedAll = player.questions_solved >= 4;

    let completionBonus = 0;
    if (isAlive && completedAll) {
      completionBonus = POINTS.COMPLETION_BONUS;

      // Award if not already awarded
      const { data: existing } = await supabase
        .from("score_events")
        .select("id")
        .eq("player_id", player.id)
        .eq("type", "COMPLETION_BONUS")
        .limit(1)
        .single();

      if (!existing) {
        // Race condition prevention: Ignore error if concurrent insert violates unique index
        await supabase.from("score_events").insert({
          id: uuidv4(),
          player_id: player.id,
          type: "COMPLETION_BONUS",
          points: POINTS.COMPLETION_BONUS,
        });
      }
    }

    const round3 = stationPoints + bonusPoints + completionBonus;
    const round1 = ROUND1_SCORE[player.player_number] || 0;
    const round2 = ROUND2_SCORE[player.player_number] || 0;
    const total = round1 + round2 + round3;

    scores.push({
      playerId: player.id,
      playerNumber: player.player_number,
      playerName: player.name,
      round1,
      round2,
      round3,
      total,
      rank: 0,
      isDead: player.status === "DEAD" || player.status === "VOTED_OUT",
    });
  }

  // Sort by total descending, then round3, then round1 for tiebreakers
  scores.sort((a, b) => {
    if (b.total !== a.total) return b.total - a.total;
    if (b.round3 !== a.round3) return b.round3 - a.round3;
    return b.round1 - a.round1;
  });

  // Assign ranks
  scores.forEach((s, idx) => {
    s.rank = idx + 1;
  });

  return scores;
}

export async function getPlayerScore(playerId: string): Promise<PlayerScore | null> {
  const scores = await calculateRound3Scores();
  return scores.find((s) => s.playerId === playerId) || null;
}

export async function exportScores(): Promise<string> {
  const scores = await calculateRound3Scores();

  const header = "Rank,Player Number,Name,Round 1,Round 2,Round 3,Total,Status";
  const rows = scores.map(
    (s) =>
      `${s.rank},${s.playerNumber},${s.playerName},${s.round1},${s.round2},${s.round3},${s.total},${s.isDead ? "Eliminated" : "Active"}`
  );

  await logAuditEvent("SCORES_EXPORTED", "game", null, null, {
    total_players: scores.length,
  });

  return [header, ...rows].join("\n");
}
