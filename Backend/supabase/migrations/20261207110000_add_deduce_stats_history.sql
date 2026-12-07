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
