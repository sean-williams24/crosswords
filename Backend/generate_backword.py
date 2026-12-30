from __future__ import annotations

"""
Backword Daily Word Generator
==============================

Generates 6-letter daily words for the Backword game and uploads them to Supabase.

Pipeline:
  1. Extract 6-letter words from wordfreq (frequency-ranked, mid-frequency band)
  2. Enrich with GPT-6 Luna: add clue
  3. Upload to Supabase `backword_words` table

Usage:
    python generate_backword.py --count 14                  # Generate 14 words
    python generate_backword.py --date 2026-04-07           # Start from specific date
    python generate_backword.py --dry-run                   # Generate without uploading
    python generate_backword.py --count 14 --dry-run        # Preview 14 words

Environment Variables (only needed for upload):
    SUPABASE_URL  — Your Supabase project URL
    SUPABASE_KEY  — Your Supabase service-role key (NOT anon key)
    OPENAI_API_KEY — Required for word enrichment
"""

import argparse
import json
import os
import random
import sys
import time
from datetime import date, timedelta

try:
    from wordfreq import top_n_list
    HAS_WORDFREQ = True
except ImportError:
    HAS_WORDFREQ = False

try:
    from openai import OpenAI
except ImportError:
    # Keep pure helpers importable by read-only maintenance tools. The CLI still
    # fails clearly before an API-backed generation run begins.
    OpenAI = None

try:
    from supabase import create_client
except ImportError:
    create_client = None

from inflection_safety import known_bad_backword_pair_reason


# ── Constants ──────────────────────────────────────────────────────────────

# Mid-frequency band: common enough to know, rare enough to not be trivial.
# wordfreq top_n_list('en', N) returns words sorted by frequency descending.
# We skip the very top (too easy) and stop before very rare words.
WORDFREQ_TOP_N     = 100_000   # Pull from top 100k English words
WORDFREQ_SKIP_TOP  = 3_000     # Skip the 3k most common (trivial)
WORD_LENGTH        = 6

# Fallback seed words if wordfreq is unavailable
FALLBACK_WORDS = [
    "CASTLE", "BRIDGE", "FOREST", "PLANET", "MARKET", "SILENT",
    "FLIGHT", "WINTER", "GARDEN", "CANDLE", "MIRROR", "BRONZE",
    "SILVER", "TEMPLE", "HARBOR", "SHIELD", "VIOLET", "BREEZE",
    "GRAVEL", "LOCKET", "PILLAR", "TURKEY", "FALCON", "WALRUS",
    "LIZARD", "ORCHID", "GINGER", "PEPPER", "MANGO", "COBALT",
]


# ── Word Pool ──────────────────────────────────────────────────────────────

def build_word_pool() -> list[str]:
    """Return a deduplicated list of candidate 6-letter English words."""
    if not HAS_WORDFREQ:
        print("⚠  wordfreq not available — using fallback word list", file=sys.stderr)
        return FALLBACK_WORDS[:]

    words = top_n_list("en", WORDFREQ_TOP_N)
    candidates = []
    for word in words[WORDFREQ_SKIP_TOP:]:
        clean = word.upper()
        if (
            len(clean) == WORD_LENGTH
            and clean.isalpha()
            and clean.isascii()
        ):
            candidates.append(clean)
        if len(candidates) >= 5_000:
            break

    # Shuffle so repeated runs don't always pick same words
    random.shuffle(candidates)
    return candidates


def get_used_words(client) -> set[str]:
    """Fetch words already in the Supabase table."""
    try:
        rows = client.table("backword_words").select("word_data").execute()
        used = set()
        for row in rows.data:
            wd = row.get("word_data", {})
            if isinstance(wd, dict) and "word" in wd:
                used.add(wd["word"].upper())
        return used
    except Exception as e:
        print(f"⚠  Could not fetch used words: {e}", file=sys.stderr)
        return set()


# ── LLM Enrichment ────────────────────────────────────────────────────────

ENRICH_SYSTEM = """You are a lateral puzzle designer creating clues for a word game.
For each 6-letter English word provided, return a JSON object with:
  - "word": the word in UPPERCASE
  - "reject": true if the word must be excluded (see criteria), false otherwise
  - "clue": exactly ONE single word — an abstract association, thematic link, or lateral hint

STRICT CONSTRAINTS for "clue":
  - Must NOT contain any part of the root word
  - Must be a single word only
  - Should require lateral thinking to connect to the word
  - A direct synonym or descriptor is allowed when it is the clearest natural clue,
    but prefer a non-identical lateral association where one is equally good
  - Must be a direct semantic fit for the exact answer:
    * The clue must point to something the answer directly is, has, does, causes, receives, or strongly evokes
    * Do NOT use clues that are merely a related process, phase, result, cause, container, setting, or neighboring concept
    * Reject or rewrite tenuous links where the answer is only a stage, participant, ingredient, tool, or byproduct of the clue
  - Must match the answer's grammatical form when read as a clue/answer pair:
    * base verb answers need base-form clue associations, not third-person forms
    * plural answers need plural clue associations
    * nouns, adjectives, past tense, gerunds, comparatives, and superlatives must not be crossed
    * reject or rewrite mismatches like ACHIEVE/EXCELS, DUPLICATE/CLONES, CRUELTY/UNKIND
  - Never rely on a player mentally correcting the clue to a nearby word, inflection,
    derivative, or spelling. For example, CHEESY/CORNY is valid, but CHEESY/CORN is not.

EXAMPLES of good clues (study these carefully):
  {"word": "WAITED", "clue": "PATIENCE"}   — hints at the state of mind required
  {"word": "SILENT", "clue": "VOLUME"}     — points to the absence of the concept
  {"word": "SHIELD", "clue": "KNIGHT"}     — thematic association
  {"word": "CASTLE", "clue": "CHESS"}      — lateral connection
  {"word": "CANDLE", "clue": "FLICKER"}    — focuses on a characteristic
  {"word": "WINTER", "clue": "FROST"}      — evokes the physical reality
  {"word": "CHEESY", "clue": "CORNY"}     — exact adjective form and natural descriptor

EXAMPLES of bad inflection matches:
  {"word": "ACHIEVE", "clue": "EXCELS"}     — EXCELS is third-person; ACHIEVE is base verb
  {"word": "DUPLICATE", "clue": "CLONES"}   — CLONES is plural/third-person; DUPLICATE is base verb or adjective
  {"word": "CRUELTY", "clue": "UNKIND"}     — UNKIND is adjective; CRUELTY is noun

EXAMPLES of bad semantic fits:
  {"word": "LARVAE", "clue": "TRANSFORMATION"}   — larvae are a stage within metamorphosis, not transformation itself
  {"word": "PUPAE", "clue": "METAMORPHOSIS"}     — pupae are a stage in the process, not the process
  {"word": "BAKERS", "clue": "BREAD"}            — bakers make bread, but plural people should not be clued by a singular product

REJECT a word (set "reject": true) if it is:
  - A proper noun: personal names (Sharon, Ernest), brand/company names (Schwab), place names, nationality adjectives
  - A medical condition, disease, or clinical term (Herpes, Ulcers, Fungal when used clinically)
  - Vulgar, offensive, sexual, or inappropriate for all ages
  - An abbreviation, acronym, or slang term
  - Not a standalone common English noun, verb, or adjective

If rejected, still include all fields but "clue" may be empty.
Return ONLY a JSON object with a "words" array containing one object per input word, no other text."""

ENRICH_USER = """Enrich these words: {words}

Return a JSON object like:
{{
  "words": [
    {{"word": "CASTLE", "reject": false, "clue": "CHESS"}},
    {{"word": "SHARON", "reject": true, "clue": ""}}
  ]
}}"""

VALIDATE_SYSTEM = """You are a strict Backword clue reviewer.
Each item has a 6-letter answer and a proposed one-word clue.

Return a JSON object with a "reviews" array. Each review must include:
  - "word": the answer in UPPERCASE
  - "clue": the clue in UPPERCASE
  - "accept": true only if the clue is safe to publish
  - "reason": "OK" if accepted, otherwise one of:
    "ADJACENT_PROCESS", "TOO_BROAD", "WEAK_ASSOCIATION", "INFLECTION_MISMATCH", "WRONG_WORD_FORM", "ROOT_LEAK", "NOT_ONE_WORD"

Reject clues that are merely a related process, phase, result, cause, container,
setting, product, or neighboring concept. The clue must be directly defensible
for the exact answer. Judge the literal clue word, not a word you can derive from
it: reject a pair if it works only after adding, removing, or changing a suffix,
tense, number, or spelling. Direct synonyms are allowed when they are an exact,
natural clue for the answer.

Reject examples:
  {"word": "LARVAE", "clue": "TRANSFORMATION"} because larvae are a stage within metamorphosis, not transformation itself.
  {"word": "PUPAE", "clue": "METAMORPHOSIS"} because pupae are a stage in the process, not the process.
  {"word": "BAKERS", "clue": "BREAD"} because plural people are not the singular product they make.
  {"word": "CHEESY", "clue": "CORN"} because CORN is a food/plant; it becomes relevant only after silently changing it to CORNY.

Accept examples:
  {"word": "CASTLE", "clue": "CHESS"}
  {"word": "SHIELD", "clue": "KNIGHT"}
  {"word": "WINTER", "clue": "FROST"}
  {"word": "CHEESY", "clue": "CORNY"}

Return ONLY a JSON object, no other text."""

ADVERSARIAL_VALIDATE_SYSTEM = """You are the final adversarial safety reviewer for Backword clues.
Each item has a six-letter answer and a proposed one-word clue. Look specifically
for pairs that appear valid only because a reader might silently substitute a
nearby word, derivative, inflection, spelling, or related concept.

Return a JSON object with a "reviews" array. Each review must include the supplied
"word" and "clue" in UPPERCASE, a boolean "accept", and a string "reason". Accept
only when the literal clue word itself is a direct, natural association for the
exact answer form. Reject weak, indirect, grammatical, or word-form substitutions.

Examples:
  {"word": "CHEESY", "clue": "CORN", "accept": false, "reason": "WRONG_WORD_FORM"}
  {"word": "CHEESY", "clue": "CORNY", "accept": true, "reason": "OK"}
  {"word": "ACHIEVE", "clue": "EXCELS", "accept": false, "reason": "INFLECTION_MISMATCH"}
  {"word": "BAKERS", "clue": "BREAD", "accept": false, "reason": "WEAK_ASSOCIATION"}

Return ONLY a JSON object, no other text."""

VALIDATE_USER = """Review these Backword clue pairs:
{pairs}

Return a JSON object like:
{{
  "reviews": [
    {{"word": "CASTLE", "clue": "CHESS", "accept": true, "reason": "OK"}},
    {{"word": "LARVAE", "clue": "TRANSFORMATION", "accept": false, "reason": "ADJACENT_PROCESS"}}
  ]
}}"""


def json_array_from_response(content: str) -> list:
    parsed = json.loads(content)
    if isinstance(parsed, list):
        return parsed
    if isinstance(parsed, dict):
        return next((v for v in parsed.values() if isinstance(v, list)), [])
    return []


def local_rejection_reason(item: dict) -> str | None:
    word = str(item.get("word", "")).strip()
    clue = str(item.get("clue", "")).strip()
    if not word or not clue:
        return "MISSING_WORD_OR_CLUE"
    if len(clue.split()) != 1:
        return "NOT_ONE_WORD"
    return known_bad_backword_pair_reason(word, clue)


def validation_verdicts(
    client,
    batch: list[dict],
    model: str,
    system_prompt: str,
) -> dict[tuple[str, str], dict] | None:
    """Return a complete, exactly matched reviewer response, or fail closed."""
    pairs = json.dumps(
        [{"word": item.get("word", ""), "clue": item.get("clue", "")} for item in batch],
        ensure_ascii=False,
    )
    expected_keys = {
        (str(item.get("word", "")).upper(), str(item.get("clue", "")).upper())
        for item in batch
    }
    if len(expected_keys) != len(batch):
        print("  ⚠  Clue validation batch contains duplicate pairs; rejecting batch.", file=sys.stderr)
        return None

    try:
        response = client.chat.completions.create(
            model=model,
            messages=[
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": VALIDATE_USER.format(pairs=pairs)},
            ],
            temperature=0,
            response_format={"type": "json_object"},
        )
        parsed = json.loads(response.choices[0].message.content.strip())
        if not isinstance(parsed, dict) or not isinstance(parsed.get("reviews"), list):
            return None
        items = parsed["reviews"]
    except Exception as e:
        print(f"  ⚠  Clue validation failed: {e}", file=sys.stderr)
        return None

    verdicts = {}
    for item in items:
        if not isinstance(item, dict) or not isinstance(item.get("accept"), bool):
            return None
        key = (str(item.get("word", "")).upper(), str(item.get("clue", "")).upper())
        if key not in expected_keys or key in verdicts or not isinstance(item.get("reason"), str):
            return None
        verdicts[key] = item

    return verdicts if set(verdicts) == expected_keys else None


def enrich_words(words: list[str], model: str, api_key: str) -> list[dict]:
    """Call GPT to add one-word Backword clues to each word."""
    client = OpenAI(api_key=api_key)
    results = []
    batch_size = 20

    for i in range(0, len(words), batch_size):
        batch = words[i : i + batch_size]
        words_str = ", ".join(batch)
        print(f"  Enriching words {i+1}–{i+len(batch)}: {words_str}")

        try:
            response = client.chat.completions.create(
                model=model,
                # Luna defaults to reasoning; disable it to retain temperature
                # support and avoid extra reasoning costs. Preserve overrides.
                **({"reasoning_effort": "none"} if model == "gpt-6-luna" else {}),
                messages=[
                    {"role": "system", "content": ENRICH_SYSTEM},
                    {"role": "user", "content": ENRICH_USER.format(words=words_str)},
                ],
                temperature=0.3,
                response_format={"type": "json_object"},
            )
            content = response.choices[0].message.content.strip()
            # GPT may wrap in an object key — try to extract the array
            items = json_array_from_response(content)

            for item in items:
                if (
                    isinstance(item, dict)
                    and "word" in item
                    and "clue" in item
                ):
                    item["word"] = item["word"].upper()
                    if item.get("reject"):
                        print(f"    ✗ Rejected: {item['word']}")
                    results.append(item)

        except Exception as e:
            print(f"  ⚠  Enrichment failed for batch: {e}", file=sys.stderr)
            for w in batch:
                results.append({"word": w, "clue": "UNKNOWN"})

        if i + batch_size < len(words):
            time.sleep(1)

    return results


def validate_clues(words: list[dict], model: str, api_key: str) -> list[dict]:
    """Filter clues through local, semantic, and adversarial validation gates."""
    local_passed = []
    for item in words:
        reason = local_rejection_reason(item)
        if reason:
            print(f"    ✗ Rejected clue: {item.get('word', '')} [{item.get('clue', '')}] — {reason}")
            continue
        local_passed.append(item)

    if not local_passed:
        return []

    client = OpenAI(api_key=api_key)
    accepted = []
    batch_size = 20

    for i in range(0, len(local_passed), batch_size):
        batch = local_passed[i : i + batch_size]
        print(f"  Validating clues {i+1}–{i+len(batch)} with semantic reviewer")
        semantic_verdicts = validation_verdicts(client, batch, model, VALIDATE_SYSTEM)
        if semantic_verdicts is None:
            print("    ✗ Rejected validation batch — incomplete or invalid semantic review")
            continue

        print(f"  Validating clues {i+1}–{i+len(batch)} with adversarial reviewer")
        adversarial_verdicts = validation_verdicts(
            client, batch, model, ADVERSARIAL_VALIDATE_SYSTEM
        )
        if adversarial_verdicts is None:
            print("    ✗ Rejected validation batch — incomplete or invalid adversarial review")
            continue

        for item in batch:
            key = (str(item.get("word", "")).upper(), str(item.get("clue", "")).upper())
            semantic_verdict = semantic_verdicts[key]
            adversarial_verdict = adversarial_verdicts[key]
            if semantic_verdict["accept"] and adversarial_verdict["accept"]:
                accepted.append(item)
                continue
            reasons = [
                str(verdict.get("reason") or "VALIDATION_REJECTED")
                for verdict in (semantic_verdict, adversarial_verdict)
                if not verdict["accept"]
            ]
            print(
                f"    ✗ Rejected clue: {item['word']} [{item.get('clue', '')}] — "
                f"{' / '.join(reasons)}"
            )

        if i + batch_size < len(local_passed):
            time.sleep(1)

    return accepted


def generate_suitable_words(
    pool: list[str],
    count: int,
    enrichment_model: str,
    validator_model: str,
    api_key: str,
    max_attempts: int,
    candidate_batch_size: int,
) -> tuple[list[dict], int]:
    """Keep enriching bounded candidate batches until enough publishable words exist."""
    enriched = []
    accepted_words = set()
    cursor = 0

    for attempt in range(1, max_attempts + 1):
        if len(enriched) >= count or cursor >= len(pool):
            break

        remaining_needed = count - len(enriched)
        batch_count = min(candidate_batch_size, len(pool) - cursor)
        candidates = pool[cursor : cursor + batch_count]
        cursor += batch_count

        print(
            f"\n✏️   Attempt {attempt}/{max_attempts}: enriching {len(candidates)} "
            f"candidates with GPT ({enrichment_model}) "
            f"({remaining_needed} more needed)..."
        )
        enriched_all = enrich_words(candidates, enrichment_model, api_key)

        candidates_set = set(candidates)
        plausible = []
        rejected_count = 0
        for item in enriched_all:
            word = str(item.get("word", "")).upper()
            item["word"] = word
            if word not in candidates_set:
                print(f"    ✗ Rejected: {word} (not in requested candidate batch)")
                rejected_count += 1
            elif item.get("reject"):
                rejected_count += 1
            else:
                plausible.append(item)

        if rejected_count:
            print(f"    Filtered out {rejected_count} rejected word(s), {len(plausible)} remain")

        if not plausible:
            continue

        print(f"\n🔎  Validating clue quality with GPT ({validator_model})...")
        validated = validate_clues(plausible, validator_model, api_key)
        validation_rejected_count = len(plausible) - len(validated)
        if validation_rejected_count:
            print(f"    Filtered out {validation_rejected_count} weak clue(s), {len(validated)} remain")

        for item in validated:
            word = str(item.get("word", "")).upper()
            if word in accepted_words:
                print(f"    ✗ Rejected: {word} (duplicate accepted word)")
                continue
            accepted_words.add(word)
            enriched.append(item)
            if len(enriched) >= count:
                break

        print(f"    Accepted {len(enriched)}/{count} required word(s) so far")

    return enriched[:count], cursor


# ── Upload ─────────────────────────────────────────────────────────────────

def allocate_puzzle_numbers(client, dates: list[date]) -> list[int]:
    """Keep replacement dates on their original issue and allocate new issues after the latest."""
    rows = client.table("backword_words").select("date,puzzle_number").execute()
    existing = {
        row["date"]: row["puzzle_number"]
        for row in rows.data
        if isinstance(row.get("date"), str)
        and isinstance(row.get("puzzle_number"), int)
        and row["puzzle_number"] > 0
    }
    next_number = max(existing.values(), default=0) + 1
    allocated: list[int] = []
    for entry_date in dates:
        number = existing.get(entry_date.isoformat())
        if number is None:
            number = next_number
            next_number += 1
        allocated.append(number)
    return allocated


def upload_words(
    words: list[dict],
    start_date: date,
    supabase_url: str,
    supabase_key: str,
    puzzle_numbers: list[int] | None = None,
) -> int:
    """Upload enriched words to Supabase, one per day starting from start_date."""
    if create_client is None:
        print("ERROR: supabase package not installed. Run: pip install supabase", file=sys.stderr)
        return 0

    client = create_client(supabase_url, supabase_key)
    uploaded = 0
    dates = [start_date + timedelta(days=index) for index in range(len(words))]
    puzzle_numbers = puzzle_numbers or allocate_puzzle_numbers(client, dates)
    if len(puzzle_numbers) != len(words):
        raise ValueError("Each Backword upload requires exactly one puzzle number.")

    for word_data, entry_date, puzzle_number in zip(words, dates, puzzle_numbers, strict=True):
        payload = {
            "puzzle_number": puzzle_number,
            "date": entry_date.isoformat(),
            "word_data": word_data,
        }
        try:
            client.table("backword_words").insert(payload).execute()
            print(f"  ✓ #{puzzle_number} {entry_date}: {word_data['word']} [{word_data.get('clue', '')}]")
            uploaded += 1
        except Exception as e:
            print(f"  ✗ Failed to upload {entry_date}: {e}", file=sys.stderr)
            break  # Never publish later dates after a failed slot.

    return uploaded


def get_next_date(supabase_url: str, supabase_key: str) -> date:
    """Find the next available date (day after last uploaded word)."""
    if create_client is None:
        return date.today() + timedelta(days=1)

    client = create_client(supabase_url, supabase_key)
    try:
        rows = client.table("backword_words").select("date").order("date", desc=True).limit(1).execute()
        if rows.data:
            last = date.fromisoformat(rows.data[0]["date"])
            return last + timedelta(days=1)
    except Exception:
        pass
    return date.today() + timedelta(days=1)


# ── CLI ────────────────────────────────────────────────────────────────────

def parse_args():
    p = argparse.ArgumentParser(description="Generate Backword daily words")
    p.add_argument("--count",   type=int, default=14,   help="Number of words to generate (default: 14)")
    p.add_argument("--date",    type=str, default=None, help="Start date yyyy-MM-dd (default: day after last upload)")
    p.add_argument("--dry-run", action="store_true",    help="Generate without uploading to Supabase")
    p.add_argument("--model",     type=str, default="gpt-6-luna", help="OpenAI enrichment model (default: gpt-6-luna)")
    p.add_argument("--validator-model", type=str, default="gpt-5.4", help="OpenAI clue validation model (default: gpt-5.4)")
    p.add_argument("--max-attempts", type=int, default=8, help="Maximum candidate batches to try before failing (default: 8)")
    p.add_argument("--candidate-batch-size", type=int, default=None, help="Words to enrich per attempt (default: count × 3)")
    p.add_argument("--overwrite",  action="store_true",             help="Delete existing records for the target date range before uploading")
    return p.parse_args()


def main():
    args = parse_args()

    if OpenAI is None:
        print("ERROR: openai package not installed. Run: pip install openai", file=sys.stderr)
        sys.exit(1)

    api_key = os.environ.get("OPENAI_API_KEY")
    if not api_key:
        print("ERROR: OPENAI_API_KEY environment variable not set", file=sys.stderr)
        sys.exit(1)

    if args.count <= 0:
        print("ERROR: --count must be greater than 0", file=sys.stderr)
        sys.exit(1)

    if args.max_attempts <= 0:
        print("ERROR: --max-attempts must be greater than 0", file=sys.stderr)
        sys.exit(1)

    candidate_batch_size = args.candidate_batch_size or args.count * 3
    if candidate_batch_size <= 0:
        print("ERROR: --candidate-batch-size must be greater than 0", file=sys.stderr)
        sys.exit(1)

    supabase_url = os.environ.get("SUPABASE_URL")
    supabase_key = os.environ.get("SUPABASE_KEY")

    if not args.dry_run and (not supabase_url or not supabase_key):
        print("ERROR: SUPABASE_URL and SUPABASE_KEY required for upload (or use --dry-run)", file=sys.stderr)
        sys.exit(1)

    # Determine start date
    if args.date:
        try:
            start_date = date.fromisoformat(args.date)
        except ValueError:
            print(f"ERROR: Invalid date format '{args.date}'. Use yyyy-MM-dd", file=sys.stderr)
            sys.exit(1)
    elif not args.dry_run:
        start_date = get_next_date(supabase_url, supabase_key)
    else:
        start_date = date.today() + timedelta(days=1)

    print(f"\n📅  Start date: {start_date.isoformat()}")
    print(f"📊  Generating {args.count} words\n")

    # Build candidate pool
    print("🔍  Building word pool from wordfreq...")
    pool = build_word_pool()

    # Remove already-used words if uploading
    client = None
    puzzle_numbers: list[int] | None = None
    if not args.dry_run and supabase_url and supabase_key and create_client:
        client = create_client(supabase_url, supabase_key)
        used = get_used_words(client)
        pool = [w for w in pool if w not in used]
        print(f"    {len(pool)} candidates after removing {len(used)} already-used words")
    else:
        print(f"    {len(pool)} candidates available")

    if len(pool) < args.count:
        print(f"⚠  Only {len(pool)} candidates available, requested {args.count}", file=sys.stderr)

    print(
        f"    Will try up to {args.max_attempts} batch(es) "
        f"of {candidate_batch_size} candidate(s)"
    )

    enriched, attempted_count = generate_suitable_words(
        pool=pool,
        count=args.count,
        enrichment_model=args.model,
        validator_model=args.validator_model,
        api_key=api_key,
        max_attempts=args.max_attempts,
        candidate_batch_size=candidate_batch_size,
    )

    print(f"\n📝  Generated {len(enriched)} words:\n")
    for i, wd in enumerate(enriched):
        entry_date = start_date + timedelta(days=i)
        print(f"  {entry_date.isoformat()}  {wd['word']:<10} [{wd.get('clue', '')}]")
        print()

    if len(enriched) < args.count:
        print(
            f"ERROR: Only generated {len(enriched)}/{args.count} suitable words "
            f"after {args.max_attempts} attempt(s) and {attempted_count} candidate(s). "
            "No words were uploaded.",
            file=sys.stderr,
        )
        sys.exit(1)

    if not args.dry_run and client:
        issue_dates = [start_date + timedelta(days=index) for index in range(len(enriched))]
        puzzle_numbers = allocate_puzzle_numbers(client, issue_dates)

    if args.dry_run:
        print("✅  Dry run complete — nothing uploaded.")
        # Output JSON for inspection
        print("\n--- JSON output ---")
        print(json.dumps(enriched, indent=2, ensure_ascii=False))
        return

    # Optionally delete existing records for this date range
    if args.overwrite and create_client:
        client = create_client(supabase_url, supabase_key)
        end_date = (start_date + timedelta(days=len(enriched) - 1)).isoformat()
        print(f"🗑   Deleting existing records {start_date.isoformat()} – {end_date}...")
        try:
            client.table("backword_words") \
                .delete() \
                .gte("date", start_date.isoformat()) \
                .lte("date", end_date) \
                .execute()
            print("    Done.")
        except Exception as e:
            print(f"⚠  Could not delete existing records: {e}", file=sys.stderr)

    print(f"⬆️   Uploading to Supabase...")
    uploaded = upload_words(enriched, start_date, supabase_url, supabase_key, puzzle_numbers)
    print(f"\n✅  Done — {uploaded}/{len(enriched)} words uploaded.")

    if uploaded != args.count:
        print(
            f"ERROR: Uploaded {uploaded}/{args.count} requested words.",
            file=sys.stderr,
        )
        sys.exit(1)

    remaining = len(pool) - len(enriched)
    print(f"    ~{remaining} unused words remaining in pool.")
    # Output remaining count for GitHub Actions
    print(f"remaining={remaining}", flush=True)


if __name__ == "__main__":
    main()
