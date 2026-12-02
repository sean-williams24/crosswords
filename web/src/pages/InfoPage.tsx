import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { PhoneMockup } from "../components/PhoneMockup";
import { siteConfig } from "../lib/siteConfig";

export function InfoPage() {
  return (
    <>
      <ScreenshotSection
        title="Intervls"
        body={`${siteConfig.tagline}. Play Backword, Anagram, Midword, and Quick Crossword, discover a Word of the Day, and explore a deeper weekly Pro Crossword.`}
        secondaryBody="Build the highest score you can across all five games over a rolling 14-day period, climb the rating tiers, and see how long you can sustain the top level."
        headingLevel="h1"
        screenshotAlt="Intervls home screen"
        screenshotPosition="right"
        screenshotSrc="/screenshots/home.png"
        screenshotSize="compact"
        spacing="compact"
      >
      </ScreenshotSection>

      <ScreenshotSection
        eyebrow="Backword"
        title="Guess the word in five tries"
        body="Correctly placed letters stay locked in. On your third and fourth wrong guesses, a free letter is revealed from the end if fewer than three letters are showing. Turn on Hard Mode to play without free letters."
        headingLevel="h2"
        screenshotAlt="Backword gameplay screen"
        screenshotPosition="left"
        screenshotSrc="/screenshots/backword-game.png"
      >
        <Link className="font-semibold text-accent transition hover:text-textPrimary" to="/backword">
          Play
        </Link>
      </ScreenshotSection>

      <ScreenshotSection
        eyebrow="Quick Crossword"
        title="A quick 9 x 9 crossword every day."
        body="Fifteen clues, a compact grid, and a fresh Quick Crossword for a spare 15 minutes."
        headingLevel="h2"
        screenshotAlt="Intervls Quick Crossword screen"
        screenshotPosition="right"
        screenshotSrc="/screenshots/crossword.png"
      >
        <Link className="font-semibold text-accent transition hover:text-textPrimary" to="/crossword">
          Play
        </Link>
      </ScreenshotSection>

      <ScreenshotSection
        eyebrow="Weekly Crossword"
        title="A larger 13 x 13 puzzle for a slower challenge."
        body="Settle into a bigger grid with more clues when you want something longer to sit with."
        headingLevel="h2"
        screenshotAlt="Intervls Pro Crossword screen"
        screenshotPosition="left"
        screenshotSrc="/screenshots/crossword-weekly.png"
      >
        <Link className="font-semibold text-accent transition hover:text-textPrimary" to="/weekly-crossword">
          Play
        </Link>
      </ScreenshotSection>
    </>
  );
}

type ScreenshotSectionProps = {
  eyebrow?: string;
  title: string;
  body: string;
  secondaryBody?: string;
  headingLevel: "h1" | "h2";
  screenshotAlt: string;
  screenshotPosition: "left" | "right";
  screenshotSize?: "default" | "compact";
  screenshotSrc: string;
  spacing?: "compact" | "default";
  children?: ReactNode;
};

function ScreenshotSection({
  eyebrow,
  title,
  body,
  secondaryBody,
  headingLevel,
  screenshotAlt,
  screenshotPosition,
  screenshotSize = "default",
  screenshotSrc,
  spacing = "default",
  children
}: ScreenshotSectionProps) {
  const Heading = headingLevel;
  const sectionPadding =
    spacing === "compact" ? "py-8 sm:py-12" : "py-16 sm:py-24";

  const text = (
    <div>
      {eyebrow ? (
        <p className="text-sm font-medium uppercase tracking-[0.18em] text-heading">
          {eyebrow}
        </p>
      ) : null}
      <Heading className="info-screenshot-section__title mt-5 max-w-3xl text-4xl font-semibold tracking-normal sm:text-5xl lg:text-6xl">
        {title}
      </Heading>
      <p className="mt-7 max-w-xl text-xl leading-9 text-textSecondary">
        {body}
      </p>
      {secondaryBody ? (
        <p className="mt-5 max-w-xl text-xl leading-9 text-textSecondary">
          {secondaryBody}
        </p>
      ) : null}
      {children ? <div className="mt-9">{children}</div> : null}
    </div>
  );

  const screenshot = (
    <PhoneMockup src={screenshotSrc} alt={screenshotAlt} size={screenshotSize} />
  );
  const textClass =
    screenshotPosition === "left" ? "lg:order-2" : "lg:order-1";
  const screenshotClass =
    screenshotPosition === "left"
      ? "lg:order-1 lg:justify-self-start"
      : "lg:order-2 lg:justify-self-end";

  return (
    <section className={`info-screenshot-section px-6 ${sectionPadding}`}>
      <div className="mx-auto grid max-w-6xl items-center gap-12 lg:grid-cols-2 lg:gap-16">
        <div className={textClass}>{text}</div>
        <div className={screenshotClass}>{screenshot}</div>
      </div>
    </section>
  );
}
