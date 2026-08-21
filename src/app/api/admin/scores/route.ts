import { NextResponse } from "next/server";
import { calculateRound3Scores } from "@/lib/services/scoring";

export async function GET() {
  try {
    const scores = await calculateRound3Scores();
    return NextResponse.json({ scores });
  } catch {
    return NextResponse.json({ error: "Failed" }, { status: 500 });
  }
}
