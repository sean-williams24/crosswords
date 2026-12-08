from datetime import date
import unittest

from prepare_decifr_schedule import ANSWERS, LEXICON, guess_words, lexicon_text, schedule_sql


class DecifrScheduleTests(unittest.TestCase):
    def test_bundled_dictionary_matches_web_and_preserves_attribution(self):
        self.assertEqual(LEXICON.read_text(), lexicon_text(guess_words()))
        self.assertIn("CC BY-SA 4.0", LEXICON.read_text())
        self.assertIn("Kevin Atkinson", LEXICON.read_text())

    def test_schedule_contains_one_valid_answer_per_day_across_months(self):
        sql = schedule_sql(date(2026, 12, 31), guess_words())
        self.assertEqual(len(ANSWERS), 28)
        self.assertEqual(sql.count("', '"), 28)
        self.assertIn("('2026-12-31', 'BUTTON')", sql)
        self.assertIn("('2027-01-27', 'ROCKET')", sql)
        self.assertIn("INSERT INTO public.deduce_puzzles (date, answer)", sql)
        self.assertTrue(sql.startswith("BEGIN;"))
        self.assertTrue(sql.endswith("COMMIT;"))

    def test_schedule_requires_answers_from_dictionary(self):
        with self.assertRaises(ValueError):
            schedule_sql(date(2026, 12, 31), [])
