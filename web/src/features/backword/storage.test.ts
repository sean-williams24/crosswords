import { BACKWORD_RULES_VERSION, emptyProgress } from "./engine";
import { createBackwordStorage } from "./storage";
import { pendingBackwordOnboardingSteps } from "./onboarding";
import { localDateString } from "./date";

describe("Backword browser storage", () => {
  beforeEach(() => localStorage.clear());

  it("uses Easy mode and unseen onboarding defaults", () => {
    const storage = createBackwordStorage(localStorage);
    expect(storage.loadSettings()).toEqual({
      schemaVersion: 1,
      mode: "easy",
      hasSeenOnboarding: false,
      lastSeenRulesVersion: 0,
      dismissedOnboardingSteps: [],
      hasSeenInstructionsTip: false
    });
  });

  it("persists settings, progress, and cached content", () => {
    const storage = createBackwordStorage(localStorage);
    const settings = storage.markInstructionsSeen(storage.loadSettings());
    expect(settings.lastSeenRulesVersion).toBe(BACKWORD_RULES_VERSION);

    const progress = { ...emptyProgress("2026-08-03"), guesses: ["XXXXXE"] };
    storage.saveProgress(progress);
    expect(storage.loadProgress("2026-08-03")).toEqual(progress);
    expect(storage.loadAllProgress()).toEqual([progress]);

    const word = { id: "word-id", puzzleNumber: 7, date: "2026-08-03", word: "CASTLE", clue: "Fortress" };
    storage.cacheWord(word);
    expect(storage.loadCachedWord(word.date)).toEqual(word);
  });

  it("fails safely when stored records are corrupt", () => {
    localStorage.setItem("backword:web:settings:v1", "not-json");
    localStorage.setItem("backword:web:progress:v1", JSON.stringify({ bad: { guesses: true } }));
    localStorage.setItem("backword:web:puzzles:v1", JSON.stringify({ bad: { word: "TOO-LONG" } }));
    const storage = createBackwordStorage(localStorage);

    expect(storage.loadSettings().mode).toBe("easy");
    expect(storage.loadAllProgress()).toEqual([]);
    expect(storage.loadCachedWord("bad")).toBeNull();
  });

  it("persists each onboarding acknowledgement before completing onboarding", () => {
    const storage = createBackwordStorage(localStorage);
    let settings = storage.loadSettings();

    settings = storage.dismissOnboardingStep(settings, "connectedLetters");
    expect(storage.loadSettings()).toMatchObject({
      hasSeenOnboarding: false,
      dismissedOnboardingSteps: ["connectedLetters"]
    });

    for (const step of ["freeReveals", "scoring"] as const) {
      settings = storage.dismissOnboardingStep(settings, step);
    }
    expect(settings.hasSeenOnboarding).toBe(true);
    expect(settings.lastSeenRulesVersion).toBe(BACKWORD_RULES_VERSION);
  });

  it("ignores retired cards without resetting saved preferences or acknowledgements", () => {
    localStorage.setItem("backword:web:settings:v1", JSON.stringify({
      schemaVersion: 1,
      mode: "normal",
      hasSeenOnboarding: false,
      lastSeenRulesVersion: 3,
      dismissedOnboardingSteps: ["guessWord", "clue", "sixGuesses", "connectedLetters", "freeReveals", "stuckHint"],
      hasSeenInstructionsTip: true
    }));
    const storage = createBackwordStorage(localStorage);
    const settings = storage.loadSettings();

    expect(settings).toMatchObject({
      mode: "normal",
      hasSeenOnboarding: false,
      lastSeenRulesVersion: 3,
      dismissedOnboardingSteps: ["connectedLetters", "freeReveals"],
      hasSeenInstructionsTip: true
    });
    expect(pendingBackwordOnboardingSteps(settings)).toEqual(["scoring"]);
    expect(storage.dismissOnboardingStep(settings, "scoring")).toMatchObject({
      hasSeenOnboarding: true,
      lastSeenRulesVersion: BACKWORD_RULES_VERSION
    });
  });

  it("treats onboarding as complete when only a retired card remained", () => {
    localStorage.setItem("backword:web:settings:v1", JSON.stringify({
      schemaVersion: 1,
      mode: "normal",
      hasSeenOnboarding: false,
      lastSeenRulesVersion: 3,
      dismissedOnboardingSteps: ["connectedLetters", "freeReveals", "scoring"]
    }));
    const settings = createBackwordStorage(localStorage).loadSettings();

    expect(settings.hasSeenOnboarding).toBe(true);
    expect(settings.lastSeenRulesVersion).toBe(3);
    expect(pendingBackwordOnboardingSteps(settings)).toEqual([]);
  });

  it("backfills distinct local completion days with guesses, including archive play", () => {
    const storage = createBackwordStorage(localStorage, { userId: "player" });
    const days = Array.from({ length: 7 }, (_, index) => new Date(2026, 7, index + 10, 12));
    for (const [index, day] of days.slice(0, 6).entries()) {
      storage.replaceProgress({
        ...emptyProgress(`2026-07-1${index}`),
        outcome: "won",
        completedAt: day.toISOString(),
        guesses: ["BOTTLE"]
      });
    }
    storage.replaceProgress({ ...emptyProgress("2026-07-21"), outcome: "failed", completedAt: days[6].toISOString() });
    storage.replaceProgress({ ...emptyProgress("2026-07-22"), outcome: "failed", completedAt: "invalid", guesses: ["BOTTLE"] });
    expect(storage.backfillPlayDays()).toBe(false);
    expect(storage.recordPlayDays([localDateString(days[5])])).toBe(false);
    expect(storage.recordPlayDays([localDateString(days[6])])).toBe(true);
    expect(createBackwordStorage(localStorage).hasPlayedForSevenDays()).toBe(true);
  });

  it("accepts iOS in-progress payloads that omit optional completedAt", () => {
    const storage = createBackwordStorage(localStorage);
    localStorage.setItem("backword:web:progress:v1", JSON.stringify({
      "2026-08-06": {
        schemaVersion: 1,
        date: "2026-08-06",
        guesses: ["PLANET", "CASTLE"],
        outcome: "inProgress",
        updatedAt: "2026-08-12T12:00:00.000Z"
      }
    }));

    expect(storage.loadProgress("2026-08-06")).toMatchObject({
      date: "2026-08-06",
      guesses: ["PLANET", "CASTLE"],
      completedAt: null,
      outcome: "inProgress"
    });
    expect(storage.loadAllProgress()).toHaveLength(1);
  });
});
