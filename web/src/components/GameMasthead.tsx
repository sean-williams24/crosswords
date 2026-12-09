import type { ComponentProps, ReactNode } from "react";
import { Link } from "react-router-dom";
import { GameMenu } from "../features/backword/components/GameMenu";
import { BrandLogo } from "../features/brand/BrandLogo";

type GameMastheadProps = {
  actionsLabel?: string;
  children?: ReactNode;
  inert?: boolean;
  menu?: ComponentProps<typeof GameMenu>;
};

export function GameMasthead({ actionsLabel, children, inert, menu }: GameMastheadProps) {
  return (
    <header className="game-masthead" inert={inert}>
      <GameMenu {...menu} />
      <div className="game-masthead__inner" inert={menu?.isOpen}>
        <div className="game-masthead__brand">
          <Link aria-label="Intervls home" to="/"><BrandLogo /></Link>
        </div>
        {actionsLabel ? <nav aria-label={actionsLabel} className="game-masthead__actions">{children}</nav> : null}
      </div>
    </header>
  );
}
