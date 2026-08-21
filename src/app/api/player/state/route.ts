import { NextRequest, NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/service";
import { getPlayerStationForCycle } from "@/lib/services/players";

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const playerId = searchParams.get("playerId");

    if (!playerId) {
      return NextResponse.json({ error: "playerId required" }, { status: 400 });
    }

    const supabase = createServiceClient();

    const { data: player, error: playerError } = await supabase
      .from("players")
      .select("*")
      .eq("id", playerId)
      .single();

    if (playerError || !player) {
      return NextResponse.json({ error: "Player not found" }, { status: 404 });
    }

    // Get active game
    const { data: game } = await supabase
      .from("games")
      .select("status, current_phase, current_cycle, current_station_code, started_at, ended_at")
      .in("status", ["WAITING", "ROLE_ASSIGNED", "RUNNING", "PAUSED", "ENDED"])
      .order("created_at", { ascending: false })
      .limit(1)
      .single();

    // Resolve accurate station ID from assignments
    if (game && game.current_cycle) {
      const stationInfo = await getPlayerStationForCycle(player.id, game.current_cycle);
      if (stationInfo) {
        player.current_station_id = stationInfo.stationId;
      }
    }

    // Get current question if at a station
    let question = null;
    if (game && player.current_station_id && game.current_phase === "STATION_PHASE") {
      const { data: q } = await supabase
        .from("questions")
        .select("id, question_text, active")
        .eq("station_id", player.current_station_id)
        .eq("active", true)
        .order("created_at", { ascending: false })
        .limit(1)
        .single();

      question = q;
    }

    // Get active meeting if any
    let meeting = null;
    if (game?.current_phase === "MEETING") {
      const { data: m } = await supabase
        .from("meetings")
        .select("id, meeting_number, status")
        .in("status", ["DISCUSSION", "VOTING"])
        .order("opened_at", { ascending: false })
        .limit(1)
        .single();

      meeting = m;

      // Get eligible players for voting
      if (meeting && meeting.status === "VOTING") {
        const { data: eligible } = await supabase
          .from("players")
          .select("id, player_number, name")
          .not("status", "eq", "VOTED_OUT")
          .order("player_number");

        return NextResponse.json({
          player,
          game,
          question,
          meeting: { ...meeting, eligiblePlayers: eligible || [] },
        });
      }
    }

    return NextResponse.json({ player, game, question, meeting });
  } catch (error) {
    return NextResponse.json(
      { error: "Failed to fetch state" },
      { status: 500 }
    );
  }
}
