import { NextRequest, NextResponse } from "next/server";
import { signToken } from "@/lib/auth";

// Passwords loaded from environment — never hardcoded in source
const STATION_PASSWORDS: Record<string, string | undefined> = {
  A: process.env.STATION_PASSWORD_A,
  B: process.env.STATION_PASSWORD_B,
  C: process.env.STATION_PASSWORD_C,
  D: process.env.STATION_PASSWORD_D,
};

export async function POST(request: NextRequest) {
  try {
    const { stationCode, password } = await request.json();

    if (!stationCode || !password) {
      return NextResponse.json(
        { error: "Station code and password required" },
        { status: 400 }
      );
    }

    const validPassword = STATION_PASSWORDS[stationCode as string];
    if (!validPassword) {
      return NextResponse.json(
        { error: "Invalid station code or server misconfiguration" },
        { status: 401 }
      );
    }

    if (password !== validPassword) {
      return NextResponse.json({ error: "Invalid credentials" }, { status: 401 });
    }

    const token = signToken(`station:${stationCode}:${Date.now()}`);
    return NextResponse.json({ token, stationCode, role: "station_master" });
  } catch {
    return NextResponse.json({ error: "Auth failed" }, { status: 500 });
  }
}
