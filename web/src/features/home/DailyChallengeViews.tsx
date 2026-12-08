import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { maximumDailyPoints, maximumPointsPerDailyGame, type DailySnapshot } from './dailyChallenge';
import './dailyChallenge.css';

export function DailyChallengeSummary({ snapshot, celebration }: { snapshot: DailySnapshot; celebration: number }) {
  const finished = snapshot.games.filter(g => g.state === 'finished').length;
  return <span className="daily-summary" role="group" aria-label={`Today's daily challenge, ${snapshot.points} of ${maximumDailyPoints} points, ${finished} of ${snapshot.games.length} games finished`}>
    <span className={snapshot.complete ? 'daily-summary__points is-complete' : 'daily-summary__points'} aria-hidden="true">TODAY - {snapshot.points}/{maximumDailyPoints} PTS</span>
    <span className="daily-summary__markers">{snapshot.games.map((g, index) => <span key={`${g.game}-${celebration}`} role="img" aria-label={`${g.name}: ${g.state === 'finished' ? `Finished, ${g.won ? 'solved' : 'without a win'}` : g.state === 'inProgress' ? `In progress${g.detail ? `, ${g.detail}` : ''}` : 'Not started'}`} className={`daily-marker daily-${g.game} is-${g.state}${celebration ? ' is-celebrating' : ''}`} style={{ '--index': index } as CSSProperties}><span style={{ width: g.state === 'finished' ? '100%' : `min(${g.fraction * 100}%, calc(100% - 4px))` }} /></span>)}</span>
  </span>;
}

export function DailyChallengeCelebration({ snapshot, dismiss, openArchive }: { snapshot: DailySnapshot; dismiss: () => void; openArchive: () => void }) {
  const totalStep = snapshot.games.length * 2 + 1;
  const [step, setStep] = useState(() => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? totalStep : 0);
  const heading = useRef<HTMLHeadingElement>(null);
  const dialog = useRef<HTMLElement>(null);
  useEffect(() => {
    heading.current?.focus();
    return () => { document.querySelector<HTMLAnchorElement>('.home-profile-rating-link')?.focus(); };
  }, []);
  useEffect(() => {
    if (step >= totalStep) return;
    const delay = step === 0 || step % 2 === 1 ? 300 : 450;
    const timer = window.setTimeout(() => setStep(step + 1), delay);
    return () => window.clearTimeout(timer);
  }, [step, totalStep]);
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') dismiss();
      if (event.key === 'Tab') {
        const buttons = Array.from(dialog.current?.querySelectorAll<HTMLButtonElement>('button') ?? []);
        if (!buttons.length) return;
        const current = buttons.indexOf(document.activeElement as HTMLButtonElement);
        const next = current < 0 ? (event.shiftKey ? buttons.length - 1 : 0)
          : (current + (event.shiftKey ? -1 : 1) + buttons.length) % buttons.length;
        event.preventDefault();
        buttons[next].focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [dismiss]);
  return <div className="daily-celebration-backdrop" onClick={event => { if (event.target === event.currentTarget) dismiss(); }}><section ref={dialog} className="daily-celebration" role="dialog" aria-modal="true" aria-labelledby="daily-celebration-title">
    <h2 id="daily-celebration-title" ref={heading} tabIndex={-1}>Todays Intervls Complete</h2>
    <div className="daily-celebration__rows">{snapshot.games.map((g, index) => <div key={g.game} className={`daily-celebration__row daily-${g.game} ${step >= index * 2 + 1 ? 'is-visible' : ''}`} aria-hidden={step < index * 2 + 2}>
      {g.game === 'midword' ? <span className="daily-celebration__midword-logo"><img alt={g.name} src="/brand/midword-logo.png" /></span> : g.game === 'backword' ? <img alt={g.name} src="/brand/backword-logo.png" /> : <strong>{g.name.toUpperCase()}</strong>}
      <span className={`daily-game-score daily-celebration__score ${step >= index * 2 + 2 ? 'is-visible' : ''}`}><b>{g.points}</b> / {maximumPointsPerDailyGame}</span>
    </div>)}</div>
    <div className={`daily-celebration__total ${step >= totalStep ? 'is-visible' : ''}`} aria-live="polite">{step >= totalStep ? <><span>DAILY TOTAL</span><div><b>{snapshot.points}</b> / {maximumDailyPoints}</div></> : null}</div>
    <div className="daily-celebration__actions">
      <button type="button" onClick={openArchive}>Explore the archive</button>
      <button className="daily-celebration__home" type="button" onClick={dismiss}>Back to home</button>
    </div>
  </section></div>;
}
