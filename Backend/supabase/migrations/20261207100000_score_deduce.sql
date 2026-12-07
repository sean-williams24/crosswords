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

-- Deduce already recorded the authoritative outcome and guess count.
UPDATE public.game_progress SET release_score = least(5, 7 - progress_rank)
WHERE game_type = 'deduce' AND status = 'solved' AND release_score = 0;

CREATE FUNCTION public.deduce_rating_history(p_today date, p_account_id uuid DEFAULT NULL)
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
    SELECT coalesce(jsonb_agg(jsonb_build_object(
        'date', puzzle.date,
        'score', progress.release_score,
        'updatedAt', extract(epoch FROM progress.client_updated_at)
    )), '[]'::jsonb)
    FROM public.deduce_puzzles AS puzzle
    LEFT JOIN public.game_progress AS progress
        ON progress.user_id = p_account_id
        AND p_account_id = (SELECT auth.uid())
        AND progress.game_type = 'deduce'
        AND progress.content_key = puzzle.date::text
        AND progress.status IN ('solved', 'failed')
    WHERE puzzle.date <= least(p_today, (now() AT TIME ZONE 'Pacific/Kiritimati')::date)
        AND p_today IS NOT NULL
        AND (puzzle.date >= p_today - 13 OR progress.user_id IS NOT NULL);
$$;

REVOKE ALL ON FUNCTION public.set_deduce_release_score() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.deduce_rating_history(date, uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.deduce_rating_history(date, uuid) TO anon, authenticated;
