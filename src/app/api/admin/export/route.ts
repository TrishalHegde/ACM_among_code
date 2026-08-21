import { NextResponse } from "next/server";
import { exportScores } from "@/lib/services/scoring";

export async function GET() {
  try {
    const csv = await exportScores();
    return new NextResponse(csv, {
      headers: {
        "Content-Type": "text/csv",
        "Content-Disposition": `attachment; filename="among-code-scores-${new Date().toISOString().split("T")[0]}.csv"`,
      },
    });
  } catch {
    return NextResponse.json({ error: "Export failed" }, { status: 500 });
  }
}
