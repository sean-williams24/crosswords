"""Read-only audit of active/future release dates; never reads puzzle answers."""

import argparse
from datetime import date, datetime, timedelta, timezone
import os
from pathlib import Path

TABLES = {
    "crossword": "puzzles",
    "weekly": "weekly_puzzles",
    "backword": "backword_words",
    "wotd": "words_of_the_day",
    "midword": "midword_puzzles",
    "anagram": "anagram_puzzles",
    "decifr": "deduce_puzzles",
}
PAGE_SIZE = 500


def fetch_dates(client, table: str) -> list[date]:
    """Keep paging until empty, even when the server caps pages below our limit."""
    days = []
    while True:
        page = (client.table(table).select("date").order("date")
                .range(len(days), len(days) + PAGE_SIZE - 1).execute().data)
        if not page:
            return days
        days.extend(date.fromisoformat(row["date"]) for row in page)


def coverage_errors(days: list[date], now: datetime, *, weekly: bool = False) -> list[str]:
    if not days:
        return ["Schedule is empty; no release coverage can be verified."]
    # Include dates still playable anywhere, and require coverage for the first
    # timezone to start a new day. Clamp to the first release for prelaunch games.
    start = now.astimezone(timezone(timedelta(hours=-12))).date()
    target = now.astimezone(timezone(timedelta(hours=14))).date()
    if weekly:
        start -= timedelta(days=(start.weekday() + 1) % 7)
        target -= timedelta(days=(target.weekday() + 1) % 7)
    start = max(start, min(days))
    end = max(target, max(days))
    step = timedelta(days=7 if weekly else 1)
    published = set(days)
    errors = []
    if weekly:
        errors.extend(f"Non-Sunday weekly release: {day}" for day in sorted(published) if day.weekday() != 6)
    while start <= end:
        if start not in published:
            errors.append(f"Missing release: {start}")
        start += step
    return errors


def audit(client, games: list[str], now: datetime) -> tuple[bool, str]:
    lines = ["## Supabase schedule coverage", ""]
    passed = True
    for game in games:
        try:
            days = fetch_dates(client, TABLES[game])
            errors = coverage_errors(days, now, weekly=game == "weekly")
        except Exception:
            # Do not put API exception bodies or credentials in logs/issues.
            errors = ["Could not read schedule dates; check credentials, schema and connectivity."]
        if errors:
            passed = False
            lines.append(f"### {game}: FAILED")
            lines.extend(f"- {error}" for error in errors)
        else:
            lines.append(f"- {game}: OK through {max(days)}")
    return passed, "\n".join(lines) + "\n"


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--game", choices=[*TABLES, "all"], default="all")
    args = parser.parse_args()
    from supabase import create_client

    client = create_client(os.environ["SUPABASE_URL"], os.environ["SUPABASE_KEY"])
    games = list(TABLES) if args.game == "all" else [args.game]
    passed, summary = audit(client, games, datetime.now(timezone.utc))
    print(summary)
    if os.environ.get("GITHUB_STEP_SUMMARY"):
        with Path(os.environ["GITHUB_STEP_SUMMARY"]).open("a") as handle:
            handle.write(summary)
    return 0 if passed else 1


if __name__ == "__main__":
    raise SystemExit(main())
