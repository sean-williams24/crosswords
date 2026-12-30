import { useCallback, useEffect, useRef, useState } from "react";

const rulesKey = "intervls:decifr:instructionsSeen";
const tipKey = "intervls:decifr:infoTipSeen";

function hasSeen(key: string) {
  try { return localStorage.getItem(key) === "true"; }
  catch { return false; }
}

function remember(key: string) {
  try { localStorage.setItem(key, "true"); }
  catch { /* The current visit still works when storage is unavailable. */ }
}

export function useDecifrOnboarding(ready: boolean) {
  const started = useRef(false);
  const [showInstructions, setShowInstructions] = useState(false);
  const [tipPending, setTipPending] = useState(false);

  useEffect(() => {
    if (!ready || started.current) return;
    started.current = true;
    if (!hasSeen(rulesKey)) setShowInstructions(true);
    else setTipPending(!hasSeen(tipKey));
  }, [ready]);

  const dismissTip = useCallback(() => {
    setTipPending(false);
    remember(tipKey);
  }, []);
  const openInstructions = useCallback(() => {
    dismissTip();
    setShowInstructions(true);
  }, [dismissTip]);
  const closeInstructions = useCallback(() => {
    remember(rulesKey);
    setShowInstructions(false);
    setTipPending(!hasSeen(tipKey));
  }, []);

  // Suppress a restored completion in the same render that first makes a puzzle ready.
  const rulesOpen = showInstructions || (ready && !started.current && !hasSeen(rulesKey));
  return { showInstructions: rulesOpen, openInstructions, closeInstructions, showTip: tipPending && !rulesOpen, dismissTip };
}
