import { Link, useMatch } from "react-router-dom";
import { useAuth } from "../features/auth/AuthProvider";
import { AppStoreBadge } from "./AppStoreBadge";
import { FooterSocialLinks } from "./FooterSocialLinks";
import { siteConfig } from "../lib/siteConfig";

export function Footer() {
  const { entitlement, user } = useAuth();
  const isBackwordPage = useMatch("/backword/:date?") !== null;
  const isDecifrPage = useMatch("/decifr/:date?") !== null;
  const isQuickCrosswordPage = useMatch("/crossword/:date?") !== null;
  const isMidwordPage = useMatch("/midword/:date?") !== null;
  const isAnagramPage = useMatch("/anagram/:date?") !== null;
  const weeklyCrosswordDestination = entitlement?.isPro ? "/weekly-crossword" : "/pro?return_to=%2Fweekly-crossword";
  const archiveDestination = entitlement?.isPro ? "/archive" : "/pro?return_to=%2Farchive";
  const linkGroups = [
    {
      title: "Intervls",
      links: [
        { label: "Home", to: "/" },
        { label: "Stats", to: "/stats" },
        user ? { label: "Your Account", to: "/player-profile" } : { label: "Sign in", to: "/sign-in" }
      ]
    },
    {
      title: "Free games",
      links: [
        { label: "Decifr", to: "/decifr" },
        { label: "Backword", to: "/backword" },
        { label: "Crossword", to: "/crossword" },
        { label: "Midword", to: "/midword" },
        { label: "Anagram", to: "/anagram" }
      ]
    },
    {
      title: "Pro Account",
      links: [
        { label: "Pro Crossword", to: weeklyCrosswordDestination },
        { label: "Archive", to: archiveDestination },
        ...(!entitlement?.isPro ? [{ label: "Subscribe", to: "/pro" }] : [])
      ]
    },
    {
      title: "Support",
      links: [
        { label: "Info", to: "/info" },
        { label: "Contact", to: "/contact" }
      ]
    },
    {
      title: "Legal",
      links: [
        { label: "Privacy", to: "/privacy" },
        { label: "Privacy Choices", to: "/privacy-choices" },
        { label: "Terms", to: "/terms" }
      ]
    }
  ];

  return (
    <footer className="site-footer border-t border-line/80 px-0 py-8 text-sm text-textSecondary lg:px-6">
      <div className="mx-auto grid max-w-6xl items-start justify-items-center gap-8 lg:grid-cols-[auto_minmax(0,1fr)_auto] lg:gap-x-16">
        <nav aria-label="Footer" className="order-1 grid grid-cols-2 justify-self-stretch gap-x-4 gap-y-8 sm:w-max sm:max-w-full sm:grid-cols-3 sm:justify-self-center lg:order-2 lg:w-auto lg:grid-cols-6 lg:justify-self-stretch">
          {linkGroups.map(({ title, links }) => (
            <section key={title} aria-label={title}>
              <h2 className="mb-3 font-semibold text-textPrimary">{title}</h2>
              <ul className="flex flex-col items-start gap-2">
                {links.map(({ label, to }) => (
                  <li key={label}>
                    <Link className="transition hover:text-textPrimary" to={to}>
                      {label}
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ))}
          <FooterSocialLinks links={siteConfig.socialLinks} />
        </nav>
        <div className="order-2 flex flex-col items-center gap-2 lg:order-1 lg:items-start lg:justify-self-start">
          <img alt="Intervls" className="site-footer__logo" height={360} src="/brand/intervls-coral.png" width={700} />
          <p>© 2026</p>
        </div>
        <div className="order-3 lg:justify-self-end">
          <AppStoreBadge placement="footer" />
        </div>
      </div>
      <div className="site-footer__directory-credits mx-auto mt-8 gap-4 text-center">
        {isDecifrPage && (
          <div className="site-footer__rating-badge">
            <a href="https://dailygamestoplay.com/games/decifr" rel="noopener"><img src="https://dailygamestoplay.com/badge/decifr.svg?style=rate&amp;theme=auto" alt="Rate Decifr on Daily Games to Play" height="54" /></a>
          </div>
        )}
        {isQuickCrosswordPage && (
          <div className="site-footer__rating-badge">
            <a href="https://dailygamestoplay.com/games/quick-crossword" rel="noopener"><img src="https://dailygamestoplay.com/badge/quick-crossword.svg?style=rate&amp;theme=auto" alt="Rate Quick Crossword on Daily Games to Play" height="54" /></a>
          </div>
        )}
        {isMidwordPage && (
          <div className="site-footer__rating-badge">
            <a href="https://dailygamestoplay.com/games/midword" rel="noopener"><img src="https://dailygamestoplay.com/badge/midword.svg?style=rate&amp;theme=auto" alt="Rate Midword on Daily Games to Play" height="54" /></a>
          </div>
        )}
        {isAnagramPage && (
          <div className="site-footer__rating-badge">
            <a href="https://dailygamestoplay.com/games/anagram-intervls" rel="noopener"><img src="https://dailygamestoplay.com/badge/anagram-intervls.svg?style=rate&amp;theme=auto" alt="Rate Anagram on Daily Games to Play" height="54" /></a>
          </div>
        )}
        {isBackwordPage && (
          <a className="site-footer__directory-badge-link" href="https://dailygamestoplay.com/games/backword" target="_blank" rel="noopener">
            <img
              className="site-footer__directory-badge"
              src="https://dailygamestoplay.com/badge/backword-dark.svg"
              alt="Backword on Daily Games to Play"
              width={260}
              height={60}
            />
          </a>
        )}
        <a className="transition hover:text-textPrimary" href="https://relaydle.com/">
          Listed on relaydle, the daily games directory
        </a>
      </div>
    </footer>
  );
}
