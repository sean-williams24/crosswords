# Anagram v1 contract

This contract is shared by the generator, iOS client, and later web client. The
first release date is configured in content, not inferred from installation
date. Before content is published, the iOS game uses a bundled review fixture.

## Content

`anagram_puzzles` has `id` (UUID), `date` (local release day, `YYYY-MM-DD`),
`puzzle_number` (immutable issue number), `schema_version` (`1`), and
`puzzle_data` with this shape:

```json
{
  "answer": "TRIANGLE",
  "acceptedAnswers": ["INTEGRAL"],
  "initialScramble": "RAGTLINE",
  "hintCellIndex": 3
}
```

Production answers have 7–9 uppercase ASCII letters. `acceptedAnswers` omits
the primary answer. Every accepted answer has exactly the same letter multiset
as `answer`. `initialScramble` has that same multiset and is not an accepted
answer. The character at each zero-based index in `initialScramble` is a
distinct tile identity, even when characters repeat. Dates and issue numbers
are unique. A published row is immutable. `hintCellIndex` is a zero-based answer
position chosen when the row is generated. It favours positions shared by all
accepted answers; if none exist, it preserves as many alternatives as possible.
The choice is stable for a given issue and primary answer. Older rows without
this field use position 0. The first hint locks the primary answer's letter at this
position, so an alternative with a different letter there cannot be entered
after the hint.

## Progress

`game_progress.game_type` is `anagram`; `content_key` is the puzzle date;
`schema_version` is `1`. Its JSON payload uses camelCase:

```json
{
  "schemaVersion": 1,
  "puzzleID": "00000000-0000-0000-0000-000000000000",
  "date": "2026-10-01",
  "startedAt": "2026-10-01T10:00:00Z",
  "activePlayMilliseconds": 0,
  "trayOrder": [0, 1, 2, 3, 4, 5, 6, 7],
  "placedTileIDs": [null, null, null, null, null, null, null, null],
  "placementHistory": [],
  "hintUsed": false,
  "hintSource": null,
  "lockedCellIndex": null,
  "lockedTileID": null,
  "penaltySeconds": 0,
  "outcome": null,
  "completedAt": null,
  "elapsedSecondsAtCompletion": null,
  "releaseDateScore": 0,
  "updatedAt": "2026-10-01T10:00:00Z"
}
```

An absent progress record means Start has not been tapped. `startedAt` is
immutable after creation. `trayOrder` contains each tile ID once; shuffling
changes only the relative order of currently available IDs. `placedTileIDs`
has one entry per answer cell. The first locked cell uses `lockedCellIndex`
and `lockedTileID` (both optional). Additional locked positions are stored in
the optional `additionalLockedCellIndices` array. Every locked tile ID appears
in `placedTileIDs`. `placementHistory` lists only player-placed tile IDs,
oldest first. Undo removes its last ID. Restart returns all history IDs to the
tray. Each hint clears the history before locking one correct tile. After
the published first position, hints reveal the leftmost unlocked cell.
The final lock completes the puzzle. Each time-penalty reveal adds 30 seconds
to `penaltySeconds`. An earned rewarded-ad reveal adds zero. `hintSource`
is `time_penalty` when a paid hint was applied, or `rewarded_ad` for ad-only
reveals. Saves with multiple locks require an updated client.

`outcome` is `solved` or `gave_up`; terminal records cannot resume.
`activePlayMilliseconds` is optional and stores cumulative playable time,
checkpointed on gameplay changes, pauses, and completion.
`elapsedSecondsAtCompletion` is that duration rounded down to whole seconds.
Legacy records without the field use wall time from `startedAt` to
`completedAt`. Results show time and penalty separately. The score uses their sum. Only a completion on the puzzle's local release date gets a
nonzero `releaseDateScore`; later completion must retain an earlier score.
Score thresholds use strict `< 30`, `< 60`, `< 120`, and `< 180` seconds.

The whole arrangement and matching Undo history form one conflict unit. Sync
must preserve the earliest `startedAt`, consumed hint and maximum penalty,
terminal outcome, and previously earned release score. Do not combine
two devices' cell arrays or Undo histories. Account and guest storage remain
separate, following the existing progress namespace and queued sync approach.
While both branches are in progress, the arrangement with more locked letters
wins. If both branches have the same number of locks, select one complete
arrangement by the existing rank and update-time policy. A terminal branch
wins over an in-progress branch; two terminal branches retain the earliest
completion. Carry the earliest start and maximum penalty into the selected
record. Two unfinished branches keep the larger active play duration. A
terminal branch uses its own duration, with a copy of the same completion able
to supply a missing field. If the winning branch uses legacy wall time,
recalculate from the earlier start and selected completion. A zero score from
give up or late completion remains zero.
