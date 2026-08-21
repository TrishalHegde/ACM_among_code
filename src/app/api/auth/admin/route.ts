import { NextRequest, NextResponse } from "next/server";
import { signToken } from "@/lib/auth";

const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD;

export async function POST(request: NextRequest) {
  try {
    if (!ADMIN_PASSWORD) {
      return NextResponse.json(
        { error: "Server misconfiguration: ADMIN_PASSWORD not set" },
        { status: 500 }
      );
    }

    const { password } = await request.json();

    if (!password || password !== ADMIN_PASSWORD) {
      return NextResponse.json({ error: "Invalid password" }, { status: 401 });
    }

    const token = signToken(`admin:${Date.now()}`);
    return NextResponse.json({ token, role: "admin" });
  } catch {
    return NextResponse.json({ error: "Auth failed" }, { status: 500 });
  }
}
