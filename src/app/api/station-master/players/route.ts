import { NextRequest, NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/service";

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const stationId = searchParams.get("stationId");

    if (!stationId) {
      return NextResponse.json({ error: "stationId required" }, { status: 400 });
    }

    const supabase = createServiceClient();

    // Get current cycle
    const { data: game } = await supabase
      .from("games")
      .select("current_cycle")
      .in("status", ["RUNNING", "PAUSED"])
      .order("created_at", { ascending: false })
      .limit(1)
      .single();

    if (!game) {
      return NextResponse.json({ players: [] });
    }

    // Get assignments for this station and cycle
    const { data: assignments } = await supabase
      .from("station_assignments")
      .select("player_id")
      .eq("station_id", stationId)
      .eq("cycle_no", game.current_cycle)
      .is("inactive_at", null);

    if (!assignments?.length) {
      return NextResponse.json({ players: [] });
    }

    const playerIds = assignments.map((a) => a.player_id);

    const { data: players } = await supabase
      .from("players")
      .select("id, player_number, name, status, questions_solved, group_code")
      .in("id", playerIds)
      .order("player_number");

    return NextResponse.json({ players: players || [] });
  } catch {
    return NextResponse.json({ error: "Failed" }, { status: 500 });
  }
}
