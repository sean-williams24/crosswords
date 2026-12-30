# App Conventions

Key logic decisions, rules, and non-obvious behaviours across the codebase. Add a section whenever a meaningful decision is made that future contributors (or AI) should understand.

---

## Retired Home Rebrand Announcement

The full Intervls rebrand removes the standalone Home announcement and its
localhost development exception. Home shows the games without the old
“Backword is becoming Intervls later this week” banner. The separate optional
site-wide advance notice remains controlled by the brand environment flags.

---

## Intervls Rebrand and Domain Launch

The umbrella app/site is `Intervls` and the subscription is `Intervls Pro`.
Capitalize the brand in display names, copy, metadata, and accessibility labels.
Keep domains, email addresses, social handles, asset paths, and supplied logo
lettering unchanged.
Backword remains an individual game. Use `IntervlsLogo` / `BrandLogo` for Home,
paywall, and overall share branding. The iOS sign-in sheet uses `IntervlsCoralLogo`.
Retain the game-specific Backword logo. On the web, the Backword wordmark stands
alone for every subscription tier.
The public origin is `https://intervls.com` and confirmed support is
`support@intervls.com`. Use this address for all public support contacts,
feedback recipients, legal copy, and release materials. Legacy inboxes are
inbound forwarding only, not published contact addresses.

The browser Home title is `Intervls — Free daily word games`. Marketing copy uses
`Free daily word games to challenge your mind`, including social previews and
promotional artwork. Keep page-specific game titles and Pro access explanations.
Website link metadata points to the supplied 1024 × 1024 social wordmark so
compact link cards can show the full logo. The old landscape image URL stays
available for cached previews.
Social promotional text uses light blue `#7FA9E3` for contrast against the
near-black artwork background.

The subscription logo retains the existing gold PRO artwork (`Pro` on iOS,
`/brand/backword-pro.png` on the web), including its original lettering. Do not
replace it with accent-blue text when composing the Intervls Pro logo.
Place its visible lettering beneath the wordmark at the right edge, compensating
for the original PRO image's transparent padding rather than centering the badge.
On the iOS paywall, use a trailing-aligned logo stack with spacing that accounts
for the padded PRO bitmap: its visible lettering sits below the wordmark and
extends slightly past the trailing edge, including during its breathing animation.
The web Home header, paywall and upgrade modal match this small trailing overhang.
The iOS Home header uses the same trailing alignment and proportional PRO
spacing/overhang at its smaller size, with Dynamic Type scaling retained.
The web Home header centres a 56-pixel coral waveform below its Intervls
wordmark when the shared footer is visible. It clips the full-resolution
transparent coral lockup above the lettering. The waveform and footer are
hidden at 680px and below.
On narrow screens the rating bar sits in the next grid row, leaving room for
both the waveform and the Pro badge.

The wordmark originals are `docs/intervls-brand/intervls-light2.pdf` and
`intervls-dark2.png`. The brand importer preserves their lettering, crops padding
in their PDF/SVG layout, and records source hashes and matching canvas geometry.
Do not recreate the wordmark with Outfit: that remains the app/tagline font only.
These supplied logos are raster artwork inside PDF/SVG containers. App icons
are supplied separately and must never be overwritten by the wordmark importer.
The iOS splash uses the original coral waveform and lettering from
`docs/intervls-brand/intervls-icon.png` on a matching black background.
The logo begins fading after 1.5 seconds, or after 0.9 seconds with Reduce Motion.
The iOS sign-in sheet uses the same coral waveform and lettering, cropped to
the artwork and composited with transparency over the sheet background.
`import-icon.swift` copies that artwork into the splash image set and center-crops
`docs/intervls-brand/Coral Intervls Waveform Icon.png` so the waveform spans
about 80% of the opaque 1024 × 1024 web app icon. The same importer exports the
180 × 180 Apple touch icon for Home Screen shortcuts. The iOS app icon comes
from `IntervlsIcon.icon`, which uses a black canvas and a vector waveform with
the waveform layer's glass effects turned off. XcodeGen preserves the Icon
Composer package's asset compiler file type when regenerating the project.
The browser-tab
favicon uses a transparent PNG of the tighter waveform crop for compatibility
with Safari versions that predate SVG favicon support. Serve the same artwork
at `/favicon.ico` for browsers that request the default icon. Give new favicon
artwork a new linked URL because Safari can retain the previous icon in its cache.
Keep old favicon URLs serving an image so browsers that refresh a stored icon
URL can pick up the waveform. Route `/brand/intervls-tab-icon.svg` to the
waveform SVG alongside the web app's route rewrites.

This is an upgrade of the existing app/service. Bundle ID, App Store ID,
subscription IDs/groups, Supabase/Firebase projects, account UUIDs, Stripe
customers/prices/metadata keys, local save paths/keys, Keychain identifiers, and
`backword://login-callback` remain compatible. The Apple entitlement claim
endpoint returns the original 409 strings because older iOS builds match them
verbatim. The iOS account UI displays Intervls wording for these conflicts.
Keep technical identifiers and game names compatible with existing clients.

The web launch uses direct permanent redirects from both Backword hostnames to
`https://intervls.com`, configured in Vercel's domain settings only at launch.
Keep the old hostnames on their existing production deployment during preview.
Preserve paths for old bookmarks. The repository provides the new-domain www
canonical redirect; it does not activate old-domain redirects during preparation.

This deliberately drops cross-domain browser-history migration for the small web
user base. There is no migration gate, history recovery page, or local routing
rehearsal. History already synced to the existing Supabase account is available
on Intervls after signing into that same account. Browser-only guest history and
unsynced account saves do not transfer. Neither do settings, sessions, puzzle
caches, or consent. Do not promise recovery of old-origin browser data after the
redirect. Normal guest-to-account sync, account ownership, and save keys remain
compatible; the iOS upgrade continues to retain local data.

New queued writes use unique `backword:web:sync:entry:v2:<account>:<entry>` keys,
while legacy queue arrays remain readable. Acknowledgement removes only the
uploaded entry; concurrent writers cannot be erased by replacing a queue
snapshot. Uploads and cloud reads bind their Authorization header to the
checked account session. Web Locks serialize cooperating tabs where supported.
Preserve both formats during rollback.

`VITE_REBRAND_LAUNCH_ENABLED` controls new-site indexing;
`VITE_REBRAND_NOTICE_ENABLED` controls an optional advance notice. Both default
off. They do not hide updated branding: keep the full change in preview until
release. Preview/new prelaunch pages and legacy origins remain noindex. Checkout
uses an explicit `WEB_ALLOWED_ORIGINS` list independently from the configured
`WEB_CHECKOUT_RETURN_ORIGIN`; historical `WEB_ORIGIN` is a compatible fallback.

Full launch gates, dashboard settings, capture requirements, copy, and the
redirect/rollback policy live in `docs/intervls-rebrand/README.md`. Fresh app
captures and developer Xcode/upgrade verification are required before release.

---

## Website Indexing

The web app serves one HTML shell. Leave the canonical link out of the shell
and let `SiteMetadata` declare the current route's canonical URL when React
renders it. This avoids telling crawlers that every page is the homepage.
Vercel serves the shell for supported web routes and returns HTTP 404 for
unmatched paths. When adding a route to `App.tsx`, update `web/vercel.json` so
direct visits work. Dated game links use `YYYY-MM-DD`. Vercel permanently
redirects trailing slash variants and the `/home` and `/privacy-choice` aliases.
Keep retired public paths crawlable so Google can see their 404 responses.

---

## Daily Games to Play Domain Verification

Keep the supplied `dailygamestoplay-verification` meta tag in `web/index.html`'s
static `<head>` so the directory can verify `intervls.com` without running JavaScript.

---

## Game Directory Credits

Only the Backword page footer (`/backword` and dated `/backword/:date` routes)
displays the supplied Daily Games to Play Backword dark badge. It is centered
above the relaydle credit at 80% of the text credit's width, preserving
the badge's 13:3 aspect ratio. The text sets the shared grid's intrinsic width;
the absolutely positioned badge fills its link and overrides the footer's default
36px image height. It links to
`https://dailygamestoplay.com/games/backword` in a new tab with `rel="noopener"`.

Only the Decifr page footer (`/decifr` and dated `/decifr/:date` routes) displays
the supplied Daily Games to Play rating badge above the relaydle credit. Preserve
the supplied markup and live SVG URL (`https://dailygamestoplay.com/badge/decifr.svg?style=rate&theme=auto`).
Keep its height at 54px and width automatic, overriding the shared footer image
height. Its plain link opens `https://dailygamestoplay.com/games/decifr` in the same
tab with `rel="noopener"` and no `nofollow`.

Only Quick Crossword footers (`/crossword` and dated `/crossword/:date` routes)
display the supplied Quick Crossword rating badge above the relaydle credit.
Preserve its markup and live SVG URL
(`https://dailygamestoplay.com/badge/quick-crossword.svg?style=rate&theme=auto`),
with a 54px height and automatic width, using the same rating badge styles as
Decifr. Its plain link opens `https://dailygamestoplay.com/games/quick-crossword`
in the same tab with `rel="noopener"` and no `nofollow`. Pro Crossword pages
do not show this badge.

Only Midword footers (`/midword` and dated `/midword/:date` routes) display the
supplied Midword rating badge above the relaydle credit. Preserve its markup
and live SVG URL (`https://dailygamestoplay.com/badge/midword.svg?style=rate&theme=auto`),
with a 54px height and automatic width using the shared rating badge styles.
Its plain link opens `https://dailygamestoplay.com/games/midword` in the same
tab with `rel="noopener"` and no `nofollow`.

Only Anagram footers (`/anagram` and dated `/anagram/:date` routes) display the
supplied Anagram rating badge above the relaydle credit. Preserve its markup
and live SVG URL (`https://dailygamestoplay.com/badge/anagram-intervls.svg?style=rate&theme=auto`),
with a 54px height and automatic width using the shared rating badge styles.
Its plain link opens `https://dailygamestoplay.com/games/anagram-intervls` in
the same tab with `rel="noopener"` and no `nofollow`.

The shared web footer credits relaydle with its supplied text link to
`https://relaydle.com/`. Keep it as a plain link without `rel="nofollow"` so
players and search engines can follow it to the directory.

---

## Midword Statistics

On iOS, completed Midword games show a compact share control above the rating
bar after the completion sheet closes. Its result includes the current progress
alongside saved history, including for give-ups and restored games.

Midword statistics count only puzzles won on their release date with a positive
`releaseDateScore`. Archive completions do not affect totals, streaks, solve-time
distribution, or the 14-day score history. An unfinished current puzzle keeps
yesterday's streak alive, while a failed current puzzle resets it.

iOS and browser Midword statistics trust a completed win's positive `releaseDateScore`
as proof of release-day eligibility, matching Player Stats. Do not recheck
the completion timestamp in the viewing device's timezone: a timezone change
or a whole-record merge with a later Archive attempt can change that date
without invalidating the earned score. Zero-score Archive wins remain excluded.

Midword rejects guesses made from a single repeated letter, even if the system
dictionary recognises the string. A configured answer or reviewed alternative
remains valid regardless of dictionary validation.

---

## Accounts, Cloud Sync, and Pro Entitlements

Accounts are optional. Guest records retain the historical local persistence
location; a signed-in account uses a UUID-namespaced local cache so signing out
does not expose another account's data. On sign-in, Backword and crossword
records are uploaded and compared as whole records: solved wins, then a terminal
record, then the furthest valid progress; two solved records use their release
score and finally their latest update as tie-breakers. Grids and guesses are
never merged cell-by-cell.

Before guest records are first uploaded, the device or browser permanently
claims that current guest batch for the signing-in account. An interrupted
migration remains retryable only by that same account; another account on the
same client must never receive a copy. The claim is cleared only after every
migratable guest record has been removed, so a later genuinely new guest batch
can be claimed normally. Pending iOS uploads are likewise tagged with their
account and are never sent after an account switch.

Supabase `game_progress` is the cloud source of truth for cross-device progress;
statistics, streaks, and ratings are derived from active progress rather than
merged as aggregate counters. Local saves always complete first and cloud writes
are retried on later account syncs.

The web Home screen reconciles all five account-scoped game caches with cloud
progress whenever a signed-in player arrives there. Your Account uses the same
coalesced progress refresh, including guest migration for the account that
owns those saves. The five game histories are read concurrently in bounded
pages. Only changes the cloud needs go through the merge endpoint, and its
returned record supplies the resolved progress. Existing history is compared
without timestamp-only differences or ordering differences in crossword sets.
Each successful game refresh is retained if another game is unavailable.
Your Account's game sync indicator ends when progress reconciliation settles.
The Pro status check can complete separately. During the Home refresh,
the rating bar becomes the visible Home sync indicator and uses a motion-reduced
static state when requested by the player's system settings. A completed Home
refresh remains fresh for five minutes within the current authenticated browser
session, using a tab-scoped timestamp so route changes and page refreshes do not
repeat the full sync. A new authentication session uses a distinct timestamp key
and therefore refreshes immediately.

Opening a web game fetches the single matching cloud record after showing the
local game. The same scoped fetch retries when the tab regains focus or
connectivity. Unchanged saves retain their current board, and an active game
that has received input defers restores until it is reopened. A result from a
previous route or signed-in account cannot replace the current board. Imported
completions update local scores without triggering the Home celebration.

Shared payload decoders must accept an omitted optional timestamp from Swift's
`Codable` output as equivalent to the web's explicit `null`. In particular, an
unfinished iOS Backword record may omit `completedAt`; the web normalises it to
`null` so its partial guesses remain visible in history and can sync onward.

Crossword progress carries a `releaseDateScore` snapshot. iOS captures it only
while the puzzle is in its own local release window and never changes it during
later Archive play. On a first account sign-in, legacy guest aggregate rating
points are copied onto their corresponding progress records before upload, so
existing game state and earned scores remain available on every signed-in
device. Accounts created before this snapshot existed receive the same one-time
conversion from their account-scoped aggregate file on first refresh. A cloud
conflict still selects one whole crossword grid, but preserves the higher
release-window score snapshot as independent historical metadata; this stops
later Archive progress on another device from erasing already-earned points.

An Archive give-up is a grid reveal only. Rating rebuilds must continue to use
that record's `releaseDateScore` even after `gaveUpAt` is set, so revealing an
old puzzle never clears points earned on its release date.

StoreKit remains a valid Pro source while signed out. Signed-in purchases pass
the Supabase user UUID as StoreKit's `appAccountToken`; verified Apple
transactions are then associated with a single Backword account. The server
updates that account's entitlement from Apple transaction lookups and App Store
Server Notifications. A locally cached expiry can only bridge initial app
startup; after `Transaction.currentEntitlements` completes with no active Pro
transaction, the cache is cleared and cannot keep Pro unlocked. Account
deletion removes the Backword association and cloud gameplay data but never
cancels the Apple subscription.

Debug builds include a StoreKit refund-request action solely for testing an
external App Store refund and the resulting entitlement revocation. It requires
an active, verified Pro transaction with no Debug Pro Override, and must be
used with a genuine Sandbox purchase rather than the Xcode StoreKit
configuration. It is excluded from production builds and is not a customer
refund feature.

A verified StoreKit Pro revocation is reconciled with the authenticated account
immediately through the entitlement claim endpoint, then the account
entitlement is reloaded. This avoids leaving an iOS device or the next web
refresh unlocked solely because the cached account status has not yet observed
Apple's server notification.

Every App Store Server Notification creates a deduplicated, server-only summary
in `apple_subscription_events`, keyed by Apple's notification UUID. It records
event, transaction, account, environment, time, renewal, and resulting
entitlement information, but never the signed JWS payload. This is diagnostics
only: `user_entitlements` remains the sole entitlement snapshot, and an audit
write failure cannot prevent that snapshot from being refreshed.

Account-data refreshes can be requested by app startup, auth-state changes, and
the account sheet. They are coalesced into one in-flight operation so those
callers cannot race cloud sync and entitlement checks. `CancellationError` (or
an already-cancelled task) is expected SwiftUI task lifecycle behaviour and is
never presented as an account error or logged as a failure; real presented
account errors are recorded through the `account` OSLog category.

iOS reads the five game histories concurrently in bounded pages before
reconciling local saves. It skips uploads for records whose cloud payload
already matches, including crossword fields that encode sets as arrays and
older restores whose only difference is the update timestamp.
New or divergent local records still go through Supabase's merge function.
Restoring a cloud record retains its conflict-resolution timestamp and does
not enqueue it as a new local edit. The game-sync spinner stops when progress
reconciliation finishes. Apple subscription linking and the Pro status lookup
then finish in the background. The account log records each phase's duration.

Opening a game from Home or Archive displays the local save immediately and
fetches only that puzzle's progress for the active account in a view-scoped
task. This read uses the same conflict rules as a full sync. Guest games and
Anagram review content skip the request. A player who starts editing, submits a
move, or has a draft guess keeps their current board. The next open can fetch
again. Restores update the Home cards and rating without replaying the daily
celebration. Account refreshes can also update a game that is open and untouched.

`delete-account` skips Supabase's platform JWT gate only so the browser's
unauthenticated CORS `OPTIONS` preflight can reach its handler. It returns the
same CORS headers on every outcome, while the actual deletion request remains
authenticated through the handler's bearer-token validation.

After a browser deletion succeeds, the player sees a summary
of the cloud account data removed and the Apple subscription and device-local
data retained. Continuing or tapping outside that sheet acknowledges the summary,
clears the browser's local session, and takes the player to sign-in. Both actions
are disabled while that final step is in progress.

Account deletion also clears both the `user_id` and `app_account_token` from
the entitlement record before deleting the Supabase Auth user. Apple
transaction and notification audit records are retained only without a
Backword-account association, allowing a verified purchaser to reclaim an
eligible purchase while preventing the retained record from identifying the
deleted Backword account.

Web Pro subscriptions are sold through Stripe Managed Payments only after Apple
or Google sign-in, and use the same account entitlement snapshot as StoreKit
purchases. The server, never the browser, selects a Stripe price, creates a
Managed Payments Checkout Session, and accepts only signature-verified Stripe
webhook updates. A signed-in account with any active Pro source is never offered
a second subscription; Stripe customers manage payment methods, cancellations,
and plan changes through Stripe Link while Apple customers remain Apple-managed.
The server persists the Stripe customer-to-account link before redirecting to
Checkout, so account deletion can list and stop a new subscription even if its
webhook has not yet reached the entitlement table.
Stripe is merchant of record for eligible web purchases and handles indirect-tax
calculation, collection, filing, and remittance; the ordinary Stripe Billing
Customer Portal is not deployed. Stripe trials are blocked after a recorded
Apple or Stripe trial, although
Apple's separate Apple-ID introductory-offer eligibility means the reverse
direction is necessarily best-effort. Deleting an account schedules any Stripe
subscription to stop renewing, removes the Backword UUID from Stripe metadata,
and immediately removes account-linked Pro access; Apple subscriptions are
never cancelled by Backword account deletion.

Stripe API versions from Basil onward expose a subscription's billing end on
`items.data[].current_period_end`, not the top-level subscription object. The
webhook derives the entitlement expiry from Stripe's explicit `cancel_at` when
present, otherwise the earliest item billing end (with a legacy top-level
fallback). This means a cancellation scheduled for period end retains Pro only
until that actual Stripe timestamp, rather than indefinitely.

The annual Pro price is £8.99 (tax inclusive) alongside £1.49 monthly. The
same product prices must be configured in App Store Connect, Stripe, the local
StoreKit test catalog, and the web plan presentation; price IDs rather than
hard-coded amounts remain the server checkout source of truth.

Apple entitlement rows retain their unique `original_transaction_id`, while
that field is nullable so Stripe subscription rows can share the same table;
provider and provider subscription ID are the universal entitlement key.

The account entitlement RPC returns only the current account's `has_used_trial`
flag, via a no-argument `SECURITY DEFINER` function keyed to `auth.uid()`. This
allows the web checkout CTA to say “Subscribe now” after a trial without
exposing the otherwise server-only trial-redemption records.

Vite development builds expose a browser-local **Force Pro access** switch in
the game's Debug modal for signed-in test accounts. It is gated by Vite's compile-time
`import.meta.env.DEV`, persists only in that browser, and overlays the effective
client entitlement after the normal entitlement RPC runs. It never changes the
server entitlement, Apple/Stripe state, or production/preview builds.

Apple entitlement-claim failures retain a customer-safe response in the iOS
app. The Edge Function's server log records only the failed processing stage
and safe error message/code—never Apple transaction identifiers, signed data,
or Postgres error details—so Supabase failures remain diagnosable without
exposing purchase data.

iOS verifies its cached Supabase session with the Auth user endpoint during
startup and foreground account refreshes, before it uploads or downloads cloud
progress. A successful deletion initiated on that device, or a
server-confirmed missing or invalid account, clears that device's local session,
returns persistence to the guest namespace, and presents the same
cloud-versus-device-local deletion explanation. Offline or other transient
validation failures keep the cached session intact and retry on a later refresh;
iOS has no push channel that can wake a closed app at the instant a browser
deletes an account.

The web performs the same Auth user validation when a signed-in browser starts,
regains focus or visibility, reconnects, or moves to a different client-side
route. A server-confirmed unavailable account clears only that browser's
session, presents the deletion summary above the current route, and goes to
sign-in after acknowledgement. Transient network failures leave the cached
session intact.

On iOS, successful Apple and Google authentication dismisses the sign-in sheet
as soon as Supabase creates the local session. Guest-progress migration, cloud
sync, and entitlement checks run through the coalesced account refresh in the
background. A repeated auth event for the active account must not restart guest
migration.

On iOS and web, sign-in uses the transparent coral Intervls artwork in both
themes. Flexible spacing sits below the logo, and the gold title and guest
introduction form one block with 12 points on iOS and 12px on web between them.

On the web, initiating Apple OAuth and completing authentication are distinct:
the launch call can settle without the browser navigating away (for example,
when the customer cancels the provider flow). The Apple button's pending state
therefore always clears when that launch call settles; callback navigation and
authentication state remain responsible for a successful sign-in.

Sign in with Apple uses the native UIKit-branded button with an app-owned
authorization controller, rather than SwiftUI's wrapper. This prevents a
cancelled system flow from leaving that wrapper's in-progress indicator on the
sign-in sheet.

Sign-in failures have their own presentation state, separate from signed-in
account, entitlement, and sync errors. The signed-out account sheet shows only
safe, actionable Apple/Google or network retry copy; provider cancellations are
expected and remain silent. Low-level provider and Supabase details are logged,
while post-sign-in entitlement work is presented only from the signed-in
account surface when it is relevant. The browser follows the same separation:
provider and callback failures use local safe retry alerts, background sync
remains queued and silent, and an entitlement warning appears only in Player
Profile.

Google account entry points use Google-provided branded controls: iOS uses
Google's pre-approved sign-in logo asset in an account button whose geometry
matches Sign in with Apple, and the web renders Google's native web button
directly. Both use platform-native Google account flows and exchange Google ID
tokens directly with Supabase for session creation and progress sync. This
avoids exposing a Supabase project hostname during Google sign-in.

The web initialises Google Identity once for each mounted sign-in control and
keeps its current React handlers in refs, rather than reinitialising Google on
every render. Its browser-managed FedCM button flow is explicitly enabled, and
the ready Google iframe remains focusable and available to assistive technology.
The Google button appears on the first page render using a local presentation
with Google's original vector logo at 18px and the same Google Sans Medium font
as the native iframe, both preloaded from the site's own assets. Match Google's
14px label, .25px letter spacing, and theme-specific logo spacing so the icon
and text do not resize when the native control replaces the local presentation.
The logo is copied from Google's public `gsi/client` script; Google Sans Medium
is the original v62 font referenced by Google's `gsi/button` document.
This presentation is disabled while Google's script and native control load;
it never starts authentication itself. It occupies the same 40px slot as the
native control and is replaced once Google gives the iframe positive dimensions
and removes its temporary inline button. The iframe load event is too early:
Google sizes it separately and removes the temporary button on subsequent
animation frames. Observe those DOM changes without modifying Google's control;
retain Google's accessible iframe overlay where present. Fixed height and
clipped overflow keep the layout stable during the handoff. An inline-only
Google control is revealed when rendering completes.
There is no arbitrary reveal delay. If Google Identity cannot load, the branded
control is replaced with visible retry copy and the existing safe sign-in error
alert.
Overlapping render requests for the same control are coalesced while Google
Identity is loading, with the newest handlers retained, so development-mode
effect replays cannot briefly create duplicate native controls.
The web clips overflow on the Google button's container because its iframe can
paint a white gutter outside the visible button in mobile Safari. The container
always uses the same corner radius as the Apple button, including before focus,
so the white iframe background cannot show through at the rounded corners.
Set `color-scheme: light` on the iframe to match Google's embedded document,
including for its filled-black and personalized buttons. Inheriting the app's
dark scheme can make the browser paint an opaque white iframe canvas at the
rounded edges; the matching scheme preserves the transparent canvas. This
does not change the Google button theme selected by the native rendering API.
The iframe remains focusable, and the container shows a focus outline when it
has focus.

When successful sign-in starts from Settings on iOS, Settings dismisses after
the sign-in sheet to return the player to Home. Closing sign-in manually
returns the player to the screen they opened it from. Account deletion is the
final signed-in Settings action.

On the web, Player Profile is also available while signed out. It derives its
rating and 14-day breakdown only from this browser's unscoped local game
records, and omits all account, sync, subscription, sign-out, and deletion
controls. The game menu keeps “Player Profile” and “Sign in” as separate guest
destinations.

---

## Web Pro Paywall Benefits

The web Pro paywall promotes the full puzzle archive first, followed by the
13 × 13 crossword. The site has no ads and hints are available to all players.
The two benefit cards are centred above the plan picker, with centred text, and
stack on narrow screens.

---

## Settings Account Row Dynamic Type

The iOS Settings account row keeps its horizontal layout through XXX Large.
At Accessibility 1 and above, the title and email (or signed-out sync description)
stack above a full-width row with the account icon on the left and chevron on
the right. Account text wraps without a line limit in both layouts.

---

## Game Issue Numbers

Every daily game and crossword has an immutable issue number displayed as
`#<number>` on its Home card. Crossword issue numbers are supplied by their
existing `puzzle_number` fields. Backword issue numbers are assigned once in
chronological release order, persisted as `backword_words.puzzle_number`, and
must be retained when an existing Backword entry is replaced.

Midword issue numbers are assigned at publication and never reused or renumbered.
The `midword_puzzles.date` value is the local-calendar release key. Like other
daily games, only a win completed on that release date earns rating points.
Decifr's Home cards number each calendar day from its first release.
December 7, 2026 is issue #1. The puzzle's release date supplies the number
even from an offline cache, and a missed release leaves a gap in the sequence.

Home issue labels on iOS and web use their card's native foreground at 58%
opacity, independently of the title, score, and status tags. Backword and Quick
Crossword keep the native dark primary (`#EEEEEE`) in both themes. Decifr uses
its purple ink, Pro Crossword uses SolvedGold, and Midword and Anagram resolve
their dedicated Home foreground for the current appearance. Web uses
`--home-card-issue-foreground` and applies the 58% tint once, retaining full
element opacity in compact and detailed cards.

## Midword

Midword shows two words vertically. The player supplies one 3–6-letter word
that forms two familiar closed compounds without spelling changes: BANK + NOTE
and NOTE + BOOK. The input row shows the exact answer length. Players press
Start before seeing the puzzle and have unlimited guesses. The wall clock keeps
running after leaving the game. Release-day solves under 30, 60, 120, and 180
seconds earn 5, 4, 3, and 2 points; 180 seconds or more earns 1. Giving up or
solving in the Archive earns zero. Invalid, incomplete, and duplicate guesses
are rejected. Wrong guesses appear below the board, newest first, using smaller
neutral cells without letter-by-letter guess feedback. Accepted answers stay in the main board
and are excluded from history. Each newly accepted wrong guess animates from
the input cells into the top history row, shrinking as older rows move down.
iOS uses shared cell geometry; the browser measures the input and history cells.
Restored history appears immediately, and Reduce Motion skips the movement.
Validation messages appear between the board and Previous Guesses on both
platforms, so invalid-word and duplicate feedback stays above the history.
Midword dismisses both messages after three seconds; repeated rejections restart
that countdown. Editing, accepting a guess, or leaving cancels pending dismissal.
Attempt counters remain hidden.

The Monday workflow uses `Backend/automate_midword.py` to fill today and the
next 20 days. Fresh candidates come from the crossword bank and the top 100,000
`wordfreq` words. Discovery rejects known competing links and requires familiar
components and compounds, but cannot prove that a split is meaningful: MAN+AGE
in MANAGE is invalid. Two independent model reviews must both accept each new
triple, explain both compounds, and report no competing answer. Missing,
malformed, or mismatched decisions cannot approve a candidate. These reviews
reduce semantic errors; dictionary membership alone never approves a puzzle.

The publisher reviews at most eight batches of 60 candidates per run, using the
existing `OPENAI_API_KEY` secret and `gpt-5.4` by default. It prefers newly
validated triples rated moderate by both reviewers: familiar compounds with a
less immediate link, sometimes using different ordinary senses of the answer.
RAIN BOW TIE anchors easy; HAND BOOK STORE anchors moderate. Rarity and longer
words are not difficulty goals. Either reviewer rating a triple `too_hard`
excludes it. Mixed easy/moderate ratings count as easy. The publisher keeps
searching within its bounded review budget for moderate coverage, then uses
moderate editorial reserve entries before easier validated or reserve entries.
Difficulty ratings and the number of easy fallbacks are saved in the evidence
and summary. The reserve is `Backend/midword_approved.json`. Used prompt pairs are never reused, and new
answers cannot repeat within seven calendar days, including adjacent published
releases. A full buffer needs no AI calls. If the coverage window cannot be
filled, nothing is published. All selected rows enter the existing publishing
RPC in one transaction. Already published dates and issue numbers never change.
The workflow uploads candidate decisions, selected puzzle JSON, and failure
reports as artifacts, and displays a status/error summary on the run page.

`build_midword_bank.py` remains a discovery-only utility. `generate_midword.py`
remains available for manual publication from the approved editorial inventory.

Midword uses its own chartreuse and charcoal semantic colours. Its input,
and completion tiles use the reusable Backword cell's default
rounded corners. Both games share the Submit button styling, with Midword's
own button colours, and show it only when the answer input is full. Midword's
rating progress bar spans the screen with the same spacing above the keyboard
as Backword. Completion reveals the answer with the same timing and Reduce
Motion behaviour as Backword.

On iOS, Midword's Give up control is a green rounded text button above the
progress bar and keyboard, replacing the navigation flag. It is visible only
in an unfinished started game and opens the existing reveal confirmation.
`GameKeyboardActionRow` and `CustomKeyboardView` share `AppLayout.keyboardPadding`
so the button's trailing edge matches the outermost keys at every screen width.

Midword gameplay, stats, and completion cap Dynamic Type at XXX Large
size through `GameDynamicTypeContainer`. The cap applies above child views so
custom fonts and `@ScaledMetric` dimensions use the same bounded environment;
smaller system text sizes remain supported. On iOS, the Midword logo and issue
number scroll with the timer, board, and guess history. The navigation row,
rating bar, and keyboard stay pinned, including at accessibility settings.

Midword input and completion rows never scroll horizontally.
`FittedLetterRow` shrinks square cells and their gaps proportionally to fit the
available width, keeping shorter rows centered at their preferred size. Cell
letter sizes follow the fitted cell size. Completion rows reserve enough width
for their celebration scale so the animation also stays within the screen.
On iOS and web, the top prompt's trailing edge and the bottom prompt's leading
edge mirror each other around the centered answer cells. The wider prompt sets
the shared width, capped at half the board so longer words fit on narrow screens.

Midword gameplay, stats, and completion follow the app's selected appearance,
as its instructions already do. Light Mode uses the same warm background and
dark text as the instructions; Dark Mode retains the charcoal background and
white text. The shared letter-cell cursor uses its configured text colour so
it remains visible in either appearance. Inactive cells and unused attempts
have appearance-specific borders. The green accent and black on-accent text
are shared across appearances; exported share cards still resolve in Dark Mode.

The iOS gameplay wordmark matches the web in Dark Mode: the existing logo's
alpha mask is filled with semantic green above a 49% vertical split and white
below it. Light Mode retains the original green-and-black image. The separate
Home-card wordmark is unchanged.

The Midword Home card shares Anagram's preview layout, with its logo above
the issue number. On iOS it uses a dedicated semantic foreground: white text and a translucent white status
badge in Light Mode, retaining the existing black foreground in Dark Mode.
Gameplay controls continue to use their separate on-accent colour.
Empty progress is New; a started timer or existing legacy guesses are In
Progress; wins are Solved on the release date or Finished later; giving up
finishes for zero points.

Midword progress is saved locally first in the current guest/account namespace,
then uploaded through the account-tagged cloud queue. Cross-device conflicts
retain one whole guess list and the earliest start. The first timed terminal
outcome wins; completed legacy results retain their saved scores. Rating uses a 14-day window and adds five possible points for
each Midword release from `2026-10-01` onward.

The DEBUG reset action deletes only today's local Midword progress in the active
guest/account namespace. Earlier games and cached puzzle content are retained.
It does not delete cloud progress, so a later account sync can restore that game.
Dismissing Debug Settings reloads the Home card and streak from local progress.

The Midword database migration extends the live `game_progress` game-type
constraint without removing Anagram, which was added on the remote database
before Midword. It does not replace `merge_game_progress`, so Anagram's
server-side conflict handling remains intact. Midword table grants are explicit:
players can read released puzzles, while only the service role among Data API
roles can insert the approved batch through its publishing function.

The combined overall rating includes both Anagram and Midword independently.
Each adds five possible points per released day within the rolling window:
Anagram from its first published date, Midword from 2026-10-01. Once both
have fourteen releases, the overall maximum is 280 free or 290 Pro. Both
score columns remain present in the profile breakdown.

## Shared Game Keyboard Dynamic Type

`CustomKeyboardView` caps Dynamic Type at XXX Large using the same
`GameDynamicTypeContainer` as Midword. Backword, Midword, Quick Crossword, and
Pro Crossword therefore share the same maximum keyboard size. The cap sits
above `KeyboardRowsView` so row spacing, key spacing, key heights, and letter
fonts all use the bounded environment, while smaller text settings still scale.

## Your Account and Stats

On iOS, the Home person icon and Settings account row open Your Account
for signed-in players and sign-in for guests. The account screen contains
email, sync, Pro status, and sign-out. The rating bar opens Stats for either
auth state.

On the web, general account links show **Your Account** for signed-in players
and **Sign in** for guests. `/player-profile` requires sign-in and contains
account and subscription controls. The Home rating bar, game menu, and footer
link to `/stats`, which shows account-scoped or guest progress.

## Stats Scoring Guide

The iOS Stats screen always displays the full “How Scoring Works” guide,
including all game tables and the rolling-window explanation. Its title is a
static accessibility heading.

The shared iOS `ScoringRuleView` uses text-only headings aligned with its score
labels. The crossword hint-penalty note uses the same leading alignment. Both
platforms show zero-point values in the primary text colour and other point
values in the accent colour.

Stats on iOS and web shows Backword’s five-guess scoring guide separately.
Anagram & Midword share a timed scoring guide. Each game earns independent
rating points and has its own column in the 14-day breakdown.

The timed scoring guide awards solves under 30, 60, 120, and 180 seconds
5, 4, 3, and 2 points;
solves taking 180 seconds or more earn 1 point. Giving up or missing a puzzle
earns zero.

Both platforms order the breakdown columns as Date, Decifr, Quick, Weekly
(Pro only), Backword, Midword, Anagram, and Total. The scoring guide starts with
Decifr on both platforms.
On iOS, the Date header and dates use the standard stats history row inset.
The horizontal scroll layout keeps that same leading inset when its minimum
content width exceeds the combined width of the columns.

## Website Midword Parity

Midword is playable at `/midword`, with immutable dated links at
`/midword/:date`. Earlier releases require the existing Pro archive gate;
invalid and future dates never fetch puzzle content. The browser reads the
same `midword_puzzles` rows, exact answer lengths, approved alternatives, and
unlimited guesses, letter hints, and timed scoring as iOS.

The browser uses the current native Midword colour assets and wordmarks,
including appearance-specific backgrounds, borders, and Home-card foregrounds.
During active and completed gameplay, the game shell fills the dynamic viewport.
The masthead, progress bar, and keyboard retain their space while the Midword
title, puzzle number, board, timer, and previous guesses scroll in the remaining
area. The introduction keeps its title and puzzle number above the Start panel. A 32px
background gradient above the web controls fades content at the keyboard edge;
it ignores pointer input so the history remains scrollable. iOS uses an opacity
mask on its gameplay scroll view for the same fade. Both leave enough bottom
padding to scroll the final guess fully above the fade. Introduction screens
retain their natural, scrollable layout. The footer follows the site's shared
responsive visibility rules. Active gameplay reserves 40px of bottom scroll padding,
with another 4px above the bar inside the controls. The bar sits directly above the keyboard or Submit
button when shown, moving up and down as the button appears and disappears.
The gameplay wordmark shares Backword's centered large-logo dimensions,
narrow-screen sizing, header offset, and action placement in both appearances.
The puzzle number sits directly below the logo. A 20px gap separates it from
the gameplay timer.
Above the keyboard, Midword uses the shared rounded, keyboard-width rating
bar and masked rating gradient, including the minimum visible fill at zero.
The gameplay rating bar has no Today score label.
During play, a green rounded Give up text button sits at the bottom right of
the main gameplay area, above the rating bar and keyboard. It opens the existing
reveal confirmation. After completion, the compact Share control uses that same
action row. Its trailing edge aligns with the outermost keyboard keys, using
the same maximum width and responsive inline padding as the keyboard and rating
bar. Both stay in document flow on mobile and desktop.
Completion reveals the primary answer and both compounds; animation is removed
when Reduce Motion is requested. Instructions, statistics, navigation, sharing,
and Pro entry points use the established web game controls.
Active answer cells retain their 56px cap and shrink to fit narrow viewports.
The prompt-word board shares the explainer's responsive 520px maximum width.

Guesses are validated offline against a checked-in 3–6-letter wordfreq list,
with reviewed name and explicit profanity exclusions. Approved answers bypass
that list. `web/scripts/generate_midword_guesses.py` rebuilds the attributed
CC BY-SA asset using the Backend virtual environment.

Browser Midword progress uses the native **cloud** schema (`schemaVersion: 1`,
`outcome`, and ISO timestamps), rather than Swift's device-local `won` field.
An omitted `completedAt` normalises to `null`. Local saves precede queued
account uploads; guest ownership protects Midword-only migrations too. Conflicts
retain one whole guess list, the earliest start and the first terminal outcome.
Timed release-day scores use the selected completion duration and merged hint
penalty. Legacy wall-time records recalculate elapsed seconds after reconciling
the start. Older results without a timer retain their saved score. Account/date changes remount gameplay, and pending
loads and syncs cannot update the new account's displayed game.

Home refreshes all five game caches and presents them alongside one shared
Archive card in its responsive grid. Local Player Profile and completion sharing include
Midword immediately, before cloud upload completes. Its share payload contains
only aggregate result metadata and the dated link. Statistics exclude archive
solves and show only release-day wins, matching native streaks, distribution,
and the post-launch 14-day history.

The browser stats and completion statistics mirror native `AppFont` weights:
Outfit Regular for body text, Bold (700) for summary values, and Black (900)
for labels, section headings, rating points, and score chips. Labels use the
Midword accent, while values use Midword text. Cards and distribution tracks
use text at 8% opacity; the rating track uses 12%. History follows the native
Date / Score / Time order, with green today/status text, tinted zero-score
chips, and solve times. Historical results without times show a dash and are
excluded from the time-band distribution. These styles use semantic Midword colours
in both appearances. The stats navigation title retains the native system font.

The completion sheet keeps its Outfit title inside the scrolling content and
has pinned HOME and BACK TO GAME actions in the shared glass footer. It omits
the toolbar and close button; Escape still dismisses the browser dialog. Answer tiles use native
translucent outcome fills and borders with primary-colour lettering, including
red failed answers. Cards are inset, while the 14-day history table spans the
sheet width. Mobile presents a bottom sheet; wider screens center the sheet.

Midword's info sheet follows Anagram's responsive instructions layout: centered
on desktop, a bottom sheet on mobile, with a fixed title, circular accent close
button, and scrolling content. Both games share instruction sections, icon
rows, sentence-case headings, Outfit typography, subtle accent dividers, and
scoring rows. Midword keeps its native connection/example/scoring guidance and
green accent, using the app background and primary text like native instructions.

## Backword Onboarding

Below the gameplay logo, Backword shows “Guess the six-letter word in five tries”
until the player has submitted an accepted guess on seven distinct local
calendar days. Both platforms store those dates on the device and credit saved completions
with guesses using their completion dates. Archive guesses count on the day
they are played. The all-letters-revealed instruction and result messages are
always available when applicable.
New players on both platforms receive three inline cards beneath the revealed
letter row covering locked letters, free reveals, and scoring. The five-guess
instruction appears below the logo and in How to Play.
The instructions render as a staggered card deck. Only the front
card is interactive, while the faded cards behind it indicate more guidance
remains. Each card is dismissed independently and the remaining cards persist
across launches. The clue explanation and stuck hint are retired from the deck.
Saved acknowledgements for current cards and completed onboarding are preserved.
Acknowledging all three current cards counts as completed onboarding.
How to Play uses the same instruction wording as the cards.
The one-time info-button TipKit popover is triggered as soon as that first-launch
deck appears and ignores TipKit's global display-frequency throttle, so its
navigation hint cannot be delayed by another tip.
The web game persists its deck independently and shows a one-time tooltip
on its info button as soon as the deck appears. Its full
instructions sheet remains available only on request for new players, while
rule updates still open it automatically. Web info tooltips can be dismissed
with their close button, a tap outside, or the info-button action. The Backword
tooltip also closes when the game reaches a terminal outcome so it cannot
overlap the result-sharing control.
Once onboarding is complete, unstarted games show no immediate explainer capsule.
After the existing 30-second delay, the lightbulb capsule shows the “If you're
stuck” hint. Onboarding cards suppress that countdown; it starts when the final
card is dismissed. Submitting the first guess hides the hint.
On either platform, dismissing the front card uses an in-place dissolve rather
than directional movement, so the next card can rise cleanly from the deck.
On iOS, the front card's OK button pulses while Reduce Motion is off. The
card, instruction text, and lightbulb stay still between transitions.

Every onboarding card uses the same decorative lightbulb as the timed explainer
capsule: iOS uses the `lightbulb` SF Symbol in `solvedGold`, and web uses the
existing 💡 emoji. Both surfaces share an icon component on each platform,
including its size, and hide it from assistive technology. Cards grow to fit
wrapped instructions, with space below reserved for the remaining stack.

The web game menu backdrop renders in a document-level portal above game content.
It must stay outside the game header and shell so their stacking and overflow
rules cannot place onboarding cards or info tooltips over the menu.

## Spoiler-Safe Result Sharing

Completion sharing is a derived, local presentation only. The result card,
caption, analytics event, and deep link must never contain a Backword answer or
guess, crossword clue or grid cell, or an account identifier. Failed Backword
results use neutral completion wording and expose only aggregate metadata.

Share-card times and their copied captions use `HH:mm:ss` on web and iOS,
including durations below one hour. Durations retain total hours past 24 hours;
Anagram penalties use `+HH:mm:ss`. Backword's completion time remains a local
clock time, displayed with seconds on a 24-hour clock. These share-specific
formats do not change gameplay timers or stored elapsed seconds.

iOS uses one `UIActivityItemSource`: normal destinations receive the rendered
card, while the system Copy action receives one caption with the exact dated web
link. This deliberately avoids a copied image and text becoming two pasted
items. A successful action records only its game and the broad delivery method;
the destination application is intentionally not tracked.

The iOS share wrapper clears its SwiftUI presentation state both when the
activity reports completion and when Backword returns from an external
destination. This prevents an activity sheet left behind by apps such as
Instagram from blocking interaction in the completed-puzzle modal.

Each result card uses the matching share palette for Backword, Quick Crossword,
or Pro Crossword. Backword recreates the Dark Mode home-card surface by
compositing translucent `backwordBackground` over `appCrosswordBackground`,
regardless of device appearance; the web export uses its opaque sRGB equivalent
`#293364`. Its stat headings retain the light-mode secondary-text colour for
contrast. Both platforms share a 1080px-square exported source, even when the
receiving app displays it at 500px or smaller. iOS lays the card out at 540
points and renders it at 2x; web lays it out directly at 1080px. The 48px
exported corner radius therefore appears as 24 points on iOS. The share-only
Backword wordmark is a vector asset, while the final shared payload remains a
consistently supported PNG. This keeps shared imagery recognisably tied to its
game without introducing game content.

## Backword Clue and Letter Progression

On iOS and web, the clue label and clue are centred together above the answer
tiles. At larger iOS accessibility text sizes, they stack vertically with
centred alignment.

The Backword clue is always readable and all answer cells start blank. Each
accepted guess reveals every correctly placed letter. With Hard Mode off,
the third and fourth wrong guesses can also fill in the rightmost blank if fewer
than three letters are showing. See Backword Letter Reveals for replay and
input behaviour. The persisted `easy` and `normal` values map to Hard Mode off
and on, respectively.

Guesses must be recognised English words. The target answer remains valid even
when the system dictionary does not recognise it; rejected guesses leave the
input and all game progress unchanged.

On iOS, Backword checks every non-target guess against both the US (`en_US`) and
British (`en_GB`) system dictionaries, accepting a word recognised by either.
This policy is fixed rather than following the player's device language, and
does not extend to other regional English dictionaries.

## Historical Backword Clue Repairs

Backword records dated before the 21 May 2026 clue-format cutover retain their
legacy `category` and `definition` metadata when a current-style `clue` is
added. The app prefers `clue`, leaving those fields as a rollback snapshot.
Historical remediation is review-first: the generated artifact contains full
source `word_data` hashes, unresolved rows block publishing, and only human
approved, unchanged rows may be patched. Apply and rollback are idempotent, so
they recognise an already-updated payload and never overwrite a divergent row.

## iOS Daily Intervls Onboarding

New and returning players get the same two-step walkthrough. The saved stage
is shared across guest and signed-in play on the installation. A legacy
pending tip starts at gameplay. A saved scoring step resumes, and a saved
completion stays complete.

The walkthrough opens when Home becomes available after the launch splash.
`OK` saves the scoring page as the resume point and replaces the content
and action in a single unanimated update. `Lets play` records
completion and closes the modal. A game-load error waits until the
guide closes, so the walkthrough is available offline.

The guide uses a centred modal with the daily celebration card’s width and
corner radius. On both platforms, the screen behind the guide is blurred and
dimmed with a 40% black backdrop in Light and Dark Mode. The blur clears
when the guide closes. The card uses Liquid Glass on iOS 26 and
regular material on earlier versions. Background controls are unavailable
while it is open.
On short screens and at large text sizes, the guide content scrolls while
its actions remain visible.

The gameplay page shows all five daily games in Daily Intervls order using the
completion card’s game rows. The rows rise and fade in one at a time, then
each Home progress marker fills with its game colour and transitions to the
maximum score. VoiceOver describes the maximum as “up to” five points per game.
The guide's animated markers are twice as wide as the Home summary markers
at the same text size and keep the same height.
Reduce Motion shows the entire lineup at its maximum scores immediately.

The scoring page explains the rolling rating window. The rating reflects the
share of available points earned over the last 14 days, including today. Each
new day replaces the oldest, and missed games contribute zero points.
Above the explanation, a full-window example uses Home's rating bar and tier
thresholds. The tier label travels continuously within the bar's width and
crossfades at each threshold using the same progress value as the fill.
The points, bar and tier advance together from zero to the available
total for the five daily games, plus weekly points for Pro players. The example is
independent of saved progress and content downloads. Reduce Motion shows its
final score and tier immediately.

The permanent Daily Intervls guide in Player Profile opens on its gameplay page.
Manual guide use leaves automatic presentation state untouched.

## Web Daily Intervls Onboarding

New and returning players get the same walkthrough when Home becomes
available, including while content loads or the browser is offline. Store the
current page and completion in local storage across guests and accounts. A
legacy pending tip starts at gameplay. A saved scoring step resumes, and a
saved completion stays complete.

Both pages use a 6px corner radius on the shared web guide card and its buttons.

The Daily Intervls guide button sits directly below Today's Intervls in Player
Profile. It shares the Sign Out button style and opens the guide from its first
page. The automatic walkthrough requires each page's acknowledgement. The
manual guide dismisses on Escape or a backdrop click and leaves onboarding
progress intact.
Each gameplay row reveals `5 / 5` using the celebration's game-coloured
numerator and muted denominator. Screen readers announce “up to 5 points”.
The rating example uses the Home track and shared tier thresholds. It shows a
full window of 350 daily points, plus 10 weekly points for Pro. Reduced Motion
shows the finished examples immediately. The guide closes in place on Home
and in Player Profile.

## iOS Home Daily Challenge

Home's rating label row also shows `TODAY n/25 PTS` and five markers in fixed order.
Decifr, Backword, Quick Crossword, Anagram, and Midword appear in that order throughout the lineup. The rating tier is left-aligned on
Home; other rating bars retain their marker-following tier label. The daily
summary is display-only and shares the existing rating-details tap action.
On iOS and web, Quick Crossword's Daily Intervls markers use the Light Mode
Home card's charcoal-to-coral gradient for both partial and finished fills. The guide,
profile, and completion rows use the same gradient inside the Quick Crossword
lettering, lightened in Dark Mode and darkened in Light Mode for contrast.
Scores and outlines use brick red in Light Mode and coral in Dark Mode.
Normal text sizes use the existing row; narrow widths and accessibility text
can wrap rather than clip. Finished daily cards gain an inset outline without
changing their measured size, existing status, or spacing.

Daily challenge state is derived from saved progress in the active guest or
account namespace, independently of fetching today's content. Only the device's
current local release date contributes. A terminal loss or give-up counts as a
finish, alongside a solve; older archive releases and weekly Pro Crossword never
count. Completion requires all five games regardless of points earned.
The points label sums the five games, each worth up to five points, and shows a
25-point maximum even when content is unavailable. Backword uses its completed
release-day score. Anagram and Midword use their saved release-day scores.
Decifr reads the current date’s local or synced result from the account-scoped
history and applies the same scoring as the rolling rating.
Crossword includes points earned while in progress, using its completion
thresholds and three-hint penalties. A give-up retains its pre-reveal score;
revealed answers never increase the total. Saved crossword scores remain usable
when clue-count metadata and downloaded content are unavailable. Crossword
date/type metadata identifies saved progress offline; a matching loaded daily
puzzle can also identify a legacy record missing that metadata. Unknown legacy
dates are not guessed. Markers are wide rounded rectangles with small gaps and
no symbols. Started games use an outlined rectangle; finished games
use a solid fill for either outcome. While unfinished, Backword fills one fifth
per accepted guess and Decifr fills one sixth. Anagram and
Midword fill one step per elapsed 30 seconds through the first three minutes,
then hold below full. Active-play attempts show the saved duration on Home.
Legacy wall-time attempts still schedule refreshes while Home is visible.
Anagram tile placements do not affect the marker. The crossword fills by
completed clues. All partial fills build from the leading edge, retaining a
visible gap until the game is finished. The celebration lifts, stretches, and
briefly glows each marker in sequence. These fills do not change the points
earned by each game.
For an unfinished crossword, the loaded grid's clue count takes precedence over
saved count metadata. If only saved metadata is available, the fraction still
reserves at least one unanswered clue; the small marker keeps a visible unfilled
gap until the puzzle reaches a terminal state.

Returning Home after locally finishing the fifth daily game plays one marker
ripple and success haptic, plus a large centred celebration card titled
`Todays Intervls Complete`. Against a dimmed Home, the card reveals each game's
logo/title, then its earned points out of five, in the fixed daily marker order.
The header shows the title as one centred text view, with no separate icon or
wordmark. It wraps naturally at larger text sizes, and VoiceOver focuses the
title as a heading.
Text game titles stay on one line, including `QUICK CROSSWORD`; they shrink to
fit the available width rather than wrapping at larger Dynamic Type sizes.
Backword and Midword share a 32-point visible logo height that scales with
Dynamic Type. Their asset-specific transparent margins are excluded from the
celebration layout so their visible artwork also aligns at the leading edge;
each wordmark keeps its original aspect ratio and theme treatment.
The normalized logo frame controls layout without clipping the image: Midword's
1x/2x/3x assets have slightly different transparent margins, so artwork may
extend into the row padding to keep its edges intact at every Dynamic Type size.
The daily total out of 20 appears last with a gold highlight. The sequence takes
about 3.3 seconds; the card remains open until an action is chosen.
“Back to home”, VoiceOver's escape action, and web Escape/backdrop dismissal
close the card. “Explore the archive” acknowledges the celebration and uses the
existing Home archive access flow: Pro players open the archive; non-Pro players
see the Pro subscription/sign-up screen (web preserves `/archive` as its return
destination). Both platforms stack the archive action above Back to home, with
stronger emphasis on the archive. Web keyboard focus cycles through both actions.
There is no automatic toast timeout. Background Home controls
are unavailable while the card is open. Short screens and accessibility text
use a scrolling card, with game scores stacked under logos at accessibility
sizes. Feedback waits until Home is active, the launch
splash has finished, and no modal or error is obstructing it. Ad SDK startup is
not a prerequisite: Pro and ad-disabled sessions may never start it.
Attempts are recorded before pushing gameplay. Completion is evaluated from
Home's actual content after its return transition has settled, rather than when
the navigation path first becomes empty. This keeps the ripple and card from
being consumed during the pop transition. Home disappearing cancels that wait.
On a scrolling Home, starting the celebration also brings the rating row back
into view so the ripple does not play above the visible game cards.
Acknowledgement is stored locally per guest/account and release date; it is not
an aggregate cloud progress record. Restored and newly synced completion remains
silent. A sync that leaves the daily snapshot unchanged preserves an already
observed local finish. A sync of unfinished gameplay preserves the active attempt
so a later local finish can still celebrate. Imported terminal results remain
silent. Account/date changes, progress resets, and changed cloud progress cancel
pending feedback. Local midnight and timezone changes select
the new release date. Reduce Motion skips the ripple, card transition, and
staged reveals so all five results and the total appear immediately. VoiceOver
focuses the title, exposes the named scores, and announces the final total.
In DEBUG builds, `Replay Daily Completion` in Debug Settings replays the real
feedback after the sheet closes when all five games are finished. It does not
change progress, scores, or daily acknowledgement.
`Preview Daily Completion` is available even on an unplayed day. It presents
the same card and animation with in-memory sample scores of 5, 4, 3, 0, and 2 for a total of 14/25
after Debug Settings closes. The real Home progress, ratings, and celebration
acknowledgements remain unchanged, and the preview can be repeated. The card's
display snapshot is separate from today's saved snapshot. Account/date changes
cancel queued or visible previews; ordinary Home refreshes do not interrupt them.
`HomeDailyChallengeCelebration.swift` also provides SwiftUI canvas previews for
the animated dark appearance, the full result in Light Mode, and accessibility
text. They reuse the same in-memory sample data without requiring app services
or completed games. Use the animated preview in Live mode to see the sequence.
Resetting today’s Backword, Quick Crossword, Anagram, or Midword through Debug Settings also clears
today's celebration acknowledgement for the active guest/account, once the
saved daily progress is incomplete. Completing the final game again then tests
the normal return-to-Home feedback. Weekly and older release resets do not
clear it, and an ordinary progress refresh or cloud sync never re-arms it.

## Home Card Appearance

iOS Home presents Decifr, Backword, Quick Crossword, Midword, Anagram, and Pro Crossword
in that order, with the same grid spacing between every game card and no extra
Midword padding. Regular-width iPad windows below 900 points use two equal
columns, while compact layouts use one column. At 900 points and wider,
regular-width windows use three equal columns in screenshot order: Decifr,
Backword, Midword, then Anagram, Quick Crossword, Pro Crossword. These wide
cards place their heading and issue above a larger sample board, with status
and results below it. Archive spans the full width beneath the six games.
The detailed Word of the Day follows Archive and stays expanded when the
page needs to scroll, including after text-size or window-height changes.
In the single-column layout, the archive upsell sits between
Quick Crossword and Midword when visible. The two game grids retain the same
spacing when the upsell is hidden for Pro users. In the compact dashboard, Word
of the Day precedes the games. The compact archive upsell uses the semantic
surface colour at 50% opacity in Light Mode for a lighter background, retaining
26% in Dark Mode. The shared ad
explainer button keeps its 26% surface in both appearances.
The game cards have no separate daily or weekly section headings
or date labels; their own content identifies each game.
The Pro Crossword card fills its grid column rather than keeping a fixed iPad
width.

The iOS game grid measures all game cards at the available column
width and gives every game card the tallest measured height in one-, two-, and
three-column layouts. The full Archive card shares that height only
in two columns; the wide Archive banner retains its own content height.
Dynamic Type, loading, errors, and completed states can increase that shared
height, including when the current logo, cells, and footer exceed the minimum;
smaller text or wider columns can reduce it again. Cards fill the proposed
height inside this grid, keeping branding at the top and status at the bottom. The compact
archive upsell between Quick Crossword and Midword retains its own height and
does not affect game-card sizing; hiding it removes its slot and extra spacing.

At maximum scroll, the last iOS Home card sits one game-card spacing (20 points)
above the visible tab bar. The bottom safe-area inset already reserves the bar,
so scroll-content bottom padding subtracts the bar's top padding from that gap.

Above 540px and below 1136px, web Home uses three columns. Decifr, Backword, and
Midword form the first row. Anagram, Quick Crossword, and Pro Crossword form
the second row, followed by a compact, full-width Archive. At 1136px and
above, Home uses four columns in a grid capped at 1120px. Anagram joins the
first row. The second row places Word of the Day between Quick Crossword and
Pro Crossword, with a compact full-width Archive below. The card shows the word
and its part of speech on one line with the definition below. Clicking anywhere
on it reveals the pronunciation, example, synonyms, etymology, and part-of-speech
notes in a full-width second row. The crosswords move to the third row with
Archive between them. In this layout, Archive invites players to browse missed
puzzles by month, lists the six games in two columns, and shows "Included with
Pro" to players without Pro access. Clicking the word card again restores the
starting layout. Both directions animate the cards' positions and sizes through
a view transition when available.
Reduced Motion switches layouts immediately. Loading and unavailable states
reserve the collapsed Word of the Day position.
An unavailable Decifr puzzle retains a non-interactive slot at these widths.
Anagram retains its slot while the issue number is unavailable.
At 1136px and wider, the rows containing games match heights with a 304px
minimum. Above 540px and below 1136px, the detailed game cards have a 304px
minimum and the three-column grid is capped at 804px.
The game cards use decorative board previews made from fixed sample cells
independent of the day's puzzle and saved progress. Backword shows the PACKAGE clue, the
five-guess counter, and BUNDLE in six cells. B and N are locked by the sample
guess BANTER, and the remaining letters show the pending input. Backword shares
the Midword and Anagram preview cell radius and uses squarer guess capsules.
Anagram shows GRAMANA, a rearrangement of ANAGRAM, in a single seven-tile row.
Quick and Pro Crossword number the starts of Across and Down entries in their
sample grids, scanning left to right and top to bottom like the playable grids.
Their preview panels, cells, and clue numbers use a shared greyscale palette
on iOS and web in both appearances. The surrounding cards use their game colours.
Web crossword previews match the native grey tint at 85% opacity for open-cell
borders and 35% for black-cell borders, with 2px cell corners. Open cells use
the tint at 25% over the dark panel, highlighted cells use the full tint, and
black cells stay black. The panel uses the tint at 10% over black in both themes.
On iOS, each preview clue number sits inside the cell's top-leading corner.
Its font size and inset scale with the cell so two-digit numbers fit on compact cards.
Midword uses the gameplay board layout with FLASH above the solved LIGHT row
and HOUSE below, illustrating FLASHLIGHT and LIGHTHOUSE. The clue words extend
past the tile row on wide cards and move inward to its edges as the card narrows.
Decifr uses the gameplay feedback for DIRECT, DEICER, and DECIFR against the
sample answer DECIFR. Three empty rows fade toward the top of the board. The detailed cards use
each game's background and the Pro Crossword border.
Web Home card text titles, including Archive, use 16 CSS pixels at all widths,
except Decifr and Anagram share a slightly larger 22px title. Decifr retains
iOS's 3px tracking and purple ink (`#231735`) in both themes.
Archive uses the same icon at all widths.
The preview panel uses a dark surface in both themes. Game preview labels and
letters use Outfit Black, matching iOS's `AppFont.clueLabel`.
Preview labels use 12px text with normal letter spacing; Backword's `Clue:`
prefix shares its clue's colour and uses only the normal word space. Preview
ink stays off-white in both themes, with Decifr feedback retaining its own ink.
On wider screens, game
branding and the issue number sit above the preview. All six web preview panels
fill their card's content width and use the same fixed height: 156px above
540px and 120px in the compact layout. Heading, status, score, and streak content
cannot stretch or shrink the panels. Detailed cards share separate title and
issue rows. All six title rows share the tallest measured natural title height,
including cards in separate rows. Measurement accounts for trimmed logo margins
and updates as cards load, fonts change, and the viewport resizes. The shared
height can shrink again; it does not stretch with the card. This keeps every
preview at the same offset within its card. The issue row is 26px.
The Pro card subtracts its two-point border from the shared card padding so
its preview has the same width and inset as the five borderless cards.
Compact previews align to the top of their grid area so taller footer content
cannot shift their position. The footer has a 36px minimum and absorbs
any spare card height below the preview. Positive streaks sit in the top trailing corner above 800px.
Between 540px and 800px, the title keeps the full top row and the streak moves
to the trailing edge of the issue row. This row grows to 34px, adding 8px of
breathing room below the title. The issue label and lowered streak align
at their bottom edges, sharing the same 4px gap above the preview panel.
Status stays at
the leading footer edge. Earned points sit at the trailing edge. Quick and Pro
Crossword show the grid size at the trailing edge until a solve or give-up,
then use that slot for the final points, including zero.
Quick and Pro Crossword titles wrap only
between words at every width.
The game, Archive, and Word of the Day cards use a 6px outer corner radius at
all widths, including loading placeholders and the unavailable Word of the Day.
At widths of 540px and below, Word of the Day comes first, followed by Decifr
(when available), Backword, Quick Crossword, Archive, Midword, Anagram, and
Pro Crossword in one column. The title or logo sits at the top of the
leading side, with the issue number underneath when available. The visible logo and title edges align with the issue number.
Status and streak form a leading-aligned vertical footer group with a fixed
4px gap, and crossword grid size or
final points share that row beside the trailing preview.
Archive matches the compact Word of the Day card’s 95px height. Loading
placeholders follow the same order.
The single Archive card opens all game archives, using the existing Pro upgrade route when needed;
individual game archive buttons are removed. Its centred title and icon have
"Unlock the full archive for all six games" beneath them, also exposed as the
link's accessible description. The Archive card has a thin outline drawn inside
its bounds, using white on mobile and the theme border colour on wider screens.

On iOS, all six game cards use the same decorative sample boards as the web.
The board is on the trailing side in single- and two-column game grids;
wide three-column cards put it below the heading. The title
or visible logo and issue number align above the footer. In the horizontal
layout, a positive streak sits directly above the status at the leading edge.
The two tags form one group with a fixed four-point gap on every game card,
including completed cards. Score height cannot increase the gap between tags.
Detailed iPad cards put a positive streak in the heading's trailing top corner
when the title's natural width fits beside it. Otherwise the title keeps the
full first row, and the streak moves beside the issue number. The lowered row
keeps at least 12 points below the title; the issue label and streak share a
bottom edge and the same four-point gap above the preview. The grid measures
the natural height of all six headings and shares the tallest height across
both rows, aligning every preview at the same offset within its card. This
height can shrink again after a width or text-size change; the measuring copy
always ignores the shared height. Titles stay at the top and issue labels at
the bottom of this shared header. Every detailed preview fills the available
content width with an uncompressed 180-point height. Backword completion
details sit below the preview with the status and results, so completing a
game cannot shift its preview. Spare card height stays below the preview. Horizontal and accessibility
stacked cards retain their existing badge grouping.
Status and earned points share the bottom row when they fit; otherwise points
move onto a trailing-aligned row below the status. Streaks use the status tag's
11-point type, caption2 icon, padding, and corner radius so their capsule heights
match as Dynamic Type grows. All iOS and web Home streak and status tags, including
Unlock, use white text and icons
in Light Mode and subtle off-white (`#EFEFEF`) in Dark Mode. Anagram is the
Light Mode exception: its tags use Anagram ink (`#5C2614`) for contrast against
the pale surface. Its Dark Mode tags retain the shared off-white.
iOS uses `homeCardBadgeForeground(for:)`; web uses `--home-card-badge-foreground`
for all six games and every status, in compact and detailed layouts.
Web background tints use a separate `--home-card-badge-tint` in the grid so
changing the text and icon colour preserves each card's existing tint.
Resolve this from the app appearance
before applying any card-specific Dark Mode override. Background tints remain independent of this foreground. Every status tag,
including New, In Progress, Solved, Finished, Failed, Gave up and Unlock, uses
its card’s streak background tint at 12% opacity. Status never changes the
background colour. There are no separate orange-flame, dark-surface, or
in-progress streak styles. All streak and status capsules have no border in
either appearance. Crossword dimensions sit
toward the preview and move onto a second line when the row needs more room.
Completed Backword retains its revealed word or failure markers alongside the
preview. At accessibility text sizes the title and issue number sit at the top,
with the preview directly below. The footer places the streak at the leading
edge, status in the centre, and score or dimensions at the trailing edge. When
these do not fit on one row, status moves above the streak and result row.
The stacked layout reserves only the space its content needs rather than
mirroring the footer height above the heading. All game cards retain their
shared grid height, with any extra space between the preview and footer. Every game
card spaces its title or logo ten points on iOS and four CSS pixels on web
above the issue label. On iOS the heading removes the line-box space below
the last title baseline and above the issue glyphs. Backword and Midword
use the bottom edge of their visible artwork. Tapping a streak badge
shows a popover using the dark surface and its light primary text in either
appearance. Align the popover to the streak badge’s leading edge so its text
extends into the card instead of past the screen edge, including in RTL layouts. Anagram's streak badge and game-opening button are separate controls.
Web streak and status tags share 11px Outfit Black type, a 16px line height,
5px vertical and 10px horizontal padding, 12px corners, and 13px icons.
`HomeGameBadges` groups them in the markup on every card, including
Pro Unlock. Compact cards keep both in the footer; detailed cards use
`display: contents` on their heading and badge wrappers to place the title,
issue, streak, status, and result in shared card grid rows.
The streak uses Lucide's outline Flame SVG with `currentColor`,
matching the count and status foreground. Its ISC license ships at `/licenses/lucide.txt`.
Anagram's web flame inherits its count colour: brown ink in Light Mode
and the shared off-white in Dark Mode.
They have no outline in either theme; game-specific count colours remain legible
on Anagram, Midword, and Pro cards. Backword and Midword use the same account-scoped release-day
statistics as their Stats screens. Weekly crossword counts consecutive release
weeks. Normal Home cards keep Anagram and Midword's compact height of 144
points on iPhone and 194 on iPad. Cards can grow for completion details and
larger text. On web, Backword's completed answer falls back to text when the
letter cells cannot fit. iOS omits the solved answer from every Home card layout.

Web cards and their loading placeholders use a 144px minimum height to match
compact iOS cards; longer content can grow them. On iOS, Midword's Home logo
keeps its compact 40-point base height while Backword uses 56 points. Both scale
with Dynamic Type through `@ScaledMetric`, preserving Midword's smaller size.
The card grows to keep the logo clear of its badges
and footer. Web Backword uses a 48px logo height and Midword uses 40px. Backword uses smaller vertical
content gaps to fit the larger logo within the existing card height. The web Midword Home card uses the
unchanged iOS `MidwordLogoLight` image (white MID and black WORD) in both themes,
without a colour filter. On iOS, `HomeGamePreviewCard` sizes the preview and
places metadata and badges consistently across the six cards.

Pro Crossword retains its gold gradient and border, Pro navigation, and non-Pro
paywall behaviour. The locked Home card shows an “Unlock” badge on iOS and web.
The iOS and web Quick Crossword Home cards use a coral glow toward the upper right
over a charcoal-to-brick gradient in Light Mode. Dark Mode uses a softer diagonal
from muted burgundy in the lower left to brick red in the upper right. Both themes
use light metadata. The web card uses dark translucent status and streak badges
for contrast against the red surface.
The iOS Pro Crossword Home card resolves its surface and content in Dark Mode
in both app themes, preserving its existing dark palette. Its border uses
`AppGradient.pro`, and the web Home card uses the same three darker sRGB gold
stops for its border in both themes.

The web Pro Crossword Home card uses a 135-degree charcoal (`#1C1C1E`) to
black fill with a subtle 3–4% amber glow, increasing to 5% on hover or focus.
A 2px transparent border reveals the native `AppGradient.pro` gold gradient from the
top-left to the bottom-right. Background layers are clipped to the padding and
border boxes so rounded corners and shared card dimensions remain intact.
This metallic treatment applies in both themes, with light text colours scoped
to the card. Keyboard focus adds an outer gold outline.
The web title uses the same three sRGB gold stops as iOS `AppGradient.pro`,
clipped to the text. Its dimensions use the native dark secondary gray, the
Unlock badge uses the shared Home badge foreground, and issue numbers use `SolvedGold` at the same
58% opacity as iOS. These text colours stay consistent across web themes.
On iOS, the Unlock label and padlock share a white foreground on this dark card.
The label uses the Ad-free experience card's Go Pro
typography (10-point Outfit Black with 0.8-point tracking), and the text and
lock sit in a lightly tinted capsule with the same padding and corner radius
as the other home card status badges.

Below the wide-layout breakpoint, iOS Home shows the complete Word of the Day
entry below the games only when a regular-width dashboard fits in the available
height above the tab bar. Wide layouts always keep the detailed entry below
the full-width Archive banner, scrolling when necessary. Every
two-column layout fills the sixth grid position, beside Pro Crossword, with an Archive
card matching the web card's title, description, surface, and white outline.
It remains present when Word of the Day becomes compact, becomes a full-width
banner in three columns, and disappears when the game cards stack into one column.
It replaces the compact archive
upsell in two-column layouts and remains visible for Pro users;
both Archive entry points share the existing entitlement-gated destination.
The full iOS Archive card keeps its title on one line, scaling the text down
beside the icon when larger Dynamic Type or a narrow column needs more room.
Its description continues to wrap freely.
Below the wide-layout breakpoint, an eager grid and `ViewThatFits` measure the full content, including larger
text, completed cards, spacing, and padding. If it no longer fits after a window
resize or content change, Home restores the compact Word of the Day button above
the games and its scrolling layout. Width still determines whether those games
use one or two columns. The full Home panel and sheet share the same
part-of-speech explanation.

The Backword card keeps its dark content palette for readable logo and status
content in either appearance. Its background follows the system colour scheme:
Light Mode uses a flat, opaque pastel lavender, while Dark Mode keeps the
existing darker purple. The card has no outline in either appearance.

All iOS Home status backgrounds use the same 12% tint as their card's streak,
regardless of state. Their text and icons are white in Light Mode and off-white
(`#EFEFEF`) in Dark Mode, except Anagram uses brown ink in Light Mode. Status and streak tags are borderless. Archive rows retain their
status colours. On web, status and streak pills remain borderless and status
icons retain their outlines.

## App Appearance

The app's first-launch theme preference is System. Light and Dark remain
explicit user choices; System applies no preferred colour scheme so iOS follows
the device setting.

The shared light-mode accent is blue `#3D81BB`, including the selected crossword
cell and clue accents. Keep the iOS Accent asset and web accent/RGB tokens in sync.

iOS light colours follow the web semantic tokens in `web/src/styles.css`.
Secondary app text uses `#666666`. Anagram uses burnt orange `#B3330A`,
give-up red `#9E1E10`, cream surfaces `#FFEDDB`, brown ink `#5C2614`, and
white on-orange text. Its issue label uses the dedicated `AnagramSecondary`
colour (`#777777` in both themes), matching the web's Anagram secondary token.
Keep these colours in sRGB so they match CSS hex colours. These light palette
changes preserve existing dark appearances and the separate Home card colours.

## Website Appearance

The Info page's Home preview uses the current app screenshot at
`web/public/screenshots/home.png` inside the shared `PhoneMockup` bezel, matching
the game previews below it. It is a static image rather than an autoplay video.

The website mirrors the iOS Light, Dark, and System choices with a
browser-local `backword:web:theme:v1` preference. It is never account-synced.
System is the default and listens for live `prefers-color-scheme` changes; the
resolved theme is written to the document before React mounts to avoid a flash
of the wrong palette. The shared game menu places the appearance picker below
Get full access and above the legal links. Its header centres the transparent
coral waveform and lettering from the iOS sign-in artwork in both themes, with
the close button at the right edge. Every web route, including playable game
surfaces, uses the same semantic palette. The light Backword lockup is the
corresponding iOS artwork, while Google Identity uses its outline button in
Light mode.

The dashboard header reserves equal flexible space on both sides of the
Intervls mark, so the mark stays centred independently of adjacent controls.

The shared web menu button is absolutely positioned at the top of the page, so
it scrolls away with the page content. The open navigation drawer remains a
fixed, document-level overlay. On Sign In, mount the menu directly in the
full-width page container so its top-left offsets match the other pages. The
centred logo header sits in normal page flow above the account content.

The shared website footer is hidden on every route at viewport widths of 680px
and below, using the site's mobile breakpoint. Anagram retains its existing
700px footer cutoff. Wider layouts include the footer in the page.
Sign In uses the same shared footer below its account controls, spanning the
page width and pushed to the bottom on taller screens.

The shared website footer groups its links into Intervls, Free games, Pro Account,
Support, Legal, and Socials, in that order, each with a heading and vertical list.
Intervls lists Home, Player Profile, and “Sign in” in that order. Free games lists
Decifr, Backword, Crossword, Midword, and Anagram. Pro Account lists Pro Crossword,
Archive, and Subscribe. The groups form six columns on large screens, three on
small screens, and two on narrower screens. At every breakpoint, link columns
share the available width equally using `minmax(0, 1fr)` tracks and equal 1rem
horizontal gaps. The three-column
compact grid sizes to its content and is centred as a group with equal space
on either side; its width is capped at the container width. The six-column
desktop grid stretches across the available middle track. Longer labels wrap
within their column. The footer uses the coral Intervls wordmark above a
copyright line containing the symbol and year. At the large breakpoint, this
stack sits to the left of the link groups and the App Store badge sits to the
right, both aligned with the top row. Link columns retain equal widths, with
equal 4rem gaps between the outer blocks and the links. Below that breakpoint,
the wordmark, copyright, and badge are centred beneath the links.
Pro Crossword and Archive retain their entitlement-aware destinations,
and Subscribe appears in Pro Account only for players without Pro access.
Social profile URLs live in `siteConfig.socialLinks`; these external links use
platform icons and visible names and open in a new tab.

### Web Game Footer and Spacing

Backword, Midword, Quick Crossword, Pro Crossword, and Anagram give the game
the first viewport on wider layouts. The site footer follows in normal document
flow. Backword and Midword use the extra room above the keyboard for the board
and guess history. Once the history reaches its scroll boundary, users can
continue scrolling to the footer. Anagram adds a minimum 24px gap between the
answer area and the tray controls. Both Crossword variants add 12px of padding
above the keyboard controls on wider layouts.

At widths and heights of at least 700px, the Quick and Pro Crossword grids
use the space left after the header, clue, and keyboard are laid out. The grid
stays square and grows up to 650px. Narrower or shorter viewports use the
compact grid sizes.

### Web Crossword Clue List

Quick and Pro Crossword show the Across and Down sidebar at viewport widths of
1536px and above. Below that width, the Clues button in the header opens the
same list in a modal. The grid, clue bar, and keyboard share the page centre
line at both sizes. The sidebar is centred between the grid’s right edge and
the page edge, with a maximum width of 480px. Its top aligns with the clue
bar and it ends just below the last clue or at the bottom of the keyboard,
whichever comes first. Selecting a clue in either view moves the grid
selection to that answer.

### Web Game Header Actions

Decifr, Backword, Quick Crossword, Pro Crossword, Midword, and Anagram share
the Decifr masthead. The 6rem Intervls home wordmark sits .5rem from the menu
button and aligns with the bottom of its icon. Game actions sit at the trailing
viewport edge with the same inset as the menu button.
The divider spans the full viewport.
The bar accounts for the top safe area. On narrow viewports the wordmark
can shrink and the action group wraps below it when both cannot fit side by
side. Visible game titles and logos use the same responsive gap below the
divider, from 24px on narrow viewports to 40px on wide viewports at the default
text size. Crossword titles are hidden on mobile.

Web game navigation puts each action label below its icon on desktop and
mobile. The flag is labelled Give up. The crossword Hint action reads Clue
while a hint is shown. The header hides Clues whenever the play area displays
the clue list.
Midword and Anagram show the menu and home wordmark on the Start screen.
Stats and Rules appear when play begins and remain available for completed
games. Anagram shows its Rules tip on the first Start.
Midword places Hint in the action row using the crossword bulb and label.
The hint penalty stays below the timer.
The desktop Share button is positioned below the masthead.

---

## Website Sheet Dismissal

Dismissible web sheets close when the player taps or clicks their backdrop, including
game instructions, stats, completion, clues, confirmations, Pro details, and the
navigation drawer. Events from inside a sheet must not dismiss it through the
backdrop. The account-deleted summary uses its existing Continue action when
the backdrop is tapped, so final session cleanup and sign-in navigation still run.

## Website Submit Button Transitions

Backword and Midword share a Submit control that expands and fades over 240ms
when the answer input becomes full, and collapses when it is cleared or edited.
The control stays mounted so either direction can reverse smoothly during rapid
input. Its collapsed height is zero, keeping the rating bar directly above the
keyboard; the bar moves with the button's height. Hidden controls are disabled,
inert, and removed from the accessibility tree immediately, including during
the exit transition. Reduce Motion removes the transition. Crossword and
Anagram retain their automatic answer checking.

## Website Guess Validation Messages

Backword and Midword animate validation labels with the same expanding/fading
timing as Submit. A shared message component retains the last label during its
exit so its text fades with its height instead of disappearing immediately.
Hidden labels are excluded from the accessibility tree; visible labels remain
assertive alerts. The message is grouped with its preceding input or attempts
indicator, so a collapsed label leaves no extra flex gap. Reduce Motion removes
the transition. Backword and Midword use a 420ms horizontal shake and clear the
shake state after 500ms. Backword and Decifr hide invalid-word labels after two
seconds, while Midword hides them after three. In Decifr, resubmitting an
invalid word restarts the timer without changing the draft or using a guess.
Midword's duplicate-guess label uses the same feedback. Editing or an accepted
submission clears Midword feedback immediately, and repeated rejections restart
the dismissal timers; clearing feedback or leaving the game cancels them.
Validation and guess counts stay unchanged. Reduce Motion also skips the shake.

## Web Decifr Playtest

The Vite development route `/playtest/six-letter` starts at LETTER. Next puzzle
cycles through LETTER, PLANET, and VIOLET after a completed round. Round state
lives in memory and a reload starts from the first puzzle. Valid submissions
use the existing attributed six-letter dictionary. A short, unknown, or
previously submitted guess leaves the draft in place and costs no attempt.

Mark exact positions first. Allocate remaining copies of a letter to displaced
guesses from left to right. An extra copy has no remaining match even if
another copy of that letter matched. The keyboard retains the strongest
feedback seen for each letter. A valid guess fills its cells with pastel purple,
Living Coral (`#FF6F61`, sRGB 255/111/97), or neutral feedback. Daily and practice
Decifr use this coral for misplaced letters on iOS and web in both appearances,
including keyboard feedback, How to Play examples, and Home previews.
Six Backword-style capsules show the number of accepted guesses above the grid
using the same purple as correct-position letters. The cells use Anagram's
bold Outfit typeface. The colour key lives in the How to Play sheet, opened
from Rules in the header.
The standard Backword keyboard stays at the bottom of the playtest viewport.
The board scrolls above it and brings the newest row into view after each
accepted guess. Cells have no borders. The active cell uses a tinted fill, and
submitted cells and keys share the feedback fills and screen-reader labels.

## iOS Decifr Playtest

In DEBUG builds, triple-tap the Home logo and open **Playtests → Decifr** in
Debug Settings. The playtest cycles through the same three puzzles as the web
version, with in-memory progress and the existing iOS English word validator.
The six capsules, three feedback colours, and staggered row reveal follow the
web playtest. The standard iOS keyboard stays docked below the scrolling board.
The info button opens the How to Play sheet with the colour key. Practice
rounds on both platforms remain in memory.

Daily and practice Decifr on iOS flip each newly won tile side to side with a
purple glow, staggered from left to right to match the web animation. Reduce
Motion shows the finished row immediately. Saved wins render the finished row
when reopened.

## Daily Decifr

The Decifr Home card and web route `/decifr` open the same daily puzzle for
guests and signed-in players. The web game menu lists Decifr as its first game.
Supabase makes released puzzles publicly readable
from the earliest global release timezone (Pacific/Kiritimati). Clients ask for
their exact local date and switch at local midnight, including during play.
Decifr leads the Home game grid on both platforms. The playable web card appears
when today's puzzle is available. On wider web layouts its slot stays visible
through loading and unavailability. iOS shows the load status until the puzzle is
ready. The iOS dashboard owns the refresh task. The public puzzle cache can be reused
across sign-in changes and during offline play.

The former `/deduce` web URL redirects to `/decifr`. The clients and scheduler
continue to use the original Supabase table, RPCs, and `game_type = 'deduce'`
so installed app versions share the same puzzles and progress. The web and iOS
save keys and the iOS rating cache field also keep their original names.

The shared Pro archive lists Decifr by local release date, including today's
published puzzle. Each month loads on demand and is cached for offline play.
An archive entry opens a fixed date, reuses the same account-scoped guesses
and sync as daily play, and retains Decifr's existing scoring and history rules.
On the web, `/decifr/:date` requires Pro for past releases and is free for the
current local release. `/decifr` continues to follow local midnight.

Web Archive cards fetch the signed-in player's saved Decifr outcomes for the
selected release month, including older unfinished games outside the rating
window. The cards cache these outcomes for offline viewing and reconcile them
with local saves using Decifr's existing precedence rules. The web Home card
uses the same account's rating history alongside its date-scoped save to display
status and points.

The daily and practice web screens use the shared game masthead and site
footer. Rules sits on the right when a puzzle is playable. The Decifr title and
subtitle are centred above the board. The play area caps the six-column grid at
22rem and scales it down on narrow screens. Compact keyboard labels sit inside
the standard touch targets.
Appearance is controlled from the shared menu. The game uses the first
viewport and the footer follows in document flow at the site's usual desktop
widths.

A new Decifr win flips each tile side to side, staggered from left to right on
the board, before opening the completion sheet. The daily and Archive sheets
show the release's puzzle number and summarize a win by guess count. The six
answer cells replay the board's left-to-right flip and purple glow on a win.
Losses show the red answer cells immediately. The layout stays in place during
the flip, and Reduce Motion shows the final cells immediately. Share result uses
the dated Decifr link and includes aggregate result metadata. Daily Intervls
navigation and the local-midnight countdown follow it. Submitted guesses appear on the board and
in the web practice result, which offers Next puzzle. Saved results reopen on
entry. Losses and Reduce Motion skip the wait for the board animation. Players
can reopen a dismissed result from Stats. If Rules or the menu is open, the
sheet waits for dismissal.

Daily play on both platforms accepts the existing Intervls six-letter English
dictionary. Regenerate the attributed iOS resource from the web list with
`python3 Backend/prepare_decifr_schedule.py dictionary`. Practice validation on iOS
continues to use the system dictionary.

Only submitted guesses are stored. Guests save on their device or browser.
Signed-in saves are scoped by account and date and saved locally before sync.
Pending saves retry after connectivity returns or the game is reopened,
including after their release date. A cloud conflict
keeps one complete sequence of guesses. A solve takes priority, then any
terminal round, then more accepted guesses, then the latest update. The merge
function derives the outcome from the answer. An active board with typed input
defers cloud restores until reopened. Daily Intervls uses the saved release-day
result for progress, points, and completion.

How to Play uses the same section pattern as Midword and Anagram, with Decifr’s
own tile colours. The opening subtitle is text-only on iOS and web.
The fixed CANNED guess against CANDLE uses the game’s feedback
logic to show a right-place letter, a displaced letter, and an extra copy of a
letter. Only the daily rules include the rating points table.

### iOS Decifr haptics

Daily, Archive, and practice Decifr share the existing gameplay haptic patterns.
Accepted letter entry and non-empty deletion play a light impact. Each accepted
non-terminal guess plays the stronger guess-progress impact; a winning guess or
final miss plays only the win or loss pattern. Incomplete, duplicate, and invalid
submissions play incorrect-guess feedback without consuming an attempt. Ignored
letter input, empty deletion, actions after completion, and restored progress
stay silent. Feedback belongs to the ViewModel so reopening results or replaying
the winning animation does not repeat it.

### iOS Decifr navigation

Daily and practice Decifr use the in-game navigation row with a back chevron,
the brain icon for daily Stats, and the info icon for How to Play. The loading
and unavailable states show Back alone. Swipe-back works throughout. After
completion, the Stats button reopens the result.

On iOS, daily and Archive rounds show the earned points in the completion
sheet. After a practice round ends, Next puzzle appears above the keyboard.

Invalid and duplicate words temporarily replace the iOS subtitle and crossfade
back after two seconds. The duplicate message is “You’ve already tried that word”.
Editing the draft restores the subtitle immediately, and retrying the rejected
word restarts the timer. Reduce Motion swaps the text without animation.
The subtitle uses a full-width centred frame and crossfades separate text views,
so changing message lengths never animates the label's horizontal position.
Incomplete guess messages still appear below the draft.

### Decifr board rows

On both platforms, the title and subtitle scroll with the board while the keyboard
stays docked below it, in daily, Archive, and practice rounds. The scroll container
spans the page so its scrollbar sits flush against the page edge; horizontal
spacing belongs to its content and the docked controls. The intro retains
its full height when space is limited. On iOS, horizontal padding is inside the
full-width scroll view so the indicator stays at the page edge. Starting a new
practice round scrolls back to the title. A completed round replaces the subtitle
with the answer and, for a win, the guess count. Starting the next practice
puzzle restores the instructions.

The daily and practice boards on both platforms always render six attempt rows.
Submitted guesses show their feedback, and the current guess has a highlighted
tile for the next letter. Unused rows show empty tiles at 20% opacity, including
after an early win. The next row brightens from left to right after an accepted
guess. Reduce Motion brightens it immediately. On shorter screens, the scrolling
board keeps the current guess or latest submission above the keyboard fade.

### Decifr rating and streaks

A solve in one or two guesses earns five points. Solves in three through six
guesses earn four, three, two, and one point respectively. Losses and missed
puzzles earn zero. The overall rating counts five possible points per published
Decifr puzzle in the local 14-day window. The Stats table shows a dash before
launch or on dates without a release. The database scores the retained round
and backfills existing solves. Offline submissions retain their score on sync.
Both clients project scores from cached puzzles and saved guesses while offline.

The Home streak counts consecutive local calendar dates with a solve. An
unfinished or unplayed current puzzle preserves yesterday's streak until the
day ends. A loss resets it immediately. Signed-in streaks include synced
terminal rounds beyond the rating window. Practice is in-memory and earns no
rating points or streak credit.

The Decifr game and completion sheets share a fixed 70-point rolling bar,
current and best streaks, total solves, win rate, six lifetime guess
distribution buckets, and a newest-first 14-day table. The distribution uses
Decifr's purple for the bars and the highlighted winning count. The table shows
accepted guesses for unfinished rounds and gives them zero points. Synced
history uses the actual guess count, including for one- and two-guess wins with
the same score.

Apply the migration to the configured Supabase project before releasing the
clients. Run the transactional checks in `Backend/test_decifr.sql` against an
isolated database. Generate the initial 28-day schedule with
`python3 Backend/prepare_decifr_schedule.py schedule YYYY-MM-DD`. Review the SQL
before applying it and keep the schedule server-side. Keep each published
answer fixed so clients with cached content play the same round.

### Decifr puzzle generation

`generate-decifr.yml` runs Mondays at 10:45 UTC. It first checks Supabase for
28 consecutive puzzle days from the current date in Pacific/Kiritimati, or from
the first seeded release if it is later. It also checks any earlier dates that
are still active elsewhere. With full coverage it finishes without calling
OpenAI. When coverage is short, it generates exactly 28 new puzzles. It fills
the earliest gaps in that window first, then uses the next unscheduled dates
after it. The script checks every new answer against the full release history,
and existing releases retain their answers.

`Backend/automate_decifr.py` randomly samples unused words from the shared
six-letter guess list with an English wordfreq Zipf score of at least 3.5.
GPT-5.4 screens up to four batches of 60 for familiar, family-friendly words.
Each batch requires one valid decision per candidate. The workflow inserts a
complete replenishment batch in one request after approval and keeps future
answers out of run output and issues.

Run **Generate Decifr Puzzles** manually on `main` to check coverage. The
default dry run reads Supabase and reviews candidates if coverage is short.
Select **Publish 28 new puzzles to Supabase if coverage is low** to write the
batch when needed. If a run fails, check the dates and error in its summary,
then rerun after fixing the cause.
The rerun reads the current schedule before preparing a new batch. An empty
project needs the initial SQL seed before the workflow can replenish it.

## Website Backword Parity

Backword and Midword fade the bottom 32 points of the iOS gameplay scroll view
and 32 pixels above the web score bar. Both leave room to scroll the final
guess fully above the fade. On the web, guess history scrolls inside the
viewport-height game shell above the keyboard. Backword's web logo and puzzle
number sit at the top of this scrolling content with the clue and guesses;
the masthead, score bar, and keyboard remain outside it.

The browser Backword game lives at `/backword` and uses the game header and
shared site footer. Its game dashboard lives at `/`, while
the marketing page lives at `/info`. The game uses the same daily Supabase row,
five-guess scoring, exact-match and bonus-letter rules, Hard Mode, and local
release-date rules as the iOS game.

Browser guest progress is stored in versioned `localStorage`; signed-in web
progress is isolated by Supabase user UUID and synchronised with the canonical
whole-record cloud payload. Settings and cached daily content remain
device-local. Progress is the source of truth for browser statistics, so
cross-device sync never reconciles a separate set of aggregate counters. Only
results completed on their browser-local release date contribute to points and
aggregate statistics.

The browser checks completed guesses against a bundled six-letter English
word list and always accepts the supplied target answer. The list combines
the original `wordfreq` entries with lowercase ASCII words from the US and
British English Speller Database (SCOWL size 70). The spelling dictionary
covers inflections and less frequent words beyond the original frequency
cutoff. The supplemental list excludes abbreviations, words tagged as vulgar
or offensive, and the project's six-letter blocklist entries. Validation
works offline. Rejected guesses preserve the typed letters and use browser
vibration when the device supports it. The game accepts both the in-page
keyboard and physical keyboard input.
Ads and Pro-only letter feedback are not part of the browser Backword parity
surface yet. The web dashboard reads today's Backword and
Quick Crossword progress to present card status; non-Pro weekly and archive
entry points direct players to the web Pro page rather than a modal or the iOS
App Store. The web
dashboard reads the released Word of the Day row for the browser's local
calendar date. During initial loading, all seven game and archive slots remain non-interactive
outlined skeletons until account startup and the WOTD request settle. When the
row is unavailable, its place becomes an informational unavailable card while
the game grid remains available.

Archive is one shared card for all games. The dashboard goes directly from
its global header into the cards
without a daily title or date. The weekly card identifies its game inside the
card instead of using a separate section below the daily content.

The browser Backword letter cells use the iOS `Surface`, `GridLine`,
`TextSecondary`, `Accent`, and `Correct` asset values. Empty cells are a 50%
surface overlay, while selected cells pulse from a 40%-opaque Accent border to
the full Accent border. Exact matches use the same Correct-green fill and
border as solved cells.

On viewports up to 680px, the compact Word of the Day card toggles an
animated detail drawer. From 681px to below 1136px, the full two-column card
follows the game grid. At 1136px and wider, the whole Word of the Day card
toggles the dashboard layout described under Home Card Appearance.

The browser archive lives at `/archive` and is available only to an active Pro
account. Non-Pro navigation links and direct archive URLs redirect to `/pro`
before archive data loads. It lists released Decifr, Backword, Anagram,
Midword, Quick Crossword, and Pro Crossword puzzles by month. It keeps fetched
months in memory while the player switches tabs and uses the same saved
progress as the games for entry statuses. Archive entries use dated routes.
The undated routes follow the current release.

The browser's slide-out navigation drawer is rendered on every web route. It
keeps the game destinations prominent and places Privacy and Terms in a
secondary group, so players can navigate without leaving the immersive game
surface for marketing-page chrome.

At viewport widths of 680px and below, and on short coarse-pointer landscape
viewports, that navigation becomes an opaque, edge-to-edge menu sized to the
dynamic viewport and safe areas. Opening it locks the document at its current
scroll offset while the menu itself can scroll when required, preventing mobile
browser swipes from moving the page behind the menu. Wider viewports retain the
rounded drawer.
The scrollable links extend to the drawer's trailing edge at every viewport
width so the native scrollbar sits flush. The links retain the drawer's content
padding, including the trailing safe-area inset on the full-viewport menu.
Each opening resets the menu's own scroll position to the top, even when the
browser restores a previous position for its scrollable links.
Activating a menu link also dismisses the drawer when it points to the current
route, including on game pages where the page owns the menu's open state.

### Browser navigation

Client-side navigation resets the window to the top when the pathname changes.
Query-only changes keep the current viewport because they update the state of
the current page rather than load a different one.

### Browser player profile

The signed-in browser account surface is `/player-profile`, matching the iOS
Overall Rating sheet. Its 14-day overall rating uses canonical
`game_progress` release scores and Decifr's published release dates. Pro
weekly crossword history adds up to ten possible points to the rating and
appears in the breakdown. The browser persists it in the weekly crossword
storage namespace. Guests are
sent to sign-in with this route as their return destination. The account
entitlement refresh callback is stable for an unchanged session so profile
synchronisation is triggered by account changes, not by the entitlement result
it retrieves. On desktop, the profile summary and 14-day table are equal-height
panels; detailed scoring rules open in a modal so they do not expand the
dashboard. The summary places the rating and scoring guide first, then the
always-visible rolling-window explainer, account details, and signed-in-only
Sign Out and Delete Account actions. When the layout stacks below 1022px, those
actions move beneath the 14-day table instead.

#### Browser profile table width

The desktop layout reserves at least 634px for the 14-day table, enough for
all Pro columns, and 320px for the summary. With the 28px gap and 40px page
gutters, the panels sit side by side from 1022px and stack below that width.
Keep horizontal scrolling inside the table for viewports narrower than the
table itself; the desktop columns must not force scrolling when it can fit.

The dashboard’s compact rating bar derives the same rolling 14-day rating from
the active local progress namespace, then links to Player Profile. The profile
uses that same account-scoped local projection immediately, then refreshes
cloud progress in the background and replaces the display with the canonical
cloud result. This keeps navigation instant without duplicating its
account-sync flow.

### Browser feedback

The browser contact page opens a blank `mailto:` message addressed to
`support@intervls.com`. It does not collect, submit, retain, or process
feedback; the sender's configured email app delivers it instead.

### Browser daily crossword parity

`/crossword` is the browser-local version of the released 9×9 daily puzzle.
It reads the matching `puzzles` row from Supabase, caches valid payloads by
plain local calendar date, and falls back to that cache offline. Per-puzzle
entries, completed clues, timestamps, answer-feedback preference, onboarding,
and release-date score are versioned local records. Signed-in progress is
synced to iOS and other browsers; settings and puzzle caches remain local.

The grid follows the iOS interaction model: tapping a selected cell switches
direction, the clue bar navigates/toggles direction, correctly completed
answers are green and input-locked by default, and turning Answer Feedback off
keeps the harder editable mode. The header Hint action reveals the selected
clue's alternate hint, records it in shared progress, and deducts one point
for every three hints, just as the Pro weekly crossword does. Ads, archive
access, and paywalls are intentionally absent from the browser daily crossword;
account progress sync is not.

Crossword points are captured only while the puzzle is the browser's local
calendar-day release. The score remains in its historical progress record at
midnight; late completion does not overwrite it. The rolling 14-day score,
history, and streaks are all derived from saved per-date progress.

Backword follows the same release-window eligibility for its all-time account
metrics: only a result completed on that Backword's own release date counts as
played, won, a streak entry, a win-rate result, or a guess-distribution entry.
Archive records remain synced so they can be resumed on another device, but are
shown as unplayed in the stats history: they never display guesses, a status,
or points and never alter those performance metrics.

### Browser Pro Weekly Crossword

`/weekly-crossword` is the browser counterpart to iOS's current 13×13 Pro
Crossword. It is available only to a signed-in account with a resolved active
Pro entitlement; guests and non-Pro players are directed to the web Pro page,
which then sends a trial purchaser through account sign-in. The released weekly
row is the latest `weekly_puzzles` entry on or before the browser's local
Sunday, and valid weekly payloads and account-scoped progress are cached in a
separate browser namespace.

Weekly progress syncs as `weekly_crossword` and preserves the native payload's
`isWeekly`, clue-count, hint, and release-score fields. Hints are unlimited
for Pro and deduct one point for every three used. Scores are captured only
while the completed puzzle belongs to the browser's current local Sunday
release window; the weekly stats surface mirrors iOS with two current-window
weeks and five prior games. Answer reveal is available on web through the
navigation flag, with the same earned-score preservation as iOS.

Quick and Pro Crossword expose the same info action and shared How to Play
sheet/modal on both platforms. On a first home daily-game launch, the sheet
does not interrupt play: iOS presents a one-time TipKit popover and the web
shows an equivalent one-time tooltip on the info button. The Pro Crossword
presents instructions on demand.

The web Backword and Daily Crossword stats surfaces use the iOS semantic
palette: solid Accent score chips, Correct green for perfect scores, muted
secondary zero-score chips, solved gold, and the same rating-track tier
gradient. The web gradient is painted across the complete 70-point track and
then clipped (never scaled) to the current fill, so its gold tier appears only
near the end, just as it does in iOS. This keeps stat meaning visually
consistent across platforms. Stats sheets additionally show the iOS-style
animated white rating marker with Accent-blue ring and glow; the compact
in-game progress bars intentionally remain marker-free.

Total solved includes every successful crossword completion, including Archive
play. Current and best streaks, the Daily and Weekly Stats averages, and
per-row times use only successful completions made during that puzzle's own
release window and shown in the current 14-day history. An archive or previous
game completion must never extend a streak or inflate the release-window
average on either platform. When that window has no eligible solves, the UI
shows an en dash rather than falling back to an all-time average.

---

## Website Analytics and Acquisition Attribution

### Google sign-in privacy disclosures

The public privacy policy explicitly covers Google identity/profile data,
Supabase token verification and storage, local sessions, account purposes,
Stripe billing email sharing, and account deletion versus Google access removal.
Keep these disclosures aligned with both native and browser sign-in and backend
billing; Google profile metadata may include a picture even though the UI does
not display it. Google sign-in profile data and tokens are not analytics or ad
payloads. Privacy policy edits update `privacyLastUpdated` in `content/legal.ts`
without changing the dates on unrelated legal pages.
Google brand verification also requires Search Console ownership by a Cloud
project owner/editor and a matching submitted brand/logo; code changes alone
cannot establish those dashboard facts. See
`docs/intervls-rebrand/google-oauth-verification.md` for the remediation steps.

Website analytics are optional globally: Firebase Analytics initialises only
after an explicit browser opt-in, and withdrawing consent removes the saved
first-touch campaign context. The browser tracks only aggregate milestones
(page views, game start/completion, account-flow milestones, App Store clicks,
and grouped content failures); it never sends puzzle content, entered letters,
or account identifiers. The website uses standard UTM parameters for its
first-touch source and chooses a configured Apple campaign token only after
consent. GA4 reports web activity; App Store Connect remains the source of
truth for post-install attribution and retention, so the two report aggregate
funnels rather than a person-level joined journey.

Production web analytics needs `VITE_ANALYTICS_ENABLED=true` in a production
build. Local and preview DebugView verification instead requires the separate,
default-off `VITE_ANALYTICS_DEBUG=true` flag and Firebase's public web
configuration. That flag sets GA4's `debug_mode` during Analytics
initialisation; it must never be configured for the Production deployment.

The web Pro funnel follows the same opt-in rule. It records only bounded entry
points, plans, grouped checkout failure categories, return status, Stripe-backed
entitlement activation, Link-management clicks, and protected-feature redirects.
A `checkout=success` browser return is never a payment conversion; the
conversion event is emitted only after the refreshed entitlement is active with
the Stripe provider. Stripe customer IDs, Checkout Session IDs, raw errors,
payment details, and return URLs never enter Firebase Analytics.

iOS uses the same identifier-free event names for `sign_in_succeeded`,
`game_completed`, and `pro_entitlement_activated`. A sign-in success is emitted
only from an explicit Apple or Google sign-in after Supabase has created a local
session; restored sessions and token refreshes are not conversions. Apple Pro
activation is emitted only from a direct, verified StoreKit purchase that grants
Pro access. Restores, renewals, entitlement refreshes, and account-linked access
never count as a new purchase conversion.

### Optional iOS analytics

iOS matches the web's explicit analytics opt-in. `AnalyticsConsentViewModel`
stores a device-local accepted/declined choice under `analytics.consent.v1`.
Missing or unrecognised choices default off, including upgrades from versions
that collected analytics without a separate choice. A non-blocking banner offers
Decline and Accept analytics after the splash; Settings → Analytics provides
Share usage analytics for later changes. Refusal is remembered without asking
again. Preferences are independent of account, Pro, and advertising consent.

The consent banner caps Dynamic Type at XXX Large so it remains a compact bottom
inset. Both actions stay on one line and may shrink to fit narrow phones. The
explanation still wraps in full; the cap applies only to this banner.
After either choice, the preference is saved immediately. Home reserves the
banner's measured height while a separate, screen-anchored overlay slides the
banner and its controls below the bottom safe area. Home releases the reserved
space when the animation completes. Reduce Motion removes the banner immediately.

`Info.plist` defaults both analytics storage and collection to false. Firebase
is configured in `didFinishLaunching` with collection explicitly disabled before
SDK configuration, overriding collection preferences saved by older releases.
This registers SDK lifecycle hooks before the app becomes active, including on
a fresh install whose user accepts later from Home. SDK preparation is separate
from analytics readiness: unknown/declined consent keeps analytics storage denied,
collection disabled, reporting context unset, and app-owned events blocked.
On acceptance, `AnalyticsStartupService` applies ad restrictions, grants analytics
storage, restores reporting context, and enables collection last without
reinitialising Firebase. App-owned events are dropped until consent and SDK readiness;
there is no pre-consent event queue or replay on acceptance. Automatic events
and Firebase's Apple Ads campaign measurement are also subject to the choice.

Withdrawal blocks app-owned events immediately, disables SDK collection, resets
local analytics data/identifiers, and denies analytics storage while keeping
advertising denied. Reacceptance restores reporting context before collection.
Withdrawal does not promise deletion of previously uploaded data. Game progress,
cloud sync, sign-in, purchases, and Pro access do not depend on analytics.

Debug builds emit local `[Analytics diagnostics]` logs after consent and successful
startup, showing the actual Firebase project/app destination and whether an
Analytics app-instance ID exists. The ID itself is never logged. App-owned
events also log their name when handed to Firebase; this confirms the SDK call,
not server ingestion or DebugView visibility. Diagnostics do not initialise
Firebase or bypass consent, and are excluded from release builds.

### Apple Ads campaign measurement on iOS

Firebase advertising use is disabled on iOS independently of rewarded-ad
consent. `Info.plist` defaults ad storage, ad user data and ad personalization to
denied. `AnalyticsStartupService` also reapplies those restrictions once per
launch after Firebase is available, overriding persisted advertising grants
before app-owned measurement starts. Analytics storage and collection follow
the separate explicit choice described above. ATT/UMP approval for a rewarded
hint must not grant Firebase analytics or advertising permissions.

Consent changes can clear Firebase user properties, so advertising restrictions
must precede the reporting-context setup below. Missing configuration and failed
SDK setup remain retryable; successful startup is idempotent within one launch.
Ordinary gameplay reporting runs only after analytics acceptance. This policy reduces Firebase advertising capabilities;
it is not a claim that every advertising attribution report is unaffected.
See [Google's consent controls](https://developers.google.com/tag-platform/security/guides/app-consent?platform=ios).

The application target links Apple's `AdServices.framework`. Firebase Analytics
owns Apple Ads attribution-token retrieval and the automatic `firebase_campaign`
event. Do not add a second token exchange, `campaign_details`, manual `first_open`,
or a custom install event for the same acquisition: that could duplicate or
overwrite the SDK's attribution. Missing attribution is not proof of an organic
install.

After Firebase configures with analytics consent, `AppleAdsAttributionService` sets the default
`platform=ios` and `environment` event parameters, plus the `app_environment`
user property. This labels automatic SDK events and custom milestones for
reporting. Context is refreshed on each app launch; repeated configuration in
one launch is ignored, and unavailable Firebase can be retried. Production
campaign reports select `app_environment=appstore` and the iOS data stream to
exclude Debug/TestFlight and website activity. Existing environment detection
uses the debug build flag and sandbox receipt for TestFlight.

Existing `game_started`, `game_completed`, and verified
`pro_entitlement_activated` events measure engagement and purchases. Automatic
`first_open`, sessions and engagement measure opens/returns; no new gameplay or
purchase events are emitted solely because attribution is enabled. Apple Ads
downloads and Firebase first opens are distinct metrics, and ad spend remains
in Apple Ads. See [the campaign measurement guide](docs/apple-ads-measurement.md)
for console configuration and release verification.

### Midword gameplay analytics

iOS Midword emits `game_started` only when a new timer starts, and
`game_completed` only when an active game is solved or given up. Restoring
progress and repeated terminal actions do not replay milestones. Both events
use `game=midword`; completion matches the web's `won`/`failed` outcomes
(give-up is `failed`) and includes the saved score and elapsed-time bands.
Release-day eligibility compares the completion's local date with the puzzle
date independently of score, so release-day give-ups still report `yes`.
Events pass through the existing consent gate without queuing or replay.

## Crossword Configuration & Word Repeat Prevention

### Daily crossword (9×9)

- **Grid:** 9×9, 18–22 clues, `is_free: true`
- **Generator:** `Backend/generate_puzzle.py`
- **Answer lengths:** the 12 eligible layouts contain at most four 3-letter
  slots and at least six slots of 5+ letters. Nine layouts include 7- or
  8-letter answers; eight letters is the daily maximum.
- **Layout rotation:** layouts are filtered before the solver runs, so the 13
  retained legacy layouts that fail the length profile are never attempted.
  A generation batch uses every eligible layout once before starting a new
  cycle, which prevents repeats in the normal seven-puzzle workflow run.
- **Clue selection:** uses `text` as the main clue; picks randomly from `clues[]` as the in-game hint (falls back to `hint` if `clues` is empty).
- **Scheduling:** generated weekly in batches of 7 via the `generate-puzzles` GitHub Actions workflow.

#### Daily release date and issue number

`Backend/next_crossword_release.py` chooses the next date as the latest stored
date plus one day, and the next issue number as the highest stored
`puzzle_number` plus one. These are separate descending, single-row queries:
rescheduling a puzzle can put the highest number on an earlier date. Never
derive both values from the latest dated row or renumber released puzzles.
An empty table starts tomorrow at issue 1. Read failures stop publishing rather
than falling back to an assumed date or number.

### Weekly crossword (13×13)

- **Grid:** 13×13, ~35 clues, `is_free: false` (pro-only)
- **Generator:** `Backend/generate_weekly_puzzle.py`
- **Clue selection:** picks randomly from `clues[]` as the main clue (falls back to `text`); uses `hard_text` as the in-game hint (falls back to `hint`).
- **Scheduling:** the `generate-weekly-puzzles` GitHub Actions workflow runs every Monday at 06:00 UTC and maintains three future Sunday release rows. It validates number/date continuity before checking that buffer, always repairs the earliest recoverable missing weekly slot first, and never skips a failed number or date. A failed slot is retried with fresh seeds until the workflow generation deadline; later slots wait so releases remain contiguous.

### Word repeat prevention

Both generators share the same exclusion mechanism to avoid repeating answers across puzzles.

Within an individual puzzle, the shared `crossword_answer_similarity` rule also
rejects answers that would be confusingly related. It rejects exact duplicates,
one answer contained in another, and pairs of five or more letters sharing a
prefix of at least five letters that covers 70% of the shorter answer *and*
are within two spelling edits (for example, `INVERSE` and `INVERTER`). Three-
and four-letter answers are exempt from the near-match rule so the small
short-word bank remains viable.

**At generation time (via `--exclude-words`):**
- The GitHub Actions workflow fetches an exclusion list from Supabase before calling the generator:
  - **Weekly generator:** last 13 weekly puzzles only (from `weekly_puzzles` table). Daily puzzle words are intentionally *not* excluded — cross-excluding them depletes the small short-word bank (only ~289 3-letter words) and causes the 13×13 solver to fail to find valid fills.
  - **Daily generator:** last 90 daily puzzles + last 13 weekly puzzles (from both tables).
- Answers are extracted from each puzzle's `clues` array, uppercased, deduplicated, and written to a temporary JSON file (`/tmp/used_words.json`).
- The file is passed via `--exclude-words`, which strips matching words from the word bank before the constraint solver runs.

**Within a batch run:**
- Each puzzle in a batch records its answers into a `batch_used` set.
- Every subsequent puzzle in the same batch adds `batch_used` to the exclusion set, so no word appears twice within a single generation run regardless of the Supabase history.

### Supabase release coverage safeguards

Every game publishing workflow runs `Backend/check_schedule_coverage.py` after
its generation step, including after failed/partial uploads and buffer-full
skips. The check reads only dates back from Supabase, paging until an empty
page rather than trusting upload counts or a single API page. It checks every
daily release through the furthest scheduled date, or every Sunday for Weekly
Crossword. Missing dates and unreadable/empty schedules fail the workflow and
appear in its step summary. A manual Decifr dry run also audits the live schedule.

Coverage includes dates still active in UTC−12 and the date already active in
UTC+14 (the current Sunday for Weekly). The check starts no earlier than the
first stored release so games awaiting their initial launch are supported.
An exhausted schedule fails even when no future rows remain. This verifies
continuity, independently of each game's existing replenishment buffer policy;
it does not certify content quality, issue numbering or a minimum future buffer.

`audit-schedules.yml` independently checks all seven tables daily at 11:15 UTC
and can be dispatched manually. It reports every affected game even if another
table cannot be read, and creates or updates one failure issue with missing
dates and a run link. This catches gaps when publishing is disabled, skipped,
or never starts. It does not mutate Supabase or generate replacement content.
Repair reported dates explicitly without replacing existing released answers,
then rerun the audit. Existing issues remain open for review after recovery.

Publishing runs are serialized per game. Daily Crossword stops with a nonzero
exit on generation, validation or upload failure instead of skipping that date;
Backword stops inserting on its first failed slot and its existing count check
fails the run. Successful earlier inserts remain in place. Rerun generation
after addressing the failure; do not assume a green upload count proves that
the rest of the schedule is contiguous.

### Supabase edit sync and generation artifacts

Generated daily and weekly crossword payloads are uploaded as GitHub Actions artifacts as well as inserted into Supabase. These JSON artifacts preserve the original generated `text`/`hint` values before any manual Supabase edits, making later word-bank sync review easier.

Use `Backend/sync_supabase_crossword_edits.py export` to compare reviewed Supabase rows with `Backend/word_bank.json`. Historical rows generated before clue-source metadata may require manual `clues[N]` selection; future rows include `textSourceField`/`textSourceIndex` and `hintSourceField`/`hintSourceIndex` inside each clue JSON object so the sync script can target the original word-bank field deterministically.

For rows that have matching generated JSON artifacts, prefer `export-from-artifacts`. This compares each artifact's original generated clue values against the current Supabase row, so only actual Supabase edits become proposed word-bank replacements:

```bash
Backend/.venv/bin/python3 Backend/sync_supabase_crossword_edits.py export-from-artifacts \
  --artifact-dir Backend/generated_puzzle_artifacts \
  --start-date 2026-07-01 \
  --end-date 2026-07-07 \
  --tables daily,weekly
```

The artifact-backed export still writes the normal `Backend/supabase_crossword_edit_replacements.json`, so the existing `validate` and `apply` commands remain the final safety gate. If an artifact does not contain clue-source metadata for a `clues[]` update, the script fails closed by exporting a manual-review item instead of guessing.

### Released weekly duplicate-clue repair

Use `Backend/repair_weekly_duplicate_clues.py` when historical weekly puzzle rows have identical `text` and `hint` values. The export is limited to rows whose release `date` is on or before the local execution date; scheduled future puzzles are intentionally excluded. For each duplicate, the first non-identical value in the answer's current `word_bank.clues[]` becomes the proposed `text`, while `hint` remains unchanged.

```bash
Backend/.venv/bin/python3 Backend/repair_weekly_duplicate_clues.py export
Backend/.venv/bin/python3 Backend/repair_weekly_duplicate_clues.py validate
Backend/.venv/bin/python3 Backend/repair_weekly_duplicate_clues.py apply
```

The workflow is review-first: `export` and `validate` never mutate Supabase, and `apply` re-fetches every ready row and fails closed if either the Supabase clue or selected word-bank source changed. Missing word-bank answers remain unresolved in the report and are never updated automatically. Successful repairs also set `textSourceField: "clues"` and the matching `textSourceIndex` for future traceability.

## Crossword Selected Cell Number

On iOS, only the selected crossword cell's clue number uses `appOnAccent`
(white in light and dark mode). Other numbers retain `appTextSecondary`,
including numbers in the active word. This applies to Quick and Pro crosswords.

## Crossword Correct Highlight Locking

When `AppSettings.crosswordCorrectHighlight` is enabled, cells belonging to completed crossword clues are treated as locked input. `GameViewModel` must reject deletion and typed replacement for those cells, because the green highlight is the user's signal that the answer has been accepted and should no longer be editable. Retyping the same letter already in a locked cell is allowed as navigation input and advances to the next cell without changing the answer.

When the setting is disabled, completed cells remain editable and deletable for the harder non-locking experience.

## Daily Game Ad Explainer

All iOS ads are temporarily paused by `AdConfiguration.adsEnabled = false` in
every build configuration. The separate `preGameInterstitialsEnabled` switch
also remains `false`. `AdService` combines both switches for interstitial
eligibility, loading, and presentation; enabling the master switch alone restores
rewarded hints without restoring pre-game ads or their explainer.

During the pause, Quick Crossword hints bypass the free allowance and rewarded
banner for everyone, while still counting hints and applying normal scoring
penalties. Anagram uses its existing one-letter confirmation and 30-second
penalty for everyone. This does not grant Pro: archive access and premium puzzles retain their existing
entitlements. Crossword instructions describe the flag-based give-up action for
everyone, without a Pro restriction. The web already uses
these hint rules; its instructions and Pro wording match the paused app.

Ad startup is considered complete immediately so Home tips remain eligible.
There are no UMP refreshes, advertising-consent forms, ATT prompts, Mobile Ads
startup, ad loads, or presentations during the pause. Ad privacy controls and
ad-related Pro benefits are hidden. Saved consent, ad impression dates, and
explainer preferences are retained. Firebase analytics and Apple Ads acquisition
attribution remain independent of this switch.

While ads are paused, neither the app Info.plist nor any Xcode build
configuration may declare `NSUserTrackingUsageDescription`. App Store Connect
checks the uploaded binary for this key and requires tracking disclosures when
it is present, even if the ATT prompt is unreachable. Removing it requires a
new uploaded build before submitting with no-tracking privacy answers.
If advertising tracking is restored, restore the permission description and
review the App Store privacy answers before releasing that build.

To restore rewarded ads, set `adsEnabled` to `true`; this also restores the
retained iOS instructions, hint offers, privacy controls, and ad-related Pro
copy. Pre-game ads additionally require `preGameInterstitialsEnabled = true`.
Update tests asserting the paused production defaults when restoring either.
Website copy and local StoreKit descriptions must be reviewed separately when
ads resume. The Home Archive upsell remains archive-focused.
The original eligibility and presentation rules below are retained for that time.

Non-Pro users can see a full-screen explainer before the Backword or daily crossword interstitial. The opt-out preference is shared across both games. The explainer is only shown when that game's once-per-day interstitial slot is still eligible; same-day repeat opens skip both the advert and the explainer.

Backword keeps its onboarding-first behaviour: the Backword ad gate is skipped until the user has seen Backword onboarding.

## Home Card Stats Rows

iOS game cards show final points at the trailing edge of the footer beside the
status and streak. Quick and Pro Crossword use that slot for grid dimensions
until a solve or give-up. Like web Home, they then show the saved release-date
score, including zero. The locked Pro card shows dimensions. On iOS, cards ask
`HomeViewModel` to refresh the saved `UserProgress` when they appear, and Pro
Crossword uses `UserStats.currentStreak(isWeekly: true)` for its streak.

iOS and web Home earned-points numbers are white in Light Mode, including on cards
that force a dark palette internally. Dark Mode retains each card's existing
score foreground, except Anagram uses its cream Home foreground. Anagram
uses brown ink in Light Mode for points and the denominator at 70% opacity. Other denominators
keep their original card colour at 70% opacity in both appearances. A perfect
score uses the same palette as other scores.

Web points share the native footer placement at every width: trailing beside
status, wrapping to a trailing-aligned row below when necessary. The 24px
number and 12px denominator are vertically centred with a 4px gap. Backword's
Light Mode denominator uses Decifr ink; its Dark Mode denominator and both
crosswords use dark primary text. Decifr and Midword use Decifr ink for the
Dark Mode number and the denominator in both themes. Perfect scores retain
the same colours as other scores. Compact cards leave 12px between their
leading content and preview. Points numbers trim Outfit's 0.13em baseline
space with unit line height. Grid dimensions use unit line height without a
negative bottom margin, which would drop these smaller labels below the preview.

The Backword card shows its score once `BackwordProgress.isComplete`, because
Backword awards points at the end of a game. On iOS, the solved-word cells
and their plain-text fallback are omitted in detailed, compact, and accessibility
Home cards. Keep the decorative sample board, guess-count status, and final
score; failed attempts retain their guess indicators. Web cards retain their
completed-word display.

Backword archive rows keep the guess-count status label after a win. On-time wins use the same solved gold as on-time crossword archive completions, while wins finished on a later local release date use the normal correct green. Only Backwords completed on their local release date contribute points or update Backword statistics; archive completions remain visible in progress but score zero.

### Backword home-card appearance

The home-screen Backword card resolves its logo using the Dark Mode palette.
Every status badge matches the streak background and uses the app appearance
for its text and icon colours. The web card has no visible border at rest in either
appearance. Its shared focus border remains available for keyboard navigation.

On iOS, the Quick Crossword card retains its Dark Mode content palette and its `#B4B4B8` dimensions label over the gradient in both appearances. Its status tags use the same background tint as the streak in every state, with text and icons following the shared Home tag palette.

## Backword Letter Reveals

Backword starts with no letters revealed. An accepted guess locks every
exact match in place. With Hard Mode off, the third and fourth wrong guesses
fill the rightmost remaining blank only if zero, one, or two letters are visible
after applying that guess's matches. This includes letters revealed on previous
guesses. Hard Mode uses exact matches alone. A fifth wrong guess reveals the full
answer as a loss. If replaying saved guesses fills every cell, submitting the
filled word counts as the next guess and wins with that attempt's score.

Both platforms replay accepted guesses in order for the board. iOS uses the
same replay for its Home card.
Previously supplied letters can already appear in those stored guesses and count
as exact matches on replay. This works with existing local and synced records
without a migration.

On iOS and web, locked exact matches use the solved cells' green fill and
outline as soon as they are revealed, with a green flash for new matches. The
unfinished game board marks bonus letters with a gold outline and
tinted fill. It keeps the marker when later guesses include that letter and restores
markers from replay. A newly awarded bonus tile bounces and shows “Free letter
revealed” beneath the board for six seconds. Screen readers can announce each award.
The next accepted guess, a mode change, leaving the board, or the give-up
reminder clears the message early. Reduce Motion keeps the marker and message
and skips the bounce.

Players can choose a persistent Backword mode in How to Play, and on iOS in
Settings as well. Changing mode during an unfinished game immediately replays the saved guesses
and clears any partially typed guess. Turning Hard Mode on can hide bonus letters
that appear in none of the saved guesses at the correct position. Both modes use
the same scoring and statistics rules.

Backword’s iOS and web How to Play use Decifr’s section layout: accent-coloured
icons, primary-colour body text, tinted example cards, dividers, and a spacious
scoring table with the rolling 14-day rating explanation. Backword keeps its
blue accent, five-guess scoring, Hard Mode toggle, and returning-player notice.
The web instruction dialogs share their responsive sheet and close-button styles.

How to Play places the BANTER example below the locked-letter rule and
shows the BUNDLE walkthrough for wrong guesses 3 and 4 below the free-letter
rule while Hard Mode is off. The walkthrough uses the live board's green
styling for the locked-in B and gold styling for the free letters E and L.
The explanatory text shares the rules' leading edge. Each wrong-guess caption
names the new free letter and is centered above its tiles.
The rules and example captions use Outfit Regular and scale together with
iOS Dynamic Type or browser text sizing.

The stuck prompt appears after 30 seconds once onboarding is complete
and the player has yet to make a guess. It says “If you're stuck, try any
six-letter word”. The first accepted guess hides it, and the give-up reminder
takes precedence whenever it appears.

The history appears below the guess row and any feedback without a visible heading.
Its tiles share the live row's cell size and spacing. Each history row highlights
all exact matches in that guess, using semantic correct green for the letter and
accent blue for its border. The optional iOS Pro letter-feedback setting may also
highlight letters that occur anywhere in the answer.

Backword gameplay and history match Decifr's cell sizing on each platform.
iOS uses the same 68-point preferred cells, 8-point gaps, and 20-point horizontal
inset, fitting cells and gaps together on narrow screens. The web uses Decifr's
`min(96%, 22rem)` play-area width and responsive gaps with six equal columns.
The web answer wrapper owns that width; its input row fills it. Sizing only
the nested row lets the wrapper shrink to its text and collapses the cells.
Home previews, instruction examples, and completion sheets keep their own sizing.

The history shows misses in reverse order of submission. On a solve, the main
letter row alone displays the winning guess. A first-guess solve has no history.

Backword rule changes use an integer rules version stored separately from the app version. New players see the current rules through normal onboarding and record that version when onboarding is dismissed. Returning players whose stored version is older automatically receive a one-time `Rules Updated` callout in the How to Play sheet on their next Backword entry; the version is recorded only when that sheet is dismissed. Manually opening How to Play never changes announcement state. Debug settings keep first-time onboarding reset separate from replaying the returning-player rules update.

## Scheduled Generation Model Selection

Word of the Day generation and Backword enrichment use `gpt-6-luna` in place
of `gpt-4o-mini`, whose API shutdown is scheduled for 14 January 2027.
The GitHub Actions workflows use these Python defaults without model overrides.
See OpenAI's [deprecation schedule](https://developers.openai.com/api/docs/deprecations).

These Luna calls explicitly set `reasoning_effort="none"` to avoid the default
reasoning token costs and retain support for the existing temperature settings.
They continue using Chat Completions and JSON object responses. Backword's
`--model` override remains available; the Luna-specific reasoning setting is
only sent when that model is selected. Backword validation and the other game
reviewers retain their existing models and quality gates.

Backword enrichment prompts explicitly request an object with a `words` array
to match `response_format={"type": "json_object"}`. A live Luna migration test
returned an error object when the earlier prompts asked for a top-level array
instead. Keep the system prompt, user example, and API response format aligned.

## Backword Generation Quality Gate

Backword generation validates every one-word answer/clue pair with a semantic
reviewer and a separate adversarial word-form reviewer. Both must approve the
literal clue word for the exact answer form; a pair is invalid when it would
work only after silently changing a suffix, tense, number, derivative, or
spelling (for example, `CHEESY`/`CORN` is rejected while `CHEESY`/`CORNY` is
valid). Direct synonyms are allowed when they are the clearest natural clue,
although lateral associations remain preferred.

The gate fails closed. An API error, malformed response, missing verdict, or
mismatched reviewer response rejects that candidate batch. The generator tries
fresh candidates, then exits before uploading anything if it cannot fill the
requested batch with pairs that both reviewers accept.

## Backword Completion Moment

The completion sheet is presented after both wins and failures and receives the answer explicitly. Its title is `Solved!`, `Finished`, or `Failed`. Wins show an `... in N guesses` label directly above the cells; failures show `The answer was...`. A late `Finished` result shows the no-points message above the standard completed stats content. The cells reveal from right to left and perform a single whole-word bounce. Winning cells transition from correct green to accent blue during the glow; failed cells and their glow remain red. Reduce Motion skips the staged animation and shows the completed word immediately.

Returning to a persisted completed Backword reopens that same completion sheet, including result sharing. The web presents it once per game-page visit so dismissing it does not immediately reopen it.

On iOS, the Backword flag confirms a give-up before ending the attempt. Give-up uses the failed terminal result: it preserves earlier guesses, reveals every answer letter in the game and completion sheet, records zero points, and cannot accept more input.

Backword keyboard letter entry and deletion use the same light impact as crossword letter input. An accepted, non-terminal guess gets a full-strength (`1.0`) impact when it correctly places a previously hidden letter. A bonus reveal alone uses the incorrect-guess feedback. Newly revealed exact matches flash and bonus tiles use their own bounce. Wins and final failures use their terminal patterns. During the completion animation, each right-to-left letter reveal plays one quick impact. Reduce Motion skips both the staged reveals and their per-letter impacts.

The completion sheet also shows a live `NEXT BACKWORD IN` countdown. It must derive the next release from `ContentReleaseCalendar` on every tick so it follows local midnight and remains correct across timezone and daylight-saving transitions.

In DEBUG builds, the Backword header includes a ladybug button that simulates a five-guess failure and presents the real failure completion flow. The simulation is intentionally in-memory only: it must not save progress or record player stats.

## Completion Sheet Layout

On iOS and web, Midword and Anagram match Backword by laying out the full completion sheet
immediately: header, answer cells, completion controls, rating, metrics, history,
and footer. Answer cells retain their existing reveal and celebration animations.
Do not insert or spring whole sections into the scroll view during that reveal:
keeping the content height stable avoids layout jumps during presentation.
Reduce Motion still shows the answer immediately.

The shared Backword and crossword rating track uses the theme's primary text
colour at 12% opacity over the web completion and stats sheets, matching the
strength of Midword's track tint in both appearances.

iOS layout tests override Reduce Motion with `\._accessibilityReduceMotion`.
SwiftUI's `\.accessibilityReduceMotion` is read-only; keep the underscored writable
override confined to test code.

Layout tests that inspect placement callbacks, UIKit marker frames, or scroll
views attach their hosting controller to a temporary window and complete layout
before reading measurements. Detached hosting controllers can measure intrinsic
sizes but do not reliably create or place their descendants.

Anagram's iOS completion reveal plays the same light impact as Backword and
Midword for each letter, including revealed give-up answers. Dismissing the sheet
stops remaining reveal impacts; Reduce Motion skips these per-letter impacts
along with the staged reveal.

On iOS and web, completion sheets place Share result and any available
navigation buttons directly above the next-release countdown. Both crossword
sheets reveal these controls together after the grid reveal.

The daily completion sheet places the next game's large centered logo above
the smaller white “Play now” label. The button sits directly below Share result
and shares each game's Home card surface and artwork colours in both appearances.
A small white chevron is centered vertically at the trailing edge. Equal space
on both sides keeps the logo and label horizontally centered. Quick Crossword's
longer wordmark uses a smaller base size than Anagram's.
It reads the active player's saved progress and follows the Daily Intervls lineup, wrapping from
Midword to Decifr. It prioritizes unstarted games and offers an unfinished
game in progress when no unstarted game is available.
Once all five are complete, the latest finish offers Archive and Pro Crossword
buttons. Archive shares the compact Home Archive layout and shows “Play past
puzzles for all 6 games” beneath its title, with a blue outline and a chevron at
the trailing edge. Pro Crossword uses the Home card's dark surface, gold border
and wordmark, with the same centered white “Play now” label as the other play
buttons. Archive and the play buttons use the same small white chevron and
trailing inset. The gap between Archive and Pro Crossword matches the 20-point
gap below Share result. Both buttons open their
destinations for Pro players and the Pro paywall for free players. The sheet
dismisses before opening a destination. Launching a game
replaces the completed game on the Home navigation stack. The daily celebration
still runs when the player returns to Home after the last finish. These actions
apply to the current free daily releases opened from Home on iOS or through the
undated game routes on web. The web reads the same account-scoped daily progress
as Home and replaces the completed game in browser history when opening an action.
Choosing another daily game records the new attempt for the Home celebration.

## Stats Sheet Home Bar

All five games share `StatsHomeBar` in their stats and completion sheets. It floats
over scrolling content in a bottom safe-area inset, using native Liquid Glass
on iOS 26 and ultra-thin material on earlier versions. The Home label uses
symmetric padding to stay centred horizontally and vertically. Footer labels
scale through XXX Large and fit on one line, with a minimum 44-point touch target.
Completion sheets offer Home and Back to game. Ordinary stats sheets offer only
Back to game, which dismisses the sheet. Game-specific foreground colours and
completion reveal timing remain intact.
On iOS, Decifr and both crosswords use `StatsHomeBarForeground`: primary text
in Light Mode for contrast against the glass, retaining the previous secondary
text in Dark Mode. Other games keep their explicit game-colour overrides.
Stats sheets retain their titles but omit the redundant top-right close button
on both platforms. Web stats focus Back to game on opening; Escape and backdrop
dismissal remain available.

Web uses the shared `StatsSheetActions` footer with the same actions. Its glass
effect combines a translucent surface, background blur, saturation, and a subtle
highlight. Stats content scrolls beneath it with bottom clearance for the final
row and device safe area. Browsers without backdrop-filter support, and players
requesting reduced transparency, receive an opaque surface instead.
Individual web footer buttons keep square edges inside the rounded glass bar.
Their labels stay on one line, cap at 16 CSS pixels and keep a 44-pixel minimum
touch target. Browser page zoom remains available.
Keyboard focus uses the same neutral fill as hover, without a coloured outline;
this overrides game-specific focus rings, including Midword's autofocus state.

## iOS Guess Distribution

Backword and Decifr show the counts in a fixed trailing column as soon as their
stats or completion sheet opens. Only the fill inside each track animates, growing
from its leading edge. Reduce Motion shows the filled bars immediately.

## Crossword Completion Moment

Daily and weekly crossword completion sheets use the solved grid as their visual centerpiece. Playable cells reveal in a diagonal wave; on-time solves finish with an accent bounce, glow, and restrained sparkle burst, late `Finished` solves use the wave and a softer bounce without sparkles, and `Gave up` reveals in red without a celebratory finish. Reduce Motion shows the final state immediately.

On the web, completion grids are centred within the sheet, and empty cells and gaps reveal the sheet background.

Returning to any persisted terminal crossword, including an archive give-up, opens its completion sheet with result sharing available. The web presents it once per game-page visit so a manual dismissal remains respected.

All crossword completion outcomes show a live release countdown using the local
release calendar on every tick. Daily puzzles count down to the next local midnight
and weekly puzzles count down to the next local Sunday at midnight, including days
in the display. A late `Finished` result shows its release-window message below
the stats card and displays a score of zero.

On iOS and web, Quick Crossword puts the same `Last 14 Days` score and solve-time
table on its completion and stats sheets. The completion sheet shows it below
the result metrics for every outcome. Pro Crossword displays its history on its
stats sheet.

Giving up from an unfinished crossword completes and saves the revealed puzzle before setting the same `isComplete` presentation trigger used by a solve. This presents the red `Gave up` completion experience immediately without recording a successful completion.

## Web Debug Menu

In Vite development builds, the Debug button beside Privacy and Terms opens a
modal for Force Pro access and actions relevant to the current page. Home
offers Preview Daily Completion. An unfinished Quick or Pro Crossword offers
Fill All But One Answer when at least one clue has an uncrossed cell. The
action leaves the last eligible clue unfinished, keeps its crossing letters
filled, and selects its first blank. The resulting grid is saved through the
regular progress path and the final answer uses normal gameplay scoring.

## Quick Crossword Naming

The 9×9 crossword is player-facing as **Quick Crossword** (or **Quick** where
space is limited), including Archive, stats, completion, and rating surfaces.
The existing `daily` identifiers remain implementation details for release
scheduling, storage, routing, analytics, and API compatibility.

## Crossword Rating Score Window

Daily and weekly crossword rating points are only awarded during the puzzle's own local release window. Daily crossword scores can be written only when `ContentReleaseCalendar.dailyDateString` equals the puzzle date; weekly crossword scores can be written only when `ContentReleaseCalendar.weeklyDateString` equals the puzzle date.

At local midnight, `HomeView` records the currently loaded puzzle scores using the pre-rollover release calendar before fetching the new daily puzzle. After that rollover, archive play can still update progress and solve status, but it must not add or improve rating points for an older puzzle date.

## Per-Game Rolling Score Bars

Game and stats screens show category-specific scores from the same rolling 14-day `OverallRating` window used by the Home rating. Backword and daily crossword each have a maximum of 70 points (14 releases × 5 points); weekly crossword has a maximum of 10 points because a 14-day window contains two weekly releases. Missing scores count as zero, and displayed progress is clamped to the category maximum.

On iOS and web, Midword's keyboard bar uses a fixed 70-point scale for its rolling score. The iOS gameplay fill clips the full-width gradient to the calculated width and eases to that width without spring overshoot.

Daily and weekly crossword bars update the shared `OverallRatingService` as the current score changes during play, including changes caused by completion-percentage thresholds and each three-hint penalty. The existing release-window checks still prevent archive or late play from changing rating points. Backword refreshes the shared rating after its completion result has been recorded.

Crossword stats histories are release-date based, so unplayed and in-progress puzzles remain visible rather than limiting the table to completions. Daily stats show all 14 releases in the rolling window. Weekly stats show the two releases in that same 14-day window under `Last 14 Days`, followed by the next five older weekly releases under `Previous Games`.

Backword stats use the same release-date-based 14-day history. Every daily release is shown, including unplayed and in-progress games. Rows show the saved guess count when play has started, distinguish solved and failed completions, and use the recorded Backword rating score with completed progress as a fallback.

## Anagram Daily Game

Anagram uses dated Supabase rows. A published puzzle's answer set, initial
scramble, date, and issue number are immutable. The 75-entry manually curated
pool remains a preferred seed source. After the manually approved launch,
automation may choose later issues from the unchanged crossword bank; pool
position no longer determines issue number. Primaries require a wordfreq Zipf
score of at least 3.5. Two separate AI reviews must agree on the complete,
family-friendly, bank-backed answer set, and common external alternatives
cause rejection. Automated evidence is bound to exact rows and revalidated
before publication. Never-used letter combinations have priority; a repeated
combination must be at least 365 release days after its last use. The Monday
workflow maintains a 30-day future buffer and fails without publishing a
partial batch. The current source bank contains 11,436 seven-to-nine-letter
ASCII entries; the earlier plan's 9,753 count is stale. Each scramble
index is a distinct tile identity; placing a tile
leaves its tray slot empty. The tray keeps all seven to nine square tiles on
one centered line, shrinking tiles and spacing to fit the available width.
New attempts, restored unfinished attempts, and Shuffle keep the primary answer's
first letter out of the first tray slot by swapping available tile IDs. Published
scrambles remain immutable, including for older puzzles. Duplicate copies of the
first letter are also excluded from that slot; occupied slots stay fixed, and
the rule is skipped when no different available letter can replace it. A full
tray must not become an accepted answer as a result of the correction. Undo
follows placement history, while Restart
clears player placements while preserving the start time, locked letters, and penalty.
The gameplay controls place Undo, Restart, and Hint in the first row, with
Shuffle spanning their combined width in the row below on web and iOS.

On iOS, Start, tile placement, Undo (letter removal), and Restart play the same
light impact as the other games' letter input. Shuffle uses a soft impact when
the tray order changes, and an applied Hint plays warning feedback. A final
incorrect arrangement uses incorrect-guess feedback; a solve or confirmed
give-up uses the existing win or loss pattern instead of an extra letter impact.
Ignored or disabled actions and restored progress never replay gameplay haptics.

The iOS Home midnight task refreshes Anagram alongside the other daily games.
Anagram fetches today's locally dated puzzle before requesting optional
first-release metadata, so that metadata cannot delay the Home card. A failed
daily fetch retains any cache and remains retryable on the next Home refresh.
While today's puzzle is unavailable, Home keeps an Anagram card in place with a
loading indicator or a retry action after a failed fetch. The DEBUG cache purge
starts on one tap, removes service-managed Anagram puzzle and archive content,
and keeps the loading card visible for at least two seconds before fetching
today's issue again; saved Anagram progress is unaffected.
The DEBUG reset action clears only the saved progress for the currently loaded
local-day Anagram. Dismissing Debug Settings reloads the Home card and rating
from local progress so the game appears new immediately.
The Anagram read policy exposes only through tomorrow's database date, matching
the deployed daily crossword and Backword window. Clients still select only
their device's local date, so a visible tomorrow row does not display early.

During play, the tray and controls stay together at the bottom of the view,
with the controls 40 points above the bottom safe area. The header, timer,
and answer scroll above them.
The game screen centres the Anagram title and issue label together across the
available content width on both iOS and web, including before Start.
The shared Anagram action button caps Dynamic Type at Large so Start and all
five gameplay controls keep their full labels in the fixed-width button rows.
The iOS Anagram Home card scales its title within the preview layout. Loaded and
placeholder cards both fit the available Home width. The card
uses a dedicated semantic background colour so Home can match the web card without
changing the orange used by Anagram gameplay, stats, completion, archive, or
sharing. Its default appearance matches the answer-cell surface (`#FFEDDB`); its
dark appearance matches the dark Anagram button surface (`#402B21`) on web.
The iOS and web Light Mode Home cards use the answer-cell surface (`#FFEDDB`),
including its loading placeholder. Its Anagram title uses the gameplay title
accent (`#B3330A`); other text uses Anagram ink (`#5C2614`) for contrast
on the pale background. On both platforms, streak and status text
and icons use Anagram ink (`#5C2614`) in Light Mode. Dedicated Home foreground tokens keep
gameplay tile lettering unchanged. iOS applies the same
light palette to loaded, loading, and retry cards, including score text. The
Anagram Play next button shares this surface and the same readable title. Its
Dark Mode title uses the gameplay orange, with cream (`#FFEDD9`) for other
text and scores. Both platforms' streak and status text/icons use off-white
(`#EFEFEF`) in Dark Mode. Web uses `--home-card-badge-foreground` in
all card layouts, separately from the card ink used for background tints.
Both platforms use a 12% foreground tint for badges
on the dark brown card, including loading and Play next surfaces.
It shows a score only after completion. The streak counts consecutive on-time solved
releases and continues from yesterday until today's attempt is completed; a
give-up or late solve today ends it. The DEBUG review puzzle remains available
to previews and isolated tests, but never appears on Home or contributes to a
streak or rating.
The Anagram Stats sheet follows the other games' rating bar, streak/solved/time
summary, and 14-day Date/Score/Time table while retaining Anagram colors.
The summary counts original-release-day solves; its average time uses solves
within the displayed 14 days. Archive and DEBUG review attempts contribute
neither scores nor streaks. A give-up appears in its release-day row with zero
points, and unplayed days remain visible as zero rows.
Completing an Anagram automatically presents that stats sheet in its finished
state. Returning to a saved solved or given-up Anagram also opens that completion
sheet, including when the web loads a cached puzzle offline. The browser presents
it once per game-page visit, so Back to game keeps it closed until a later visit.
The answer reveals one letter at a time. On iOS and web, the share action, available game
buttons, next-release countdown, refreshed Anagram rating bar, completion
metrics, summary, and 14-day history are laid out immediately, matching Backword.
The completed game board remains visible behind the sheet,
with its timer frozen and gameplay controls disabled. Before the first published
Anagram, the countdown targets that launch date; afterward it targets the next
local midnight. The DEBUG review
puzzle uses this presentation and calculates a display-only score, while remaining
excluded from the persisted rating, streak, solved total, and history.
Each hint clears unlocked placements and locks another correct tile. The
first reveal uses the puzzle's immutable zero-based `hintCellIndex` (or 0 for
older rows). Further reveals take the leftmost unlocked cell. The generator
chooses the first hint position using a stable issue-and-answer hash, favouring
positions shared by the most accepted answers. The confirmation warns when the
next lock would rule out a still-compatible alternative. Revealing the final
tile completes the puzzle. Each paid reveal adds 30 seconds to scoring time.
On iOS, tapping Hint opens an inline panel below the navigation bar. While ads
are paused, all players confirm the 30-second penalty. The following rewarded
flow is retained for reactivation: free players can watch a rewarded ad for the
letter or open the Pro paywall through
“Go ad-free”; Pro players confirm a 30-second penalty instead. An ad grants a
free letter only after its reward callback. If the ad is unavailable or cannot
be presented, the panel offers the 30-second alternative without revealing a
letter automatically. The Watch and Go ad-free buttons stay vertically stacked.
The Anagram How to Play control presents the same 85%-height bottom sheet used
by the other games. Its gameplay, timer, hint, and scoring sections use the
Anagram orange palette and must stay aligned with `AnagramProgress` behaviour.
The first-use info popover appears once an unfinished puzzle has started. A completed
puzzle opens its stats sheet immediately and leaves the tip available for a
later unfinished puzzle. If account sync completes the puzzle while the
popover is open, the popover closes and the stats sheet waits for its dismissal;
that automatic close does not consume the first-use tip. Manual stats and
instructions requests also wait for the popover to dismiss before presenting.

The timer starts at Start and follows the active play timing rules below. The
UI shows elapsed time as m:ss below one hour and h:mm:ss afterward. The
completion duration is recorded in whole seconds. Scoring adds any hint
penalty to elapsed time and uses strict
under-30/60/120/180-second thresholds for 5/4/3/2 points; later solves earn
1 point. Give up is terminal and earns zero. Only an original-release-day
completion adds a score to the 14-day rating. Possible Anagram points begin
on the first published release date, so the overall maximum ramps to 210
free or 220 Pro after 14 Anagram releases.

Cloud conflicts keep a complete tile arrangement with its Undo history.
Terminal outcomes take precedence. For in-progress branches, more locked letters
win before progress rank and update time. The earliest start and largest penalty survive the merge. Terminal scoring
uses the selected completion's duration. Only legacy wall-time attempts
reconcile duration using the earlier start. The production Home
card appears only when a validated row for the current release date is
available. That dated row is cached for offline play, and failed fetches can
retry later. The earliest published date is cached as the rating start. The
DEBUG review puzzle is excluded from Home, `loadAll`, cloud migration, and
rating points. It remains available for SwiftUI previews and isolated
development tests. Web implementation follows the iOS gameplay contract. See
[the v1 contract](./docs/anagram-contract-v1.md)
for field names and cross-platform fixtures.

On iOS, Anagram is a first-class tab in the shared Pro archive beside Backword,
Quick Crossword, and Pro Crossword. It uses the shared current-month list,
lazy earlier-month expansion, status labels, and in-stack game navigation.
Today's released Anagram is included, matching the other game archives; future
rows remain excluded. Anagram archive progress persists normally, while the
release-date scoring rule prevents an older puzzle from earning points.

On the web, the dated route is immutable while `/anagram` follows local
midnight. The initial scramble is never rendered before Start. Local storage
keeps the complete v1 progress object under a guest or account namespace and
uses the same tile IDs for tray positions, cells, and Undo history. Each web reveal uses `time_penalty`. Local
edits are saved before a queued account upload; a failed upload remains queued
for retry. The home card appears only after today's validated puzzle is cached
or fetched. Its issue number and the earliest published date come from content;
the latter controls when Anagram points enter the overall rating maximum. The
Anagram stats bar always uses the established 70-point scale, and its history
always shows all 14 calendar days. Dated past routes and the Anagram Archive
require Pro, while today's route stays free. Vite development builds expose an
in-memory `/anagram/review` fixture so the unreleased game can be reviewed
without creating local progress, rating points, or cloud uploads. The web game
shell mirrors the iOS Anagram hierarchy without showing a logo, and uses the
same game menu and action icons as the other web games. The site footer appears
on wider viewports and is hidden in the mobile layout at 700px and below. Wider
viewports keep the answer in one row and widen the bottom game controls; narrow
viewports fit both the answer and tray on single lines, matching iOS. The web
title and issue label share the maximum nine-letter content width from the
first render, so loading a puzzle cannot move their left edge. The letter tray
and controls sit at the bottom of the flexible board, with spare vertical space
between them and the answer, matching the iOS gameplay dock.

---

## App Store Header Assets

Intervls product page headers live in `docs/intervls-brand/` as opaque RGB PNGs
at 3840 × 1646 and 5244 × 2950. `render-brand.swift` centers the supplied coral
waveform and its Intervls lettering on pure black (`#000000`) with clearance for
cropping. It renders `intervls-coral-header.pdf`, a vector trace of the original
artwork, directly at each export size. Check device crops in App Store Connect's
Preview tool before submitting revised artwork.

The current search-result artwork is `backword-search-minimal-3840x2560.png`:
a flat wordmark and fine-line crossword motif on charcoal grey, referencing
the app's dark Background colour (approximately `#181818`). Blue is reserved
for the wordmark and a selected letter row. The quiet lower area accommodates
metadata overlays. Keep the generated source and prompts alongside the export.
This is promotional artwork rather than an app screenshot. The earlier 3D blue
design is retained as a previous concept.

## App Store Screenshot Assets

The October 2026 screenshot set lives in `output/app-store/2026-10-19/`.
Keep the original captures in `sources/`, selected generated compositions in
`generated/`, and current PNG exports in `upload-ready/`, with their paths in
the manifest. The iPhone 6.1-inch / 6.3-inch upload slot uses exactly
1206 × 2622; the 13-inch iPad slot uses 2064 × 2752. Keep these display classes
in separate upload folders. Earlier exports belong in the local-only,
gitignored `previous-exports/` directory.
The approved style reference is `sources/existing-style-reference.png`: a
muted blue-to-dark-teal gradient with matte black device frames. The brighter
Anagram preview in the parent folder is not the palette reference for this set.
The reference capture's App Store viewer margins and rounded carousel corners
are excluded from the exported artwork.
Headline font and weight should also follow the text inside that card. iPhone
headlines keep a consistent size rather than enlarging short captions to fill
the width. The iPad headline uses approximately the same final pixel letter
height as the iPhone headlines; do not enlarge it in proportion to canvas width.
The latest backdrop revision darkens the fade down the device sides into navy.
For colour comparison, convert the Display P3 reference capture to sRGB first;
tag final PNG exports sRGB. Avoid lifting the lower gradient back to bright blue.
Center the entire headline block vertically between the artwork's top edge and
the top edge of the device frame. Balance the clear space above and below the
block for both one-line and two-line captions; keep the device position fixed.
The iPad master is rebuilt at 2064 × 2752 by `render-ipad.swift`, using the
original capture directly for the screen and Core Text/Outfit Bold for the
headline. Make future iPad copy or layout revisions in that renderer and
rerender from the source capture to retain screen detail and native resolution.
The Archive promotional screenshot uses `render-archive.swift` in the same
way, compositing its original capture into a native 1206 × 2622 iPhone artwork.
Home, Backword, Quick Crossword, Midword and Anagram use `render-iphone.swift` at the
same native iPhone dimensions, palette and 52px headline capital height.
Each original screen is downsampled once with its aspect ratio retained;
never regenerate the app UI or enlarge a smaller promotional composition.
Make future copy/layout changes in the renderer and rerender from `sources/`.

The current Intervls Home and Decifr refresh lives in `output/app-store/intervls/`,
with reproducible `render-iphone.swift` and `render-ipad.swift` renderers there.
Its December 2026 Home caption says “Five free daily games” to include Decifr;
the iPad caption remains “Free daily word games / to challenge your mind”.
Decifr uses `10-decifr-1206x2622.png`, preserving existing placement filenames.
`docs/intervls-rebrand/capture-manifest.json` tracks these captures and review status.

## App Store Review Prompt

Backword requests the system App Store review prompt only after positive crossword completions. Backword word-game completions are intentionally excluded because that game has a faster loop and would make review prompts feel less earned.

`AppReviewPromptService` records unique completed crossword puzzle IDs locally. Give-up completions do not count. The first review request is eligible after 3 counted crossword wins; repeat requests require at least 90 days since the previous request and 5 additional counted crossword wins. Apple may still suppress any individual system prompt.

---

## Archive Month Caching

The archive loads playable full-game payloads by release-calendar month, not metadata-only rows. The current month is fetched when the archive opens; older months are fetched lazily when the user expands them. Each fetched month is cached by game type and `yyyy-MM` key so previously opened months remain playable offline.

Do not fetch the full year of archive game payloads up front. A lightweight month index is acceptable, but full puzzle/Backword data should stay month-scoped.

---

## Timezone & Date Handling

### Puzzle dates are plain calendar dates

All puzzle dates are stored and queried as plain `yyyy-MM-dd` strings with no time or timezone component. Supabase stores them as a Postgres `date` column. The `lte` filter in queries is a pure calendar-date string comparison — no timestamp arithmetic involved.

### Local release calendar as canonical "today"

All services (`PuzzleService`, `WOTDService`, `BackwordService`, `OverallRatingService`) derive active release dates from `ContentReleaseCalendar`, using the device timezone:

- Daily content flips at **local midnight**.
- Weekly crossword flips at **local Sunday midnight**.
- Date strings remain plain `yyyy-MM-dd` values and are used directly in Supabase `date` filters and cache keys.

When counting rating-eligible days between plain date strings, parse and count
with the same UTC Gregorian calendar. Mixing UTC parsing with a device-timezone
calendar can lose a day across a daylight-saving change.

This means US, Canada, Europe, and Australia each see the puzzle for their own local calendar day. Australian users no longer wait until UTC midnight reaches their morning.

### Midnight refresh task (`HomeView`)

`HomeView` runs a background `Task` that sleeps until local midnight then triggers a full refresh of all content. The same local-midnight refresh also loads a new weekly puzzle when the user's local calendar reaches Sunday:

```swift
private func secondsUntilMidnight() -> TimeInterval? {
    ContentReleaseCalendar().secondsUntilDailyRefresh()
}
```

### "TODAY" label (`RatingDetailSheet`)

Scores are stored against local release-calendar date keys, and the "TODAY" label uses the same `ContentReleaseCalendar` date:

```swift
let isToday = day.date == ContentReleaseCalendar().dailyDateString
```

### Formatter reference table

| Use case | Timezone |
|---|---|
| Querying Supabase / cache keys | Local release calendar |
| Storing scores (`OverallRating`) | Local release calendar |
| "TODAY" label detection | Local release calendar |
| Human-readable date strings (e.g. "Wed, May 6") | Local (DateFormatter default) |

---

## Word Bank

### Structure

`Backend/word_bank.json` is a JSON array of objects. Each object represents one crossword answer:

```json
{
    "word": "LESLIE",
    "text": "Common female first name.",
    "hint": "Parks and Recreation character",
    "hard_text": "A female name with a Pawnee connection.",
    "clues": [
        "Famous actress, first name only.",
        "Name of a character in 'The Parent Trap'.",
        "Knope of Pawnee, familiarly"
    ]
}
```

### Clue suffixes

Every regenerated or repaired clue field for an abbreviation answer ends with
` (abbr)`. Answers that are represented without spaces in the bank but have an
established multi-word enumeration keep that enumeration at the end of each
regenerated or repaired clue field, for example ` (5,4)`. Preserve these
suffixes from the answer's existing clue fields rather than asking the model to
infer the answer format.

### Regional answer archive

`Backend/word_bank.json` contains only answers approved for region-neutral
generation. US- or UK-specific answer spellings and separated regional senses
are kept in `Backend/US_UK_regional_words.json`; the daily and weekly
generators intentionally do not load that archive.

Archived objects retain the normal word-bank clue fields and add:

- `region`: `US` or `UK`
- `counterpart`: the corresponding answer used by the other region
- `category`: `clear_spelling`, `context_split`, or `terminology`
- `sense`: required for context splits and terminology records, and whenever
  the same answer has multiple archived meanings

An answer may intentionally exist in both files when its spelling has a
region-neutral sense and a separate regional sense. The active record must
contain only neutral clues, while each archived record contains clues for one
named regional sense. `CHECKS`, `DRAFT`, and `DRAUGHTS` have multiple archived
records distinguished by `sense`.

The first regional audit archived 404 clear spelling records. It also separated
19 mixed-context answers, and moved `MOM` and the board-game sense of
`DRAUGHTS` out of active generation. Twenty-two terminology and word-form cases
remain active pending a separate review.

### How each field is used

| Field | Used by | Purpose |
|---|---|---|
| `word` | Everything | The answer (always uppercase) |
| `clues` | `generate_puzzle.py` | **Primary clue source.** One item is randomly selected at puzzle-generation time and becomes the `text` field in the final puzzle JSON. Randomisation means the same word can have different clues across puzzles. |
| `hard_text` | `generate_puzzle.py` | Fallback clue if `clues[]` is empty or missing. |
| `text` | `generate_puzzle.py` | Last-resort fallback if both `clues[]` and `hard_text` are absent. |
| `hint` | Fallback metadata only | Dormant fallback clue text. It is not scanned as an active clue, but quality cleanup may copy a good hint into a flagged active field after validating it for leakage, repetition, and clue quality. |

### Clue selection logic

**Daily (`generate_puzzle.py`):**
```python
clue_variants = entry.get("clues", [])
text = entry["text"]                                          # always the main clue
hint = rng.choice(clue_variants) if clue_variants else entry.get("hint", "")
```

**Weekly (`generate_weekly_puzzle.py`):**
```python
clue_variants = entry.get("clues", [])
text = rng.choice(clue_variants) if clue_variants else entry["text"]   # random pick from clues[]
hint = entry.get("hard_text", entry.get("hint", ""))                   # hard_text as hint
```

### Answer leakage rule

**No active clue field may contain the answer, an answer fragment, or an obvious derived giveaway form.** Active clue fields are `text`, `hard_text`/`hardText`, and `clues[]`; `hint` is ignored because it is dormant fallback metadata. Checks are case-insensitive and token-aware. For multi-word answers (e.g. `ICE CREAM`), constituent words ≥ 3 characters are checked individually. Compact answer fragments of 4+ characters are also blocked (e.g. `CASE` in `Suitcase`), while incidental 3-letter substrings such as `ART` in `start` are not blocked unless produced by a clear derivation.

Derived forms are blocked when they are clear inflections or common ordinal/cardinal pairs, e.g. `BAGGED` must not be clued with `bag`, `SMOKER` with `smokes`, `RUNNER` with `runs`, and `TENTH` with `ten`.

Run `Backend/fix_answer_leakage.py` or `python3 Backend/fix_duplicate_clues.py scan-quality` to scan for violations. Backend clue-generation scripts should enforce the same rule through `Backend/answer_leakage.py`.

### Mechanical giveaway certification

In addition to exact answer leakage, active crossword clues must not expose an
answer through a mechanically recognisable construction: a prefix or suffix,
contained constituent, inflection, derivational family, or ordinary spelling
shift within that family. For example, `AFIRE` cannot use `fire`, and
`CIRCULAR` cannot use `circle`; unrelated synonyms such as `burning` and
`round` remain valid.

`Backend/audit_answer_giveaways.py` is the canonical review-first workflow. It
uses a local high-recall scan, then exports only candidates for Terra review in
Codex; it never calls an OpenAI API. A second blind Terra decision confirms
flagged fields and separately verifies replacement clues. All review artifacts
are checksum-bound to the source bank, and only explicitly approved,
Terra-verified replacements can be applied.

Replacement authors mark a field `proposed`, export it through
`export-replacement-verification`, and record the blind decision before it can
be marked `approved`. The generated repair report shows only proposed
before/after pairs, making the human review surface compact without implying
that a pending field is safe.

Within one word-bank entry, `clues[]` are hint alternatives for `text`, and
`hard_text`/`hardText` is a hint alternative for the crossword clue fields.
New or repaired active clues therefore must not duplicate any sibling active
clue. The replacement exporter rejects an exact normalized collision before
blind Terra verification; authors also review the batch for non-identical
near-duplicates that would make a hint give away another clue.

`word_bank_answer_giveaway_certification.json` records every active
answer/clue-pair fingerprint under the current policy and scanner version.
Deterministically clean non-candidates are certified locally; ambiguous
spelling-family candidates require Terra provenance, while deterministic
giveaways cannot be certified. Daily and weekly generators validate that certification before
selecting any words and fail closed if a field changes, a review is unresolved,
or a dormant `hint` could become a fallback. `hint` itself is intentionally
outside the certificate while every entry retains non-empty `clues[]` and
`hard_text`/`hardText`.

After bank repairs are certified, use `Backend/audit_unreleased_puzzles.py` to
audit only future local artifacts and Supabase daily/weekly rows. Its update
packages preserve grids and answers, bind every replacement to the original
row and clues payload, and require explicit review plus `--yes` before a remote
write. Released and current puzzles are never changed by this workflow.

If an approved repair must also be propagated to released history, use the
script's separate `audit-history-remote` and `build-history-updates` commands.
They require both the pre-repair snapshot and the certified repaired bank, and
may change a historical clue only when its stored source field (or one unique
exact legacy value) is the precise old value from that repair. They never
rewrite a merely uncertified historical clue, grid, or answer; the current date
remains excluded.

### Clue redundancy rule

Active clue fields inside the same word-bank object must use genuinely different clue ideas. `hint` is ignored for this cleanup rule. Do not repair one active field by reusing another field with wrapper text such as "Maybe", "Could be", "Often", "Seen as", "Associated with", "A sign of", or suffixes such as "perhaps", "sometimes", "for one", or a trailing question mark. Active clue fields should also avoid filler qualifiers such as "perhaps", "maybe", "possibly", "sometimes", and "loosely" anywhere in the clue; remove the qualifier or write a fresh clue instead.

For example, `text: "Maybe burning fiercely"` is considered the same clue idea as `clues[0]: "Burning fiercely"` and must be replaced with a fresh angle. Run `python3 Backend/fix_duplicate_clues.py scan-similar` to find these cases, and `python3 Backend/fix_duplicate_clues.py validate` before shipping word-bank changes.

### Antonym-only clues and quality cleanup

Do not clue an answer solely as the opposite or antonym of another word, for example `"Opposite of cautious"`. Explanatory clues where opposition is the concept being defined, such as a description of irony, are allowed. An `or` clue is not automatically invalid, but it should be simplified or split when one branch merely repeats another active clue.

Quality repairs follow this order: copy a safe and distinct `hint`, simplify or split a useful `or` clue, write a genuinely fresh clue, then delete an unresolved `clues[]` item. `text` and `hard_text` must never be deleted. A `clues[]` array may shrink below three items, but must retain at least one item so the dormant hint fallback is not reactivated.

The review workflow is local and does not require an LLM API call:

```bash
python3 Backend/fix_duplicate_clues.py export-quality
python3 Backend/fix_duplicate_clues.py build-quality-report Backend/audit_quality_chat_decisions.json
python3 Backend/fix_duplicate_clues.py apply-quality Backend/clue_quality_replacements.json --dry-run
python3 Backend/fix_duplicate_clues.py apply-quality Backend/clue_quality_replacements.json
python3 Backend/fix_duplicate_clues.py validate
```

`export-quality` intentionally produces a broad, ignored candidate file for chat review. The retained replacement report includes original-value preconditions and a hash of the source word bank; applying it fails closed if either has changed. Hint text is copied into the active field and remains unchanged in `hint`.

### Daily main-clue difficulty audit

`Backend/audit_easy_daily_clues.py` manages the review-first cleanup of overly
easy daily `text` clues. Its scope exactly matches the daily generator: non-empty
`text` fields whose stored answers are 3–8 characters long. Longer weekly-only
answers and every other clue field are excluded.

The audit and replacement clues are authored through the Codex chat, not by a
backend API call. The tool only exports batches, records chat decisions, runs
the canonical leakage/redundancy/inflection checks, and applies a fully approved
replacement set. `word_bank.json` must remain unchanged until every confirmed
replacement has an accepted proposal. Audit and proposal artifacts store the
source bank hash plus exact index/word/current-value preconditions and fail
closed when stale.

If an intentional source commit removes exactly one bank entry during an
unfinished review, `rebase-removed-entry` can migrate later report indexes. It
requires the exact pre-change bank, verifies that deletion is the only semantic
change, refuses to remove an entry referenced by a proposal, and validates both
rebased reports before writing them.

After recording the human calibration batches, `triage-local` can apply the
chat-calibrated first pass across the remaining bank. It uses only explainable
local signals (word frequency, clue directness and length, specialist wording,
and dual meanings), never a network model. Scores in its deliberately narrow
uncertain band remain `borderline` for an independent chat review.

```bash
python3 Backend/audit_easy_daily_clues.py init
python3 Backend/audit_easy_daily_clues.py export-classification-batch --limit 100
python3 Backend/audit_easy_daily_clues.py record-classifications decisions.json
python3 Backend/audit_easy_daily_clues.py triage-local
python3 Backend/audit_easy_daily_clues.py export-classification-batch --second-pass
python3 Backend/audit_easy_daily_clues.py export-proposal-batch --limit 20
python3 Backend/audit_easy_daily_clues.py record-proposals proposals.json
python3 Backend/audit_easy_daily_clues.py rebase-removed-entry --old-bank old.json --removed-index 5136
python3 Backend/audit_easy_daily_clues.py validate
python3 Backend/audit_easy_daily_clues.py apply
```

The full audit report is a local checkpoint and is ignored by Git. The smaller
reviewed replacement report may be retained with the other word-bank repair
artifacts.

### Inflection review workflow

Clues should resolve to the exact stored answer form: tense, number, inflection, and part of speech should match the `word` value. Review suspected mismatches with:

```bash
python3 Backend/audit_word_bank_inflections.py sample --count 50
python3 Backend/audit_word_bank_inflections.py export
python3 Backend/audit_word_bank_inflections.py apply --input Backend/word_bank_inflection_replacements.json
```

`sample` and `export` are review-only and never modify `word_bank.json`. The full bank should only be changed by applying an approved replacement file.

For an exhaustive review, use the resumable Codex-chat workflow. It covers only
active puzzle clue fields (`text`, `hard_text`/`hardText`, and every `clues[]`
item); dormant `hint` metadata is intentionally excluded. The audit tool only
manages local batches, hashes, review state, and validation. It never calls an
LLM API or any other network service.

```bash
python3 Backend/audit_word_bank_inflections.py init-chat-review
python3 Backend/audit_word_bank_inflections.py export-chat-batch --limit 100
python3 Backend/audit_word_bank_inflections.py record-chat-batch decisions.json
python3 Backend/audit_word_bank_inflections.py validate-chat-review
python3 Backend/audit_word_bank_inflections.py apply-chat-review
```

Each recorded batch must explicitly confirm that every omitted field already
matches the answer and list only required replacements. The audit records exact
index, word, field, current-value, batch-hash, and source-bank-hash
preconditions. Validation fails closed if any active field is unreviewed, a
replacement is unresolved or unsafe, or the source bank changes. The bank is
written only after the entire review validates.

Backword uses the same review-first pattern for existing Supabase rows:

```bash
python3 Backend/audit_backword_inflections.py export
python3 Backend/audit_backword_inflections.py apply --input Backend/backword_inflection_replacements.json
```

### Backword clue semantic fit

Backword clues are one-word lateral associations, but they must still be directly defensible for the exact answer. Do not use adjacent-process clues where the answer is only a stage, participant, result, product, tool, container, or neighboring concept of the clue. For example, `LARVAE` should not be clued as `TRANSFORMATION`: larvae are a stage within metamorphosis, not transformation itself.

### Full clue–answer alignment audit

`Backend/audit_clue_answer_alignment.py` reviews every stored clue field,
including dormant `hint`, for factual and semantic agreement with its exact
answer. It supports fixed, hash-bound Codex-chat batches and an explicitly
requested Terra Batch API mode. The API mode writes compact issue-only results,
splits work into queue-limit-safe batches, and never changes the word bank.

For the full-bank audit, Terra is the sole semantic reviewer. A Terra mismatch
only makes an entry a pending removal proposal when *all* of its stored clue
fields mismatch. Proposals still require explicit human approval, and the
source-bank checksum plus exact clue values must still match before application.

```bash
python3 Backend/audit_clue_answer_alignment.py init
python3 Backend/audit_clue_answer_alignment.py submit-terra-batch
python3 Backend/audit_clue_answer_alignment.py terra-batch-status
python3 Backend/audit_clue_answer_alignment.py collect-terra-batch
python3 Backend/audit_clue_answer_alignment.py run-terra-batches --prior-spend-usd <usd> --prior-attempted-entries <count> --cost-ceiling-usd <usd>
python3 Backend/audit_clue_answer_alignment.py propose-removals
```

Entries marked `repair` in the review file are not edited directly. Generate
the replacement packages into a separate, hash-bound review artifact first:

```bash
python3 Backend/generate_clue_repairs.py
```

That artifact contains proposed `text`, `hint`, `hard_text`, and three
crossword clues for each marked answer. It must be reviewed and approved before
any change to `word_bank.json`. Apply only records marked `approved` with:

```bash
python3 Backend/generate_clue_repairs.py --apply --yes
```

Then confirm the repaired packages with a focused semantic audit:

```bash
python3 Backend/generate_clue_repairs.py --audit
```

After an audit-driven repair changes the bank, rebuild a current queue before
starting another repair pass. The queue includes only audit findings whose exact
field values are still present in the live bank; it excludes removed entries and
flags duplicate answers for manual disambiguation.

```bash
python3 Backend/build_remaining_clue_repair_queue.py
```

---

## Backend Python Scripts

## Word Bank Content Curation

The crossword word bank is family-friendly. Sexual, sexually suggestive, and
reproductive-health entries identified during content review are removed as
whole entries, including entries whose clue text alone introduced the concern.
`WordBankTests.testRemovedSensitiveEntriesAreAbsent` guards the reviewed
removal set against accidental reintroduction.

---

The `Backend/` folder is organised into two tiers:

### Active scripts (tracked in git)

**Automated — run by GitHub Actions workflows (Monday cron):**

| Script | Workflow | Purpose |
|---|---|---|
| `generate_puzzle.py` | `generate-puzzles.yml` | Generates 7 daily crossword puzzles and uploads to Supabase |
| `generate_weekly_puzzle.py` | `generate-weekly-puzzles.yml` | Generates 10 weekly 13×13 puzzles when < 5 remain queued |
| `generate_wotd.py` | `generate-wotd.yml` | Generates 7 Words of the Day and uploads to Supabase |
| `generate_backword.py` | `generate-backword.yml` | Generates 7 Backword words and uploads to Supabase |
| `automate_decifr.py` | `generate-decifr.yml` | Reviews unused six-letter answers and maintains the Decifr release buffer |

**Utility — run manually as needed:**

| Script | Purpose |
|---|---|
| `clean_word_bank.py` | Filter obscure words and generate clues for placeholder entries via LLM |
| `upgrade_clues.py` | Regenerate `clues[]` / `hard_text` for existing entries using a harder clue style |
| `expand_short_words.py` | Add high-frequency 3/4-letter words from the macOS system dictionary |
| `expand_validated.py` | Expand the word bank with GPT-validated candidates |
| `recategorise_backword.py` | Recategorise Backword word candidates (e.g. after scoring changes) |
| `fix_answer_leakage.py` | Scan for and fix answer leakage / redundant hints across all word bank entries |
| `upload_weekly_puzzles.py` | Manually upload pre-generated weekly puzzle JSON files to Supabase |
| `validate_puzzles.py` | Validate generated puzzles have no 2-cell runs |

### Archive scripts (`Backend/archive/`)

Historical one-off scripts kept for reference. These were used during initial development to generate crossword grid templates, iterate on solvers, and perform bulk word bank expansions. They are not tracked by git and should not be run without understanding their specific context.

Categories in `archive/`:
- **Template generation** — `gen_templates_*.py`, `gen_weekly_templates_*.py`, `generate_templates.py`, `craft_templates.py`
- **Solver testing** — `test_11x11_solver.py`, `test_13x13_solver.py`, `test_solver_quick.py`, `test_templates.py`, `test_weekly_solver.py`
- **Template validation/diagnostics** — `validate_templates.py`, `validate_weekly_templates.py`, `verify_templates.py`, `check_weekly_templates.py`, `diagnose_weekly.py`, `diag_13x13.py`
- **One-off word bank expansions** — `add_*.py`, `expand_word_bank.py`, `expand_word_bank_v2.py`, `upgrade_word_bank.py`, `restore_kept.py`
- **Miscellaneous** — `generate_icon.py`, `generate_puzzle_old.py`, `check_status.py`

---

## StoreKit Subscription State

`StoreService.purchase(_:)` returns an explicit purchase outcome. A verified monthly or annual transaction grants Pro immediately before finishing the transaction, so the paywall does not depend on `Transaction.currentEntitlements` refreshing synchronously before dismissal.

`updateSubscriptionStatus()` remains the source of truth for launch, renewal, revocation, expiration, and transaction-update refreshes. Entitlements only grant Pro when the product ID is one of the known subscription IDs, the transaction is not revoked, and its expiration date is either absent or in the future. Restore first trusts an already-visible active entitlement before calling `AppStore.sync()`, then checks entitlements again after sync only if needed.

In DEBUG builds, the Pro override is intentionally authoritative while set. `updateSubscriptionStatus()` must respect the override and return early; use the debug settings reset action to clear the override and re-check StoreKit.

Debug builds may also simulate one-shot pending purchase and restore outcomes from Debug Settings. These are UI test hooks only and must remain behind `#if DEBUG`.

Debug entitlement dumps may inspect `Transaction.currentEntitlements` and print details to the console to diagnose StoreKit restore issues. This diagnostic path must remain behind `#if DEBUG` and must not alter subscription state.

---

## Ads

Ads are managed by `AdService` and currently paused by the master switch above.
When enabled, Google AdMob ads are offered to free-tier users only.

### Deferred iOS ad consent

The following consent flow applies only when `AdConfiguration.adsEnabled` is
`true`. During the pause even silent UMP refreshes are skipped.

App launch only refreshes UMP consent information silently and updates the
Settings privacy-options entry point. It never presents the consent form or
Apple tracking permission, starts Mobile Ads, or preloads rewarded ads. The first
rewarded hint request waits for the status refresh, presents any required consent
form and tracking prompt, then starts and loads ads only when the SDK permits
requests. See [Google's UMP integration guidance](https://developers.google.com/admob/ios/privacy).

Concurrent launch and hint requests share the same status refresh, and a failed
launch refresh remains retryable at the hint request. Interactive consent and ad
startup are coalesced without an app-owned timeout, so reading a privacy form
cannot prematurely complete a hint request. The existing hint fallback remains
available if ads cannot be requested. Explicit Settings privacy choices still
open on request. A future re-enabled interstitial can also prepare consent when
its ad is requested; app launch remains silent.

### Ad formats

| Format | Type | Purpose |
|---|---|---|
| Interstitial | `InterstitialAd` | Retained for transition points; temporarily disabled on iOS |
| Rewarded | `RewardedAd` | Retained for crossword and Anagram hints; temporarily disabled on iOS |

### Test IDs (DEBUG builds)

| Format | Test unit ID |
|---|---|
| Interstitial | `ca-app-pub-3940256099942544/4411468910` |
| Rewarded | `ca-app-pub-3940256099942544/1712485313` |

The test IDs must match the ad format exactly — using a Rewarded Interstitial ID for an `InterstitialAd.load(...)` call (or vice versa) will produce an "Ad unit doesn't match format" error at runtime.

### Once-per-day interstitial rule

Interstitials are shown **at most once per calendar day per slot** using `showInterstitialOnce(slot:)`. The method stores the last-shown date in `UserDefaults` under the key `AdService.lastShown.<slot>` and no-ops if the current day already has a recorded impression.

Retained slots (inactive while pre-game interstitials are paused):

| Slot | Trigger |
|---|---|
| `daily_puzzle_open` | Free user navigates to the daily crossword for the first time today |
| `backword_open` | Free user navigates to Backword for the first time today |
| `wotd_dismiss` | Free user dismisses the WOTD sheet for the first time today |

Slots are independent — each resets at the next calendar midnight (device local time, via `Calendar.current`).

### Full-screen ad lifecycle

Full-screen ads are SDK-owned view controllers. `AdService` must not automatically dismiss interstitial or rewarded ads with app-owned timers; some real-world ads can take over a minute to fully show. Ad state should be cleared only from Google Mobile Ads delegate callbacks such as failure or dismissal.

Avoid starting home-screen refresh work while `adService.isPresentingFullScreenAd` is true. Unrelated SwiftUI/TipKit presentation churn while full-screen ads are active can make lifecycle and touch handling harder to reason about.

---

## Spoiler-Safe Result Sharing

Web completion sharing is a local, derived presentation only. Its card, caption,
and deep link must never contain an answer, guess, clue, entered crossword cell,
or account identifier. A failed Backword game uses neutral “completed” wording
and may expose only aggregate metadata such as attempts, score, streak, and
rolling-rating tier. Result links target the immutable dated game route and add
the standard share campaign parameters; they do not identify the player.

Chrome and Safari expose an in-page result-share menu so its image copy and
download paths do not depend on inconsistent native-sheet handling. Exported
web cards use `intervls-<game>-<issue>.<format>` for downloads and attachments.
The menu is anchored to the result button within completion modals, and
remains openable while the PNG is prepared so text copying is never blocked
by image rendering.
Anagram uses the same menu action styling as the other games: its dialog button
rules apply only to direct dialog controls, and its completed game keeps a
compact share button after the completion dialog closes. On smaller web layouts
and in the iOS game view, this button sits above the letter tray in the gameplay
dock, aligned to the right. The web share menu opens upward in this layout.

Result-share analytics use a content-free funnel. `result_share_opened` records
the share surface, `result_share_finished` records whether the platform reported
`completed`, `cancelled`, or unavailable, and `result_shared` remains the
completed export event with its delivery method. A completed status means the
iOS activity extension or browser Share API reported success; neither platform
can confirm that the recipient received, viewed, or published the card.

For visual parity with iOS, the card title, outcome, labels, and footer use
Outfit Bold, while the values in the stat tiles use embedded Outfit Regular:
52px for standard values and rating tiers, and 44px for rating points on the
1080px design canvas.

The web card resolves the iOS share palette into its exported image: Backword
uses its dark blue background with #999999 stat headings and a light grid-line
footer for legibility; Quick Crossword uses its light grid-line footer; Pro
Crossword alone uses a gold footer.

The share-only Backword wordmark remains one vector design across both
platforms. Its `BACK` paths use the original Backword home-card blue #5B8DC9;
`WORD` remains white.

---

## Archive game selector

The web archive game selector emphasises the selected game with primary text
colour and a slightly larger font, matching iOS. Game buttons keep transparent
backgrounds and borders, including on hover; keyboard focus has a visible
outline. This applies to both the desktop sidebar and compact mobile selector.

The web archive records the selected game and month in the current history
entry so browser Back from a puzzle restores that selection. Changing the game
or month replaces the current archive entry and keeps it one step in browser
history. Switching games within the archive also remembers each game's last
selected month for that visit.

The iOS archive game selector uses one horizontal row at standard Dynamic
Type sizes. At accessibility sizes, it switches to two rows of three so all six
game names remain visible with full-size tap targets. Archive scroll content adds
matching bottom clearance for the taller selector. The selector container uses
a 25-point continuous corner radius, matching the selected capsules' radius
plus their inset so corner selections are not clipped.

## Web Home Daily Challenge

The web Home summary uses the same five daily games, points and per-game marker
progress as iOS. It reads the active account or guest saves, including Anagram
progress without a cached puzzle; a cached crossword grid takes precedence over
saved clue counts. Completion feedback is acknowledged locally per account and
release date. The five-game lineup has its own acknowledgement on both platforms
so a prior four-game celebration leaves the new one eligible. Home records the game being entered in session storage and shows
the celebration only on return after that previously unfinished game completes;
already-complete restored progress is acknowledged silently. Reduced Motion
shows all results immediately. Weekly and archive games do not count. The web
celebration uses the iOS Midword artwork and the same green/white Dark Mode
mask; Light Mode retains its original green/black artwork. Clicking the dimmed
area outside the celebration card dismisses it.

In Vite development builds, Home's Debug menu offers `Preview Daily Completion`
for guests and signed-in players. It closes the menu and runs the real Home
celebration with the iOS sample scores (5, 4, 3, 0, 2), independently of today's
saved progress and the once-per-day acknowledgement. The preview is repeatable
and unavailable in production builds.

## Stats Daily Progress

Stats shows today's five daily games and points above the rolling
rating. It reads the same local daily challenge snapshot as Home, including
in-progress points and terminal losses, and excludes weekly and archive games.
On iOS, the daily lineup uses the onboarding row design and staggered reveal
with more compact artwork and spacing. Stacked rows at accessibility text sizes
give the game logos and titles extra top padding. Each capsule fills to the player's
actual progress, then slides beneath the earned score out of five and stays
visible. Reduce Motion displays the final rows immediately. VoiceOver reads
the game status and earned points together.
Stats refreshes while open and after account sync or account changes so
that the displayed local release day and restored progress stay current. On web,
the card sits above the 14-day table on desktop and above the summary when the
layout stacks below 1022px.
The card also refreshes on cross-tab updates and when the page becomes visible.
The web stats page shares the guide's Daily Intervls lineup with compact rows,
game-coloured scores out of five, and progress markers that settle below each
score after the reveal. Reduced Motion displays scores and markers immediately.
Web completion outlines use the card’s own border so they follow its corners and
move with it on hover; keyboard focus retains the primary-colour outline.

## Giving Up Games

Unfinished daily and weekly crosswords can be revealed by free and Pro players, including on their release day. Revealing locks the grid and preserves the score earned before reveal. Midword's Give up button confirms a terminal failure, preserves guesses, reveals the answer, and awards zero points.

Anagram displays the canonical answer in the main answer cells after give-up on iOS and web, including for restored progress. The saved tile arrangement remains unchanged and the tray appears empty. Midword also displays the answer in its main board after give-up.
Anagram's answer label reads “You got it, the answer was...” after a solve and “You gave up, the answer was...” after give-up on both platforms.
Anagram's revealed give-up answer cells use a slightly redder orange than the normal filled cells on iOS and web.

Backword's terminal failed board shows all five attempt markers in red and the revealed answer in red-tinted cells on iOS and web, regardless of how many guesses preceded a give-up.

After giving up, Backword and Midword replace their main game explainer with “You gave up, the answer was...” on iOS and web.
Backword places this message below the clue on both platforms. On the web, the message is a single line.
After a solve, Backword and Midword show the number of guesses in their main game explainers on both platforms. Backword places the message below the clue and ends it with an ellipsis.
After five wrong Backword guesses, the main game explainer below the clue reads “Not this time, the answer was...” on both platforms.
Midword uses the same solved, give-up and legacy exhausted-attempt wording as Backword. Its keyboard and rating bar remain visible after completion, with keyboard input disabled, on iOS and web.
Midword completion sheets title give-ups “Gave up”, including restored attempts; legacy exhausted failures retain “Finished”.
On iOS, Midword places the timer just below the puzzle number, with a 22-point base font size. Failed answer cells appear in red and solved cells use the Midword accent.

Home and archive game status labels show `Gave up` for revealed games and `Failed` for exhausted attempts. Both crossword home cards use the same primary text colour as Backword for the `Gave up` label. Backword and Midword give-ups are identified from terminal losses with fewer than five guesses, including older saved and synced progress.

Backword animates the info card above previous guesses with wide horizontal screen margins. In an unfinished game, the flag reminder appears after one minute and dismisses itself six seconds later. An eligible stuck message returns after dismissal. Each accepted guess hides the reminder and restarts the one-minute countdown. Leaving or completing the game cancels the timer and hides the reminder.

All five web games share `GameGiveUpDialog`: a centered rounded dialog
with a circular close control, the game's scoring/replay explanation, and Give up
and reveal followed by Keep playing. It uses Anagram's established layout with
each game's accent colors. Escape, backdrop, close, and Keep playing dismiss
without changing progress; only the primary confirmation ends the game.
All five web games use a flag in the navigation bar to open the give-up confirmation. The flag is
available only for loaded, unfinished games; completed games remain locked.
Backword preserves its guesses and saves the native-compatible failed result
for zero points; fewer than five guesses distinguishes Gave up from an exhausted
failure. Crossword confirmations explain that earned points are retained. A
reveal captures the pre-reveal score, fills the grid, and saves `gaveUpAt`,
`gaveUpScore`, and comma-separated `gaveUpRevealedCells` coordinates. Archive
reveals preserve the release-date score snapshot. Sync uploads crossword
reveals as `gave_up`, which the existing server merge already handles as a
terminal result. Reveals are excluded from solve counts and time averages;
completion, history, Home, and sharing do not describe them as solved.

## Timed Midword progress compatibility

`startedAt` and `elapsedSecondsAtCompletion` are optional additions to the native
local record and shared schemaVersion 1 cloud payload. Missing fields identify
legacy saves. Unfinished legacy games keep their guesses and require Start to
begin a fresh timer. Completed legacy scores are never inferred from elapsed
time or changed retroactively. Accepted guesses are retained for history and duplicate
validation; unlimited guesses have no failure threshold. A give-up can have zero
guesses. Statistics use saved release-day eligibility, and time bands match the
scoring thresholds.

Deploy `20261113_timed_midword.sql` before releasing timed clients. It adds a
Midword-specific merge branch without changing the other games. Older clients
cannot reliably play or read unlimited timed attempts and should be updated;
server reconciliation protects a timed clock against writes without a start.
A legacy completion predating that clock remains authoritative; a completion
written after the timed start is treated as a stale older-client attempt.
No migration of historical puzzle content or scores is required.

## Crossword hint confirmation

Quick and Weekly Crossword on iOS and web ask before revealing a new alternate
clue. The confirmation uses the puzzle’s saved hint count to explain the cost.
The first two new hints in each group are free, and the third costs one point. Cancelling or revisiting a revealed hint does not advance the count.
The active play clock pauses while the confirmation is open.
On iOS and web, the hint button’s bulb and label stay green for a revealed clue,
including when the player switches back to its original wording. Web uses the
same bulb shape before and after reveal.

For signed-in Quick and Weekly Crossword games, merge revealed clue IDs from
both saves even when one grid has fewer filled cells. Each distinct clue counts
once. Keep either saved hint count as a lower bound for older records with
missing IDs. The countdown resumes from this count. The currently displayed
clue is a local view choice. Deploy `20261206230000_merge_crossword_hints.sql`
after the active-play migration so the server also retains hints from both devices.

## Repeatable letter hints

Midword hints lock a prefix of the primary answer, revealing one new letter
from left to right. A reveal clears unsubmitted input and retains earlier
guesses. Players type the remaining suffix and press Submit, including after
revealing the last letter. Each hint adds 30 seconds to the scoring time. The
timer and completion duration record play time, with the penalty displayed
separately during play. Solve-time scoring bands include the penalty.
On iOS and web, the label below the Midword timer shows the cumulative penalty
in seconds (for example, `+30 sec hint penalty`) using coral in Dark Mode and
its darker brick-red variant in Light Mode.
On iOS, Midword uses the Crossword Hint button in the navigation row whenever
a started game has letters left to reveal.
On web, Midword and Anagram use the same centered hint confirmation layout,
with a circular close control and each game's accent colour.

Missing `revealedLetterCount` on Midword progress means zero. The hint count
derives both the locked prefix and penalty. Midword merges retain the largest
count while keeping the existing clock, outcome and whole-record guess rules.
Anagram preserves its first lock fields and stores additional positions in
`additionalLockedCellIndices`. All locked tile IDs are excluded from Undo
history. Deploy `20261206_repeatable_letter_hints.sql` before releasing the
clients. Anagram saves with multiple locks require an updated client.

## Timed game introduction layout

Anagram and Midword share a start-card layout on iOS and web. Titles stay at the
top below navigation with the issue number directly below; Midword uses its
existing logo. On web, the game shell fills the first viewport on wider layouts,
and the introduction panels are vertically centered in the available game
space. On iOS, `GameStartScreen`
keeps Anagram's header outside the centered, scrollable `GameStartContainer`.
On iOS, Midword centers its logo below the navigation row with the issue label
directly beneath it. Its introduction contains only the centered panel. After
Start, the same logo and issue label move into the gameplay scroll view above
the timer, without duplicating either header element.
The iOS Start screens for Anagram and Midword show only Back in the navigation
row. Puzzle actions appear after Start. Statistics and How to play remain
available on completed puzzles, including older Midword saves without a start time.
Both iOS panels center horizontally and vertically in the full safe-area
viewport, including the space occupied by navigation and titles. The screens
name that coordinate space, and `GameStartContainer` balances the header height
with bottom padding. When a panel cannot fit between the fixed header and the
viewport edge, it starts below the header and scrolls instead of overlapping it.
The panel uses the same Outfit/AppFont heading, body, detail, and Start-button
styles, square corners, and game-specific semantic colors. Midword includes its
answer length and unlimited-guess guidance. Only pressing Start reveals a new
puzzle. Short viewports and larger text scroll naturally instead of clipping the
panel. Active gameplay retains its existing board and dock placement.

On web, the current header and introduction render immediately during access
checks and cold puzzle fetches; Start stays disabled and the panel is marked
busy until the puzzle and access are ready. The issue label reserves its line
until the number is known. Valid cached puzzles and account-scoped progress
hydrate synchronously, so background revalidation does not replace an
introduction, running game, or completion with loading content. Optional Anagram
first-release metadata loads independently of the puzzle. Changing the account
or puzzle date remounts the game state so another game's content cannot flash.


## Active play timing

On iOS and web, Anagram and Midword use Anagram's stopwatch icon and bold,
compact elapsed time, centred together in each game's accent colour. The
display uses `m:ss` under an hour and `h:mm:ss` from one hour onward. Hint penalties sit
below the timer so they do not shift it horizontally.

New Quick Crossword, Weekly Crossword, Anagram, and Midword attempts on iOS
and web record cumulative active play in the optional
`activePlayMilliseconds` field. Crosswords start timing when the grid becomes
playable. Anagram and Midword start with the Start button. The clock pauses
when the game leaves the foreground or a blocking overlay is open and resumes
when the player can continue. Gameplay saves, pauses, and completions
checkpoint the accumulated time. Hint penalties remain separate from the
recorded duration.

Crossword saves without the timing field and existing wall-time attempts use their
original timestamp-based calculation. Quick's last 14 release days and
Weekly's two most recent releases can contain both kinds of solve time as
older results age out of the average. Completion, history, sharing, and
analytics use the same timing source.

Unfinished progress conflicts keep the higher cumulative duration, since two
snapshots may cover the same play. The selected completion owns its duration.
Same-outcome copies of the same completion can supply a missing duration.
Deploy `20261206204500_track_active_play_time.sql` before releasing clients so
cross-device merges use the saved active duration for timed scoring.


## Decifr first-visit instructions

On iOS and web, the first playable Decifr entry automatically opens How to Play.
Loading, unavailable puzzles, and blocked archive routes do not consume this
introduction. Dismissing the rules acknowledges them locally and then shows a
popover/tooltip anchored to the info button: “Tap here anytime for the rules and
scoring.” Dismissing that hint acknowledges it separately. These flags belong to
the installation/browser, across accounts and puzzle dates. An interrupted rules
presentation remains eligible; an undismissed hint can resume on a later visit
without reopening the rules. Manual rules remain available and do not replay an
acknowledged hint. The web menu and other dialogs hide the hint; iOS waits for
popover dismissal before opening a requested sheet. Restored completion sheets
take precedence over the hint, which appears after they close. Debug practice
screens do not automatically start this daily-game introduction.
