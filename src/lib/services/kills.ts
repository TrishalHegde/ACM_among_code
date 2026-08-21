import { createServiceClient } from "@/lib/supabase/service";
import { Kill, ImposterAbility } from "@/lib/types";
import { logAuditEvent } from "./game";
import { v4 as uuidv4 } from "uuid";

export async function validateAndExecuteKill(
  imposterId: string,
  victimId: string,
  stationId: string,
  verifierId: string
): Promise<Kill> {
  const supabase = createServiceClient();

  // 1. Verify requester is an imposter
  const { data: imposter } = await supabase
    .from("players")
    .select("*")
    .eq("id", imposterId)
    .single();

  if (!imposter) throw new Error("Player not found");
  if (imposter.role !== "IMPOSTER") throw new Error("Only imposters can perform kills");
  if (imposter.status !== "ACTIVE" && imposter.status !== "INACTIVE") {
    throw new Error("Imposter is not eligible to kill");
  }

  // 2. Verify victim is a crewmate, alive, and at the same station
  const { data: victim } = await supabase
    .from("players")
    .select("*")
    .eq("id", victimId)
    .single();

  if (!victim) throw new Error("Target not found");
  if (victim.role !== "CREWMATE") throw new Error("Cannot target another imposter");
  if (victim.status === "DEAD" || victim.status === "VOTED_OUT") {
    throw new Error("Target is already eliminated");
  }

  // 3. Verify target is at the same station
  if (victim.current_station_id !== stationId) {
    throw new Error("Target must be at the same station");
  }

  // 4. Find available ability
  const { data: ability } = await supabase
    .from("imposter_abilities")
    .select("*")
    .eq("player_id", imposterId)
    .eq("status", "AVAILABLE")
    .order("ability_number", { ascending: true })
    .limit(1)
    .single();

  if (!ability) throw new Error("No kill abilities available");

  // 5. Execute the kill atomically (manual rollback pattern)
  const killId = uuidv4();

  // 5a. Create kill record
  const { data: kill, error } = await supabase
    .from("kills")
    .insert({
      id: killId,
      imposter_id: imposterId,
      victim_id: victimId,
      station_id: stationId,
      ability_id: ability.id,
      confirmed_by: verifierId,
    })
    .select()
    .single();

  if (error) throw new Error(`Failed to record kill: ${error.message}`);

  // 5b. Mark ability as used
  const { error: abilityError } = await supabase
    .from("imposter_abilities")
    .update({
      status: "USED",
      used_at: new Date().toISOString(),
    })
    .eq("id", ability.id);

  if (abilityError) {
    // Rollback kill record
    await supabase.from("kills").delete().eq("id", killId);
    throw new Error(`Failed to consume ability: ${abilityError.message}`);
  }

  // 5c. Mark victim as dead
  const { error: playerError } = await supabase
    .from("players")
    .update({ status: "DEAD" })
    .eq("id", victimId);

  if (playerError) {
    // Rollback ability and kill record
    await supabase.from("imposter_abilities").update({ status: "AVAILABLE", used_at: null }).eq("id", ability.id);
    await supabase.from("kills").delete().eq("id", killId);
    throw new Error(`Failed to update player status: ${playerError.message}`);
  }

  // Award kill bonus
  await supabase.from("score_events").insert({
    id: uuidv4(),
    player_id: imposterId,
    type: "KILL_BONUS",
    points: 5,
    source_id: killId,
  });

  await logAuditEvent("KILL_EXECUTED", "kill", killId, verifierId, {
    imposter_id: imposterId,
    victim_id: victimId,
    station_id: stationId,
  });

  return kill as Kill;
}

export async function getAvailableAbilities(
  playerId: string
): Promise<ImposterAbility[]> {
  const supabase = createServiceClient();
  const { data, error } = await supabase
    .from("imposter_abilities")
    .select("*")
    .eq("player_id", playerId)
    .order("ability_number");

  if (error) throw new Error(`Failed to fetch abilities: ${error.message}`);
  return (data || []) as ImposterAbility[];
}

export async function getKills(): Promise<Kill[]> {
  const supabase = createServiceClient();
  const { data, error } = await supabase
    .from("kills")
    .select("*")
    .order("created_at", { ascending: false });

  if (error) throw new Error(`Failed to fetch kills: ${error.message}`);
  return (data || []) as Kill[];
}
