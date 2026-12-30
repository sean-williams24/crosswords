"""Choose the next daily crossword date and unused puzzle number independently."""

from datetime import date, timedelta
import os


def next_release(client, *, today: date | None = None) -> tuple[date, int]:
    latest_dates = (client.table("puzzles").select("date")
                    .order("date", desc=True).limit(1).execute().data)
    highest_numbers = (client.table("puzzles").select("puzzle_number")
                       .order("puzzle_number", desc=True).limit(1).execute().data)

    last_date = (date.fromisoformat(latest_dates[0]["date"])
                 if latest_dates else today or date.today())
    # Rescheduled puzzles can have higher numbers than the latest dated row.
    last_number = highest_numbers[0]["puzzle_number"] if highest_numbers else 0
    return last_date + timedelta(days=1), last_number + 1


def main() -> None:
    from supabase import create_client

    client = create_client(os.environ["SUPABASE_URL"], os.environ["SUPABASE_KEY"])
    start, start_number = next_release(client)
    print(f"start={start.isoformat()}")
    print(f"start_number={start_number}")


if __name__ == "__main__":
    main()
