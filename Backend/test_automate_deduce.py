from contextlib import redirect_stdout
from datetime import date, datetime, timedelta, timezone
from io import StringIO
import json
from types import SimpleNamespace
import unittest
from unittest.mock import MagicMock, Mock, patch

import automate_deduce as automation


NOW = datetime(2026, 12, 8, 10, 45, tzinfo=timezone.utc)
START = date(2026, 12, 7)
TARGET = date(2027, 1, 5)
CANDIDATES = [f"candidate-{index}" for index in range(28)]


def review_all(batch, accept=True):
    return {"reviews": [{"word": word, "accept": accept} for word in batch]}


def seeded_schedule(*gaps):
    days = (START + timedelta(days=offset) for offset in range((TARGET - START).days + 1))
    return [
        {"date": day.isoformat(), "answer": f"seed-{offset}"}
        for offset, day in enumerate(days)
        if day not in gaps
    ]


def supabase_client(rows, page_limit=1000):
    def query_page(start, end):
        page = rows[start:min(end + 1, start + page_limit)]
        return Mock(execute=Mock(return_value=SimpleNamespace(data=page)))

    client = Mock()
    table = client.table.return_value
    table.select.return_value.order.return_value.range.side_effect = query_page
    return client, table


class DeduceAutomationTests(unittest.TestCase):
    def setUp(self):
        self.output = StringIO()
        self.enterContext(redirect_stdout(self.output))

    def test_coverage_uses_both_global_date_boundaries(self):
        self.assertEqual(automation.coverage_window(NOW, date(2026, 11, 1)), (START, TARGET))
        self.assertEqual(
            automation.coverage_window(NOW + timedelta(hours=2), date(2026, 11, 1)),
            (date(2026, 12, 8), TARGET),
        )
        self.assertEqual(
            automation.coverage_window(NOW - timedelta(hours=1), date(2026, 11, 1)),
            (START, date(2027, 1, 4)),
        )
        self.assertEqual(
            automation.coverage_window(NOW, date(2026, 12, 10)),
            (date(2026, 12, 10), date(2027, 1, 6)),
        )

    def test_reads_all_history_even_when_supabase_caps_pages(self):
        rows = seeded_schedule()
        client, table = supabase_client(rows, page_limit=5)
        self.assertEqual(automation.fetch_existing(client), rows)
        table.select.assert_called_with("date,answer")
        table.select.return_value.order.assert_called_with("date")

    def test_eligibility_uses_shared_guesses_with_frequency_and_excludes_used_words(self):
        lexicon = ["BUTTON", "CANDLE", "FOREST", "GARLIC"]
        scores = {"button": 5, "candle": 3.49, "forest": 3.5, "garlic": 4}
        with (
            patch.object(automation, "guess_words", return_value=lexicon),
            patch("wordfreq.zipf_frequency", side_effect=lambda word, language: scores[word]),
        ):
            self.assertEqual(automation.eligible_words({"BUTTON"}), ["FOREST", "GARLIC"])

    def test_full_schedule_skips_discovery_and_review(self):
        for extra_days in (0, 365):
            rows = seeded_schedule() + [
                {"date": (TARGET + timedelta(days=offset)).isoformat(), "answer": f"future-{offset}"}
                for offset in range(1, extra_days + 1)
            ]
            client, table = supabase_client(rows)
            reviewer = Mock()
            with self.subTest(extra_days=extra_days), patch.object(automation, "eligible_words") as eligible_words:
                automation.replenish(client, NOW, publish=True, reviewer=reviewer)
                eligible_words.assert_not_called()
                reviewer.assert_not_called()
                table.insert.assert_not_called()
        self.assertIn("At least 28 days are covered. Skipping generation.", self.output.getvalue())

    def test_empty_schedule_requires_initial_seed(self):
        client, table = supabase_client([])
        with self.assertRaisesRegex(automation.DeduceGenerationError, "Seed the first release"):
            automation.replenish(client, NOW, publish=True)
        table.insert.assert_not_called()

    def test_publishes_28_puzzles_for_gaps_and_tail(self):
        gap = date(2026, 12, 20)
        reserved = TARGET + timedelta(days=2)
        client, table = supabase_client(seeded_schedule(gap, TARGET) + [
            {"date": reserved.isoformat(), "answer": "reserved"},
        ])
        with patch.object(automation, "eligible_words", return_value=CANDIDATES) as eligible:
            automation.replenish(client, NOW, publish=True, reviewer=review_all)
        self.assertTrue({"seed-0", "reserved"} <= eligible.call_args.args[0])
        table.insert.assert_called_once()
        rows = table.insert.call_args.args[0]
        expected_dates = [gap, TARGET] + [
            TARGET + timedelta(days=offset) for offset in range(1, 28) if offset != 2
        ]
        self.assertEqual(len(rows), 28)
        self.assertEqual([row["date"] for row in rows], [day.isoformat() for day in expected_dates])
        self.assertEqual({row["answer"] for row in rows}, set(CANDIDATES))
        self.assertEqual(table.insert.call_args.kwargs, {"returning": "minimal"})
        table.insert.return_value.execute.assert_called_once_with()
        self.assertIn("Published 28 new puzzles.", self.output.getvalue())
        self.assertNotIn(CANDIDATES[0], self.output.getvalue())

    def test_expired_schedule_caps_refill_at_28_from_the_first_active_date(self):
        expired = START - timedelta(days=1)
        client, table = supabase_client([{"date": expired.isoformat(), "answer": "FOREST"}])
        with patch.object(automation, "eligible_words", return_value=CANDIDATES):
            automation.replenish(client, NOW, publish=True, reviewer=review_all)
        dates = [row["date"] for row in table.insert.call_args.args[0]]
        self.assertIn("Missing dates in coverage window: 30", self.output.getvalue())
        self.assertEqual(dates, [(START + timedelta(days=offset)).isoformat() for offset in range(28)])

    def test_dry_run_reviews_words_and_keeps_supabase_read_only(self):
        client, table = supabase_client(seeded_schedule(TARGET))
        reviewer = Mock(side_effect=review_all)
        with patch.object(automation, "eligible_words", return_value=CANDIDATES):
            automation.replenish(client, NOW, publish=False, reviewer=reviewer)
        reviewer.assert_called_once()
        self.assertEqual(set(reviewer.call_args.args[0]), set(CANDIDATES))
        table.insert.assert_not_called()
        self.assertIn("Dry run selected 28", self.output.getvalue())
        self.assertNotIn(CANDIDATES[0], self.output.getvalue())

    def test_openai_review_requests_structured_decisions_for_words_only(self):
        result = review_all(["FOREST"])
        message = SimpleNamespace(content=json.dumps(result), refusal=None)
        completion = SimpleNamespace(choices=[SimpleNamespace(finish_reason="stop", message=message)])
        openai = MagicMock()
        create = openai.return_value.__enter__.return_value.chat.completions.create
        create.return_value = completion
        with patch("openai.OpenAI", openai), patch.dict("os.environ", {"OPENAI_API_KEY": "test-key"}):
            self.assertEqual(automation.review_words(["FOREST"]), result)
        request = create.call_args.kwargs
        self.assertEqual(request["model"], "gpt-5.4")
        self.assertEqual(request["response_format"]["type"], "json_schema")
        self.assertEqual(json.loads(request["messages"][1]["content"]), {"words": ["FOREST"]})

    def test_review_must_return_exactly_one_boolean_decision_for_each_word(self):
        forest = {"word": "FOREST", "accept": True}
        garlic = {"word": "GARLIC", "accept": False}
        self.assertEqual(
            automation.approved_words(["FOREST", "GARLIC"], {"reviews": [garlic, forest]}),
            ["FOREST"],
        )
        for reviews in (
            [],
            [forest],
            [forest, forest],
            [forest, {"word": "STREAM", "accept": True}],
            [forest, {**garlic, "accept": "false"}],
            [forest, {**garlic, "word": ["GARLIC"]}],
            [forest, {**garlic, "unexpected": "value"}],
            [forest, None],
        ):
            with self.subTest(reviews=reviews), self.assertRaises(automation.DeduceGenerationError):
                automation.approved_words(["FOREST", "GARLIC"], {"reviews": reviews})

    def test_insufficient_or_malformed_reviews_leave_the_queue_untouched(self):
        for review in (review_all(CANDIDATES, accept=False), {"reviews": []}):
            client, table = supabase_client(seeded_schedule(TARGET))
            with (
                self.subTest(review=review),
                patch.object(automation, "eligible_words", return_value=CANDIDATES),
                self.assertRaises(automation.DeduceGenerationError),
            ):
                automation.replenish(client, NOW, publish=True, reviewer=Mock(return_value=review))
            table.insert.assert_not_called()

    def test_review_is_bounded_to_four_disjoint_batches_of_sixty(self):
        candidates = [f"candidate-{index}" for index in range(300)]
        reviewer = Mock(side_effect=lambda batch: review_all(batch, accept=False))
        with self.assertRaisesRegex(automation.DeduceGenerationError, "approved 0 of the 1"):
            automation.select_answers(candidates, 1, reviewer)
        batches = [call.args[0] for call in reviewer.call_args_list]
        self.assertEqual([len(batch) for batch in batches], [60] * 4)
        self.assertEqual(len({word for batch in batches for word in batch}), 240)

    def test_rerun_after_conflict_rereads_history_and_does_not_reinsert(self):
        rows = seeded_schedule(TARGET)
        client, table = supabase_client(rows)
        insert_request = table.insert.return_value.execute

        def conflict():
            # Another publisher filled the slot after this run read the schedule.
            rows.append({"date": TARGET.isoformat(), "answer": "GARLIC"})
            raise RuntimeError("Supabase reported an answer conflict for FOREST")

        insert_request.side_effect = conflict
        with (
            patch.object(automation, "eligible_words", return_value=CANDIDATES),
            self.assertRaises(automation.DeduceGenerationError) as raised,
        ):
            automation.replenish(client, NOW, publish=True, reviewer=review_all)
        self.assertNotIn("FOREST", str(raised.exception))

        reviewer = Mock()
        automation.replenish(client, NOW, publish=True, reviewer=reviewer)
        reviewer.assert_not_called()
        table.insert.assert_called_once()

    def test_cli_redacts_unexpected_api_output_and_returns_failure(self):
        with (
            patch("sys.argv", ["automate_deduce.py", "--publish"]),
            patch.dict("os.environ", {"SUPABASE_URL": "https://example.com", "SUPABASE_KEY": "test-key"}),
            patch("supabase.create_client", side_effect=RuntimeError("token test-key, answer GARLIC")),
        ):
            self.assertEqual(automation.main(), 1)
        self.assertIn("Failed:", self.output.getvalue())
        self.assertNotIn("test-key", self.output.getvalue())
        self.assertNotIn("GARLIC", self.output.getvalue())


if __name__ == "__main__":
    unittest.main()
