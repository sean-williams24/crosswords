-- Run with psql -v ON_ERROR_STOP=1 against an isolated database after the migration.
BEGIN;

INSERT INTO auth.users (id) VALUES ('11111111-1111-4111-8111-111111111111'), ('22222222-2222-4222-8222-222222222222');
INSERT INTO public.deduce_puzzles (date, answer) VALUES ('2000-01-01', 'BUTTON'), ('2999-01-01', 'PLANET');

SET LOCAL ROLE anon;
DO $$
BEGIN
    IF (SELECT count(*) FROM public.deduce_puzzles) <> 1
        OR NOT EXISTS (SELECT FROM public.deduce_puzzles WHERE answer = 'BUTTON') THEN
        RAISE EXCEPTION 'Signed-out players should be able to read only released puzzles';
    END IF;
    IF has_function_privilege('public.merge_deduce_progress(UUID, DATE, TEXT[], TIMESTAMPTZ)', 'EXECUTE') THEN
        RAISE EXCEPTION 'Signed-out players have access to cloud progress';
    END IF;
    IF public.deduce_rating_history('2000-01-01') <> '[{"date":"2000-01-01","score":null,"guessCount":null,"updatedAt":null}]'::jsonb
       OR public.deduce_rating_history('2999-01-01') <> '[]'::jsonb THEN
        RAISE EXCEPTION 'Public rating history must expose release dates only after publication';
    END IF;
END;
$$;
RESET ROLE;

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', '11111111-1111-4111-8111-111111111111', true);
DO $$
DECLARE
    snapshot JSONB;
BEGIN
    IF (SELECT count(*) FROM public.deduce_puzzles) <> 1
        OR NOT EXISTS (SELECT FROM public.deduce_puzzles WHERE answer = 'BUTTON') THEN
        RAISE EXCEPTION 'Signed-in players should be able to read only released puzzles';
    END IF;

    PERFORM public.merge_deduce_progress(auth.uid(), '2000-01-01', ARRAY['STREAM', 'ROCKET'], '2000-01-01 12:00 UTC');
    IF public.deduce_rating_history('2000-01-01', auth.uid())->0->>'guessCount' IS DISTINCT FROM '2'
       OR public.deduce_rating_history('2000-01-01', auth.uid())->0->>'score' IS NOT NULL THEN
        RAISE EXCEPTION 'In-progress stats must show guesses without a terminal score';
    END IF;
    snapshot := public.merge_deduce_progress(auth.uid(), '2000-01-01', ARRAY['CANDLE'], '2000-01-01 13:00 UTC');
    IF snapshot->'guesses' <> '["STREAM","ROCKET"]'::JSONB OR snapshot->>'schemaVersion' <> '1' THEN
        RAISE EXCEPTION 'A shorter save displaced more advanced progress';
    END IF;

    PERFORM public.merge_deduce_progress(auth.uid(), '2000-01-01',
        ARRAY['STREAM','ROCKET','CANDLE','PLANET','FOREST','LETTER'], '2000-01-01 14:00 UTC');
    IF NOT EXISTS (SELECT FROM public.game_progress WHERE game_type = 'deduce' AND status = 'failed' AND release_score = 0) THEN
        RAISE EXCEPTION 'Six misses must end the round with zero points';
    END IF;
    BEGIN
        PERFORM public.merge_deduce_progress(auth.uid(), '2000-01-01', ARRAY['BUTTON','ROCKET'], now());
        RAISE EXCEPTION 'Guesses after completion were accepted';
    EXCEPTION WHEN invalid_parameter_value THEN NULL;
    END;
    BEGIN
        PERFORM public.merge_deduce_progress(auth.uid(), '2000-01-01', ARRAY['ROCKET','ROCKET'], now());
        RAISE EXCEPTION 'A duplicate guess was accepted';
    EXCEPTION WHEN invalid_parameter_value THEN NULL;
    END;
    BEGIN
        PERFORM public.merge_deduce_progress('22222222-2222-4222-8222-222222222222', '2000-01-01', ARRAY['BUTTON'], now());
        RAISE EXCEPTION 'A write for another account was accepted';
    EXCEPTION WHEN insufficient_privilege THEN NULL;
    END;

    BEGIN
        INSERT INTO public.game_progress (user_id, game_type, content_key, release_date, status, client_updated_at, payload)
        VALUES (auth.uid(), 'deduce', '2000-01-02', '2000-01-02', 'solved', now(), '{}');
        RAISE EXCEPTION 'Direct insertion bypassed the dedicated merge function';
    EXCEPTION WHEN insufficient_privilege THEN NULL;
    END;

    snapshot := public.merge_deduce_progress(auth.uid(), '2000-01-01', ARRAY['BUTTON'], '2000-01-01 11:00 UTC');
    IF snapshot->'guesses' <> '["BUTTON"]'::JSONB OR NOT EXISTS (
        SELECT FROM public.game_progress WHERE game_type = 'deduce' AND status = 'solved' AND release_score = 5
    ) THEN
        RAISE EXCEPTION 'A first-guess win must displace a loss and earn five points';
    END IF;
    PERFORM public.merge_deduce_progress(auth.uid(), '2000-01-01',
        ARRAY['STREAM','ROCKET','CANDLE','PLANET','FOREST','BUTTON'], '2000-01-01 15:00 UTC');
    PERFORM public.merge_deduce_progress(auth.uid(), '2000-01-01', ARRAY['BUTTON'], '2000-01-01 11:00 UTC');
    IF NOT EXISTS (SELECT FROM public.game_progress WHERE game_type = 'deduce' AND release_score = 1)
       OR public.deduce_rating_history('2000-02-01', auth.uid())->0->>'score' IS DISTINCT FROM '1'
       OR public.deduce_rating_history('2000-02-01', auth.uid())->0->>'guessCount' IS DISTINCT FROM '6' THEN
        RAISE EXCEPTION 'The winning snapshot must retain its score and appear in streak history';
    END IF;
END;
$$;

SELECT set_config('request.jwt.claim.sub', '22222222-2222-4222-8222-222222222222', true);
DO $$
BEGIN
    IF EXISTS (SELECT FROM public.game_progress WHERE game_type = 'deduce') THEN
        RAISE EXCEPTION 'Deduce progress leaked between accounts';
    END IF;
    IF public.deduce_rating_history('2000-01-01', '11111111-1111-4111-8111-111111111111')->0->>'guessCount' IS NOT NULL THEN
        RAISE EXCEPTION 'Deduce rating history leaked between accounts';
    END IF;
END;
$$;
ROLLBACK;
