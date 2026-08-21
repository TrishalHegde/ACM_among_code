import { NextRequest, NextResponse } from "next/server";
import { verifySubmission } from "@/lib/services/submissions";
import { verifyAdminOrStationMasterToken } from "@/lib/auth";

export async function POST(request: NextRequest) {
  try {
    if (!verifyAdminOrStationMasterToken(request)) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { submissionId, status, points } = await request.json();

    if (!submissionId || !status) {
      return NextResponse.json(
        { error: "submissionId and status required" },
        { status: 400 }
      );
    }

    const submission = await verifySubmission(
      submissionId,
      status,
      points || 0,
      "admin"
    );

    return NextResponse.json({ submission });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
