import { useEffect, useState, type ReactNode } from "react";
import { flushSync } from "react-dom";
import { localDateString } from "../../backword/date";
import {
  createWordOfTheDayRepository,
  type WordOfTheDayRepository
} from "../repository";
import type { WordOfTheDay } from "../types";

export type WordOfTheDayLoadState = "loading" | "loaded" | "unavailable";

type WordOfTheDayCardProps = {
  className?: string;
  date?: string;
  onLoadStateChange?: (state: WordOfTheDayLoadState) => void;
  repository?: WordOfTheDayRepository;
};

const largeViewportQuery = "(min-width: 681px)";
const wideHomeViewportQuery = "(min-width: 1136px)";

function useViewportMatch(query: string) {
  const [matches, setMatches] = useState(
    () => window.matchMedia?.(query).matches ?? false
  );

  useEffect(() => {
    const mediaQuery = window.matchMedia?.(query);
    if (!mediaQuery) {
      return;
    }
    const updateViewport = () => setMatches(mediaQuery.matches);
    updateViewport();
    mediaQuery.addEventListener("change", updateViewport);
    return () => mediaQuery.removeEventListener("change", updateViewport);
  }, [query]);

  return matches;
}

function partOfSpeechExplainer(partOfSpeech: string): string | null {
  switch (partOfSpeech.toLowerCase()) {
    case "noun":
      return "Noun: a word that names a person, place, thing, or idea.";
    case "verb":
      return "Verb: a word that describes an action, state, or occurrence.";
    case "adjective":
      return "Adjective: a describing word that modifies a noun.";
    case "adverb":
      return "Adverb: a word that modifies a verb, adjective, or other adverb — often ending in -ly.";
    case "pronoun":
      return "Pronoun: a word used in place of a noun, such as he, she, or it.";
    case "preposition":
      return "Preposition: a word that shows the relationship between a noun and other words, such as in, on, or at.";
    case "conjunction":
      return "Conjunction: a word that connects words, phrases, or clauses — such as and, but, or or.";
    case "interjection":
      return "Interjection: a word or phrase that expresses strong emotion, such as oh! or wow!.";
    default:
      return null;
  }
}

function WordDetails({ word, isWideViewport, secondaryId, secondaryHidden, children }: {
  word: WordOfTheDay;
  isWideViewport: boolean;
  secondaryId: string;
  secondaryHidden: boolean;
  children?: ReactNode;
}) {
  const explainer = partOfSpeechExplainer(word.partOfSpeech);

  return (
    <div className="wotd-detail">
      <div className="wotd-detail__primary">
        <div className="wotd-detail__desktop-heading">
          <p className="wotd-card__label">WORD OF THE DAY</p>
          <div className="wotd-detail__headword">
            <h2>{word.word}</h2>
            {isWideViewport ? <em>{word.partOfSpeech}</em> : null}
          </div>
        </div>
        {!isWideViewport || !secondaryHidden ? (
          <p className="wotd-detail__meta">
            <span>{word.pronunciation}</span>
            {!isWideViewport ? (
              <>
                <b aria-hidden="true">•</b>
                <em>{word.partOfSpeech}</em>
              </>
            ) : null}
          </p>
        ) : null}
        <section className="wotd-detail__definition" aria-labelledby="wotd-definition-title">
          <h3 id="wotd-definition-title">DEFINITION</h3>
          <p>{word.definition}</p>
        </section>
      </div>

      <div aria-hidden={secondaryHidden} className="wotd-detail__secondary" id={secondaryId}>
        <section aria-labelledby="wotd-example-title">
          <h3 id="wotd-example-title">EXAMPLE</h3>
          <p className="wotd-detail__example">“{word.exampleSentence}”</p>
        </section>
        <section aria-labelledby="wotd-synonyms-title">
          <h3 id="wotd-synonyms-title">SYNONYMS</h3>
          <ul className="wotd-detail__synonyms">
            {word.synonyms.map((synonym) => <li key={synonym}>{synonym}</li>)}
          </ul>
        </section>
        <section aria-labelledby="wotd-etymology-title">
          <h3 id="wotd-etymology-title">ETYMOLOGY</h3>
          <p>{word.etymology}</p>
        </section>
        {explainer ? <p className="wotd-detail__explainer"><span aria-hidden="true">ⓘ</span>{explainer}</p> : null}
      </div>
      {children}
    </div>
  );
}

export function WordOfTheDayCard({
  className = "",
  date = localDateString(),
  onLoadStateChange,
  repository
}: WordOfTheDayCardProps) {
  const [word, setWord] = useState<WordOfTheDay | null>(null);
  const [isExpanded, setIsExpanded] = useState(false);
  const [isWideExpanded, setIsWideExpanded] = useState(false);
  const isLargeViewport = useViewportMatch(largeViewportQuery);
  const isWideViewport = useViewportMatch(wideHomeViewportQuery);

  useEffect(() => {
    let isCurrent = true;
    setWord(null);
    setIsExpanded(false);
    setIsWideExpanded(false);
    onLoadStateChange?.("loading");
    let source: WordOfTheDayRepository;
    try {
      source = repository ?? createWordOfTheDayRepository();
    } catch {
      setWord(null);
      onLoadStateChange?.("unavailable");
      return () => {
        isCurrent = false;
      };
    }

    void source.getByDate(date)
      .then((loadedWord) => {
        if (isCurrent) {
          setWord(loadedWord);
          onLoadStateChange?.("loaded");
        }
      })
      .catch(() => {
        if (isCurrent) {
          setWord(null);
          onLoadStateChange?.("unavailable");
        }
      });

    return () => {
      isCurrent = false;
    };
  }, [date, onLoadStateChange, repository]);

  if (!word) {
    return null;
  }

  const drawerId = `wotd-details-${word.id}`;
  const secondaryId = `${drawerId}-more`;
  const detailsVisible = isExpanded || isLargeViewport;

  function toggleWideDetails() {
    const toggle = () => setIsWideExpanded((expanded) => !expanded);
    if (document.startViewTransition && !window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
      document.startViewTransition(() => flushSync(toggle));
    } else {
      toggle();
    }
  }

  return (
    <section className={`wotd-widget${detailsVisible ? " wotd-widget--expanded" : ""}${isWideExpanded ? " wotd-widget--wide-expanded" : ""} ${className}`.trim()} aria-label="Word of the Day">
      {!isWideViewport ? (
        <button
          aria-controls={drawerId}
          aria-expanded={detailsVisible}
          className="wotd-card"
          onClick={() => setIsExpanded((expanded) => !expanded)}
          type="button"
        >
          <span className="wotd-card__label">WORD OF THE DAY</span>
          <strong>{word.word}</strong>
        </button>
      ) : null}
      <div aria-hidden={!detailsVisible} className="wotd-drawer" id={drawerId}>
        <div className="wotd-drawer__inner">
          <WordDetails word={word} isWideViewport={isWideViewport} secondaryId={secondaryId} secondaryHidden={isWideViewport && !isWideExpanded}>
            {isWideViewport ? (
              <button
                aria-controls={secondaryId}
                aria-expanded={isWideExpanded}
                aria-label={isWideExpanded ? "Collapse Word of the Day" : "Expand Word of the Day"}
                className="wotd-detail__toggle"
                onClick={toggleWideDetails}
                type="button"
              />
            ) : null}
          </WordDetails>
        </div>
      </div>
    </section>
  );
}
