import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useParams } from "react-router-dom";
import { BackwordCompletion } from "../features/backword/components/BackwordCompletion";
import { BackwordInstructions } from "../features/backword/components/BackwordInstructions";
import { BackwordKeyboard } from "../features/backword/components/BackwordKeyboard";
import { BackwordLightbulbIcon } from "../features/backword/components/BackwordLightbulbIcon";
import { BackwordLogo } from "../features/backword/components/BackwordLogo";
import { BackwordOnboardingCards } from "../features/backword/components/BackwordOnboardingCards";
import { BackwordStats } from "../features/backword/components/BackwordStats";
import { GameMenu } from "../features/backword/components/GameMenu";
import { Footer } from "../components/Footer";
import { GameSubmitButton } from "../components/GameSubmitButton";
import { GameInputMessage } from "../components/GameInputMessage";
import { GameGiveUpButton } from "../components/GameGiveUpButton";
import { GameGiveUpDialog } from "../components/GameGiveUpDialog";
import { InfoTooltip } from "../components/InfoTooltip";
import { isCompletedOnReleaseDate, isLocalDateString, localDateString } from "../features/backword/date";
import {
  BACKWORD_RULES_VERSION,
  MAX_GUESSES,
  backwordScore,
  buildGuess,
  connectedSuffixIndices,
  deriveStats,
  giveUp,
  revealedIndices,
  sanitizeInput,
  submitGuess,
  unrevealedIndices
} from "../features/backword/engine";
import { isValidEnglishWord } from "../features/backword/wordValidator";
import {
  BackwordConfigurationError,
  createBackwordRepository
} from "../features/backword/repository";
import { createBackwordStorage } from "../features/backword/storage";
import { pendingBackwordOnboardingSteps } from "../features/backword/onboarding";
import type {
  BackwordMode,
  BackwordOnboardingStep,
  BackwordProgress,
  BackwordSettings,
  BackwordWord
} from "../features/backword/types";
import { useAuth } from "../features/auth/AuthProvider";
import { backwordCloudRecord, migrateProgress, queueAndDebounce, refreshAccountProgress } from "../features/sync/progressSync";
import { canMigrateGuestProgress, clearGuestMigrationOwnerIfEmpty } from "../features/sync/guestMigration";
import { useAnalytics } from "../features/analytics/AnalyticsProvider";
import { contentLoadFailed, gameCompleted, gameStarted } from "../features/analytics/events";
import { loadLocalProfileRecords } from "../features/profile/profileRecords";
import { buildPlayerProfileRating } from "../features/profile/profileRating";
import { PuzzleResultShare } from "../features/share/PuzzleResultShare";
import { buildBackwordShareResult } from "../features/share/puzzleResult";

type Sheet = "instructions" | "stats" | "completion" | "giveUp" | null;

export function BackwordPage() {
  const { date: routeDate } = useParams<{ date?: string }>();
  const archiveDate = isLocalDateString(routeDate) ? routeDate : null;
  const { entitlement, user } = useAuth();
  const { track } = useAnalytics();
  const storage = useMemo(() => createBackwordStorage(window.localStorage, {
    userId: user?.id,
    onProgressSaved: (progress) => {
      if (user) queueAndDebounce(user.id, backwordCloudRecord(progress));
    }
  }), [user?.id]);
  const [date, setDate] = useState(() => archiveDate ?? localDateString());
  const [word, setWord] = useState<BackwordWord | null>(null);
  const [progress, setProgress] = useState<BackwordProgress>(() => storage.loadProgress(date));
  const [settings, setSettings] = useState<BackwordSettings>(() => storage.loadSettings());
  const [input, setInput] = useState("");
  const [sheet, setSheet] = useState<Sheet>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [usingCache, setUsingCache] = useState(false);
  const [syncError, setSyncError] = useState("");
  const [inputError, setInputError] = useState(false);
  const [invalidWordMessage, setInvalidWordMessage] = useState("");
  const [showDetailedExplainer, setShowDetailedExplainer] = useState(false);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [showInstructionsTip, setShowInstructionsTip] = useState(false);
  const completionPresentedForDate = useRef<string | null>(null);

  const onboardingSteps = useMemo(() => pendingBackwordOnboardingSteps(settings), [settings]);

  const loadWord = useCallback(async (requestedDate: string) => {
    setLoading(true);
    setError("");
    setUsingCache(false);
    const cached = storage.loadCachedWord(requestedDate);
    try {
      const repository = createBackwordRepository();
      const fetched = await repository.getByDate(requestedDate);
      storage.cacheWord(fetched);
      setWord(fetched);
    } catch (loadError) {
      if (cached) {
        setWord(cached);
        setUsingCache(true);
      } else {
        setWord(null);
        setError(
          loadError instanceof BackwordConfigurationError
            ? loadError.message
            : "Today's Backword could not be loaded. Check your connection and try again."
        );
        track(contentLoadFailed("backword", loadError instanceof BackwordConfigurationError ? "configuration" : "network"));
      }
    } finally {
      setLoading(false);
    }
  }, [storage, track]);

  useEffect(() => {
    void loadWord(date);
  }, [date, loadWord]);

  useEffect(() => {
    if (!user) {
      setProgress(storage.loadProgress(date));
      return;
    }
    const guestStorage = createBackwordStorage();
    const guestRecords = canMigrateGuestProgress(window.localStorage, user.id)
      ? guestStorage.loadAllProgress().map(backwordCloudRecord)
      : [];
    void migrateProgress(
      user.id,
      "backword",
      guestRecords,
      storage.loadAllProgress().map(backwordCloudRecord),
      (record) => storage.replaceProgress(record.payload),
      (record) => {
        guestStorage.deleteProgress(record.content_key);
        clearGuestMigrationOwnerIfEmpty(window.localStorage);
      }
    ).then(() => {
      setSyncError("");
      setProgress(storage.loadProgress(date));
    }).catch(() => setSyncError("Your saved progress will sync when the connection is restored."));
  }, [date, storage, user?.id]);

  useEffect(() => {
    if (!user) return;
    let refreshing = false;
    const refreshFromCloud = () => {
      if (refreshing) return;
      refreshing = true;
      void refreshAccountProgress(
        user.id,
        "backword",
        storage.loadAllProgress().map(backwordCloudRecord),
        (record) => storage.replaceProgress(record.payload)
      ).then(() => {
        setSyncError("");
        setProgress(storage.loadProgress(date));
      }).catch(() => {
        setSyncError("Your saved progress will sync when the connection is restored.");
      }).finally(() => {
        refreshing = false;
      });
    };
    const refreshWhenVisible = () => {
      if (document.visibilityState === "visible") refreshFromCloud();
    };
    window.addEventListener("focus", refreshFromCloud);
    window.addEventListener("online", refreshFromCloud);
    document.addEventListener("visibilitychange", refreshWhenVisible);
    return () => {
      window.removeEventListener("focus", refreshFromCloud);
      window.removeEventListener("online", refreshFromCloud);
      document.removeEventListener("visibilitychange", refreshWhenVisible);
    };
  }, [date, storage, user?.id]);

  useEffect(() => {
    if (
      progress.outcome === "inProgress"
      && settings.hasSeenOnboarding
      && settings.lastSeenRulesVersion < BACKWORD_RULES_VERSION
    ) {
      setSheet("instructions");
    }
  }, [progress.outcome, settings.hasSeenOnboarding, settings.lastSeenRulesVersion]);

  useEffect(() => {
    if (loading || progress.completedAt === null || completionPresentedForDate.current === progress.date) return;
    completionPresentedForDate.current = progress.date;
    setSheet("completion");
  }, [loading, progress.completedAt, progress.date]);

  useEffect(() => {
    if (progress.guesses.length > 0 || onboardingSteps.length > 0) {
      setShowDetailedExplainer(false);
      return;
    }
    const timer = window.setTimeout(() => setShowDetailedExplainer(true), 30_000);
    return () => window.clearTimeout(timer);
  }, [onboardingSteps.length, progress.guesses.length]);

  useEffect(() => {
    if (
      loading
      || !word
      || progress.outcome !== "inProgress"
    ) {
      setShowInstructionsTip(false);
      return;
    }
    if (onboardingSteps.length > 0 || settings.hasSeenInstructionsTip) return;
    setShowInstructionsTip(true);
    setSettings(storage.markInstructionsTipSeen(settings));
  }, [loading, onboardingSteps.length, progress.outcome, settings, storage, word]);

  useEffect(() => {
    if (archiveDate) return;
    const timer = window.setInterval(() => {
      const currentDate = localDateString();
      if (currentDate !== date) {
        setDate(currentDate);
        setProgress(storage.loadProgress(currentDate));
        setInput("");
        setSheet(null);
      }
    }, 30_000);
    return () => window.clearInterval(timer);
  }, [archiveDate, date, storage]);

  const revealed = useMemo(
    () => word ? revealedIndices(progress, word.word, settings.mode) : new Set<number>(),
    [progress, settings.mode, word]
  );
  const hidden = useMemo(() => unrevealedIndices(revealed), [revealed]);
  const stats = useMemo(() => deriveStats(storage.loadAllProgress()), [progress, storage]);
  const rating = useMemo(
    () => buildPlayerProfileRating(loadLocalProfileRecords(user?.id), entitlement?.isPro === true),
    [entitlement?.isPro, progress, user?.id]
  );
  const shareResult = useMemo(
    () => progress.outcome === "inProgress" || !word ? null : buildBackwordShareResult({ progress, stats, word, rating }),
    [progress, rating, stats, word]
  );
  const canSubmit = progress.outcome === "inProgress" && input.length === hidden.length;

  const enterLetter = useCallback((letter: string) => {
    if (progress.outcome !== "inProgress") {
      return;
    }
    setInput((current) => sanitizeInput(`${current}${letter}`, hidden.length));
  }, [hidden.length, progress.outcome]);

  const deleteLetter = useCallback(() => {
    if (progress.outcome === "inProgress") {
      setInput((current) => current.slice(0, -1));
    }
  }, [progress.outcome]);

  const handleSubmit = useCallback(() => {
    if (!word) {
      return;
    }
    const guess = buildGuess(input, word.word, revealed);
    if (!guess) {
      setInputError(true);
      window.setTimeout(() => setInputError(false), 500);
      return;
    }

    if (guess !== word.word.toUpperCase() && !isValidEnglishWord(guess)) {
      navigator.vibrate?.([30, 50, 80]);
      setInvalidWordMessage("Not a valid word");
      setInputError(true);
      window.setTimeout(() => setInputError(false), 500);
      window.setTimeout(() => setInvalidWordMessage(""), 2_000);
      return;
    }

    const updated = submitGuess(progress, word.word, input, settings.mode, isValidEnglishWord);
    if (!updated) return;
    storage.saveProgress(updated);
    setProgress(updated);
    setInput("");
    if (progress.guesses.length === 0) {
      track(gameStarted("backword"));
    }
    if (updated.outcome !== "inProgress") {
      completionPresentedForDate.current = updated.date;
      setShowInstructionsTip(false);
      track(gameCompleted("backword", updated.outcome, {
        mode: settings.mode,
        releaseDay: isCompletedOnReleaseDate(updated.date, updated.completedAt),
        score: backwordScore(updated),
        durationSeconds: null
      }));
      window.setTimeout(() => setSheet("completion"), 180);
    }
  }, [input, progress, revealed, settings.mode, storage, track, word]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (sheet || isMenuOpen || event.metaKey || event.ctrlKey || event.altKey) {
        return;
      }
      if (/^[a-zA-Z]$/.test(event.key)) {
        event.preventDefault();
        enterLetter(event.key);
      } else if (event.key === "Backspace") {
        event.preventDefault();
        deleteLetter();
      } else if (event.key === "Enter") {
        event.preventDefault();
        handleSubmit();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [deleteLetter, enterLetter, handleSubmit, isMenuOpen, sheet]);

  function closeInstructions() {
    if (settings.hasSeenOnboarding) {
      setSettings(storage.markInstructionsSeen(settings));
    }
    setSheet(null);
  }

  function confirmGiveUp() {
    if (!word || progress.outcome !== "inProgress") return;
    const updated = giveUp(progress);
    storage.saveProgress(updated);
    setProgress(updated);
    setInput(""); setInputError(false); setInvalidWordMessage(""); setShowInstructionsTip(false);
    completionPresentedForDate.current = updated.date;
    track(gameCompleted("backword", "gave_up", { mode: settings.mode,
      releaseDay: isCompletedOnReleaseDate(updated.date, updated.completedAt), score: 0, durationSeconds: null }));
    setSheet("completion");
  }

  function dismissOnboardingStep(step: BackwordOnboardingStep) {
    setSettings(storage.dismissOnboardingStep(settings, step));
  }

  function changeMode(mode: BackwordMode) {
    const updated = { ...settings, mode };
    storage.saveSettings(updated);
    setSettings(updated);
    if (progress.outcome === "inProgress") {
      setInput("");
    }
  }

  return (
    <div className={word && !loading ? "bw-page bw-page--backword-game" : "bw-page"}>
      <div className="bw-shell bw-shell--backword">
        <header className="bw-game-header bw-game-header--offset">
          <GameMenu
            isOpen={isMenuOpen}
            onClose={() => setIsMenuOpen(false)}
            onOpen={() => setIsMenuOpen(true)}
          />
          <BackwordLogo isPro={entitlement?.isPro === true} large />
          <nav aria-label="Backword actions" className="bw-game-actions--top bw-game-actions--logo-header">
            {!loading && word && progress.outcome === "inProgress" ? <GameGiveUpButton onClick={() => { setShowInstructionsTip(false); setSheet("giveUp"); }} /> : null}
            <button
              aria-label="Backword stats"
              className="bw-icon-button"
              onClick={() => setSheet("stats")}
              type="button"
            >
              🧠
            </button>
            <span className="bw-info-tip-anchor">
              <button
                aria-describedby={showInstructionsTip ? "bw-onboarding-info-tip" : undefined}
                aria-label="How to Play"
                className="bw-icon-button bw-info-icon"
                onClick={() => {
                  setShowInstructionsTip(false);
                  setSheet("instructions");
                }}
                type="button"
              >
                ⓘ
              </button>
              {showInstructionsTip ? (
                <InfoTooltip
                  description="Tap the info icon at any time to view game information and toggle difficulty"
                  id="bw-onboarding-info-tip"
                  onDismiss={() => setShowInstructionsTip(false)}
                />
              ) : null}
            </span>
          </nav>
        </header>

        {loading ? <StatusPanel title="Loading today’s Backword…" /> : null}
        {!loading && error ? (
          <StatusPanel title={error}>
            <button className="bw-primary-button" onClick={() => void loadWord(date)} type="button">
              Try again
            </button>
          </StatusPanel>
        ) : null}

        {!loading && word ? (
          <>
            <main className="bw-game-main">
              {progress.outcome === "inProgress" ?
                <p className="bw-game-explainer"><span>Guess the six letter word.</span><br />Spell it forwards - letters reveal backwards.</p> : null}
              {usingCache ? <p className="bw-offline-note">Playing saved game offline</p> : null}
              {syncError ? <p className="bw-offline-note">{syncError}</p> : null}
              <p className="bw-clue"><span>Clue:</span> {word.clue.toUpperCase()}</p>
              {progress.outcome === "won" ? <p className="bw-game-explainer">Solved in {progress.guesses.length} {progress.guesses.length === 1 ? "guess" : "guesses"}...</p> : null}
              {progress.outcome === "failed" && progress.guesses.length < MAX_GUESSES ?
                <p className="bw-game-explainer">You gave up, the answer was...</p> : null}
              {progress.outcome === "failed" && progress.guesses.length >= MAX_GUESSES ?
                <p className="bw-game-explainer">Not this time, the answer was...</p> : null}

              <div aria-label={`${progress.guesses.length} of ${MAX_GUESSES} guesses used`} className="bw-guess-counter">
                {Array.from({ length: MAX_GUESSES }, (_, index) => (
                  <span
                    className={
                      progress.outcome === "failed"
                        ? "is-failed"
                        : index < progress.guesses.length
                          ? progress.outcome === "won" && index === progress.guesses.length - 1
                            ? "is-won"
                            : "is-used"
                        : ""
                    }
                    key={index}
                  />
                ))}
              </div>

              <div className="bw-answer-input">
                <LetterRow
                  answer={word.word}
                  input={input}
                  inputError={inputError}
                  outcome={progress.outcome}
                  revealed={revealed}
                />
                <GameInputMessage className="bw-invalid-word" message={invalidWordMessage} />
              </div>

              {progress.guesses.length ? (
                <section className="bw-guess-history">
                  <h2>Previous Guesses</h2>
                  {[...progress.guesses].reverse().map((guess, reverseIndex) => (
                    <GuessRow
                      answer={word.word}
                      guess={guess}
                      key={`${guess}-${reverseIndex}`}
                    />
                  ))}
                </section>
              ) : onboardingSteps.length === 0 && showDetailedExplainer ? (
                <div className="bw-explainer-card">
                  <BackwordLightbulbIcon />
                  <p>If you’re stuck, guess any word to reveal letters</p>
                </div>
              ) : null}
              {onboardingSteps.length ? (
                <BackwordOnboardingCards
                  mode={settings.mode}
                  onDismiss={dismissOnboardingStep}
                  steps={onboardingSteps}
                />
              ) : null}
              {shareResult && sheet === null ? <PuzzleResultShare compact result={shareResult} showPreview={false} /> : null}
            </main>

            <footer className="bw-game-controls bw-game-controls--fade">
              <div aria-label={`${stats.rollingScore} of 70 Backword points`} className="bw-game-score bw-game-score--keyboard-width">
                <span style={{ clipPath: `inset(0 ${100 - Math.max(1, (stats.rollingScore / 70) * 100)}% 0 0)` }} />
              </div>
              <GameSubmitButton onSubmit={handleSubmit} visible={canSubmit} />
              <BackwordKeyboard
                disabled={progress.outcome !== "inProgress"}
                onDelete={deleteLetter}
                onLetter={enterLetter}
              />
            </footer>
          </>
        ) : null}
      </div>
      <Footer />

      {sheet === "instructions" ? (
        <BackwordInstructions
          mode={settings.mode}
          onClose={closeInstructions}
          onModeChange={changeMode}
          showsRulesUpdate={settings.hasSeenOnboarding && settings.lastSeenRulesVersion < BACKWORD_RULES_VERSION}
        />
      ) : null}
      {sheet === "stats" ? <BackwordStats onClose={() => setSheet(null)} stats={stats} /> : null}
      {sheet === "giveUp" ? <GameGiveUpDialog game="backword" onClose={() => setSheet(null)} onConfirm={confirmGiveUp}
        description="This ends your attempt for zero points and reveals the answer. You cannot replay it for a higher score." /> : null}
      {sheet === "completion" && word ? (
        <BackwordCompletion
          onClose={() => setSheet(null)}
          progress={progress}
          rating={rating}
          stats={stats}
          word={word}
        />
      ) : null}
    </div>
  );
}

function LetterRow({
  answer,
  input,
  inputError,
  outcome,
  revealed
}: {
  answer: string;
  input: string;
  inputError: boolean;
  outcome: BackwordProgress["outcome"];
  revealed: Set<number>;
}) {
  const hidden = unrevealedIndices(revealed);
  return (
    <div className={`bw-letter-row ${inputError ? "is-shaking" : ""}`}>
      {Array.from(answer).map((answerLetter, index) => {
        const inputIndex = hidden.indexOf(index);
        const typed = inputIndex >= 0 ? input[inputIndex] : undefined;
        const isCursor = outcome === "inProgress" && inputIndex === input.length;
        const display = outcome === "won" ? answerLetter : revealed.has(index) ? answerLetter : typed;
        return (
          <span
            className={`${display ? "has-letter" : "is-empty"} ${revealed.has(index) ? "is-revealed" : ""} ${isCursor ? "is-cursor" : ""} ${outcome === "won" ? "is-won" : ""} ${outcome === "failed" ? "is-failed" : ""}`}
            key={index}
          >
            {display ?? "_"}
          </span>
        );
      })}
    </div>
  );
}

function GuessRow({ guess, answer }: { guess: string; answer: string }) {
  const connected = connectedSuffixIndices(guess, answer);
  return (
    <div aria-label={guess} className="bw-guess-row">
      {Array.from(guess).map((letter, index) => (
        <span className={connected.has(index) ? "is-connected" : ""} key={index}>{letter}</span>
      ))}
    </div>
  );
}

function StatusPanel({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <main className="bw-status-panel">
      <BackwordLogo />
      <p>{title}</p>
      {children}
    </main>
  );
}
