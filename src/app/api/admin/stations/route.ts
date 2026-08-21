import { NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/service";

export async function GET() {
  try {
    const supabase = createServiceClient();
    const { data, error } = await supabase
      .from("stations")
      .select("*")
      .order("sequence");

    if (error) throw error;
    return NextResponse.json({ stations: data });
  } catch {
    return NextResponse.json({ error: "Failed" }, { status: 500 });
  }
}
