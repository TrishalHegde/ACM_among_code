import { NextRequest, NextResponse } from "next/server";
import {
  openMeeting,
  updateMeetingStatus,
  lockMeetingAndCalculate,
  getActiveMeeting,
} from "@/lib/services/meetings";

export async function POST(request: NextRequest) {
  try {
    const { action, meetingId, meetingNumber } = await request.json();

    switch (action) {
      case "open": {
        if (!meetingNumber) {
          return NextResponse.json(
            { error: "meetingNumber required" },
            { status: 400 }
          );
        }
        const meeting = await openMeeting(meetingNumber);
        return NextResponse.json({ meeting });
      }

      case "start_voting": {
        if (!meetingId) {
          return NextResponse.json(
            { error: "meetingId required" },
            { status: 400 }
          );
        }
        const meeting = await updateMeetingStatus(meetingId, "VOTING");
        return NextResponse.json({ meeting });
      }

      case "lock": {
        if (!meetingId) {
          return NextResponse.json(
            { error: "meetingId required" },
            { status: 400 }
          );
        }
        const result = await lockMeetingAndCalculate(meetingId);
        return NextResponse.json(result);
      }

      case "reveal": {
        if (!meetingId) {
          return NextResponse.json(
            { error: "meetingId required" },
            { status: 400 }
          );
        }
        const meeting = await updateMeetingStatus(meetingId, "REVEALED");
        return NextResponse.json({ meeting });
      }

      case "get_active": {
        const active = await getActiveMeeting();
        return NextResponse.json({ meeting: active });
      }

      default:
        return NextResponse.json(
          { error: `Unknown action: ${action}` },
          { status: 400 }
        );
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
