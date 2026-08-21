import { NextRequest, NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/service";

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const stationId = searchParams.get("stationId");

    if (!stationId) {
      return NextResponse.json({ error: "stationId required" }, { status: 400 });
    }

    const supabase = createServiceClient();

    const { data, error } = await supabase
      .from("submissions")
      .select("id, player_id, answer, verification_status, submitted_at")
      .eq("station_id", stationId)
      .order("submitted_at", { ascending: false });

    if (error) throw error;

    return NextResponse.json({ submissions: data || [] });
  } catch {
    return NextResponse.json({ error: "Failed" }, { status: 500 });
  }
}
