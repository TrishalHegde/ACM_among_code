-- Among Code - Round 3 Database Schema
-- Supabase has gen_random_uuid() built in

-- ============================================================
-- GAMES
-- ============================================================
CREATE TABLE games (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  status TEXT NOT NULL DEFAULT 'WAITING'
    CHECK (status IN ('WAITING','ROLE_ASSIGNED','RUNNING','PAUSED','ENDED')),
  current_phase TEXT
    CHECK (current_phase IN ('STATION_PHASE','MEETING','MOVEMENT')),
  current_cycle INT NOT NULL DEFAULT 0,
  current_station_code TEXT
    CHECK (current_station_code IN ('A','B','C','D')),
  started_at TIMESTAMPTZ,
  ended_at TIMESTAMPTZ,
  paused_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================
-- STATIONS (seeded)
-- ============================================================
CREATE TABLE stations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT NOT NULL UNIQUE CHECK (code IN ('A','B','C','D')),
  name TEXT NOT NULL,
  topic TEXT NOT NULL,
  sequence INT NOT NULL
);

INSERT INTO stations (code, name, topic, sequence) VALUES
  ('A', 'Station A', 'Stack / Queue', 1),
  ('B', 'Station B', 'Array / String', 2),
  ('C', 'Station C', 'Linked List', 3),
  ('D', 'Station D', 'Binary Tree', 4);

-- ============================================================
-- PLAYERS
-- ============================================================
CREATE TABLE players (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  player_number INT NOT NULL UNIQUE CHECK (player_number BETWEEN 1 AND 12),
  name TEXT NOT NULL DEFAULT '',
  role TEXT NOT NULL DEFAULT 'CREWMATE'
    CHECK (role IN ('CREWMATE','IMPOSTER')),
  status TEXT NOT NULL DEFAULT 'WAITING'
    CHECK (status IN ('WAITING','ACTIVE','INACTIVE','DEAD','VOTED_OUT','COMPLETED')),
  group_code TEXT NOT NULL
    CHECK (group_code IN ('A','B','C','D')),
  rotation_position INT NOT NULL DEFAULT 0,
  current_station_id UUID REFERENCES stations(id),
  questions_solved INT NOT NULL DEFAULT 0,
  connected BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================
-- STATION ASSIGNMENTS
-- ============================================================
CREATE TABLE station_assignments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  player_id UUID NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  station_id UUID NOT NULL REFERENCES stations(id),
  group_code TEXT NOT NULL CHECK (group_code IN ('A','B','C','D')),
  cycle_no INT NOT NULL CHECK (cycle_no BETWEEN 1 AND 4),
  active_at TIMESTAMPTZ,
  inactive_at TIMESTAMPTZ
);

CREATE INDEX idx_station_assignments_player ON station_assignments(player_id);
CREATE INDEX idx_station_assignments_station ON station_assignments(station_id);
CREATE INDEX idx_station_assignments_cycle ON station_assignments(cycle_no);

-- ============================================================
-- QUESTIONS
-- ============================================================
CREATE TABLE questions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  station_id UUID NOT NULL REFERENCES stations(id),
  question_text TEXT NOT NULL,
  answer_key TEXT NOT NULL,
  points INT NOT NULL DEFAULT 10,
  active BOOLEAN NOT NULL DEFAULT FALSE
);

-- ============================================================
-- SUBMISSIONS
-- ============================================================
CREATE TABLE submissions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  player_id UUID NOT NULL REFERENCES players(id),
  question_id UUID NOT NULL REFERENCES questions(id),
  station_id UUID NOT NULL REFERENCES stations(id),
  answer TEXT NOT NULL,
  submitted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  verification_status TEXT NOT NULL DEFAULT 'PENDING'
    CHECK (verification_status IN ('PENDING','CORRECT','INCORRECT')),
  points INT NOT NULL DEFAULT 0
);

CREATE INDEX idx_submissions_player ON submissions(player_id);
CREATE INDEX idx_submissions_station ON submissions(station_id);
CREATE UNIQUE INDEX idx_submissions_player_question ON submissions(player_id, question_id);

-- ============================================================
-- IMPOSTER ABILITIES
-- ============================================================
CREATE TABLE imposter_abilities (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  player_id UUID NOT NULL REFERENCES players(id),
  ability_number INT NOT NULL CHECK (ability_number BETWEEN 1 AND 2),
  unlocked_at TIMESTAMPTZ,
  used_at TIMESTAMPTZ,
  status TEXT NOT NULL DEFAULT 'LOCKED'
    CHECK (status IN ('LOCKED','AVAILABLE','USED')),
  UNIQUE (player_id, ability_number)
);

-- ============================================================
-- KILLS
-- ============================================================
CREATE TABLE kills (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  imposter_id UUID NOT NULL REFERENCES players(id),
  victim_id UUID NOT NULL REFERENCES players(id),
  station_id UUID NOT NULL REFERENCES stations(id),
  ability_id UUID NOT NULL REFERENCES imposter_abilities(id),
  confirmed_by UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================
-- MEETINGS
-- ============================================================
CREATE TABLE meetings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  meeting_number INT NOT NULL CHECK (meeting_number BETWEEN 1 AND 2),
  status TEXT NOT NULL DEFAULT 'DISCUSSION'
    CHECK (status IN ('DISCUSSION','VOTING','LOCKED','REVEALED')),
  opened_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  closed_at TIMESTAMPTZ
);

-- ============================================================
-- VOTES
-- ============================================================
CREATE TABLE votes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  meeting_id UUID NOT NULL REFERENCES meetings(id),
  voter_id UUID NOT NULL REFERENCES players(id),
  target_player_id UUID NOT NULL REFERENCES players(id),
  submitted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (meeting_id, voter_id)
);

-- ============================================================
-- SCORE EVENTS
-- ============================================================
CREATE TABLE score_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  player_id UUID NOT NULL REFERENCES players(id),
  type TEXT NOT NULL,
  points INT NOT NULL,
  source_id UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_score_events_player ON score_events(player_id);

-- ============================================================
-- AUDIT LOGS
-- ============================================================
CREATE TABLE audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id UUID,
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id UUID,
  metadata JSONB DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_audit_logs_action ON audit_logs(action);
CREATE INDEX idx_audit_logs_entity ON audit_logs(entity_type, entity_id);

-- ============================================================
-- RLS Policies (PostgreSQL / Supabase only — skipped for SQL Server)
-- ============================================================
-- ALTER TABLE players ENABLE ROW LEVEL SECURITY;
-- ALTER TABLE submissions ENABLE ROW LEVEL SECURITY;
-- ALTER TABLE meetings ENABLE ROW LEVEL SECURITY;
-- ALTER TABLE votes ENABLE ROW LEVEL SECURITY;
-- ALTER TABLE score_events ENABLE ROW LEVEL SECURITY;
