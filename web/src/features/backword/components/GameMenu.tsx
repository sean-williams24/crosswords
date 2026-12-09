import { useCallback, useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type MouseEvent as ReactMouseEvent } from "react";
import { createPortal } from "react-dom";
import { Link } from "react-router-dom";
import { AppStoreBadge } from "../../../components/AppStoreBadge";
import { AuthButton } from "../../auth/AuthButton";
import { useAuth } from "../../auth/AuthProvider";
import { useTheme, type ThemePreference } from "../../theme/ThemeProvider";
import { DebugMenuModal } from "./DebugMenuModal";

type GameMenuProps = {
  isOpen?: boolean;
  onClose?: () => void;
  onOpen?: () => void;
  onPreviewDailyCompletion?: () => void;
  onFillAllButOneAnswer?: () => void;
};

const themeOptions = ["light", "dark", "system"] as const;

export function GameMenu({ isOpen, onClose, onOpen, onPreviewDailyCompletion, onFillAllButOneAnswer }: GameMenuProps) {
  const { entitlement, debugProOverrideAvailable } = useAuth();
  const { preference, setPreference } = useTheme();
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const debugButtonRef = useRef<HTMLButtonElement>(null);
  const returnFocusToDebug = useRef(false);
  const menuLinksRef = useRef<HTMLElement>(null);
  const [uncontrolledIsOpen, setUncontrolledIsOpen] = useState(false);
  const [debugOpen, setDebugOpen] = useState(false);
  const menuIsOpen = isOpen ?? uncontrolledIsOpen;
  const debugAvailable = import.meta.env.DEV && Boolean(debugProOverrideAvailable || onPreviewDailyCompletion || onFillAllButOneAnswer);
  const showDebug = debugAvailable && debugOpen;
  const weeklyCrosswordDestination = entitlement?.isPro ? "/weekly-crossword" : "/pro?return_to=%2Fweekly-crossword";
  const archiveDestination = entitlement?.isPro ? "/archive" : "/pro?return_to=%2Farchive";

  function openMenu() {
    if (isOpen === undefined) {
      setUncontrolledIsOpen(true);
    }
    onOpen?.();
  }

  const closeMenu = useCallback(() => {
    if (isOpen === undefined) {
      setUncontrolledIsOpen(false);
    }
    onClose?.();
  }, [isOpen, onClose]);

  function runDebugAction(action: () => void) {
    closeMenu();
    action();
  }

  function closeOnNavigation(event: ReactMouseEvent<HTMLElement>) {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
    if (event.target instanceof Element && event.target.closest("a[href]")) {
      closeMenu();
    }
  }

  function moveThemeSelection(event: ReactKeyboardEvent<HTMLButtonElement>, currentTheme: ThemePreference) {
    const currentIndex = themeOptions.indexOf(currentTheme);
    const direction = event.key === "ArrowRight" || event.key === "ArrowDown" ? 1 : event.key === "ArrowLeft" || event.key === "ArrowUp" ? -1 : 0;
    const nextIndex = event.key === "Home" ? 0 : event.key === "End" ? themeOptions.length - 1 : (currentIndex + direction + themeOptions.length) % themeOptions.length;
    if (!direction && event.key !== "Home" && event.key !== "End") return;

    event.preventDefault();
    setPreference(themeOptions[nextIndex]);
    event.currentTarget.parentElement?.querySelectorAll<HTMLButtonElement>('[role="radio"]')[nextIndex]?.focus();
  }

  useLayoutEffect(() => {
    if (!menuIsOpen) {
      setDebugOpen(false);
      returnFocusToDebug.current = false;
    } else if (menuLinksRef.current) {
      menuLinksRef.current.scrollTop = 0;
    }
  }, [menuIsOpen]);

  useEffect(() => {
    if (!menuIsOpen || showDebug) {
      return;
    }

    (returnFocusToDebug.current ? debugButtonRef.current : closeButtonRef.current)?.focus();
    returnFocusToDebug.current = false;
  }, [menuIsOpen, showDebug]);

  useEffect(() => {
    if (!menuIsOpen) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        if (showDebug) setDebugOpen(false);
        else closeMenu();
      }
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [closeMenu, menuIsOpen, showDebug]);

  useEffect(() => {
    if (!menuIsOpen) {
      return;
    }

    const { body } = document;
    const scrollY = window.scrollY;
    const previousStyles = {
      left: body.style.left,
      overflow: body.style.overflow,
      position: body.style.position,
      right: body.style.right,
      top: body.style.top,
      width: body.style.width
    };

    body.style.position = "fixed";
    body.style.top = `-${scrollY}px`;
    body.style.right = "0";
    body.style.left = "0";
    body.style.width = "100%";
    body.style.overflow = "hidden";

    return () => {
      body.style.left = previousStyles.left;
      body.style.overflow = previousStyles.overflow;
      body.style.position = previousStyles.position;
      body.style.right = previousStyles.right;
      body.style.top = previousStyles.top;
      body.style.width = previousStyles.width;
      window.scrollTo(0, scrollY);
    };
  }, [menuIsOpen]);

  return (
    <div className="bw-game-menu">
      <button
        aria-controls="game-navigation-menu"
        aria-expanded={menuIsOpen}
        aria-label="Open game menu"
        className="bw-icon-button bw-menu-button"
        onClick={openMenu}
        type="button"
      >
        <span aria-hidden="true" className="bw-menu-icon">☰</span>
      </button>

      {menuIsOpen ? createPortal(<>
        <div
          className="bw-menu-backdrop"
          hidden={showDebug}
          onClick={(event) => {
            if (event.target === event.currentTarget) {
              closeMenu();
            }
          }}
        >
          <section aria-label="Game navigation" aria-modal="true" className="bw-menu-panel" id="game-navigation-menu" role="dialog">
            <div className="bw-menu-panel__heading">
              <img alt="Intervls" className="bw-menu-logo" height={360} src="/brand/intervls-coral.png" width={700} />
              <button
                aria-label="Close game menu"
                className="bw-icon-button bw-menu-close"
                onClick={closeMenu}
                ref={closeButtonRef}
                type="button"
              >
                ×
              </button>
            </div>
            <nav aria-label="Game navigation links" className="bw-menu-links" onClick={closeOnNavigation} ref={menuLinksRef}>
              <Link className="bw-menu-link bw-menu-link--primary" to="/">Home</Link>
              <Link className="bw-menu-link bw-menu-link--primary" to="/decifr">Decifr</Link>
              <Link className="bw-menu-link bw-menu-link--primary" to="/backword">Backword</Link>
              <Link className="bw-menu-link bw-menu-link--primary" to="/crossword">Quick Crossword</Link>
              <Link className="bw-menu-link bw-menu-link--primary" to="/anagram">Anagram</Link>
              <Link className="bw-menu-link bw-menu-link--primary" to="/midword">Midword</Link>
              <Link className="bw-menu-link bw-menu-link--primary" to={weeklyCrosswordDestination}>Pro Crossword</Link>
              <Link className="bw-menu-link bw-menu-link--primary" to={archiveDestination}>Archive</Link>
              <Link className="bw-menu-link bw-menu-link--primary bw-menu-auth" to="/stats">Stats</Link>
              <Link className="bw-menu-link bw-menu-link--primary" to="/info">Info</Link>
              <Link className="bw-menu-link bw-menu-link--primary" to="/contact">Contact</Link>
              <AuthButton className="bw-menu-link bw-menu-link--primary bw-menu-auth" />
              {!entitlement?.isPro ? <Link className="bw-menu-upgrade" to="/pro">Get full access</Link> : null}
              <section aria-labelledby="menu-appearance-title" className="bw-menu-appearance">
                <h2 id="menu-appearance-title">Appearance</h2>
                <div aria-label="Theme" className="bw-theme-picker" role="radiogroup">
                  {themeOptions.map((theme) => (
                    <button
                      aria-checked={preference === theme}
                      className={preference === theme ? "is-selected" : ""}
                      key={theme}
                      onClick={() => setPreference(theme)}
                      onKeyDown={(event) => moveThemeSelection(event, theme)}
                      role="radio"
                      type="button"
                    >
                      {theme.charAt(0).toUpperCase() + theme.slice(1)}
                    </button>
                  ))}
                </div>
              </section>
              <div className="bw-menu-links__legal">
                <Link className="bw-menu-link bw-menu-link--secondary" to="/privacy">Privacy</Link>
                <Link className="bw-menu-link bw-menu-link--secondary" to="/terms">Terms</Link>
                {debugAvailable ? (
                  <button aria-haspopup="dialog" className="bw-menu-link--secondary bw-menu-debug-button" onClick={() => {
                    returnFocusToDebug.current = true;
                    setDebugOpen(true);
                  }} ref={debugButtonRef} type="button">Debug</button>
                ) : null}
                <div className="bw-menu-store-badge">
                  <AppStoreBadge />
                </div>
              </div>
            </nav>
          </section>
        </div>
        {showDebug ? <DebugMenuModal
          onClose={() => setDebugOpen(false)}
          onFillAllButOneAnswer={onFillAllButOneAnswer && (() => runDebugAction(onFillAllButOneAnswer))}
          onPreviewDailyCompletion={onPreviewDailyCompletion && (() => runDebugAction(onPreviewDailyCompletion))}
        /> : null}
      </>,
        document.body
      ) : null}
    </div>
  );
}
