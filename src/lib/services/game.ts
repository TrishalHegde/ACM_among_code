import { createServiceClient } from "@/lib/supabase/service";
import { Game, GameStatus, GamePhase } from "@/lib/types";
import { v4 as uuidv4 } from "uuid";

export async function getActiveGame(): Promise<Game | null> {
  const supabase = createServiceClient();
  const { data, error } = await supabase
    .from("games")
    .select("*")
    .in("status", ["WAITING", "ROLE_ASSIGNED", "RUNNING", "PAUSED"])
    .order("created_at", { ascending: false })
    .limit(1)
    .single();

  if (error || !data) return null;
  return data as Game;
}

export async function getGameById(id: string): Promise<Game | null> {
  const supabase = createServiceClient();
  const { data, error } = await supabase
    .from("games")
    .select("*")
    .eq("id", id)
    .single();

  if (error || !data) return null;
  return data as Game;
}

export async function createGame(): Promise<Game> {
  const supabase = createServiceClient();
  const { data, error } = await supabase
    .from("games")
    .insert({ id: uuidv4(), status: "WAITING" })
    .select()
    .single();

  if (error) throw new Error(`Failed to create game: ${error.message}`);
  return data as Game;
}

export async function updateGameState(
  gameId: string,
  updates: { status?: GameStatus; current_phase?: GamePhase | null; current_cycle?: number; current_station_code?: string | null; started_at?: string; ended_at?: string; paused_at?: string | null }
): Promise<Game> {
  const supabase = createServiceClient();
  const { data, error } = await supabase
    .from("games")
    .update(updates)
    .eq("id", gameId)
    .select()
    .single();

  if (error) throw new Error(`Failed to update game: ${error.message}`);
  return data as Game;
}

export async function startGame(gameId: string): Promise<Game> {
  return updateGameState(gameId, {
    status: "RUNNING",
    current_phase: "STATION_PHASE",
    current_cycle: 1,
    current_station_code: "A",
    started_at: new Date().toISOString(),
  });
}

export async function pauseGame(gameId: string): Promise<Game> {
  return updateGameState(gameId, {
    status: "PAUSED",
    paused_at: new Date().toISOString(),
  });
}

export async function resumeGame(gameId: string): Promise<Game> {
  return updateGameState(gameId, {
    status: "RUNNING",
    paused_at: null,
  });
}

export async function endGame(gameId: string): Promise<Game> {
  return updateGameState(gameId, {
    status: "ENDED",
    ended_at: new Date().toISOString(),
  });
}

export async function logAuditEvent(
  action: string,
  entityType: string,
  entityId: string | null,
  actorId: string | null,
  metadata: Record<string, unknown> = {}
): Promise<void> {
  const supabase = createServiceClient();
  await supabase.from("audit_logs").insert({
    action,
    entity_type: entityType,
    entity_id: entityId,
    actor_id: actorId,
    metadata,
  });
}
