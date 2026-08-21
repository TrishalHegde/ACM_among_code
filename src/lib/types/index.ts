export type GameStatus =
  | "WAITING"
  | "ROLE_ASSIGNED"
  | "RUNNING"
  | "PAUSED"
  | "ENDED";

export type GamePhase =
  | "STATION_PHASE"
  | "MEETING"
  | "MOVEMENT";

export type PlayerStatus =
  | "WAITING"
  | "ACTIVE"
  | "INACTIVE"
  | "DEAD"
  | "VOTED_OUT"
  | "COMPLETED";

export type PlayerRole = "CREWMATE" | "IMPOSTER";

export type StationCode = "A" | "B" | "C" | "D";

export type MeetingStatus =
  | "DISCUSSION"
  | "VOTING"
  | "LOCKED"
  | "REVEALED";

export type AbilityStatus = "LOCKED" | "AVAILABLE" | "USED";

export type VerificationStatus =
  | "PENDING"
  | "CORRECT"
  | "INCORRECT";

export type GroupCode = "A" | "B" | "C" | "D";

export interface Game {
  id: string;
  status: GameStatus;
  current_phase: GamePhase | null;
  current_cycle: number;
  current_station_code: StationCode | null;
  started_at: string | null;
  ended_at: string | null;
  paused_at: string | null;
  created_at: string;
}

export interface Player {
  id: string;
  player_number: number;
  name: string;
  role: PlayerRole;
  status: PlayerStatus;
  group_code: GroupCode;
  rotation_position: number;
  current_station_id: string | null;
  questions_solved: number;
  connected: boolean;
  created_at: string;
}

export interface Station {
  id: string;
  code: StationCode;
  name: string;
  topic: string;
  sequence: number;
}

export interface StationAssignment {
  id: string;
  player_id: string;
  station_id: string;
  group_code: GroupCode;
  cycle_no: number;
  active_at: string | null;
  inactive_at: string | null;
}

export interface Question {
  id: string;
  station_id: string;
  question_text: string;
  answer_key: string;
  points: number;
  active: boolean;
}

export interface Submission {
  id: string;
  player_id: string;
  question_id: string;
  station_id: string;
  answer: string;
  submitted_at: string;
  verification_status: VerificationStatus;
  points: number;
}

export interface ImposterAbility {
  id: string;
  player_id: string;
  ability_number: number;
  unlocked_at: string | null;
  used_at: string | null;
  status: AbilityStatus;
}

export interface Kill {
  id: string;
  imposter_id: string;
  victim_id: string;
  station_id: string;
  ability_id: string;
  confirmed_by: string;
  created_at: string;
}

export interface Meeting {
  id: string;
  meeting_number: number;
  status: MeetingStatus;
  opened_at: string;
  closed_at: string | null;
}

export interface Vote {
  id: string;
  meeting_id: string;
  voter_id: string;
  target_player_id: string;
  submitted_at: string;
}

export interface ScoreEvent {
  id: string;
  player_id: string;
  type: string;
  points: number;
  source_id: string | null;
  created_at: string;
}

export interface AuditLog {
  id: string;
  actor_id: string | null;
  action: string;
  entity_type: string;
  entity_id: string | null;
  metadata: Record<string, unknown>;
  created_at: string;
}
