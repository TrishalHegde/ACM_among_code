import { NextResponse } from "next/server";
import { getAllPlayers } from "@/lib/services/players";

export async function GET() {
  try {
    const players = await getAllPlayers();
    return NextResponse.json({ players });
  } catch {
    return NextResponse.json({ error: "Failed" }, { status: 500 });
  }
}
