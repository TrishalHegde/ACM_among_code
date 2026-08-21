import { NextResponse } from "next/server";
import { getActiveGame } from "@/lib/services/game";

export async function GET() {
  try {
    const game = await getActiveGame();
    return NextResponse.json({ game });
  } catch {
    return NextResponse.json({ error: "Failed" }, { status: 500 });
  }
}
