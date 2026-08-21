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
      .from("questions")
      .select("id, question_text, answer_key, active")
      .eq("station_id", stationId)
      .order("created_at", { ascending: false });

    if (error) throw error;

    return NextResponse.json({ questions: data || [] });
  } catch {
    return NextResponse.json({ error: "Failed" }, { status: 500 });
  }
}
