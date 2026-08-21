import { createServiceClient } from "@/lib/supabase/service";
import { Submission, VerificationStatus } from "@/lib/types";
import { logAuditEvent } from "./game";
import { v4 as uuidv4 } from "uuid";

export async function createSubmission(
  playerId: string,
  questionId: string,
  stationId: string,
  answer: string
): Promise<Submission> {
  const supabase = createServiceClient();

  const { data: existing } = await supabase
    .from("submissions")
    .select("id")
    .eq("player_id", playerId)
    .eq("question_id", questionId)
    .single();

  if (existing) {
    throw new Error("You have already submitted an answer for this question");
  }

  const { data, error } = await supabase
    .from("submissions")
    .insert({
      id: uuidv4(),
      player_id: playerId,
      question_id: questionId,
      station_id: stationId,
      answer,
      submitted_at: new Date().toISOString(),
      verification_status: "PENDING",
      points: 0,
    })
    .select()
    .single();

  if (error) throw new Error(`Failed to submit answer: ${error.message}`);

  await logAuditEvent("SUBMISSION_CREATED", "submission", data.id, playerId, {
    station_id: stationId,
    question_id: questionId,
  });

  return data as Submission;
}

export async function verifySubmission(
  submissionId: string,
  status: VerificationStatus,
  points: number,
  verifierId: string
): Promise<Submission> {
  const supabase = createServiceClient();

  const { data: submission, error: fetchError } = await supabase
    .from("submissions")
    .select("*")
    .eq("id", submissionId)
    .single();

  if (fetchError || !submission) {
    throw new Error("Submission not found");
  }

  const { data, error } = await supabase
    .from("submissions")
    .update({
      verification_status: status,
      points: status === "CORRECT" ? points : 0,
    })
    .eq("id", submissionId)
    .select()
    .single();

  if (error) throw new Error(`Failed to verify submission: ${error.message}`);

  // If correct, update player's questions_solved and record score event
  if (status === "CORRECT" && points > 0) {
    const { data: player } = await supabase
      .from("players")
      .select("questions_solved")
      .eq("id", submission.player_id)
      .single();

    if (player) {
      await supabase
        .from("players")
        .update({ questions_solved: player.questions_solved + 1 })
        .eq("id", submission.player_id);

      await supabase.from("score_events").insert({
        id: uuidv4(),
        player_id: submission.player_id,
        type: "STATION_CORRECT",
        points,
        source_id: submissionId,
      });

      // Check if imposter needs ability unlock
      const newSolved = player.questions_solved + 1;
      await checkAndUnlockAbilities(submission.player_id, newSolved);
    }
  }

  await logAuditEvent("SUBMISSION_VERIFIED", "submission", submissionId, verifierId, {
    status,
    points,
  });

  return data as Submission;
}

async function checkAndUnlockAbilities(playerId: string, questionsSolved: number): Promise<void> {
  const supabase = createServiceClient();

  // Check if player is an imposter
  const { data: player } = await supabase
    .from("players")
    .select("role")
    .eq("id", playerId)
    .single();

  if (!player || player.role !== "IMPOSTER") return;

  const thresholds = [2, 4];

  for (const threshold of thresholds) {
    if (questionsSolved >= threshold) {
      const abilityNum = threshold === 2 ? 1 : 2;
      await supabase
        .from("imposter_abilities")
        .update({
          status: "AVAILABLE",
          unlocked_at: new Date().toISOString(),
        })
        .eq("player_id", playerId)
        .eq("ability_number", abilityNum)
        .eq("status", "LOCKED");
    }
  }
}

export async function getSubmissionsForStation(
  stationId: string
): Promise<Submission[]> {
  const supabase = createServiceClient();
  const { data, error } = await supabase
    .from("submissions")
    .select("*")
    .eq("station_id", stationId)
    .order("submitted_at", { ascending: false });

  if (error) throw new Error(`Failed to fetch submissions: ${error.message}`);
  return (data || []) as Submission[];
}

export async function getSubmissionsByPlayer(
  playerId: string
): Promise<Submission[]> {
  const supabase = createServiceClient();
  const { data, error } = await supabase
    .from("submissions")
    .select("*")
    .eq("player_id", playerId)
    .order("submitted_at", { ascending: false });

  if (error) throw new Error(`Failed to fetch submissions: ${error.message}`);
  return (data || []) as Submission[];
}
