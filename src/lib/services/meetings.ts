import { createServiceClient } from "@/lib/supabase/service";
import { Meeting, Vote, MeetingStatus } from "@/lib/types";
import { POINTS, VOTABLE_PLAYER_STATES } from "@/lib/utils/constants";
import { logAuditEvent } from "./game";
import { v4 as uuidv4 } from "uuid";

export async function openMeeting(meetingNumber: number): Promise<Meeting> {
  const supabase = createServiceClient();

  const { data, error } = await supabase
    .from("meetings")
    .insert({
      id: uuidv4(),
      meeting_number: meetingNumber,
      status: "DISCUSSION",
      opened_at: new Date().toISOString(),
    })
    .select()
    .single();

  if (error) throw new Error(`Failed to open meeting: ${error.message}`);

  await logAuditEvent("MEETING_OPENED", "meeting", data.id, null, {
    meeting_number: meetingNumber,
  });

  return data as Meeting;
}

export async function updateMeetingStatus(
  meetingId: string,
  status: MeetingStatus
): Promise<Meeting> {
  const supabase = createServiceClient();

  const updates: Partial<Meeting> = { status };
  if (status === "LOCKED" || status === "REVEALED") {
    updates.closed_at = new Date().toISOString();
  }

  const { data, error } = await supabase
    .from("meetings")
    .update(updates)
    .eq("id", meetingId)
    .select()
    .single();

  if (error) throw new Error(`Failed to update meeting: ${error.message}`);
  return data as Meeting;
}

export async function castVote(
  meetingId: string,
  voterId: string,
  targetPlayerId: string
): Promise<Vote> {
  const supabase = createServiceClient();

  // Verify voter hasn't already voted
  const { data: existing } = await supabase
    .from("votes")
    .select("id")
    .eq("meeting_id", meetingId)
    .eq("voter_id", voterId)
    .single();

  if (existing) {
    throw new Error("You have already voted in this meeting");
  }

  // Verify meeting is in VOTING status
  const { data: meeting } = await supabase
    .from("meetings")
    .select("status")
    .eq("id", meetingId)
    .single();

  if (!meeting || meeting.status !== "VOTING") {
    throw new Error("Voting is not currently open");
  }

  // Verify voter is eligible (not VOTED_OUT)
  const { data: voter } = await supabase
    .from("players")
    .select("status")
    .eq("id", voterId)
    .single();

  if (!voter || !VOTABLE_PLAYER_STATES.includes(voter.status as any)) {
    throw new Error("You are not eligible to vote");
  }

  // Verify target is valid (not the voter, exists, and alive/not voted out)
  if (voterId === targetPlayerId) {
    throw new Error("Cannot vote for yourself");
  }

  const { data: target } = await supabase
    .from("players")
    .select("status")
    .eq("id", targetPlayerId)
    .single();

  if (!target || target.status === "VOTED_OUT") {
    throw new Error("Invalid vote target");
  }

  const { data, error } = await supabase
    .from("votes")
    .insert({
      id: uuidv4(),
      meeting_id: meetingId,
      voter_id: voterId,
      target_player_id: targetPlayerId,
      submitted_at: new Date().toISOString(),
    })
    .select()
    .single();

  if (error) throw new Error(`Failed to cast vote: ${error.message}`);

  await logAuditEvent("VOTE_CAST", "vote", data.id, voterId, {
    meeting_id: meetingId,
    target_id: targetPlayerId,
  });

  return data as Vote;
}

export async function lockMeetingAndCalculate(
  meetingId: string
): Promise<{ eliminatedPlayerId: string | null; voterBonuses: { playerId: string; points: number }[] }> {
  const supabase = createServiceClient();

  // Lock the meeting
  await updateMeetingStatus(meetingId, "LOCKED");

  // Count votes
  const { data: votes } = await supabase
    .from("votes")
    .select("target_player_id, voter_id")
    .eq("meeting_id", meetingId);

  if (!votes || votes.length === 0) {
    return { eliminatedPlayerId: null, voterBonuses: [] };
  }

  // Tally votes
  const tally: Record<string, number> = {};
  for (const vote of votes) {
    tally[vote.target_player_id] = (tally[vote.target_player_id] || 0) + 1;
  }

  // Find highest voted
  let maxVotes = 0;
  let eliminatedPlayerId: string | null = null;
  let tieCount = 0;

  for (const [playerId, count] of Object.entries(tally)) {
    if (count > maxVotes) {
      maxVotes = count;
      eliminatedPlayerId = playerId;
      tieCount = 1;
    } else if (count === maxVotes) {
      tieCount++;
    }
  }

  // Handle tie - no elimination
  if (tieCount > 1) {
    return { eliminatedPlayerId: null, voterBonuses: [] };
  }

  if (!eliminatedPlayerId) {
    return { eliminatedPlayerId: null, voterBonuses: [] };
  }

  // Get eliminated player's role
  const { data: eliminatedPlayer } = await supabase
    .from("players")
    .select("role")
    .eq("id", eliminatedPlayerId)
    .single();

  const voterBonuses: { playerId: string; points: number }[] = [];

  if (eliminatedPlayer?.role === "IMPOSTER") {
    // Voters who voted correctly get +10
    const correctVoters = votes
      .filter((v) => v.target_player_id === eliminatedPlayerId)
      .map((v) => v.voter_id);

    for (const voterId of correctVoters) {
      voterBonuses.push({ playerId: voterId, points: POINTS.CORRECT_VOTE });
      await supabase.from("score_events").insert({
        id: uuidv4(),
        player_id: voterId,
        type: "CORRECT_VOTE",
        points: POINTS.CORRECT_VOTE,
        source_id: meetingId,
      });
    }
  } else {
    // Eliminated crewmate — surviving imposters get +10
    const { data: imposters } = await supabase
      .from("players")
      .select("id")
      .eq("role", "IMPOSTER")
      .neq("id", eliminatedPlayerId)
      .neq("status", "DEAD")
      .neq("status", "VOTED_OUT");

    if (imposters) {
      for (const imposter of imposters) {
        voterBonuses.push({ playerId: imposter.id, points: POINTS.WRONG_VOTE_IMPOSTER_BONUS });
        await supabase.from("score_events").insert({
          id: uuidv4(),
          player_id: imposter.id,
          type: "WRONG_VOTE_IMPOSTER_BONUS",
          points: POINTS.WRONG_VOTE_IMPOSTER_BONUS,
          source_id: meetingId,
        });
      }
    }
  }

  // Mark eliminated player
  await supabase
    .from("players")
    .update({ status: "VOTED_OUT" })
    .eq("id", eliminatedPlayerId);

  await logAuditEvent("MEETING_LOCKED", "meeting", meetingId, null, {
    eliminated: eliminatedPlayerId,
    vote_tally: tally,
  });

  return { eliminatedPlayerId, voterBonuses };
}

export async function getActiveMeeting(): Promise<Meeting | null> {
  const supabase = createServiceClient();
  const { data, error } = await supabase
    .from("meetings")
    .select("*")
    .in("status", ["DISCUSSION", "VOTING"])
    .order("opened_at", { ascending: false })
    .limit(1)
    .single();

  if (error || !data) return null;
  return data as Meeting;
}

export async function getMeetingVotes(
  meetingId: string
): Promise<Vote[]> {
  const supabase = createServiceClient();
  const { data, error } = await supabase
    .from("votes")
    .select("*")
    .eq("meeting_id", meetingId);

  if (error) throw new Error(`Failed to fetch votes: ${error.message}`);
  return (data || []) as Vote[];
}
