import { useCallback, useEffect, useState } from "react";
import type { BackwordProgress } from "./types";

const infoMessageDuration = 6_000;
const noNewReveals = new Set<number>();

type RevealFeedback = {
  progress: BackwordProgress;
  indices: Set<number>;
  hasBonus: boolean;
};

export function useBackwordFeedback(progress: BackwordProgress, activeDate: string | null, hasPendingOnboarding: boolean) {
  const [showFlagReminder, setShowFlagReminder] = useState(false);
  const [showStuckHint, setShowStuckHint] = useState(false);
  const [revealFeedback, setRevealFeedback] = useState<RevealFeedback | null>(null);
  const [showRevealAnimation, setShowRevealAnimation] = useState(false);
  const guessCount = progress.guesses.length;
  const canShowStuckHint = activeDate !== null && !hasPendingOnboarding && guessCount === 0;

  useEffect(() => {
    if (!canShowStuckHint) return;
    const timer = window.setTimeout(() => setShowStuckHint(true), 30_000);
    return () => {
      window.clearTimeout(timer);
      setShowStuckHint(false);
    };
  }, [activeDate, canShowStuckHint]);

  useEffect(() => {
    if (!activeDate) return;
    let hideTimer: number | undefined;
    const showTimer = window.setTimeout(() => {
      setRevealFeedback(null);
      setShowFlagReminder(true);
      hideTimer = window.setTimeout(() => setShowFlagReminder(false), infoMessageDuration);
    }, 60_000);
    return () => {
      window.clearTimeout(showTimer);
      window.clearTimeout(hideTimer);
      setShowFlagReminder(false);
    };
  }, [activeDate, guessCount]);

  useEffect(() => {
    if (!revealFeedback) return;
    const animationTimer = window.setTimeout(() => {
      setShowRevealAnimation(false);
      if (!revealFeedback.hasBonus) setRevealFeedback(null);
    }, 800);
    const messageTimer = revealFeedback.hasBonus
      ? window.setTimeout(() => setRevealFeedback(null), infoMessageDuration)
      : undefined;
    return () => {
      window.clearTimeout(animationTimer);
      window.clearTimeout(messageTimer);
    };
  }, [revealFeedback]);

  const showReveals = useCallback((feedback: RevealFeedback) => {
    setShowFlagReminder(false);
    setShowRevealAnimation(feedback.indices.size > 0);
    setRevealFeedback(feedback.indices.size ? feedback : null);
  }, []);

  // Replayed saves and cloud refreshes do not announce new reveals.
  const currentReveal = activeDate && revealFeedback?.progress === progress ? revealFeedback : null;
  const message = activeDate && showFlagReminder ? "flag"
    : currentReveal?.hasBonus ? "bonus"
    : canShowStuckHint && showStuckHint ? "stuck"
    : null;

  return {
    message,
    newlyRevealed: showRevealAnimation && currentReveal ? currentReveal.indices : noNewReveals,
    showReveals,
    clearReveals: () => setRevealFeedback(null)
  } as const;
}
