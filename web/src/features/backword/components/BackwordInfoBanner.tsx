import { BackwordLightbulbIcon } from "./BackwordLightbulbIcon";

const messages = {
  stuck: "If you're stuck, try any six-letter word",
  flag: "Tap the flag to give up if you're out of ideas",
  bonus: "Free letter revealed"
};

export function BackwordInfoBanner({ message, guessCount }: {
  message: keyof typeof messages | null;
  guessCount: number;
}) {
  return (
    <div className={`bw-info-banner game-input-message ${message ? "game-input-message--visible" : ""}`}>
      <div className="game-input-message__inner" role="status" aria-atomic="true">
        {message ? (
          <div className="bw-explainer-card" key={message === "bonus" ? `bonus-${guessCount}` : message}>
            {message === "stuck" ? <BackwordLightbulbIcon /> : (
              <svg aria-hidden="true" className={`bw-info-banner__icon bw-info-banner__icon--${message}`} viewBox="0 0 24 24" fill="currentColor">
                {message === "flag" ? (
                  <path d="M12 3 3 12h5v9h8v-9h5z" />
                ) : (
                  <path d="M10 3l2.1 5.9L18 11l-5.9 2.1L10 19l-2.1-5.9L2 11l5.9-2.1zM19 2l1.1 2.9L23 6l-2.9 1.1L19 10l-1.1-2.9L15 6l2.9-1.1zM18 14l1.1 2.9L22 18l-2.9 1.1L18 22l-1.1-2.9L14 18l2.9-1.1z" />
                )}
              </svg>
            )}
            <p>{messages[message]}</p>
          </div>
        ) : null}
      </div>
    </div>
  );
}
