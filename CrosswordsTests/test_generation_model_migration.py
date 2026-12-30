"""Generator request compatibility tests; all API calls are mocked."""

import json
import os
from pathlib import Path
import sys
from types import SimpleNamespace
import unittest
from unittest.mock import MagicMock, patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "Backend"))
import generate_backword
import generate_wotd


def completion(payload):
    return SimpleNamespace(choices=[SimpleNamespace(
        message=SimpleNamespace(content=json.dumps(payload)))])


class GenerationModelMigrationTests(unittest.TestCase):
    def test_backword_prompts_request_an_object_matching_json_mode(self):
        prompt = generate_backword.ENRICH_USER.format(words="CASTLE, SHARON")
        example = json.loads(prompt.split("Return a JSON object like:\n", 1)[1])

        self.assertIn('Return ONLY a JSON object with a "words" array',
                      generate_backword.ENRICH_SYSTEM)
        self.assertNotIn("Return ONLY a JSON array", generate_backword.ENRICH_SYSTEM)
        self.assertEqual(generate_backword.json_array_from_response(json.dumps(example)), [
            {"word": "CASTLE", "reject": False, "clue": "CHESS"},
            {"word": "SHARON", "reject": True, "clue": ""},
        ])

    def test_wotd_uses_luna_without_reasoning_on_every_retry(self):
        client = MagicMock()
        client.chat.completions.create.side_effect = [
            completion({"words": []}),
            completion({"words": [{"word": "Luminous"}]}),
        ]

        with patch("openai.OpenAI", return_value=client), \
             patch.dict(os.environ, {"OPENAI_API_KEY": "test-key"}):
            words = generate_wotd.generate_words_with_llm(1, set(), max_retries=2)

        self.assertEqual(words, [{"word": "Luminous"}])
        self.assertEqual(client.chat.completions.create.call_count, 2)
        for call in client.chat.completions.create.call_args_list:
            self.assertEqual(call.kwargs["model"], "gpt-6-luna")
            self.assertEqual(call.kwargs["reasoning_effort"], "none")
            self.assertEqual(call.kwargs["temperature"], 0.7)
            self.assertEqual(call.kwargs["response_format"], {"type": "json_object"})

    def test_backword_default_enrichment_uses_luna_without_reasoning(self):
        with patch.object(sys, "argv", ["generate_backword.py"]):
            args = generate_backword.parse_args()

        client = MagicMock()
        client.chat.completions.create.return_value = completion({
            "words": [{"word": "castle", "clue": "CHESS", "reject": False}],
        })
        with patch.object(generate_backword, "OpenAI", return_value=client):
            words = generate_backword.enrich_words(["CASTLE"], args.model, "test-key")

        self.assertEqual(words, [{"word": "CASTLE", "clue": "CHESS", "reject": False}])
        request = client.chat.completions.create.call_args.kwargs
        self.assertEqual(request["model"], "gpt-6-luna")
        self.assertEqual(request["reasoning_effort"], "none")
        self.assertEqual(request["temperature"], 0.3)
        self.assertEqual(request["response_format"], {"type": "json_object"})
        self.assertEqual(args.validator_model, "gpt-5.4")

    def test_backword_model_override_does_not_receive_luna_only_settings(self):
        with patch.object(sys, "argv", ["generate_backword.py", "--model", "custom-model"]):
            args = generate_backword.parse_args()

        client = MagicMock()
        client.chat.completions.create.return_value = completion({"words": []})
        with patch.object(generate_backword, "OpenAI", return_value=client):
            generate_backword.enrich_words(["CASTLE"], args.model, "test-key")

        request = client.chat.completions.create.call_args.kwargs
        self.assertEqual(request["model"], "custom-model")
        self.assertNotIn("reasoning_effort", request)


if __name__ == "__main__":
    unittest.main()
