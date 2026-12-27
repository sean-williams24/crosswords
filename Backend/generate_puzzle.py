"""
Crossword Puzzle Generator (Algorithmic)
=========================================

Generates daily crossword puzzles using a built-in word bank and
constraint-satisfaction backtracking. No API keys required.

Usage:
    python generate_puzzle.py --count 7        # Generate 7 puzzles
    python generate_puzzle.py --date 2026-03-14 # Generate for specific date
    python generate_puzzle.py --dry-run         # Generate without uploading
    python generate_puzzle.py --output puzzles  # Save JSON files locally

Environment Variables (only needed for upload):
    SUPABASE_URL  — Your Supabase project URL
    SUPABASE_KEY  — Your Supabase service-role key (NOT anon key)
"""

import argparse
import json
import os
import random
import sys
from datetime import date, timedelta
from pathlib import Path

from crossword_answer_similarity import AnswerSimilarityIndex
from word_bank_safety import CERTIFICATION_PATH, validate_certification

GRID_SIZE = 9
TARGET_CLUES = 20
MAX_THREE_LETTER_SLOTS = 4
MIN_LONG_WORD_LENGTH = 5
MIN_LONG_WORD_SLOTS = 6
MAX_DAILY_WORD_LENGTH = 8
MIN_DAILY_CLUES = 18
MAX_DAILY_CLUES = 22
TARGET_DAILY_TEMPLATE_COUNT = 12
LEGACY_TEMPLATE_COUNT = 16

# ── Grid Templates ──────────────────────────────────────────────────────────
# Each template is a 9×9 grid. True = white (letter), False = black square.
# Templates have 180° rotational symmetry (standard crossword convention).

def _t(s: str) -> list[list[bool]]:
    """Parse a compact template string into a 9×9 bool grid.
    '#' = black, '.' = white. Whitespace is ignored."""
    chars = [c for c in s if c in '.#']
    assert len(chars) == 81, f"Template has {len(chars)} cells, expected 81"
    return [[chars[r * 9 + c] == '.' for c in range(9)] for r in range(9)]


# All templates have 180° rotational symmetry. No 2-cell runs.
# Every run is length 1 (part of a perpendicular word only) or ≥ 3.
# The first 16 legacy layouts have a maximum answer length of 6. The final 9
# layouts add 7- and 8-letter answers.
TEMPLATES = [
    _t("""
        #.....##.
        ...###...
        #......#.
        .##.#....
        .#.....#.
        ....#.##.
        .#......#
        ...###...
        .##.....#
    """),
    _t("""
        ####....#
        .....##.#
        .#......#
        .....#...
        ....#....
        ...#.....
        #......#.
        #.##.....
        #....####
    """),
    _t("""
        ...#.....
        #.....###
        ...#.....
        #.....##.
        .#.###.#.
        .##.....#
        .....#...
        ###.....#
        .....#...
    """),
    _t("""
        #......#.
        .#.###.#.
        ....#....
        .#....#.#
        ....#....
        #.#....#.
        ....#....
        .#.###.#.
        .#......#
    """),
    _t("""
        #...##...
        .##....##
        .....#...
        .##....#.
        ....#....
        .#....##.
        ...#.....
        ##....##.
        ...##...#
    """),
    _t("""
        #......#.
        .#.#.#.#.
        ...#.#...
        ....#....
        #.#####.#
        ....#....
        ...#.#...
        .#.#.#.#.
        .#......#
    """),
    _t("""
        .#.....#.
        ...##....
        .#.#...#.
        #...#....
        .#######.
        ....#...#
        .#...#.#.
        ....##...
        .#.....#.
    """),
    _t("""
        #...#.#.#
        .#......#
        ......#.#
        .#.#.....
        #...#...#
        .....#.#.
        #.#......
        #......#.
        #.#.#...#
    """),
    _t("""
        ...#.#.#.
        ##.....#.
        ...#.#.#.
        #.#......
        ...###...
        ......#.#
        .#.#.#...
        .#.....##
        .#.#.#...
    """),
    _t("""
        .....#...
        ...##.#.#
        ......#.#
        .#.....#.
        .#.....#.
        .#.....#.
        #.#......
        #.#.##...
        ...#.....
    """),
    _t("""
        ....##.#.
        #....#.#.
        .....#.#.
        #....#...
        #.#.#.#.#
        ...#....#
        .#.#.....
        .#.#....#
        .#.##....
    """),
    _t("""
        ...###.#.
        #.#......
        .....#...
        #.#......
        .#.###.#.
        ......#.#
        ...#.....
        ......#.#
        .#.###...
    """),
    _t("""
        ...#.....
        .##.##.#.
        .##......
        .#.....#.
        ##.....##
        .#.....#.
        ......##.
        .#.##.##.
        .....#...
    """),
    _t("""
        .....#...
        ##.#.#.#.
        ...#.#...
        ###....#.
        ....#....
        .#....###
        ...#.#...
        .#.#.#.##
        ...#.....
    """),
    _t("""
        #.#.#....
        #.....##.
        ....#....
        #...##.#.
        ...###...
        .#.##...#
        ....#....
        .##.....#
        ....#.#.#
    """),
    _t("""
        ......#.#
        #.#.#....
        ......#.#
        ##.#....#
        ...#.#...
        #....#.##
        #.#......
        ....#.#.#
        #.#......
    """),
    # Long-word template 0 — 21 slots, lengths 3:4, 4:6, 5:4, 6:4, 7:1, 8:2
    _t("""
        ###.....#
        ....#....
        ##......#
        ...##....
        #.......#
        ....##...
        #......##
        ....#....
        #.....###
    """),
    # Long-word template 1 — 18 slots, lengths 3:4, 4:4, 5:5, 6:2, 7:3
    _t("""
        ....#...#
        ##.#.#.#.
        .#.......
        .##....#.
        .#.....#.
        .#....##.
        .......#.
        .#.#.#.##
        #...#....
    """),
    # Long-word template 2 — 19 slots, lengths 3:4, 4:6, 5:3, 6:2, 7:2, 8:2
    _t("""
        ##....#.#
        .#.##...#
        .#.......
        ...##....
        .#.....#.
        ....##...
        .......#.
        #...##.#.
        #.#....##
    """),
    # Long-word template 3 — 18 slots, lengths 3:4, 4:4, 5:5, 6:2, 7:1, 8:2
    _t("""
        ......##.
        .#.###.#.
        .....#...
        ##.....#.
        #.......#
        .#.....##
        ...#.....
        .#.###.#.
        .##......
    """),
    # Long-word template 4 — 19 slots, lengths 3:4, 4:6, 5:4, 7:1, 8:4
    _t("""
        #.#.##.#.
        .....#...
        .....#.#.
        ........#
        .#.#.#.#.
        #........
        .#.#.....
        ...#.....
        .#.##.#.#
    """),
    # Long-word template 5 — 21 slots, lengths 3:4, 4:8, 5:5, 7:2, 8:2
    _t("""
        #.....##.
        ....##.#.
        .......#.
        ....##...
        ##.....##
        ...##....
        .#.......
        .#.##....
        .##.....#
    """),
    # Long-word template 6 — 18 slots, lengths 3:4, 4:6, 5:6, 7:2
    _t("""
        .....#.##
        ####.#.##
        ...#.....
        ##.....#.
        ....#....
        .#.....##
        .....#...
        ##.#.####
        ##.#.....
    """),
    # Long-word template 7 — 18 slots, lengths 3:4, 4:6, 5:4, 8:4
    _t("""
        .....##.#
        ##.#.#...
        ........#
        .#.#.#...
        ....#....
        ...#.#.#.
        #........
        ...#.#.##
        #.##.....
    """),
    # Long-word template 8 — 21 slots, lengths 3:4, 4:10, 5:3, 7:4
    _t("""
        ....#....
        #...##.#.
        .......#.
        .....###.
        .###.###.
        .###.....
        .#.......
        .#.##...#
        ....#....
    """),
]


# ── Word Bank ───────────────────────────────────────────────────────────────

def load_word_bank(
    exclude: set[str] | None = None,
    certification_path: Path | None = None,
) -> dict[int, list[dict]]:
    """Load word bank and organize by length, optionally excluding recently-used words."""
    bank_path = Path(__file__).parent / "word_bank.json"
    with open(bank_path) as f:
        words = json.load(f)

    # Do this before exclusions so every playable clue is certified, not only
    # the subset selected for one particular grid.
    validate_certification(words, certification_path or CERTIFICATION_PATH)

    excluded = {w.upper() for w in exclude} if exclude else set()

    by_length: dict[int, list[dict]] = {}
    for w in words:
        if w["word"].upper() in excluded:
            continue
        length = len(w["word"])
        by_length.setdefault(length, []).append(w)

    return by_length


# ── Slot Extraction ─────────────────────────────────────────────────────────

class Slot:
    """A word slot in the grid defined by position, direction, and length."""

    def __init__(self, row: int, col: int, direction: str, length: int):
        self.row = row
        self.col = col
        self.direction = direction
        self.length = length
        self.cells: list[tuple[int, int]] = []
        for i in range(length):
            if direction == "across":
                self.cells.append((row, col + i))
            else:
                self.cells.append((row + i, col))

    def __repr__(self):
        return f"Slot({self.direction}, ({self.row},{self.col}), len={self.length})"


def extract_slots(template: list[list[bool]]) -> list[Slot]:
    """Find all word slots (length >= 3) from a grid template."""
    slots = []
    size = len(template)

    # Across slots
    for r in range(size):
        c = 0
        while c < size:
            if template[r][c]:
                start = c
                while c < size and template[r][c]:
                    c += 1
                length = c - start
                if length >= 3:
                    slots.append(Slot(r, start, "across", length))
            else:
                c += 1

    # Down slots
    for c in range(size):
        r = 0
        while r < size:
            if template[r][c]:
                start = r
                while r < size and template[r][c]:
                    r += 1
                length = r - start
                if length >= 3:
                    slots.append(Slot(start, c, "down", length))
            else:
                r += 1

    return slots


def daily_template_indices() -> list[int]:
    """Return layouts that keep short fill from dominating daily puzzles."""
    eligible = []
    for index, template in enumerate(TEMPLATES):
        slots = extract_slots(template)
        three_letter_count = sum(slot.length == 3 for slot in slots)
        long_word_count = sum(slot.length >= MIN_LONG_WORD_LENGTH for slot in slots)
        max_word_length = max(slot.length for slot in slots)
        if (
            three_letter_count <= MAX_THREE_LETTER_SLOTS
            and long_word_count >= MIN_LONG_WORD_SLOTS
            and max_word_length <= MAX_DAILY_WORD_LENGTH
            and MIN_DAILY_CLUES <= len(slots) <= MAX_DAILY_CLUES
        ):
            eligible.append(index)
    return eligible


def template_exclusions_for_next_puzzle(used_template_indices: set[int]) -> set[int]:
    """Reset layout exclusions after every eligible layout has been used."""
    eligible = set(daily_template_indices())
    if eligible and eligible.issubset(used_template_indices):
        return set()
    return used_template_indices & eligible


# ── Constraint-Satisfaction Solver ──────────────────────────────────────────

def solve_grid(
    slots: list[Slot],
    word_bank: dict[int, list[dict]],
    rng: random.Random,
) -> list[dict] | None:
    """
    Fill all slots using backtracking with constraint propagation.
    Returns list of {slot, word_entry} dicts or None if unsolvable.
    """
    MAX_BACKTRACKS = 500_000
    MAX_CANDIDATES_PER_SLOT = 100
    MAX_SECONDS = 30  # time limit per solve attempt

    import time
    start_time = time.monotonic()

    # Map cells to list of (slot_index, position_in_slot) for intersection detection
    cell_to_slots: dict[tuple[int, int], list[tuple[int, int]]] = {}
    for si, slot in enumerate(slots):
        for pi, cell in enumerate(slot.cells):
            cell_to_slots.setdefault(cell, []).append((si, pi))

    # Pre-filter word bank entries by length and shuffle
    candidates_by_length: dict[int, list[dict]] = {}
    for length, entries in word_bank.items():
        shuffled = entries[:]
        rng.shuffle(shuffled)
        candidates_by_length[length] = shuffled

    # Build position-letter index: words_index[length][position][letter] -> set of word strings
    words_index: dict[int, dict[int, dict[str, set[str]]]] = {}
    word_to_entry: dict[str, dict] = {}
    all_words_by_length: dict[int, list[str]] = {}
    for length, entries in candidates_by_length.items():
        words_index[length] = {}
        all_words_by_length[length] = []
        for entry in entries:
            word = entry["word"].upper()
            word_to_entry[word] = entry
            all_words_by_length[length].append(word)
            for pos, ch in enumerate(word):
                words_index[length].setdefault(pos, {}).setdefault(ch, set()).add(word)

    # State
    assignment: list[dict | None] = [None] * len(slots)
    answer_similarity_index = AnswerSimilarityIndex()
    grid_letters: dict[tuple[int, int], str] = {}
    backtrack_count = [0]

    def is_available(word: str) -> bool:
        """Keep answer variants and near-derivatives out of one puzzle."""
        return answer_similarity_index.is_available(word)

    def _constraint_sets(si: int) -> list[set[str]] | None:
        """Get sorted list of constraint sets for slot si. Returns None if impossible."""
        slot = slots[si]
        length = slot.length
        idx = words_index.get(length)
        if not idx:
            return None
        sets = []
        for pi, cell in enumerate(slot.cells):
            if cell in grid_letters:
                ch = grid_letters[cell]
                matching = idx.get(pi, {}).get(ch)
                if not matching:
                    return None
                sets.append(matching)
        return sets

    def get_candidates(si: int) -> list[dict]:
        """Get valid candidates for slot si given current assignments."""
        sets = _constraint_sets(si)
        if sets is None:
            return []

        slot = slots[si]
        if not sets:
            # No constraints — use pre-shuffled order
            result = []
            for w in all_words_by_length.get(slot.length, []):
                if is_available(w):
                    result.append(word_to_entry[w])
                    if len(result) >= MAX_CANDIDATES_PER_SLOT:
                        break
            return result

        # Sort by smallest set first, iterate through it
        sets.sort(key=len)
        smallest = sets[0]
        rest = sets[1:]
        feasible = set()
        for word in smallest:
            if is_available(word) and all(word in s for s in rest):
                feasible.add(word)

        # Maintain pre-shuffled order
        ordered = [w for w in all_words_by_length.get(slot.length, []) if w in feasible]
        return [word_to_entry[w] for w in ordered[:MAX_CANDIDATES_PER_SLOT]]

    def has_any_candidate(si: int) -> bool:
        """Quick check: does slot si have at least one valid candidate?"""
        sets = _constraint_sets(si)
        if sets is None:
            return False

        if not sets:
            # No constraints — any unused word works
            slot = slots[si]
            for w in all_words_by_length.get(slot.length, []):
                if is_available(w):
                    return True
            return False

        # Iterate through smallest set
        sets.sort(key=len)
        smallest = sets[0]
        rest = sets[1:]
        for word in smallest:
            if is_available(word) and all(word in s for s in rest):
                return True
        return False

    # Sort slots by most constrained first (most intersections, fewest candidates)
    slot_order = list(range(len(slots)))

    def slot_constraint_score(si: int) -> tuple:
        slot = slots[si]
        intersections = sum(
            1 for cell in slot.cells if len(cell_to_slots.get(cell, [])) > 1
        )
        num_candidates = len(candidates_by_length.get(slot.length, []))
        return (-intersections, num_candidates)

    slot_order.sort(key=slot_constraint_score)

    assigned_set = set()

    def forward_check_neighbors(si: int) -> bool:
        """Check that unassigned slots sharing cells with slot si still have candidates."""
        slot = slots[si]
        checked = set()
        for cell in slot.cells:
            for sj, _ in cell_to_slots.get(cell, []):
                if sj != si and sj not in assigned_set and sj not in checked:
                    checked.add(sj)
                    if not has_any_candidate(sj):
                        return False
        return True

    def backtrack(idx: int) -> bool:
        if backtrack_count[0] > MAX_BACKTRACKS:
            return False
        if time.monotonic() - start_time > MAX_SECONDS:
            return False

        if idx == len(slot_order):
            return True

        backtrack_count[0] += 1
        si = slot_order[idx]
        slot = slots[si]
        candidates = get_candidates(si)

        for entry in candidates:
            word = entry["word"].upper()

            # Place word
            answer_similarity_index.add(word)
            assigned_set.add(si)
            placed_cells: list[tuple[tuple[int, int], str | None]] = []
            for pi, cell in enumerate(slot.cells):
                old = grid_letters.get(cell)
                placed_cells.append((cell, old))
                grid_letters[cell] = word[pi]

            assignment[si] = entry

            # Forward check: ensure neighboring slots still have candidates
            if forward_check_neighbors(si):
                if backtrack(idx + 1):
                    return True

            # Undo
            assignment[si] = None
            assigned_set.discard(si)
            answer_similarity_index.remove(word)
            for cell, old in placed_cells:
                if old is None:
                    del grid_letters[cell]
                else:
                    grid_letters[cell] = old

        return False

    if backtrack(0):
        return [
            {"slot": slots[si], "entry": assignment[si]}
            for si in range(len(slots))
            if assignment[si] is not None
        ]
    return None


# ── Puzzle Assembly ─────────────────────────────────────────────────────────

def assemble_raw(
    template: list[list[bool]],
    solution: list[dict],
    rng: random.Random | None = None,
) -> dict:
    """Convert solver output to the raw format used by validate/build."""
    grid = [
        [None] * GRID_SIZE for _ in range(GRID_SIZE)
    ]

    # Fill grid letters
    for item in solution:
        slot: Slot = item["slot"]
        word = item["entry"]["word"].upper()
        for pi, (r, c) in enumerate(slot.cells):
            grid[r][c] = word[pi]

    # Build words list
    words = []
    for item in solution:
        slot: Slot = item["slot"]
        entry = item["entry"]
        clue_variants = entry.get("clues", [])
        text = entry["text"]
        hint_source_field = "hint"
        hint_source_index = None
        if clue_variants and rng:
            hint_source_index = rng.randrange(len(clue_variants))
            hint = clue_variants[hint_source_index]
            hint_source_field = "clues"
        else:
            hint = entry.get("hint", "")
        words.append({
            "direction": slot.direction,
            "number": 0,  # assigned later by build_puzzle_payload
            "answer": entry["word"].upper(),
            "text": text,
            "hint": hint,
            "textSourceField": "text",
            "textSourceIndex": None,
            "hintSourceField": hint_source_field,
            "hintSourceIndex": hint_source_index,
            "startRow": slot.row,
            "startCol": slot.col,
        })

    return {"grid": grid, "words": words}


def generate_puzzle(
    word_bank: dict[int, list[dict]],
    seed: int | None = None,
    excluded_template_indices: set[int] | None = None,
) -> dict | None:
    """Generate a single puzzle. Returns raw dict or None on failure."""
    rng = random.Random(seed)

    # Short answers make the daily puzzle noticeably easier. Only use layouts
    # whose structure caps the number of three-letter slots, while retaining
    # longer entries. Batch generation also excludes layouts already used in
    # the current cycle.
    excluded = excluded_template_indices or set()
    template_indices = [
        index for index in daily_template_indices() if index not in excluded
    ]
    rng.shuffle(template_indices)

    for ti in template_indices:
        template = TEMPLATES[ti]
        slots = extract_slots(template)

        # Check we have words for all required lengths
        lengths_needed = {s.length for s in slots}
        if not all(len(word_bank.get(l, [])) >= 1 for l in lengths_needed):
            continue

        # Try up to 5 times with different random shuffles
        for attempt in range(5):
            sub_rng = random.Random(rng.randint(0, 2**31) + attempt)
            print(f"  Template {ti} attempt {attempt+1}/5 ({len(slots)} slots)...", end=" ", flush=True)
            solution = solve_grid(slots, word_bank, sub_rng)
            if solution:
                print("SUCCESS")
                raw = assemble_raw(template, solution, sub_rng)
                raw["_template_index"] = ti
                return raw
            else:
                print("failed")

    return None


# ── Validation ──────────────────────────────────────────────────────────────

def validate_puzzle(raw: dict) -> bool:
    """Validate the generated puzzle structure."""
    grid = raw.get("grid", [])
    words = raw.get("words", [])

    if len(grid) != GRID_SIZE:
        print(f"  ERROR: Grid has {len(grid)} rows, expected {GRID_SIZE}")
        return False

    for i, row in enumerate(grid):
        if len(row) != GRID_SIZE:
            print(f"  ERROR: Row {i} has {len(row)} columns, expected {GRID_SIZE}")
            return False

    if len(words) < 10 or len(words) > 25:
        print(f"  WARNING: {len(words)} clues (expected ~{TARGET_CLUES})")

    # Verify each word matches the grid
    for word in words:
        answer = word["answer"]
        r, c = word["startRow"], word["startCol"]
        direction = word["direction"]

        for i, letter in enumerate(answer):
            gr = r + (i if direction == "down" else 0)
            gc = c + (i if direction == "across" else 0)

            if gr >= GRID_SIZE or gc >= GRID_SIZE:
                print(f"  ERROR: Word '{answer}' goes out of bounds at ({gr},{gc})")
                return False

            if grid[gr][gc] is None:
                print(f"  ERROR: Word '{answer}' overlaps black square at ({gr},{gc})")
                return False

            if grid[gr][gc].upper() != letter.upper():
                print(
                    f"  ERROR: Word '{answer}' letter mismatch at ({gr},{gc}): "
                    f"grid='{grid[gr][gc]}', expected='{letter}'"
                )
                return False

        for field in ["text", "hint"]:
            if not word.get(field):
                print(f"  ERROR: Word '{answer}' missing '{field}'")
                return False

    print(f"  Valid: {len(words)} clues, {GRID_SIZE}x{GRID_SIZE} grid")
    return True


# ── Payload Builder ─────────────────────────────────────────────────────────

def build_puzzle_payload(raw: dict, puzzle_number: int, puzzle_date: str) -> dict:
    """Convert raw generation output to the Supabase-ready payload."""
    grid = raw["grid"]
    words = raw["words"]

    # Assign clue numbers
    clue_number = 0
    number_map = {}

    for r in range(GRID_SIZE):
        for c in range(GRID_SIZE):
            if grid[r][c] is None:
                continue
            needs_across = (c == 0 or grid[r][c - 1] is None) and (
                c + 1 < GRID_SIZE and grid[r][c + 1] is not None
            )
            needs_down = (r == 0 or grid[r - 1][c] is None) and (
                r + 1 < GRID_SIZE and grid[r + 1][c] is not None
            )
            if needs_across or needs_down:
                clue_number += 1
                number_map[(r, c)] = clue_number

    # Build clues with IDs
    clue_id = 0
    clues = []
    across_ids = [[None] * GRID_SIZE for _ in range(GRID_SIZE)]
    down_ids = [[None] * GRID_SIZE for _ in range(GRID_SIZE)]

    for word in words:
        r, c = word["startRow"], word["startCol"]
        num = number_map.get((r, c), 0)
        length = len(word["answer"])

        clue = {
            "id": clue_id,
            "direction": word["direction"],
            "number": num,
            "text": word["text"],
            "hint": word["hint"],
            "textSourceField": word.get("textSourceField"),
            "textSourceIndex": word.get("textSourceIndex"),
            "hintSourceField": word.get("hintSourceField"),
            "hintSourceIndex": word.get("hintSourceIndex"),
            "answer": word["answer"].upper(),
            "startRow": r,
            "startCol": c,
            "length": length,
        }
        clues.append(clue)

        for i in range(length):
            cr = r + (i if word["direction"] == "down" else 0)
            cc = c + (i if word["direction"] == "across" else 0)
            if word["direction"] == "across":
                across_ids[cr][cc] = clue_id
            else:
                down_ids[cr][cc] = clue_id

        clue_id += 1

    # Build cells
    cells = []
    for r in range(GRID_SIZE):
        row_cells = []
        for c in range(GRID_SIZE):
            letter = grid[r][c]
            row_cells.append(
                {
                    "letter": letter.upper() if letter else None,
                    "clueNumber": number_map.get((r, c)),
                    "acrossClueId": across_ids[r][c],
                    "downClueId": down_ids[r][c],
                }
            )
        cells.append(row_cells)

    return {
        "puzzle_number": puzzle_number,
        "date": puzzle_date,
        "grid_data": {"size": GRID_SIZE, "cells": cells},
        "clues": clues,
        "is_free": True,
    }


# ── Supabase Upload ────────────────────────────────────────────────────────

def upload_to_supabase(payload: dict):
    """Upload a puzzle to Supabase."""
    try:
        from supabase import create_client
    except ImportError:
        print("Install supabase: pip install supabase-py")
        sys.exit(1)

    url = os.environ.get("SUPABASE_URL")
    key = os.environ.get("SUPABASE_KEY")
    if not url or not key:
        print("Set SUPABASE_URL and SUPABASE_KEY environment variables")
        sys.exit(1)

    client = create_client(url, key)
    result = client.table("puzzles").insert(payload).execute()
    print(f"  Uploaded puzzle #{payload['puzzle_number']} for {payload['date']}")
    return result


# ── CLI ─────────────────────────────────────────────────────────────────────

def main():
    parser = argparse.ArgumentParser(description="Generate crossword puzzles")
    parser.add_argument(
        "--count", type=int, default=1, help="Number of puzzles to generate"
    )
    parser.add_argument("--date", type=str, help="Start date (YYYY-MM-DD)")
    parser.add_argument(
        "--start-number", type=int, default=1, help="Starting puzzle number"
    )
    parser.add_argument(
        "--dry-run", action="store_true", help="Generate without uploading"
    )
    parser.add_argument("--output", type=str, help="Output directory for JSON files")
    parser.add_argument("--seed", type=int, help="Random seed for reproducibility")
    parser.add_argument(
        "--exclude-words", type=str, dest="exclude_words",
        help="Path to JSON file containing list of words to exclude (recently used)"
    )
    args = parser.parse_args()
    if args.count < 1:
        parser.error("--count must be at least 1")

    # Load exclusion list if provided
    exclude: set[str] = set()
    if args.exclude_words:
        try:
            with open(args.exclude_words) as f:
                exclude = set(json.load(f))
            print(f"  Excluding {len(exclude)} recently-used words")
        except Exception as e:
            print(f"  Warning: could not load exclusion list: {e}")

    print("Loading word bank...")
    word_bank = load_word_bank(exclude=exclude)
    total_words = sum(len(v) for v in word_bank.values())
    print(f"  {total_words} words loaded ({', '.join(f'{k}-letter: {len(v)}' for k, v in sorted(word_bank.items()))})")

    start_date = (
        date.fromisoformat(args.date) if args.date else date.today() + timedelta(days=1)
    )

    generated = 0
    batch_used: set[str] = set()
    batch_used_template_indices: set[int] = set()
    for i in range(args.count):
        puzzle_number = args.start_number + i
        puzzle_date = (start_date + timedelta(days=i)).isoformat()
        seed = (args.seed + i) if args.seed is not None else (hash(puzzle_date) & 0xFFFFFFFF)

        print(f"\nGenerating puzzle #{puzzle_number} for {puzzle_date} (seed={seed})...")

        # Rebuild word bank excluding words already used in this batch
        if batch_used:
            current_bank = load_word_bank(exclude=exclude | batch_used)
        else:
            current_bank = word_bank

        batch_used_template_indices = template_exclusions_for_next_puzzle(
            batch_used_template_indices
        )
        raw = generate_puzzle(
            current_bank,
            seed=seed,
            excluded_template_indices=batch_used_template_indices,
        )
        if raw is None:
            print("  Generation failed: could not fill grid; stopping before later dates")
            sys.exit(1)

        batch_used_template_indices.add(raw["_template_index"])

        if not validate_puzzle(raw):
            print("  Validation failed; stopping before later dates.")
            sys.exit(1)

        payload = build_puzzle_payload(raw, puzzle_number, puzzle_date)

        # Track words used in this puzzle so subsequent puzzles in the batch avoid them
        for clue in payload.get("clues", []):
            if clue.get("answer"):
                batch_used.add(clue["answer"].upper())

        if args.output:
            os.makedirs(args.output, exist_ok=True)
            path = os.path.join(args.output, f"puzzle_{puzzle_number}.json")
            with open(path, "w") as f:
                json.dump(payload, f, indent=2)
            print(f"  Saved to {path}")

        if not args.dry_run:
            try:
                upload_to_supabase(payload)
            except Exception as e:
                print(f"  Upload failed: {e}")
                sys.exit(1)
        else:
            print("  (dry run — not uploading)")

        generated += 1

    print(f"\nDone! Generated {generated}/{args.count} puzzles.")


if __name__ == "__main__":
    main()
