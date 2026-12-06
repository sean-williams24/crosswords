-- Keep revealed crossword clues across devices.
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
