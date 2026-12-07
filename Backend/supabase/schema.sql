-- ============================================================
-- Crosswords App — Supabase Database Schema
-- ============================================================

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ============================================================
-- Puzzles table
-- ============================================================

CREATE TABLE puzzles (
    id            UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    puzzle_number INT NOT NULL UNIQUE,
    date          DATE NOT NULL UNIQUE,
    grid_data     JSONB NOT NULL,
    clues         JSONB NOT NULL,
    is_free       BOOLEAN NOT NULL DEFAULT TRUE,
    published_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Index for fast date lookups
CREATE INDEX idx_puzzles_date ON puzzles (date);

-- ============================================================
-- Row Level Security
-- ============================================================

ALTER TABLE puzzles ENABLE ROW LEVEL SECURITY;

-- Allow anonymous (anon) users to read puzzles whose date is today or earlier.
-- This prevents leaking future puzzles.
CREATE POLICY "Public can read released puzzles"
    ON puzzles
    FOR SELECT
    USING (date <= CURRENT_DATE);

-- Only authenticated service-role users can insert/update/delete.
-- (The anon key used in the app cannot mutate data.)

-- ============================================================
-- Words of the Day table
-- ============================================================

CREATE TABLE words_of_the_day (
    id            UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    date          DATE NOT NULL UNIQUE,
    word_data     JSONB NOT NULL,
    created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Index for fast date lookups
CREATE INDEX idx_wotd_date ON words_of_the_day (date);

ALTER TABLE words_of_the_day ENABLE ROW LEVEL SECURITY;

-- Allow anonymous users to read words whose date is today or earlier.
CREATE POLICY "Public can read released words"
    ON words_of_the_day
    FOR SELECT
    USING (date <= CURRENT_DATE);

-- ============================================================
-- Example: Insert a puzzle
-- ============================================================
-- INSERT INTO puzzles (puzzle_number, date, grid_data, clues)
-- VALUES (
--   1,
--   '2026-03-07',
--   '{
--     "size": 9,
--     "cells": [
--       [{"letter":"S","clueNumber":1,"acrossClueId":0,"downClueId":1}, ...]
--     ]
--   }',
--   '[
--     {"id":0,"direction":"across","number":1,"text":"Celestial body","hint":"Hollywood celebrity","answer":"STAR","startRow":0,"startCol":0,"length":4},
--     ...
--   ]'
-- );

-- ============================================================
-- Weekly Puzzles table (pro-only, 13×13)
-- ============================================================

CREATE TABLE weekly_puzzles (
    id            UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    puzzle_number INT NOT NULL UNIQUE,
    date          DATE NOT NULL UNIQUE,
    grid_data     JSONB NOT NULL,
    clues         JSONB NOT NULL,
    is_free       BOOLEAN NOT NULL DEFAULT FALSE,
    published_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_weekly_puzzles_date ON weekly_puzzles (date);

ALTER TABLE weekly_puzzles ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Public can read released weekly puzzles"
    ON weekly_puzzles
    FOR SELECT
    USING (date <= CURRENT_DATE);

-- ============================================================
-- Backword table (daily 6-letter word game)
-- ============================================================

CREATE TABLE backword_words (
    id            UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    puzzle_number INT NOT NULL UNIQUE,
    date          DATE NOT NULL UNIQUE,
    word_data     JSONB NOT NULL,
    created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_backword_date ON backword_words (date);

ALTER TABLE backword_words ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Public can read released backword words"
    ON backword_words
    FOR SELECT
    USING (date <= CURRENT_DATE);

CREATE TABLE midword_puzzles (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    puzzle_number INTEGER NOT NULL UNIQUE CHECK (puzzle_number > 0),
    date DATE NOT NULL UNIQUE,
    first_word TEXT NOT NULL CHECK (first_word ~ '^[A-Z]+$'),
    second_word TEXT NOT NULL CHECK (second_word ~ '^[A-Z]+$'),
    answer TEXT NOT NULL CHECK (answer ~ '^[A-Z]{3,6}$'),
    alternatives TEXT[] NOT NULL DEFAULT '{}',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
ALTER TABLE midword_puzzles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public can read released Midword puzzles"
    ON midword_puzzles FOR SELECT
    USING (date <= (NOW() AT TIME ZONE 'Pacific/Kiritimati')::date);
REVOKE ALL ON TABLE midword_puzzles FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT ON TABLE midword_puzzles TO anon, authenticated;
GRANT SELECT, INSERT ON TABLE midword_puzzles TO service_role;

CREATE OR REPLACE FUNCTION publish_midword_batch(p_rows JSONB)
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
    item JSONB;
    inserted_count INTEGER := 0;
    next_number INTEGER;
    item_date DATE;
    first_word TEXT;
    second_word TEXT;
    answer TEXT;
BEGIN
    IF jsonb_typeof(p_rows) <> 'array' THEN
        RAISE EXCEPTION 'Midword batch must be an array';
    END IF;
    FOR item IN SELECT value FROM jsonb_array_elements(p_rows)
    LOOP
        item_date := (item->>'date')::DATE;
        next_number := (item->>'puzzle_number')::INTEGER;
        first_word := item->>'first_word';
        second_word := item->>'second_word';
        answer := item->>'answer';
        IF first_word !~ '^[A-Z]+$' OR second_word !~ '^[A-Z]+$'
           OR answer !~ '^[A-Z]{3,6}$' OR next_number < 1
           OR first_word = answer OR second_word = answer
           OR first_word = second_word THEN
            RAISE EXCEPTION 'Invalid Midword puzzle';
        END IF;
        IF EXISTS (SELECT 1 FROM midword_puzzles AS p
                   WHERE p.date = item_date OR p.puzzle_number = next_number
                      OR (p.first_word = (item->>'first_word') AND p.second_word = (item->>'second_word'))) THEN
            RAISE EXCEPTION 'Midword date, number, or prompt pair already used';
        END IF;
        INSERT INTO midword_puzzles (date, puzzle_number, first_word, second_word, answer, alternatives)
        VALUES (item_date, next_number, first_word, second_word, answer, '{}');
        inserted_count := inserted_count + 1;
    END LOOP;
    RETURN inserted_count;
END;
$$;
REVOKE ALL ON FUNCTION publish_midword_batch(JSONB) FROM PUBLIC;
REVOKE ALL ON FUNCTION publish_midword_batch(JSONB) FROM anon, authenticated;
GRANT EXECUTE ON FUNCTION publish_midword_batch(JSONB) TO service_role;
-- Anagram issue numbers and release dates are immutable once inserted. Future
-- answers remain hidden behind RLS, even though service-role jobs prefill rows.
CREATE TABLE anagram_puzzles (
    id             UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    date           DATE NOT NULL UNIQUE,
    puzzle_number  INT NOT NULL UNIQUE CHECK (puzzle_number > 0),
    schema_version INT NOT NULL DEFAULT 1 CHECK (schema_version = 1),
    puzzle_data    JSONB NOT NULL,
    created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CHECK (jsonb_typeof(puzzle_data) = 'object'),
    CHECK (puzzle_data ?& ARRAY['answer', 'acceptedAnswers', 'initialScramble'])
);

CREATE INDEX idx_anagram_date ON anagram_puzzles (date);
ALTER TABLE anagram_puzzles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public can read released anagrams"
    ON anagram_puzzles FOR SELECT USING (date <= CURRENT_DATE + 1);

CREATE OR REPLACE FUNCTION reject_anagram_mutation()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
    RAISE EXCEPTION 'Published Anagram rows are immutable';
END;
$$;

CREATE TRIGGER anagram_immutable
    BEFORE UPDATE OR DELETE ON anagram_puzzles
    FOR EACH ROW EXECUTE FUNCTION reject_anagram_mutation();

-- ============================================================
-- Accounts, cloud progress, and account-linked subscriptions
-- ============================================================

-- Auth identities live in auth.users. Keep the public profile deliberately
-- small: display information belongs in auth metadata and must never drive
-- authorization decisions.
CREATE TABLE profiles (
    id          UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE OR REPLACE FUNCTION public.create_profile_for_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    INSERT INTO public.profiles (id) VALUES (NEW.id)
    ON CONFLICT (id) DO NOTHING;
    RETURN NEW;
END;
$$;

CREATE TRIGGER on_auth_user_created
    AFTER INSERT ON auth.users
    FOR EACH ROW EXECUTE PROCEDURE public.create_profile_for_new_user();

ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users can read their own profile"
    ON profiles FOR SELECT USING (auth.uid() = id);

-- `payload` is a versioned cross-platform record. The explicit ranking
-- columns make conflict resolution deterministic without attempting to merge
-- incompatible crossword grids or Backword guesses server-side.
CREATE TABLE game_progress (
    user_id             UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    game_type           TEXT NOT NULL CHECK (game_type IN ('backword', 'anagram', 'midword', 'daily_crossword', 'weekly_crossword', 'deduce')),
    content_key         TEXT NOT NULL,
    release_date        DATE NOT NULL,
    schema_version      INTEGER NOT NULL DEFAULT 1 CHECK (schema_version > 0),
    status              TEXT NOT NULL CHECK (status IN ('in_progress', 'solved', 'failed', 'gave_up')),
    progress_rank       INTEGER NOT NULL DEFAULT 0 CHECK (progress_rank >= 0),
    release_score       INTEGER NOT NULL DEFAULT 0 CHECK (release_score BETWEEN 0 AND 5),
    client_updated_at   TIMESTAMPTZ NOT NULL,
    payload             JSONB NOT NULL,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (user_id, game_type, content_key)
);

CREATE INDEX idx_game_progress_user_release_date
    ON game_progress (user_id, release_date DESC);

ALTER TABLE game_progress ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users can read their own game progress"
    ON game_progress FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can insert their own game progress"
    ON game_progress FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can update their own game progress"
    ON game_progress FOR UPDATE USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can delete their own game progress"
    ON game_progress FOR DELETE USING (auth.uid() = user_id);

CREATE OR REPLACE FUNCTION merge_game_progress(
    p_game_type TEXT,
    p_content_key TEXT,
    p_release_date DATE,
    p_schema_version INTEGER,
    p_status TEXT,
    p_progress_rank INTEGER,
    p_release_score INTEGER,
    p_client_updated_at TIMESTAMPTZ,
    p_payload JSONB
)
RETURNS game_progress
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
    current_row game_progress;
    incoming_terminal BOOLEAN := p_status IN ('solved', 'failed', 'gave_up');
    current_terminal BOOLEAN;
    is_crossword BOOLEAN := p_game_type IN ('daily_crossword', 'weekly_crossword');
    is_anagram BOOLEAN := p_game_type = 'anagram';
    resolved_release_score INTEGER;
    use_incoming BOOLEAN := FALSE;
    merged_anagram_payload JSONB;
    selected_anagram_payload JSONB;
    selected_release_score INTEGER;
    merged_start_at TIMESTAMPTZ;
    terminal_completed_at TIMESTAMPTZ;
    raw_elapsed_seconds BIGINT;
    scoring_seconds NUMERIC;
    same_terminal_and_start BOOLEAN;
    incoming_lock_count INTEGER;
    current_lock_count INTEGER;
    merged_midword_hint_count INTEGER;
    accumulated_play_ms BIGINT;
    terminal_play_ms BIGINT;
    merged_crossword_payload JSONB;
    merged_hint_ids JSONB;
BEGIN
    IF auth.uid() IS NULL THEN
        RAISE EXCEPTION 'Authentication required';
    END IF;
    IF is_anagram AND (
        p_schema_version <> 1 OR p_content_key <> p_release_date::TEXT OR
        p_payload->>'date' IS DISTINCT FROM p_content_key OR
        p_payload->>'schemaVersion' IS DISTINCT FROM '1' OR
        p_payload->>'startedAt' IS NULL OR
        p_status NOT IN ('in_progress', 'solved', 'gave_up') OR
        (p_status IN ('solved', 'gave_up') AND (
            p_payload->>'completedAt' IS NULL OR
            p_payload->>'outcome' IS DISTINCT FROM p_status)) OR
        (p_status = 'in_progress' AND p_payload->>'outcome' IS NOT NULL)
    ) THEN
        RAISE EXCEPTION 'Invalid Anagram progress envelope';
    END IF;

    IF (is_crossword OR is_anagram OR p_game_type = 'midword')
        AND p_payload->>'activePlayMilliseconds' IS NOT NULL
        AND (jsonb_typeof(p_payload->'activePlayMilliseconds') <> 'number'
             OR p_payload->>'activePlayMilliseconds' !~ '^[0-9]{1,15}$') THEN
        RAISE EXCEPTION 'Invalid active play duration';
    END IF;

    IF p_game_type = 'midword' AND p_payload->>'revealedLetterCount' IS NOT NULL AND (
        p_payload->>'revealedLetterCount' !~ '^[0-6]$' OR
        jsonb_typeof(p_payload->'revealedLetterCount') <> 'number'
    ) THEN
        RAISE EXCEPTION 'Invalid Midword hint count';
    END IF;

    SELECT * INTO current_row
    FROM game_progress
    WHERE user_id = auth.uid()
      AND game_type = p_game_type
      AND content_key = p_content_key
    FOR UPDATE;

    IF NOT FOUND THEN
        INSERT INTO game_progress (
            user_id, game_type, content_key, release_date, schema_version,
            status, progress_rank, release_score, client_updated_at, payload
        ) VALUES (
            auth.uid(), p_game_type, p_content_key, p_release_date, p_schema_version,
            p_status, p_progress_rank, p_release_score, p_client_updated_at, p_payload
        ) RETURNING * INTO current_row;
        RETURN current_row;
    END IF;

    current_terminal := current_row.status IN ('solved', 'failed', 'gave_up');
    -- These are cumulative snapshots and can contain overlapping play.
    IF NOT incoming_terminal AND NOT current_terminal
        AND (is_crossword OR is_anagram OR p_game_type = 'midword') THEN
        accumulated_play_ms := GREATEST(
            (p_payload->>'activePlayMilliseconds')::BIGINT,
            (current_row.payload->>'activePlayMilliseconds')::BIGINT);
    ELSIF incoming_terminal AND current_terminal
        AND (is_crossword OR is_anagram OR p_game_type = 'midword')
        AND p_status = current_row.status
        AND (p_payload->>'activePlayMilliseconds' IS NULL OR current_row.payload->>'activePlayMilliseconds' IS NULL)
        AND (p_payload->>'completedAt')::TIMESTAMPTZ = (current_row.payload->>'completedAt')::TIMESTAMPTZ THEN
        -- An older client can re-upload the same completion without its timing field.
        terminal_play_ms := COALESCE(
            (current_row.payload->>'activePlayMilliseconds')::BIGINT,
            (p_payload->>'activePlayMilliseconds')::BIGINT);
    END IF;
    -- Crossword grid conflicts remain whole-record decisions, but the
    -- release-window score is an independent historical fact. Preserve the
    -- highest captured value so a more advanced Archive grid on another
    -- device cannot erase points earned on the original release day.
    resolved_release_score := CASE
        WHEN is_crossword OR is_anagram THEN GREATEST(current_row.release_score, p_release_score)
        ELSE p_release_score
    END;
    -- Solved records always win. Two solved records keep the higher valid
    -- release score. For all remaining ties, terminal state, rank, then the
    -- most recent client update win.
    use_incoming :=
        (p_status = 'solved' AND current_row.status <> 'solved') OR
        (p_status = 'solved' AND current_row.status = 'solved' AND p_release_score > current_row.release_score) OR
        (p_status <> 'solved' AND current_row.status <> 'solved' AND incoming_terminal AND NOT current_terminal) OR
        (p_status <> 'solved' AND current_row.status <> 'solved' AND incoming_terminal = current_terminal AND p_progress_rank > current_row.progress_rank) OR
        (p_status <> 'solved' AND current_row.status <> 'solved' AND incoming_terminal = current_terminal AND p_progress_rank = current_row.progress_rank AND p_client_updated_at > current_row.client_updated_at) OR
        (p_status = 'solved' AND current_row.status = 'solved' AND p_release_score = current_row.release_score AND p_client_updated_at > current_row.client_updated_at);

    IF p_game_type = 'midword' THEN
        -- Legacy completed results are immutable; a timed record also protects
        -- against stale writes from clients that do not understand its clock.
        IF current_terminal AND current_row.payload->>'startedAt' IS NULL AND
            (p_payload->>'startedAt' IS NULL OR
             (current_row.payload->>'completedAt')::TIMESTAMPTZ <= (p_payload->>'startedAt')::TIMESTAMPTZ) THEN
            RETURN current_row;
        END IF;
        IF current_row.payload->>'startedAt' IS NOT NULL AND p_payload->>'startedAt' IS NULL THEN
            -- A genuinely historical completion predates the new clock.
            IF incoming_terminal AND (p_payload->>'completedAt')::TIMESTAMPTZ <=
                    (current_row.payload->>'startedAt')::TIMESTAMPTZ THEN
                UPDATE game_progress SET payload = p_payload, status = p_status,
                    release_score = p_release_score, progress_rank = p_progress_rank,
                    client_updated_at = p_client_updated_at, updated_at = NOW()
                WHERE user_id = auth.uid() AND game_type = p_game_type AND content_key = p_content_key
                RETURNING * INTO current_row;
            END IF;
            RETURN current_row;
        END IF;
        IF current_row.payload->>'startedAt' IS NULL AND p_payload->>'startedAt' IS NOT NULL THEN
            use_incoming := TRUE;
        ELSIF incoming_terminal <> current_terminal THEN
            use_incoming := incoming_terminal;
        ELSIF incoming_terminal THEN
            use_incoming := (p_payload->>'completedAt')::TIMESTAMPTZ <
                (current_row.payload->>'completedAt')::TIMESTAMPTZ;
        ELSE
            use_incoming := (p_payload->>'startedAt' IS NOT NULL AND current_row.payload->>'startedAt' IS NULL) OR
                p_progress_rank > current_row.progress_rank OR
                (p_progress_rank = current_row.progress_rank AND p_client_updated_at > current_row.client_updated_at);
        END IF;
        selected_anagram_payload := CASE WHEN use_incoming THEN p_payload ELSE current_row.payload END;
        resolved_release_score := CASE WHEN use_incoming THEN p_release_score ELSE current_row.release_score END;
        merged_start_at := LEAST((p_payload->>'startedAt')::TIMESTAMPTZ,
            (current_row.payload->>'startedAt')::TIMESTAMPTZ);
        merged_anagram_payload := selected_anagram_payload;
        IF COALESCE(terminal_play_ms, accumulated_play_ms) IS NOT NULL THEN
            merged_anagram_payload := merged_anagram_payload || jsonb_build_object(
                'activePlayMilliseconds', COALESCE(terminal_play_ms, accumulated_play_ms));
        END IF;
        IF merged_start_at IS NOT NULL THEN
            merged_midword_hint_count := GREATEST(
                COALESCE((p_payload->>'revealedLetterCount')::INTEGER, 0),
                COALESCE((current_row.payload->>'revealedLetterCount')::INTEGER, 0));
            IF merged_midword_hint_count > 0 THEN
                merged_anagram_payload := merged_anagram_payload ||
                    jsonb_build_object('revealedLetterCount', merged_midword_hint_count);
            END IF;
            merged_anagram_payload := merged_anagram_payload || jsonb_build_object('startedAt', CASE
                WHEN current_row.payload->>'startedAt' IS NULL OR
                     (p_payload->>'startedAt')::TIMESTAMPTZ < (current_row.payload->>'startedAt')::TIMESTAMPTZ
                THEN p_payload->>'startedAt' ELSE current_row.payload->>'startedAt' END);
            IF selected_anagram_payload->>'completedAt' IS NOT NULL THEN
                raw_elapsed_seconds := COALESCE(
                    (merged_anagram_payload->>'activePlayMilliseconds')::BIGINT / 1000,
                    FLOOR(GREATEST(0, EXTRACT(EPOCH FROM
                        ((selected_anagram_payload->>'completedAt')::TIMESTAMPTZ - merged_start_at))))::BIGINT);
                merged_anagram_payload := merged_anagram_payload || jsonb_build_object('elapsedSecondsAtCompletion', raw_elapsed_seconds);
                scoring_seconds := raw_elapsed_seconds + merged_midword_hint_count * 30;
                resolved_release_score := CASE WHEN selected_anagram_payload->>'outcome' = 'won' AND resolved_release_score > 0 THEN
                    CASE WHEN scoring_seconds < 30 THEN 5 WHEN scoring_seconds < 60 THEN 4
                        WHEN scoring_seconds < 120 THEN 3 WHEN scoring_seconds < 180 THEN 2 ELSE 1 END
                    ELSE 0 END;
            END IF;
        END IF;
        merged_anagram_payload := merged_anagram_payload || jsonb_build_object('releaseDateScore', resolved_release_score);
        UPDATE game_progress SET
            payload = merged_anagram_payload, release_score = resolved_release_score,
            schema_version = CASE WHEN use_incoming THEN p_schema_version ELSE current_row.schema_version END,
            status = CASE WHEN use_incoming THEN p_status ELSE current_row.status END,
            progress_rank = CASE WHEN use_incoming THEN p_progress_rank ELSE current_row.progress_rank END,
            client_updated_at = CASE WHEN use_incoming THEN p_client_updated_at ELSE current_row.client_updated_at END,
            updated_at = NOW()
        WHERE user_id = auth.uid() AND game_type = p_game_type AND content_key = p_content_key
        RETURNING * INTO current_row;
        RETURN current_row;
    END IF;

    IF is_anagram THEN
        incoming_lock_count := (p_payload->>'lockedCellIndex' IS NOT NULL)::INTEGER +
            CASE WHEN jsonb_typeof(p_payload->'additionalLockedCellIndices') = 'array'
                THEN jsonb_array_length(p_payload->'additionalLockedCellIndices') ELSE 0 END;
        current_lock_count := (current_row.payload->>'lockedCellIndex' IS NOT NULL)::INTEGER +
            CASE WHEN jsonb_typeof(current_row.payload->'additionalLockedCellIndices') = 'array'
                THEN jsonb_array_length(current_row.payload->'additionalLockedCellIndices') ELSE 0 END;
        IF incoming_terminal <> current_terminal THEN
            use_incoming := incoming_terminal;
        ELSIF incoming_terminal THEN
            -- A terminal attempt cannot be replayed. Keep the first completed
            -- outcome, regardless of whether it solved or gave up.
            use_incoming := COALESCE((p_payload->>'completedAt')::TIMESTAMPTZ, p_client_updated_at)
                < COALESCE((current_row.payload->>'completedAt')::TIMESTAMPTZ, current_row.client_updated_at);
        ELSIF incoming_lock_count <> current_lock_count THEN
            -- The arrangement with more locked cells owns its Undo history.
            use_incoming := incoming_lock_count > current_lock_count;
        ELSE
            use_incoming := p_progress_rank > current_row.progress_rank OR
                (p_progress_rank = current_row.progress_rank AND
                 p_client_updated_at > current_row.client_updated_at);
        END IF;

        selected_anagram_payload := CASE WHEN use_incoming THEN p_payload ELSE current_row.payload END;
        selected_release_score := CASE WHEN use_incoming THEN p_release_score ELSE current_row.release_score END;
        merged_start_at := LEAST(
            (p_payload->>'startedAt')::TIMESTAMPTZ,
            (current_row.payload->>'startedAt')::TIMESTAMPTZ);
        same_terminal_and_start :=
            (p_payload->>'startedAt')::TIMESTAMPTZ =
                (current_row.payload->>'startedAt')::TIMESTAMPTZ AND
            (p_payload->>'completedAt')::TIMESTAMPTZ IS NOT DISTINCT FROM
                (current_row.payload->>'completedAt')::TIMESTAMPTZ AND
            p_status = current_row.status;
        merged_anagram_payload :=
            selected_anagram_payload ||
            jsonb_build_object(
                'startedAt', CASE
                    WHEN (p_payload->>'startedAt')::TIMESTAMPTZ <
                         (current_row.payload->>'startedAt')::TIMESTAMPTZ
                    THEN p_payload->>'startedAt'
                    ELSE current_row.payload->>'startedAt' END,
                'hintUsed', COALESCE((p_payload->>'hintUsed')::BOOLEAN, FALSE) OR
                            COALESCE((current_row.payload->>'hintUsed')::BOOLEAN, FALSE),
                'hintSource', CASE
                    WHEN use_incoming AND (p_payload->>'hintUsed')::BOOLEAN = TRUE
                    THEN p_payload->>'hintSource'
                    WHEN NOT use_incoming AND (current_row.payload->>'hintUsed')::BOOLEAN = TRUE
                    THEN current_row.payload->>'hintSource'
                    WHEN (p_payload->>'hintUsed')::BOOLEAN = TRUE
                    THEN p_payload->>'hintSource'
                    ELSE current_row.payload->>'hintSource' END,
                'penaltySeconds', GREATEST(
                    COALESCE((p_payload->>'penaltySeconds')::INTEGER, 0),
                    COALESCE((current_row.payload->>'penaltySeconds')::INTEGER, 0)),
                'releaseDateScore', selected_release_score
            );

        IF COALESCE(terminal_play_ms, accumulated_play_ms) IS NOT NULL THEN
            merged_anagram_payload := merged_anagram_payload || jsonb_build_object(
                'activePlayMilliseconds', COALESCE(terminal_play_ms, accumulated_play_ms));
        END IF;

        IF use_incoming THEN
            incoming_terminal := p_status IN ('solved', 'gave_up');
        ELSE
            incoming_terminal := current_row.status IN ('solved', 'gave_up');
        END IF;
        IF incoming_terminal THEN
            terminal_completed_at := (selected_anagram_payload->>'completedAt')::TIMESTAMPTZ;
            raw_elapsed_seconds := COALESCE(
                (merged_anagram_payload->>'activePlayMilliseconds')::BIGINT / 1000,
                FLOOR(GREATEST(
                    EXTRACT(EPOCH FROM (terminal_completed_at - merged_start_at)), 0))::BIGINT);
            merged_anagram_payload := merged_anagram_payload ||
                jsonb_build_object('elapsedSecondsAtCompletion', raw_elapsed_seconds);

            -- A positive snapshot proves the selected solve earned release-day
            -- points. A score from the other branch is usable only when both
            -- branches represent the exact same terminal attempt and start.
            IF selected_anagram_payload->>'outcome' = 'solved' AND
                (selected_release_score > 0 OR
                 (same_terminal_and_start AND resolved_release_score > 0)) THEN
                scoring_seconds := raw_elapsed_seconds +
                    (merged_anagram_payload->>'penaltySeconds')::INTEGER;
                resolved_release_score := CASE
                    WHEN scoring_seconds < 30 THEN 5
                    WHEN scoring_seconds < 60 THEN 4
                    WHEN scoring_seconds < 120 THEN 3
                    WHEN scoring_seconds < 180 THEN 2
                    ELSE 1 END;
            ELSE
                resolved_release_score := 0;
            END IF;
        ELSE
            -- Preserve a historical snapshot only while no terminal attempt
            -- has been selected. Normal in-progress Anagram rows score zero.
            resolved_release_score := GREATEST(current_row.release_score, p_release_score);
        END IF;
        merged_anagram_payload := merged_anagram_payload ||
            jsonb_build_object('releaseDateScore', resolved_release_score);
    END IF;

    IF is_crossword THEN
        -- A clue revealed on either device remains unlocked, regardless of grid rank.
        -- Older saves may only have a hint count. Keep that as a lower bound.
        SELECT COALESCE(jsonb_agg(DISTINCT id ORDER BY id), '[]'::jsonb)
        INTO merged_hint_ids
        FROM jsonb_array_elements(
            COALESCE(NULLIF(current_row.payload->'hintedClueIds', 'null'::jsonb), '[]'::jsonb) ||
            COALESCE(NULLIF(p_payload->'hintedClueIds', 'null'::jsonb), '[]'::jsonb)
        ) AS hints(id);
        merged_crossword_payload := (CASE WHEN use_incoming THEN p_payload ELSE current_row.payload END)
            || jsonb_build_object('releaseDateScore', resolved_release_score,
                'hintedClueIds', merged_hint_ids,
                'hintsUsed', GREATEST(jsonb_array_length(merged_hint_ids),
                    (current_row.payload->>'hintsUsed')::INTEGER, (p_payload->>'hintsUsed')::INTEGER));
        IF COALESCE(terminal_play_ms, accumulated_play_ms) IS NOT NULL THEN
            merged_crossword_payload := merged_crossword_payload || jsonb_build_object(
                'activePlayMilliseconds', COALESCE(terminal_play_ms, accumulated_play_ms));
        END IF;
    END IF;

    IF use_incoming THEN
        UPDATE game_progress
        SET release_date = p_release_date,
            schema_version = p_schema_version,
            status = p_status,
            progress_rank = p_progress_rank,
            release_score = resolved_release_score,
            client_updated_at = p_client_updated_at,
            payload = CASE
                WHEN is_anagram THEN merged_anagram_payload
                WHEN is_crossword THEN merged_crossword_payload
                ELSE p_payload
            END,
            updated_at = NOW()
        WHERE user_id = auth.uid()
          AND game_type = p_game_type
          AND content_key = p_content_key
        RETURNING * INTO current_row;
    ELSIF is_anagram AND (
        merged_anagram_payload IS DISTINCT FROM current_row.payload OR
        resolved_release_score > current_row.release_score
    ) THEN
        UPDATE game_progress
        SET release_score = resolved_release_score,
            payload = merged_anagram_payload,
            updated_at = NOW()
        WHERE user_id = auth.uid()
          AND game_type = p_game_type
          AND content_key = p_content_key
        RETURNING * INTO current_row;
    ELSIF is_crossword AND merged_crossword_payload IS DISTINCT FROM current_row.payload THEN
        UPDATE game_progress
        SET release_score = resolved_release_score,
            payload = merged_crossword_payload,
            updated_at = NOW()
        WHERE user_id = auth.uid()
          AND game_type = p_game_type
          AND content_key = p_content_key
        RETURNING * INTO current_row;
    END IF;
    RETURN current_row;
END;
$$;

CREATE TABLE user_entitlements (
    id                      UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    provider                TEXT NOT NULL CHECK (provider IN ('apple', 'stripe')),
    provider_subscription_id TEXT NOT NULL,
    provider_customer_id    TEXT,
    original_transaction_id TEXT UNIQUE,
    user_id                 UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    product_id              TEXT NOT NULL,
    environment             TEXT CHECK (environment IN ('Sandbox', 'Production')),
    status                  TEXT NOT NULL CHECK (status IN ('active', 'expired', 'revoked', 'billing_retry')),
    expires_at              TIMESTAMPTZ,
    revocation_at           TIMESTAMPTZ,
    app_account_token       UUID,
    auto_renew_status       BOOLEAN,
    cancel_at_period_end    BOOLEAN NOT NULL DEFAULT FALSE,
    source_event_at          TIMESTAMPTZ,
    updated_at              TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    created_at              TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (provider, provider_subscription_id)
);

CREATE INDEX idx_user_entitlements_user_status
    ON user_entitlements (user_id, status, expires_at DESC);

ALTER TABLE user_entitlements ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users can read their own entitlement status"
    ON user_entitlements FOR SELECT USING (auth.uid() = user_id);

-- Checkout stores this link before the customer is redirected to Stripe. It
-- lets account deletion cancel a new web subscription even before its webhook
-- has populated the entitlement snapshot.
CREATE TABLE stripe_customer_accounts (
    user_id     UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    customer_id TEXT NOT NULL UNIQUE,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
ALTER TABLE stripe_customer_accounts ENABLE ROW LEVEL SECURITY;

-- A web trial is blocked once this account has used a recorded Apple or
-- Stripe introductory period. Apple determines its own Apple ID eligibility,
-- so it remains the only best-effort direction of this shared policy.
CREATE TABLE pro_trial_redemptions (
    user_id      UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    provider     TEXT NOT NULL CHECK (provider IN ('apple', 'stripe')),
    redeemed_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
ALTER TABLE pro_trial_redemptions ENABLE ROW LEVEL SECURITY;

-- Service-role-only idempotency record for Stripe webhook retries. No client
-- policy is intentionally added.
CREATE TABLE stripe_webhook_events (
    event_id        TEXT PRIMARY KEY,
    event_type      TEXT NOT NULL,
    subscription_id TEXT,
    received_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
ALTER TABLE stripe_webhook_events ENABLE ROW LEVEL SECURITY;

-- Append-only diagnostic history for App Store Server Notifications. Clients
-- have no policy for this table; only the notification Edge Function, using
-- the service role, writes it. It is not part of Pro access decisions.
CREATE TABLE apple_subscription_events (
    notification_uuid       TEXT PRIMARY KEY,
    notification_type       TEXT NOT NULL,
    subtype                 TEXT,
    original_transaction_id TEXT,
    transaction_id          TEXT,
    environment             TEXT CHECK (environment IN ('Sandbox', 'Production')),
    event_at                TIMESTAMPTZ,
    account_id              UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    resulting_status        TEXT CHECK (resulting_status IN ('active', 'expired', 'revoked', 'billing_retry')),
    expires_at              TIMESTAMPTZ,
    revocation_at           TIMESTAMPTZ,
    auto_renew_status       BOOLEAN,
    received_at             TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_apple_subscription_events_original_transaction
    ON apple_subscription_events (original_transaction_id, event_at DESC);

CREATE INDEX idx_apple_subscription_events_account
    ON apple_subscription_events (account_id, event_at DESC);

ALTER TABLE apple_subscription_events ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION current_user_pro_entitlement()
RETURNS TABLE (is_pro BOOLEAN, expires_at TIMESTAMPTZ, provider TEXT, cancel_at_period_end BOOLEAN, has_used_trial BOOLEAN)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
    WITH active_entitlements AS (
        SELECT *
        FROM user_entitlements
        WHERE user_id = auth.uid()
          AND status IN ('active', 'billing_retry')
          AND revocation_at IS NULL
          AND (expires_at IS NULL OR expires_at > NOW())
    )
    SELECT
        EXISTS (SELECT 1 FROM active_entitlements),
        (SELECT MAX(expires_at) FROM active_entitlements),
        (SELECT provider FROM active_entitlements ORDER BY expires_at DESC NULLS LAST, updated_at DESC LIMIT 1),
        COALESCE((SELECT cancel_at_period_end FROM active_entitlements ORDER BY expires_at DESC NULLS LAST, updated_at DESC LIMIT 1), FALSE),
        EXISTS (SELECT 1 FROM pro_trial_redemptions WHERE user_id = auth.uid());
$$;

CREATE TABLE public.deduce_puzzles (
    date DATE PRIMARY KEY,
    answer TEXT NOT NULL UNIQUE CHECK (answer ~ '^[A-Z]{6}$')
);

ALTER TABLE public.deduce_puzzles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public can read released Deduce puzzles"
    ON public.deduce_puzzles FOR SELECT TO anon, authenticated
    USING (date <= (NOW() AT TIME ZONE 'Pacific/Kiritimati')::date);

REVOKE ALL ON public.deduce_puzzles FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT ON public.deduce_puzzles TO anon, authenticated;
GRANT SELECT, INSERT ON public.deduce_puzzles TO service_role;

-- The dedicated merge function derives the rank, outcome and score from the guesses.
CREATE POLICY "Deduce progress must use its merge function for inserts"
    ON public.game_progress AS RESTRICTIVE FOR INSERT TO authenticated
    WITH CHECK (game_type <> 'deduce');
CREATE POLICY "Deduce progress must use its merge function for updates"
    ON public.game_progress AS RESTRICTIVE FOR UPDATE TO authenticated
    USING (game_type <> 'deduce') WITH CHECK (game_type <> 'deduce');

CREATE OR REPLACE FUNCTION public.merge_deduce_progress(
    p_account_id UUID,
    p_date DATE,
    p_guesses TEXT[],
    p_updated_at TIMESTAMPTZ
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    puzzle_answer TEXT;
    guess_count INTEGER := cardinality(p_guesses);
    incoming_status TEXT;
    progress JSONB;
BEGIN
    IF (SELECT auth.uid()) IS NULL OR p_account_id IS DISTINCT FROM (SELECT auth.uid()) THEN
        RAISE EXCEPTION 'Authentication required' USING ERRCODE = '42501';
    END IF;

    SELECT answer INTO puzzle_answer FROM public.deduce_puzzles
    WHERE date = p_date AND date <= (NOW() AT TIME ZONE 'Pacific/Kiritimati')::date;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Deduce puzzle unavailable' USING ERRCODE = '42501';
    END IF;

    IF p_updated_at IS NULL OR NOT isfinite(p_updated_at)
       OR guess_count IS NULL OR guess_count NOT BETWEEN 1 AND 6
       OR array_ndims(p_guesses) <> 1 OR array_lower(p_guesses, 1) <> 1
       OR EXISTS (SELECT 1 FROM unnest(p_guesses) AS guess WHERE guess IS NULL OR guess !~ '^[A-Z]{6}$')
       OR (SELECT count(DISTINCT guess) FROM unnest(p_guesses) AS guess) <> guess_count
       OR puzzle_answer = ANY (p_guesses[1:guess_count - 1]) THEN
        RAISE EXCEPTION 'Invalid Deduce progress' USING ERRCODE = '22023';
    END IF;

    incoming_status := CASE
        WHEN p_guesses[guess_count] = puzzle_answer THEN 'solved'
        WHEN guess_count = 6 THEN 'failed'
        ELSE 'in_progress'
    END;

    INSERT INTO public.game_progress AS saved (
        user_id, game_type, content_key, release_date, schema_version, status,
        progress_rank, release_score, client_updated_at, payload
    ) VALUES (
        p_account_id, 'deduce', p_date::TEXT, p_date, 1, incoming_status,
        guess_count, 0, p_updated_at,
        jsonb_build_object('schemaVersion', 1, 'date', p_date, 'guesses', p_guesses, 'updatedAt', p_updated_at)
    )
    ON CONFLICT (user_id, game_type, content_key) DO UPDATE SET
        status = EXCLUDED.status,
        progress_rank = EXCLUDED.progress_rank,
        client_updated_at = EXCLUDED.client_updated_at,
        payload = EXCLUDED.payload,
        updated_at = NOW()
    WHERE (
        EXCLUDED.status = 'solved', EXCLUDED.status <> 'in_progress',
        CASE WHEN EXCLUDED.status = 'solved' THEN 0 ELSE EXCLUDED.progress_rank END,
        EXCLUDED.client_updated_at
    ) > (
        saved.status = 'solved', saved.status <> 'in_progress',
        CASE WHEN saved.status = 'solved' THEN 0 ELSE saved.progress_rank END,
        saved.client_updated_at
    );

    SELECT payload INTO progress FROM public.game_progress
    WHERE user_id = p_account_id AND game_type = 'deduce' AND content_key = p_date::TEXT;
    RETURN progress;
END;
$$;

REVOKE ALL ON FUNCTION public.merge_deduce_progress(UUID, DATE, TEXT[], TIMESTAMPTZ) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.merge_deduce_progress(UUID, DATE, TEXT[], TIMESTAMPTZ) TO authenticated;

-- Score the server-derived outcome and rank on both paths of the Deduce merge.
CREATE FUNCTION public.set_deduce_release_score()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
    NEW.release_score := CASE WHEN NEW.status = 'solved' THEN least(5, 7 - NEW.progress_rank) ELSE 0 END;
    RETURN NEW;
END;
$$;

CREATE TRIGGER set_deduce_release_score
    BEFORE INSERT OR UPDATE ON public.game_progress
    FOR EACH ROW WHEN (NEW.game_type = 'deduce')
    EXECUTE FUNCTION public.set_deduce_release_score();

CREATE OR REPLACE FUNCTION public.deduce_rating_history(p_today date, p_account_id uuid DEFAULT NULL)
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
    SELECT coalesce(jsonb_agg(jsonb_build_object(
        'date', puzzle.date,
        'score', CASE WHEN progress.status IN ('solved', 'failed') THEN progress.release_score END,
        'guessCount', progress.progress_rank,
        'updatedAt', extract(epoch FROM progress.client_updated_at)
    )), '[]'::jsonb)
    FROM public.deduce_puzzles AS puzzle
    LEFT JOIN public.game_progress AS progress
        ON progress.user_id = p_account_id
        AND p_account_id = (SELECT auth.uid())
        AND progress.game_type = 'deduce'
        AND progress.content_key = puzzle.date::text
    WHERE puzzle.date <= least(p_today, (now() AT TIME ZONE 'Pacific/Kiritimati')::date)
        AND p_today IS NOT NULL
        AND (puzzle.date >= p_today - 13 OR progress.status IN ('solved', 'failed'));
$$;

REVOKE ALL ON FUNCTION public.set_deduce_release_score() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.deduce_rating_history(date, uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.deduce_rating_history(date, uuid) TO anon, authenticated;
