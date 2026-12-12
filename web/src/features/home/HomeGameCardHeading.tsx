import type { ReactNode } from "react";
import { HomeGameIssueNumber } from "./HomeGameIssueNumber";

export function HomeGameCardHeading({ children, issueNumber, issueClassName }: {
  children: ReactNode;
  issueNumber: number | null;
  issueClassName?: string;
}) {
  return (
    <span className="home-game-card__heading">
      {children}
      <HomeGameIssueNumber className={issueClassName} issueNumber={issueNumber} />
    </span>
  );
}
