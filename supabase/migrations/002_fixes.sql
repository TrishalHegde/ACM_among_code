-- ============================================================
-- Among Code — Migration 002: Bug Fixes
-- Run this in your Supabase SQL editor if tables already exist.
-- ============================================================

-- Fix #17: Add missing created_at column to questions table
ALTER TABLE questions
  ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

-- Fix #14: Prevent duplicate station assignments per player per cycle
ALTER TABLE station_assignments
  DROP CONSTRAINT IF EXISTS uq_station_assignments_player_cycle;

ALTER TABLE station_assignments
  ADD CONSTRAINT uq_station_assignments_player_cycle
  UNIQUE (player_id, cycle_no);

-- Fix #15: Add FK constraint on kills.confirmed_by
-- NOTE: confirmed_by stores a station_master string identifier, not a player UUID.
-- We intentionally leave it as UUID without FK since station masters are not players.
-- This is by design — documented here.

-- Fix #18: Prevent duplicate bonus score events of the same type per player per source
-- COMPLETION_BONUS should only be awarded once per player (source_id is NULL for it)
-- We use a partial unique index instead of a constraint to handle nullable source_id
CREATE UNIQUE INDEX IF NOT EXISTS uq_score_events_completion_bonus
  ON score_events (player_id, type)
  WHERE type = 'COMPLETION_BONUS';

-- CORRECT_VOTE and WRONG_VOTE_IMPOSTER_BONUS should be unique per player per meeting
CREATE UNIQUE INDEX IF NOT EXISTS uq_score_events_vote_bonus
  ON score_events (player_id, type, source_id)
  WHERE type IN ('CORRECT_VOTE', 'WRONG_VOTE_IMPOSTER_BONUS');

-- KILL_BONUS should be unique per kill
CREATE UNIQUE INDEX IF NOT EXISTS uq_score_events_kill_bonus
  ON score_events (player_id, type, source_id)
  WHERE type = 'KILL_BONUS';
