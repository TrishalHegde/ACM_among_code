import { NextRequest, NextResponse } from "next/server";
import { getPlayerByNumber, updatePlayer } from "@/lib/services/players";
import { logAuditEvent } from "@/lib/services/game";
import { signToken } from "@/lib/auth";

export async function POST(request: NextRequest) {
  try {
    const { playerNumber } = await request.json();

    if (!playerNumber || typeof playerNumber !== "number") {
      return NextResponse.json(
        { error: "Valid player number required" },
        { status: 400 }
      );
    }

    if (playerNumber < 1 || playerNumber > 12) {
      return NextResponse.json(
        { error: "Player number must be between 1 and 12" },
        { status: 400 }
      );
    }

    const player = await getPlayerByNumber(playerNumber);
    if (!player) {
      return NextResponse.json(
        { error: "Player not found. Make sure the game has been initialized." },
        { status: 404 }
      );
    }

    await updatePlayer(player.id, { connected: true });

    await logAuditEvent("PLAYER_CONNECTED", "player", player.id, player.id, {
      player_number: playerNumber,
    });

    // Issue a signed token so API routes can verify the participant's identity
    const token = signToken(`player:${player.id}:${Date.now()}`);

    return NextResponse.json({
      token,
      player: {
        id: player.id,
        player_number: player.player_number,
        name: player.name,
      },
    });
  } catch (error) {
    return NextResponse.json(
      { error: "Authentication failed" },
      { status: 500 }
    );
  }
}
