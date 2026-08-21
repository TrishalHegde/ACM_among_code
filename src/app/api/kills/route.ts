import { NextRequest, NextResponse } from "next/server";
import { validateAndExecuteKill } from "@/lib/services/kills";
import { verifyStationMasterToken } from "@/lib/auth";

export async function POST(request: NextRequest) {
  try {
    if (!verifyStationMasterToken(request)) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { imposterId, victimId, stationId, verifierId } = await request.json();

    if (!imposterId || !victimId || !stationId || !verifierId) {
      return NextResponse.json(
        { error: "imposterId, victimId, stationId, and verifierId required" },
        { status: 400 }
      );
    }

    const kill = await validateAndExecuteKill(imposterId, victimId, stationId, verifierId);
    return NextResponse.json({ kill });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
