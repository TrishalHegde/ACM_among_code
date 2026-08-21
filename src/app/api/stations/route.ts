import { NextRequest, NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/service";
import { logAuditEvent } from "@/lib/services/game";

import { verifyAdminToken } from "@/lib/auth";

export async function POST(request: NextRequest) {
  try {
    if (!verifyAdminToken(request)) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { action, stationId, stationCode, questionText, answerKey } = await request.json();
    const supabase = createServiceClient();

    switch (action) {
      case "release_question": {
        if ((!stationId && !stationCode) || !questionText || !answerKey) {
          return NextResponse.json(
            { error: "stationId or stationCode, questionText, and answerKey required" },
            { status: 400 }
          );
        }

        let targetStationId = stationId;
        if (!targetStationId && stationCode) {
          const { data: station } = await supabase.from("stations").select("id").eq("code", stationCode).single();
          if (!station) return NextResponse.json({ error: "Station not found" }, { status: 404 });
          targetStationId = station.id;
        }

        const { data, error } = await supabase
          .from("questions")
          .insert({
            station_id: targetStationId,
            question_text: questionText,
            answer_key: answerKey,
            points: 10,
            active: true,
          })
          .select()
          .single();

        if (error) throw error;

        await logAuditEvent("QUESTION_RELEASED", "question", data.id, null, {
          station_id: targetStationId,
        });

        return NextResponse.json({ question: data });
      }

      case "activate_players": {
        if (!stationId) {
          return NextResponse.json(
            { error: "stationId required" },
            { status: 400 }
          );
        }

        // Get current cycle
        const { data: game } = await supabase
          .from("games")
          .select("current_cycle")
          .in("status", ["RUNNING", "PAUSED"])
          .order("created_at", { ascending: false })
          .limit(1)
          .single();

        if (!game) {
          return NextResponse.json({ error: "No active game" }, { status: 404 });
        }

        // Activate players at this station
        const { data: assignments } = await supabase
          .from("station_assignments")
          .select("player_id")
          .eq("station_id", stationId)
          .eq("cycle_no", game.current_cycle)
          .is("inactive_at", null);

        if (assignments?.length) {
          const playerIds = assignments.map((a) => a.player_id);
          await supabase
            .from("players")
            .update({ status: "ACTIVE", current_station_id: stationId })
            .in("id", playerIds)
            .neq("status", "DEAD")
            .neq("status", "VOTED_OUT");
        }

        return NextResponse.json({
          activated: assignments?.length || 0,
        });
      }

      case "deactivate_players": {
        if (!stationId) {
          return NextResponse.json(
            { error: "stationId required" },
            { status: 400 }
          );
        }

        const { data: activePlayers } = await supabase
          .from("players")
          .select("id")
          .eq("current_station_id", stationId)
          .eq("status", "ACTIVE");

        if (activePlayers?.length) {
          await supabase
            .from("players")
            .update({ status: "INACTIVE", current_station_id: null })
            .in("id", activePlayers.map((p) => p.id));

          // Mark assignment as inactive
          await supabase
            .from("station_assignments")
            .update({ inactive_at: new Date().toISOString() })
            .eq("station_id", stationId)
            .is("inactive_at", null);
        }

        return NextResponse.json({
          deactivated: activePlayers?.length || 0,
        });
      }

      default:
        return NextResponse.json(
          { error: `Unknown action: ${action}` },
          { status: 400 }
        );
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
