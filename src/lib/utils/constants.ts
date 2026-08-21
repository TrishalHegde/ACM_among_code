export const STATIONS = [
  { code: "A" as const, name: "Station A", topic: "Stack / Queue", sequence: 1 },
  { code: "B" as const, name: "Station B", topic: "Array / String", sequence: 2 },
  { code: "C" as const, name: "Station C", topic: "Linked List", sequence: 3 },
  { code: "D" as const, name: "Station D", topic: "Binary Tree", sequence: 4 },
] as const;

export const ROTATION: Record<string, string[]> = {
  A: ["A", "B", "C", "D"],
  B: ["B", "C", "D", "A"],
  C: ["C", "D", "A", "B"],
  D: ["D", "A", "B", "C"],
};

export const POINTS = {
  CORRECT_STATION: 10,
  INCORRECT_STATION: 0,
  CORRECT_VOTE: 10,
  WRONG_VOTE_IMPOSTER_BONUS: 10,
  KILL_BONUS: 5,
  COMPLETION_BONUS: 10,
} as const;

export const STATION_TIMER_SECONDS = 300;

export const STATION_WARNING_SECONDS = 240;

export const TOTAL_PLAYERS = 12;

export const TOTAL_GROUPS = 4;

export const PLAYERS_PER_GROUP = 3;

export const TOTAL_IMPOSTERS = 2;

export const KILL_UNLOCK_THRESHOLD_1 = 2;

export const KILL_UNLOCK_THRESHOLD_2 = 4;

export const KILLABLE_PLAYER_STATES = ["ACTIVE", "INACTIVE"] as const;

export const VOTABLE_PLAYER_STATES = [
  "WAITING",
  "ACTIVE",
  "INACTIVE",
  "DEAD",
] as const;

export const ROUND1_SCORE: Record<number, number> = {};

export const ROUND2_SCORE: Record<number, number> = {};
