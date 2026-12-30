"""Daily scheduling regressions; no network calls or puzzle generation."""

from datetime import date
from pathlib import Path
import sys
import unittest
from unittest.mock import MagicMock

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "Backend"))
from next_crossword_release import next_release


class NextCrosswordReleaseTests(unittest.TestCase):
    def client_for(self, rows):
        client = MagicMock()
        table = client.table.return_value

        def select(field):
            query = MagicMock()

            def order(column, *, desc):
                ordered = sorted(rows, key=lambda row: row[column], reverse=desc)
                query.limit.return_value.execute.return_value.data = [
                    {field: row[field]} for row in ordered[:1]
                ]
                return query

            query.order.side_effect = order
            return query

        table.select.side_effect = select
        return client

    def test_rescheduled_highest_number_does_not_collide(self):
        client = self.client_for([
            {"date": "2026-12-25", "puzzle_number": 321},
            {"date": "2027-01-22", "puzzle_number": 320},
        ])

        self.assertEqual((date(2027, 1, 23), 322), next_release(client))
        self.assertTrue(all(call.args == ("puzzles",) for call in client.table.call_args_list))

    def test_normal_schedule_advances_both_values(self):
        client = self.client_for([
            {"date": "2026-12-30", "puzzle_number": 10},
            {"date": "2026-12-31", "puzzle_number": 11},
        ])

        self.assertEqual((date(2027, 1, 1), 12), next_release(client))

    def test_empty_table_starts_tomorrow_at_one(self):
        self.assertEqual(
            (date(2027, 1, 1), 1),
            next_release(self.client_for([]), today=date(2026, 12, 31)),
        )

    def test_read_failure_does_not_fall_back_to_new_schedule(self):
        for field in ("date", "puzzle_number"):
            with self.subTest(field=field):
                client = self.client_for([
                    {"date": "2027-01-22", "puzzle_number": 320},
                ])
                select = client.table.return_value.select.side_effect

                def failing_select(selected_field):
                    if selected_field == field:
                        query = MagicMock()
                        query.order.return_value.limit.return_value.execute.side_effect = RuntimeError("offline")
                        return query
                    return select(selected_field)

                client.table.return_value.select.side_effect = failing_select
                with self.assertRaisesRegex(RuntimeError, "offline"):
                    next_release(client)

    def test_workflow_uses_tested_schedule_helper(self):
        workflow = (ROOT / ".github/workflows/generate-puzzles.yml").read_text()
        self.assertIn('python3 Backend/next_crossword_release.py >> "$GITHUB_OUTPUT"', workflow)


if __name__ == "__main__":
    unittest.main()
