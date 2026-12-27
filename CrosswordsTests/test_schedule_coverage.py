"""Focused backend safeguards; no network calls or puzzle generation."""

from datetime import date, datetime, timezone
import contextlib
import io
from pathlib import Path
import sys
import unittest
from unittest.mock import MagicMock, patch

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "Backend"))
import check_schedule_coverage as coverage
import generate_backword
import generate_puzzle

NOW = datetime(2026, 12, 27, 12, tzinfo=timezone.utc)


def days(*values):
    return [date.fromisoformat(value) for value in values]


class ScheduleCoverageTests(unittest.TestCase):
    def test_internal_gap_is_reported_through_furthest_release(self):
        errors = coverage.coverage_errors(days("2026-12-27", "2026-12-28", "2026-12-30"), NOW)
        self.assertEqual(errors, ["Missing release: 2026-12-29"])

    def test_today_missing_even_when_later_dates_exist(self):
        self.assertIn("Missing release: 2026-12-27", coverage.coverage_errors(
            days("2026-12-20", "2026-12-28"), NOW))

    def test_complete_schedule_passes(self):
        self.assertEqual([], coverage.coverage_errors(days("2026-12-27", "2026-12-28"), NOW))

    def test_exhausted_schedule_fails(self):
        self.assertEqual(["Missing release: 2026-12-27", "Missing release: 2026-12-28"],
                         coverage.coverage_errors(days("2026-12-26"), NOW))

    def test_empty_schedule_fails(self):
        self.assertTrue(coverage.coverage_errors([], NOW))

    def test_prelaunch_does_not_require_dates_before_first_release(self):
        self.assertEqual([], coverage.coverage_errors(days("2027-01-01", "2027-01-02"), NOW))

    def test_still_active_previous_day_is_checked(self):
        now = datetime(2026, 12, 28, 1, tzinfo=timezone.utc)
        self.assertIn("Missing release: 2026-12-27", coverage.coverage_errors(
            days("2026-12-26", "2026-12-28"), now))

    def test_earliest_timezone_new_day_is_required(self):
        self.assertIn("Missing release: 2026-12-28",
                      coverage.coverage_errors(days("2026-12-27"), NOW))

    def test_weekly_checks_only_sundays(self):
        self.assertEqual([], coverage.coverage_errors(
            days("2026-12-27", "2027-01-03"), NOW, weekly=True))
        self.assertEqual(["Missing release: 2027-01-03"], coverage.coverage_errors(
            days("2026-12-27", "2027-01-10"), NOW, weekly=True))

    def test_current_weekly_release_is_required(self):
        self.assertIn("Missing release: 2026-12-27", coverage.coverage_errors(
            days("2026-12-20", "2027-01-03"), NOW, weekly=True))

    def test_non_sunday_weekly_row_fails(self):
        self.assertTrue(any("Non-Sunday" in error for error in coverage.coverage_errors(
            days("2026-12-27", "2026-12-28"), NOW, weekly=True)))

    def test_pagination_continues_after_short_server_page(self):
        client = MagicMock()
        query = client.table.return_value.select.return_value.order.return_value
        query.range.return_value.execute.side_effect = [
            MagicMock(data=[{"date": "2026-12-27"}]),
            MagicMock(data=[{"date": "2026-12-28"}]), MagicMock(data=[])]
        self.assertEqual(days("2026-12-27", "2026-12-28"), coverage.fetch_dates(client, "puzzles"))
        self.assertEqual([call.args for call in query.range.call_args_list], [(0, 499), (1, 500), (2, 501)])
        self.assertEqual([call.args for call in client.table.return_value.select.call_args_list],
                         [("date",), ("date",), ("date",)])

    def test_audit_reports_every_game_despite_read_failure(self):
        with patch.object(coverage, "fetch_dates", side_effect=[RuntimeError("secret"), days("2026-12-27", "2026-12-28")]):
            passed, summary = coverage.audit(None, ["crossword", "decifr"], NOW)
        self.assertFalse(passed)
        self.assertIn("crossword: FAILED", summary)
        self.assertIn("decifr: OK", summary)
        self.assertNotIn("secret", summary)

    def test_every_generation_workflow_verifies_coverage(self):
        workflows = {"puzzles": "crossword", "weekly-puzzles": "weekly", "backword": "backword",
                     "wotd": "wotd", "midword": "midword", "anagram": "anagram", "decifr": "decifr"}
        for workflow, game in workflows.items():
            with self.subTest(game=game):
                text = (ROOT / f".github/workflows/generate-{workflow}.yml").read_text()
                self.assertIn(f"check_schedule_coverage.py --game {game}", text)
                self.assertIn("cancel-in-progress: false", text)

    def test_daily_audit_checks_all_and_reports_failure(self):
        text = (ROOT / ".github/workflows/audit-schedules.yml").read_text()
        self.assertIn('cron: "15 11 * * *"', text)
        self.assertIn("check_schedule_coverage.py --game all", text)
        self.assertIn("if: failure()", text)
        self.assertIn("issues.create", text)


class StopBeforeLaterDatesTests(unittest.TestCase):
    def run_daily(self, raw, valid=True, upload_error=None):
        with patch.object(sys, "argv", ["generate_puzzle.py", "--date", "2026-12-27", "--count", "3"]), \
             patch.object(generate_puzzle, "load_word_bank", return_value={}), \
             patch.object(generate_puzzle, "generate_puzzle", return_value=raw) as generate, \
             patch.object(generate_puzzle, "validate_puzzle", return_value=valid), \
             patch.object(generate_puzzle, "build_puzzle_payload", return_value={"clues": []}), \
             patch.object(generate_puzzle, "upload_to_supabase", side_effect=upload_error) as upload, \
             contextlib.redirect_stdout(io.StringIO()):
            with self.assertRaises(SystemExit) as result:
                generate_puzzle.main()
            self.assertEqual(1, result.exception.code)
        return generate, upload

    def test_daily_generation_failure_never_attempts_later_date(self):
        generate, upload = self.run_daily(None)
        self.assertEqual(1, generate.call_count)
        upload.assert_not_called()

    def test_daily_validation_failure_never_attempts_later_date(self):
        generate, upload = self.run_daily({"_template_index": 0}, valid=False)
        self.assertEqual(1, generate.call_count)
        upload.assert_not_called()

    def test_daily_upload_failure_never_attempts_later_date(self):
        generate, upload = self.run_daily({"_template_index": 0}, upload_error=RuntimeError("offline"))
        self.assertEqual(1, generate.call_count)
        self.assertEqual(1, upload.call_count)

    def test_backword_upload_failure_stops_before_later_date(self):
        client = MagicMock()
        client.table.return_value.insert.return_value.execute.side_effect = [MagicMock(), RuntimeError("offline")]
        with patch.object(generate_backword, "create_client", return_value=client), \
             contextlib.redirect_stdout(io.StringIO()), contextlib.redirect_stderr(io.StringIO()):
            uploaded = generate_backword.upload_words(
                [{"word": "ONE"}, {"word": "TWO"}, {"word": "THREE"}],
                date(2026, 12, 27), "url", "key", [1, 2, 3])
        self.assertEqual(1, uploaded)
        self.assertEqual(2, client.table.return_value.insert.call_count)


if __name__ == "__main__":
    unittest.main()
