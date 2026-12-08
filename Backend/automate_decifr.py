"""Review new Decifr answers and fill the upcoming Supabase release schedule."""

import argparse
from datetime import date, datetime, timedelta, timezone
import json
import os
import random
from zoneinfo import ZoneInfo

from prepare_decifr_schedule import guess_words


MIN_COVERAGE_DAYS = 28
REFILL_DAYS = 28
MIN_ZIPF = 3.5
PAGE_SIZE = 1000
BATCH_SIZE = 60
MAX_BATCHES = 4
MODEL = "gpt-5.4"

REVIEW_PROMPT = """Screen six-letter English answers for a family-friendly daily word game.
Approve only familiar standalone words a general audience could reasonably guess.
Common US and UK spellings and words with repeated letters are welcome.
Reject proper names, brands, abbreviations, obscure or specialist terms, and words
with offensive, explicit, or otherwise unsuitable common meanings. Reject if unsure.
Return exactly one decision for each supplied word. Copy each word exactly."""

REVIEW_FORMAT = {
    "type": "json_schema",
    "json_schema": {
        "name": "decifr_review",
        "strict": True,
        "schema": {
            "type": "object",
            "additionalProperties": False,
            "required": ["reviews"],
            "properties": {
                "reviews": {
                    "type": "array",
                    "items": {
                        "type": "object",
                        "additionalProperties": False,
                        "required": ["word", "accept"],
                        "properties": {
                            "word": {"type": "string"},
                            "accept": {"type": "boolean"},
                        },
                    },
                },
            },
        },
    },
}


class DecifrGenerationError(RuntimeError):
    """An error whose message is safe for workflow logs."""


def fetch_existing(client):
    rows = []
    while True:
        offset = len(rows)
        try:
            page = (
                client.table("deduce_puzzles")
                .select("date,answer")
                .order("date")
                .range(offset, offset + PAGE_SIZE - 1)
                .execute()
                .data
            )
        except Exception:
            raise DecifrGenerationError(
                "Could not read the Decifr schedule from Supabase. Check the credentials and migration."
            ) from None
        if not page:
            return rows
        rows.extend(page)


def coverage_window(now: datetime, first_release: date) -> tuple[date, date]:
    # UTC−12 is the last timezone to finish a given local date.
    last_timezone_today = now.astimezone(timezone(timedelta(hours=-12))).date()
    first_timezone_today = now.astimezone(ZoneInfo("Pacific/Kiritimati")).date()
    start = max(last_timezone_today, first_release)
    target = max(first_timezone_today, first_release) + timedelta(days=MIN_COVERAGE_DAYS - 1)
    return start, target


def eligible_words(used: set[str]) -> list[str]:
    from wordfreq import zipf_frequency

    return [
        word for word in guess_words()
        if word not in used and zipf_frequency(word.lower(), "en") >= MIN_ZIPF
    ]


def review_words(batch: list[str]) -> dict:
    from openai import OpenAI

    if not os.environ.get("OPENAI_API_KEY"):
        raise DecifrGenerationError("OPENAI_API_KEY is required when the Decifr schedule needs replenishment.")
    try:
        with OpenAI(timeout=90) as client:
            response = client.chat.completions.create(
                model=MODEL,
                messages=[
                    {"role": "system", "content": REVIEW_PROMPT},
                    {"role": "user", "content": json.dumps({"words": batch})},
                ],
                response_format=REVIEW_FORMAT,
            )
    except Exception:
        raise DecifrGenerationError(
            "The Decifr review request failed. Check the OpenAI credentials and API access."
        ) from None

    if not response.choices:
        raise DecifrGenerationError("The Decifr reviewer did not return a decision.")
    choice = response.choices[0]
    if choice.finish_reason != "stop" or choice.message.refusal or not choice.message.content:
        raise DecifrGenerationError("The Decifr reviewer did not return a complete decision.")
    try:
        return json.loads(choice.message.content)
    except json.JSONDecodeError:
        raise DecifrGenerationError("The Decifr reviewer returned invalid JSON.") from None


def approved_words(batch: list[str], response: object) -> list[str]:
    error = "Decifr review decisions must match the submitted words exactly."
    if not isinstance(response, dict) or response.keys() != {"reviews"} or not isinstance(response["reviews"], list):
        raise DecifrGenerationError(error)

    expected = set(batch)
    decisions = {}
    for review in response["reviews"]:
        if not isinstance(review, dict) or review.keys() != {"word", "accept"}:
            raise DecifrGenerationError(error)
        word = review["word"]
        accept = review["accept"]
        if not isinstance(word, str) or word not in expected or word in decisions or type(accept) is not bool:
            raise DecifrGenerationError(error)
        decisions[word] = accept
    if decisions.keys() != expected:
        raise DecifrGenerationError(error)
    return [word for word in batch if decisions[word]]


def select_answers(candidates: list[str], needed: int, reviewer) -> list[str]:
    if len(candidates) < needed:
        raise DecifrGenerationError(f"Only {len(candidates)} eligible answers remain for {needed} missing dates.")
    sample = random.SystemRandom().sample(candidates, min(len(candidates), BATCH_SIZE * MAX_BATCHES))
    approved = []
    for offset in range(0, len(sample), BATCH_SIZE):
        batch = sample[offset:offset + BATCH_SIZE]
        approved.extend(approved_words(batch, reviewer(batch)))
        if len(approved) >= needed:
            return approved[:needed]
    raise DecifrGenerationError(f"AI review approved {len(approved)} of the {needed} answers needed to fill the schedule.")


def replenish(client, now: datetime, *, publish: bool, reviewer=review_words) -> None:
    existing = fetch_existing(client)
    if not existing:
        raise DecifrGenerationError(
            "The Decifr schedule is empty. Seed the first release with prepare_decifr_schedule.py."
        )

    scheduled_dates = {date.fromisoformat(row["date"]) for row in existing}
    start, target = coverage_window(now, min(scheduled_dates))
    window = (start + timedelta(days=offset) for offset in range((target - start).days + 1))
    new_dates = [day for day in window if day not in scheduled_dates]
    print(f"- Coverage window: {start} to {target}")
    print(f"- Missing dates in coverage window: {len(new_dates)}")
    if not new_dates:
        print(f"- At least {MIN_COVERAGE_DAYS} days are covered. Skipping generation.")
        return

    new_dates = new_dates[:REFILL_DAYS]
    next_date = target + timedelta(days=1)
    while len(new_dates) < REFILL_DAYS:
        if next_date not in scheduled_dates:
            new_dates.append(next_date)
        next_date += timedelta(days=1)
    print(f"- Preparing {len(new_dates)} new puzzles for {new_dates[0]} to {new_dates[-1]}.")

    used = {row["answer"] for row in existing}
    answers = select_answers(eligible_words(used), len(new_dates), reviewer)
    if not publish:
        print(f"- Dry run selected {len(answers)} answers. Supabase was read only.")
        return

    rows = [
        {"date": day.isoformat(), "answer": answer}
        for day, answer in zip(new_dates, answers, strict=True)
    ]
    try:
        client.table("deduce_puzzles").insert(rows, returning="minimal").execute()
    except Exception:
        # The date and answer constraints reject a conflicting batch in full.
        # After a conflict or a lost response, the next run starts with a fresh read.
        raise DecifrGenerationError(
            "Could not confirm the Decifr insert. Check the Supabase status and rerun to re-read the schedule."
        ) from None
    print(f"- Published {len(rows)} new puzzles.")


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    mode = parser.add_mutually_exclusive_group(required=True)
    mode.add_argument("--dry-run", action="store_true", help="Review new answers without writing to Supabase")
    mode.add_argument("--publish", action="store_true", help="Review and insert 28 puzzles if coverage is low")
    args = parser.parse_args()

    print("## Decifr generation")
    try:
        from supabase import create_client

        url, key = os.environ.get("SUPABASE_URL"), os.environ.get("SUPABASE_KEY")
        if not url or not key:
            raise DecifrGenerationError("SUPABASE_URL and service-role SUPABASE_KEY are required.")
        replenish(create_client(url, key), datetime.now(timezone.utc), publish=args.publish)
    except DecifrGenerationError as error:
        print(f"- Failed: {error}")
        return 1
    except Exception:
        # API exception bodies may contain unpublished answers or credentials.
        print("- Failed: unexpected error while preparing the Decifr schedule.")
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
