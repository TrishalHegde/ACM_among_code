import { createServiceClient } from "@/lib/supabase/service";
import { Player, PlayerRole, GroupCode } from "@/lib/types";
import { ROTATION } from "@/lib/utils/constants";
import { logAuditEvent } from "./game";
import { v4 as uuidv4 } from "uuid";

export async function getAllPlayers(): Promise<Player[]> {
  const supabase = createServiceClient();
  const { data, error } = await supabase
    .from("players")
    .select("*")
    .order("player_number", { ascending: true });

  if (error) throw new Error(`Failed to fetch players: ${error.message}`);
  return (data || []) as Player[];
}

export async function getPlayerByNumber(playerNumber: number): Promise<Player | null> {
  const supabase = createServiceClient();
  const { data, error } = await supabase
    .from("players")
    .select("*")
    .eq("player_number", playerNumber)
    .single();

  if (error || !data) return null;
  return data as Player;
}

export async function getPlayerById(id: string): Promise<Player | null> {
  const supabase = createServiceClient();
  const { data, error } = await supabase
    .from("players")
    .select("*")
    .eq("id", id)
    .single();

  if (error || !data) return null;
  return data as Player;
}

export async function updatePlayer(
  playerId: string,
  updates: Partial<Pick<Player, "status" | "role" | "current_station_id" | "questions_solved" | "connected" | "name" | "group_code" | "rotation_position">>
): Promise<Player> {
  const supabase = createServiceClient();
  const { data, error } = await supabase
    .from("players")
    .update(updates)
    .eq("id", playerId)
    .select()
    .single();

  if (error) throw new Error(`Failed to update player: ${error.message}`);
  return data as Player;
}

export async function initializePlayers(
  playerNumbers: number[],
  names: Record<number, string> = {}
): Promise<Player[]> {
  const supabase = createServiceClient();
  const groups: GroupCode[] = ["A", "B", "C", "D"];

  // Fetch existing players to preserve their IDs and avoid FK constraint errors
  const { data: existingPlayers } = await supabase.from("players").select("id, player_number");
  const existingIdMap = new Map((existingPlayers || []).map(p => [p.player_number, p.id]));

  const players = playerNumbers.map((num, idx) => ({
    id: existingIdMap.get(num) || uuidv4(),
    player_number: num,
    name: names[num] || `Player ${num}`,
    role: "CREWMATE" as PlayerRole,
    status: "WAITING" as const,
    group_code: groups[idx % 4],
    rotation_position: Math.floor(idx / 4),
    questions_solved: 0,
    connected: false,
  }));

  const { data, error } = await supabase
    .from("players")
    .upsert(players, { onConflict: "player_number" })
    .select();

  if (error) throw new Error(`Failed to initialize players: ${error.message}`);
  return (data || []) as Player[];
}

export async function assignRoles(
  imposterNumbers: number[]
): Promise<{ imposterIds: string[]; crewmateIds: string[] }> {
  const supabase = createServiceClient();
  const players = await getAllPlayers();

  if (imposterNumbers.length !== 2) {
    throw new Error("Exactly 2 imposters must be selected");
  }

  const updates = players.map((p) => ({
    player_number: p.player_number,
    role: imposterNumbers.includes(p.player_number) ? "IMPOSTER" : "CREWMATE",
    status: "WAITING" as const,
  }));

  const { error } = await supabase.from("players").upsert(updates, {
    onConflict: "player_number",
  });

  if (error) throw new Error(`Failed to assign roles: ${error.message}`);

  const imposterPlayers = players.filter((p) =>
    imposterNumbers.includes(p.player_number)
  );
  const crewmatePlayers = players.filter(
    (p) => !imposterNumbers.includes(p.player_number)
  );

  // FIX #9: Delete old imposter abilities before creating new ones to avoid duplicates
  const allPlayerIds = players.map((p) => p.id);
  await supabase
    .from("imposter_abilities")
    .delete()
    .in("player_id", allPlayerIds);

  // Create fresh imposter abilities for the newly assigned imposters
  const abilityRows = imposterPlayers.flatMap((imposter) => [
    {
      id: uuidv4(),
      player_id: imposter.id,
      ability_number: 1,
      status: "LOCKED",
    },
    {
      id: uuidv4(),
      player_id: imposter.id,
      ability_number: 2,
      status: "LOCKED",
    },
  ]);

  const { error: abilityError } = await supabase
    .from("imposter_abilities")
    .insert(abilityRows);

  if (abilityError) throw new Error(`Failed to create imposter abilities: ${abilityError.message}`);

  await logAuditEvent("ROLES_ASSIGNED", "game", null, null, {
    imposter_numbers: imposterNumbers,
  });

  return {
    imposterIds: imposterPlayers.map((p) => p.id),
    crewmateIds: crewmatePlayers.map((p) => p.id),
  };
}

export async function assignStationRotations(gameId: string): Promise<void> {
  const supabase = createServiceClient();
  const players = await getAllPlayers();

  // Fetch station IDs from database
  const { data: dbStations } = await supabase.from("stations").select("id, code");
  if (!dbStations) throw new Error("Stations not found in database");
  const stationMap = Object.fromEntries(dbStations.map((s) => [s.code, s.id]));

  const assignments = [];

  for (const player of players) {
    const rotation = ROTATION[player.group_code];
    for (let cycle = 0; cycle < rotation.length; cycle++) {
      const stationCode = rotation[cycle];
      assignments.push({
        id: uuidv4(),
        player_id: player.id,
        station_id: stationMap[stationCode],
        group_code: player.group_code,
        cycle_no: cycle + 1,
      });
    }
  }

  // Delete existing assignments for all players to avoid duplicates
  const playerIds = players.map(p => p.id);
  if (playerIds.length > 0) {
    await supabase.from("station_assignments").delete().in("player_id", playerIds);
  }

  // Insert the fresh assignments
  const { error } = await supabase
    .from("station_assignments")
    .insert(assignments);

  if (error) throw new Error(`Failed to assign rotations: ${error.message}`);

  await logAuditEvent("ROTATIONS_ASSIGNED", "game", gameId, null, {
    total_assignments: assignments.length,
  });
}

/**
 * FIX #20: Update all players' current_station_id based on the current game cycle.
 * Called whenever the cycle advances.
 */
export async function updatePlayerStations(cycle: number): Promise<void> {
  const supabase = createServiceClient();
  const players = await getAllPlayers();

  for (const player of players) {
    // Find the station assignment for this player and cycle
    const { data: assignment } = await supabase
      .from("station_assignments")
      .select("station_id")
      .eq("player_id", player.id)
      .eq("cycle_no", cycle)
      .single();

    if (assignment) {
      await supabase
        .from("players")
        .update({ current_station_id: assignment.station_id })
        .eq("id", player.id);
    }
  }
}

export async function getPlayerStationForCycle(
  playerId: string,
  cycle: number
): Promise<{ stationId: string; stationCode: string } | null> {
  const supabase = createServiceClient();

  // Fetch assignment and join station info separately (safer than Supabase join syntax)
  const { data: assignment, error: assignError } = await supabase
    .from("station_assignments")
    .select("station_id")
    .eq("player_id", playerId)
    .eq("cycle_no", cycle)
    .single();

  if (assignError || !assignment) return null;

  const { data: station, error: stationError } = await supabase
    .from("stations")
    .select("code")
    .eq("id", assignment.station_id)
    .single();

  if (stationError || !station) return null;

  return {
    stationId: assignment.station_id,
    stationCode: station.code,
  };
}

export async function getPlayersAtStation(stationId: string): Promise<Player[]> {
  const supabase = createServiceClient();

  const game = await supabase
    .from("games")
    .select("current_cycle")
    .in("status", ["RUNNING", "PAUSED"])
    .order("created_at", { ascending: false })
    .limit(1)
    .single();

  if (!game.data) return [];

  const { data: assignments, error } = await supabase
    .from("station_assignments")
    .select("player_id")
    .eq("station_id", stationId)
    .eq("cycle_no", game.data.current_cycle)
    .is("inactive_at", null);

  if (error || !assignments?.length) return [];

  const playerIds = assignments.map((a) => a.player_id);
  const { data: players } = await supabase
    .from("players")
    .select("*")
    .in("id", playerIds)
    .order("player_number");

  return (players || []) as Player[];
}
