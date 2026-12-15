BEGIN;

-- Serialize voting, editing and closing on the same parent row.
CREATE OR REPLACE FUNCTION public.handle_poll_vote()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  current_poll public.polls%ROWTYPE;
BEGIN
  SELECT * INTO current_poll FROM public.polls WHERE id = NEW.poll_id FOR NO KEY UPDATE;
  IF NOT FOUND OR current_poll.is_active IS NOT TRUE
     OR current_poll.closes_at <= clock_timestamp() THEN
    RAISE EXCEPTION 'POLL_CLOSED' USING ERRCODE = 'PT409';
  END IF;
  UPDATE public.poll_options SET votes = coalesce(votes, 0) + 1
    WHERE id = NEW.option_id AND poll_id = NEW.poll_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'INVALID_POLL_OPTION' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$;

-- Keep AFTER INSERT so ON CONFLICT DO NOTHING never increments the tally.
DROP TRIGGER IF EXISTS on_poll_vote ON public.poll_votes;
CREATE TRIGGER on_poll_vote AFTER INSERT ON public.poll_votes
  FOR EACH ROW EXECUTE FUNCTION public.handle_poll_vote();

CREATE OR REPLACE FUNCTION public.edit_poll_atomic(p_id bigint, p_patch jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path = '' AS $$
DECLARE
  target public.polls%ROWTYPE;
  old_options jsonb;
  new_options jsonb;
  changed boolean := false;
BEGIN
  SELECT * INTO STRICT target FROM public.polls WHERE id = p_id FOR UPDATE;
  IF p_patch ? 'options' THEN
    IF jsonb_typeof(p_patch->'options') <> 'array' OR jsonb_array_length(p_patch->'options') < 2 THEN
      RAISE EXCEPTION 'INVALID_OPTIONS';
    END IF;
    SELECT jsonb_agg(jsonb_build_object('label', label, 'label_en', label_en) ORDER BY id)
      INTO old_options FROM public.poll_options WHERE poll_id = p_id;
    -- Same shape on both sides: an omitted label_en compares equal to NULL.
    SELECT jsonb_agg(jsonb_build_object('label', opt->>'label', 'label_en', opt->>'label_en') ORDER BY n)
      INTO new_options FROM jsonb_array_elements(p_patch->'options') WITH ORDINALITY AS items(opt, n);
    changed := old_options IS DISTINCT FROM new_options;
  END IF;
  IF (changed OR (p_patch ? 'question' AND (p_patch->>'question') IS DISTINCT FROM target.question)
              OR (p_patch ? 'question_en' AND (p_patch->>'question_en') IS DISTINCT FROM target.question_en))
     AND (EXISTS (SELECT FROM public.poll_votes WHERE poll_id = p_id)
       OR EXISTS (SELECT FROM public.poll_options WHERE poll_id = p_id AND votes > 0)) THEN
    RAISE EXCEPTION 'POLL_LOCKED' USING ERRCODE = 'PT409';
  END IF;
  UPDATE public.polls SET
    title = coalesce(p_patch->>'title', title),
    title_en = coalesce(p_patch->>'title_en', title_en),
    question = coalesce(p_patch->>'question', question),
    question_en = coalesce(p_patch->>'question_en', question_en),
    closes_at = CASE WHEN p_patch ? 'closes_at' THEN (p_patch->>'closes_at')::timestamptz ELSE closes_at END
  WHERE id = p_id RETURNING * INTO target;
  IF changed THEN
    DELETE FROM public.poll_options WHERE poll_id = p_id;
    INSERT INTO public.poll_options (poll_id, label, label_en, votes)
      SELECT p_id, opt->>'label', opt->>'label_en', 0
      FROM jsonb_array_elements(p_patch->'options') WITH ORDINALITY AS items(opt, n) ORDER BY n;
  END IF;
  RETURN to_jsonb(target);
END;
$$;

REVOKE ALL ON FUNCTION public.edit_poll_atomic(bigint, jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.edit_poll_atomic(bigint, jsonb) TO service_role;
COMMIT;
