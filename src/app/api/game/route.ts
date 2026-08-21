import { NextRequest, NextResponse } from "next/server";
import { startGame, pauseGame, resumeGame, endGame, getActiveGame, logAuditEvent, updateGameState, createGame } from "@/lib/services/game";
import { initializePlayers, assignRoles, assignStationRotations } from "@/lib/services/players";
import { openMeeting, updateMeetingStatus, lockMeetingAndCalculate, getActiveMeeting } from "@/lib/services/meetings";
import { verifyAdminToken } from "@/lib/auth";

export async function POST(request: NextRequest) {
  try {
    if (!verifyAdminToken(request)) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const { action } = body;
    const game = await getActiveGame();

    switch (action) {
      case "initialize": {
        const { playerNumbers, names } = body;
        if (!playerNumbers || !Array.isArray(playerNumbers) || playerNumbers.length !== 12) {
          return NextResponse.json(
            { error: "Exactly 12 player numbers required" },
            { status: 400 }
          );
        }

        const players = await initializePlayers(playerNumbers, names || {});
        let targetGame = game;

        if (!game) {
          targetGame = await createGame();
          await assignStationRotations(targetGame.id);
          return NextResponse.json({ game: targetGame, players });
        }

        await assignStationRotations(game.id);
        return NextResponse.json({ game, players });
      }

      case "assign_roles": {
        const { imposterNumbers } = body;
        if (!imposterNumbers || !Array.isArray(imposterNumbers) || imposterNumbers.length !== 2) {
          return NextResponse.json(
            { error: "Exactly 2 imposter numbers required" },
            { status: 400 }
          );
        }

        const roles = await assignRoles(imposterNumbers);
        if (game) {
          await updateGameState(game.id, { status: "ROLE_ASSIGNED" });
        }
        return NextResponse.json({ roles });
      }

      case "start": {
        if (!game) {
          return NextResponse.json({ error: "No active game" }, { status: 404 });
        }
        if (game.status !== "ROLE_ASSIGNED") {
          return NextResponse.json({ error: "Cannot start game: Roles have not been assigned" }, { status: 400 });
        }
        const updated = await startGame(game.id);
        await logAuditEvent("GAME_STARTED", "game", game.id, null, {});
        return NextResponse.json({ game: updated });
      }

      case "pause": {
        if (!game) {
          return NextResponse.json({ error: "No active game" }, { status: 404 });
        }
        const updated = await pauseGame(game.id);
        await logAuditEvent("GAME_PAUSED", "game", game.id, null, {});
        return NextResponse.json({ game: updated });
      }

      case "resume": {
        if (!game) {
          return NextResponse.json({ error: "No active game" }, { status: 404 });
        }
        const updated = await resumeGame(game.id);
        await logAuditEvent("GAME_RESUMED", "game", game.id, null, {});
        return NextResponse.json({ game: updated });
      }

      case "end": {
        if (!game) {
          return NextResponse.json({ error: "No active game" }, { status: 404 });
        }
        const updated = await endGame(game.id);
        await logAuditEvent("GAME_ENDED", "game", game.id, null, {});
        return NextResponse.json({ game: updated });
      }

      case "open_meeting": {
        const { meetingNumber } = body;
        if (!meetingNumber) {
          return NextResponse.json({ error: "meetingNumber required" }, { status: 400 });
        }
        const meeting = await openMeeting(meetingNumber);
        if (game) {
          await updateGameState(game.id, { current_phase: "MEETING" });
        }
        await logAuditEvent("MEETING_OPENED", "meeting", meeting.id, null, {
          meeting_number: meetingNumber,
        });
        return NextResponse.json({ meeting });
      }

      case "start_voting": {
        let { meetingId } = body;
        if (meetingId === "latest") {
          const activeMeeting = await getActiveMeeting();
          if (!activeMeeting) return NextResponse.json({ error: "No active meeting found" }, { status: 404 });
          meetingId = activeMeeting.id;
        }
        if (!meetingId) {
          return NextResponse.json({ error: "meetingId required" }, { status: 400 });
        }
        const meeting = await updateMeetingStatus(meetingId, "VOTING");
        return NextResponse.json({ meeting });
      }

      case "lock_meeting": {
        let { meetingId } = body;
        if (meetingId === "latest") {
          const activeMeeting = await getActiveMeeting();
          if (!activeMeeting) return NextResponse.json({ error: "No active meeting found" }, { status: 404 });
          meetingId = activeMeeting.id;
        }
        if (!meetingId) {
          return NextResponse.json({ error: "meetingId required" }, { status: 400 });
        }
        const result = await lockMeetingAndCalculate(meetingId);
        if (game) {
          await updateGameState(game.id, { current_phase: "STATION_PHASE" });
        }
        return NextResponse.json(result);
      }

      case "next_cycle": {
        if (!game) {
          return NextResponse.json({ error: "No active game" }, { status: 404 });
        }
        const nextCycle = game.current_cycle + 1;
        if (nextCycle > 4) {
          const updated = await endGame(game.id);
          return NextResponse.json({ game: updated });
        }
        const stationOrder = ["A", "B", "C", "D"];
        const nextStation = stationOrder[Math.min(nextCycle - 1, 3)];
        const updated = await updateGameState(game.id, {
          current_cycle: nextCycle,
          current_station_code: nextStation,
          current_phase: "STATION_PHASE",
        });
        
        const { updatePlayerStations } = await import("@/lib/services/players");
        await updatePlayerStations(nextCycle);

        await logAuditEvent("CYCLE_ADVANCED", "game", game.id, null, { cycle: nextCycle });
        return NextResponse.json({ game: updated });
      }

      default:
        return NextResponse.json({ error: `Unknown action: ${action}` }, { status: 400 });
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
