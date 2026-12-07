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

ALTER TABLE public.game_progress DROP CONSTRAINT game_progress_game_type_check;
ALTER TABLE public.game_progress ADD CONSTRAINT game_progress_game_type_check
    CHECK (game_type IN ('backword', 'anagram', 'midword', 'daily_crossword', 'weekly_crossword', 'deduce'));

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
