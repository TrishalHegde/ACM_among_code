import { NextRequest, NextResponse } from "next/server";
import { castVote } from "@/lib/services/meetings";
import { verifyParticipantToken } from "@/lib/auth";

export async function POST(request: NextRequest) {
  try {
    const tokenPlayerId = verifyParticipantToken(request);
    if (!tokenPlayerId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { meetingId, voterId, targetPlayerId } = await request.json();

    if (voterId !== tokenPlayerId) {
      return NextResponse.json({ error: "Unauthorized: Cannot vote as another player" }, { status: 403 });
    }

    if (!meetingId || !voterId || !targetPlayerId) {
      return NextResponse.json(
        { error: "meetingId, voterId, and targetPlayerId required" },
        { status: 400 }
      );
    }

    const vote = await castVote(meetingId, voterId, targetPlayerId);
    return NextResponse.json({ vote });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
