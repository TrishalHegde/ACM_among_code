import { createServiceClient } from "@/lib/supabase/service";

export function createRealtimeClient() {
  return createServiceClient();
}

export type RealtimeChannel = ReturnType<
  ReturnType<typeof createServiceClient>["channel"]
>;

export async function subscribeToGameEvents(
  callback: (event: string, payload: Record<string, unknown>) => void
) {
  const supabase = createServiceClient();

  const channel = supabase
    .channel("game-events")
    .on(
      "postgres_changes",
      { event: "*", schema: "public", table: "players" },
      (payload) => callback("player.updated", payload)
    )
    .on(
      "postgres_changes",
      { event: "*", schema: "public", table: "games" },
      (payload) => callback("game.updated", payload)
    )
    .on(
      "postgres_changes",
      { event: "*", schema: "public", table: "submissions" },
      (payload) => callback("submission.created", payload)
    )
    .on(
      "postgres_changes",
      { event: "*", schema: "public", table: "meetings" },
      (payload) => callback("meeting.updated", payload)
    )
    .on(
      "postgres_changes",
      { event: "*", schema: "public", table: "votes" },
      (payload) => callback("vote.cast", payload)
    )
    .on(
      "postgres_changes",
      { event: "*", schema: "public", table: "kills" },
      (payload) => callback("player.killed", payload)
    )
    .subscribe();

  return channel;
}
