import { useId } from "react";
import { useAuth } from "../../auth/AuthProvider";

type DebugMenuModalProps = {
  onClose: () => void;
  onFillAllButOneAnswer?: () => void;
  onPreviewDailyCompletion?: () => void;
};

export function DebugMenuModal({ onClose, onFillAllButOneAnswer, onPreviewDailyCompletion }: DebugMenuModalProps) {
  const { user, debugProOverrideActive, debugProOverrideAvailable, setDebugProOverride } = useAuth();
  const descriptionId = useId();

  return (
    <div className="bw-modal-backdrop bw-debug-backdrop" onClick={(event) => {
      if (event.target === event.currentTarget) onClose();
    }}>
      <section aria-label="Debug" aria-modal="true" className="bw-modal bw-debug-modal" role="dialog" onKeyDown={(event) => {
        if (event.key !== "Tab") return;
        const controls = event.currentTarget.querySelectorAll<HTMLElement>("button:enabled, input:enabled");
        const first = controls[0];
        const last = controls[controls.length - 1];
        if (event.shiftKey ? event.target === first : event.target === last) {
          event.preventDefault();
          (event.shiftKey ? last : first).focus();
        }
      }}>
        <header className="bw-modal-header">
          <h2>Debug</h2>
          <button aria-label="Close Debug" autoFocus className="bw-icon-button bw-modal-close" onClick={onClose} type="button">✕</button>
        </header>
        <div className="bw-modal-scroll bw-debug-modal__controls">
          {debugProOverrideAvailable ? <div>
            <label className="bw-debug-modal__toggle">
              <span>Force Pro access</span>
              <input
                aria-describedby={descriptionId}
                checked={debugProOverrideActive}
                disabled={!user}
                onChange={(event) => setDebugProOverride(event.target.checked)}
                type="checkbox"
              />
            </label>
            <p id={descriptionId}>{user ? "Local browser only. This does not change the account subscription." : "Sign in with a test account to play protected games."}</p>
          </div> : null}
          {onFillAllButOneAnswer ? <button onClick={onFillAllButOneAnswer} type="button">Fill All But One Answer</button> : null}
          {onPreviewDailyCompletion ? <button onClick={onPreviewDailyCompletion} type="button">Preview Daily Completion</button> : null}
        </div>
      </section>
    </div>
  );
}
