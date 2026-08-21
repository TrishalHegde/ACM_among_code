import { NextRequest, NextResponse } from "next/server";
import { createSubmission } from "@/lib/services/submissions";
import { verifyParticipantToken } from "@/lib/auth";

export async function POST(request: NextRequest) {
  try {
    const tokenPlayerId = verifyParticipantToken(request);
    if (!tokenPlayerId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { playerId, questionId, stationId, answer } = await request.json();

    if (playerId !== tokenPlayerId) {
      return NextResponse.json({ error: "Unauthorized: Cannot submit for another player" }, { status: 403 });
    }

    if (!playerId || !questionId || !stationId || !answer) {
      return NextResponse.json(
        { error: "playerId, questionId, stationId, and answer required" },
        { status: 400 }
      );
    }

    const submission = await createSubmission(playerId, questionId, stationId, answer);
    return NextResponse.json({ submission });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
