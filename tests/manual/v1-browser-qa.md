# v1 Browser QA Record

---

## Current status — 2026-08-04 (read this first)

This block is the authoritative summary. The dated run records below are the
evidence they are drawn from, newest work appearing in the UX Polish sections.

### Completed

| Phase | Status |
|---|---|
| v1 Tasks 1–20 | COMPLETE |
| Premium Tabletop 3D Card | COMPLETE |
| Gyro Float System | COMPLETE (device certification still pending) |
| Editorial Visual Redesign Tasks 1–11 | COMPLETE |
| v1 Task 21 (secondary menu, complete and error UI) | COMPLETE |
| v1 Task 23 (card keyboard, focus, ARIA) | COMPLETE |
| v1 Task 24 (final QA gate, incl. the reduced Task 22 items) | COMPLETE |
| UX Polish Phase 1 (A–E) | COMPLETE |
| **UX Polish F-1** — Card ratio parameterised | **COMPLETE** |
| **UX Polish F-2** — shared card-back ornaments | **COMPLETE** |
| **UX Polish F-3** — container-relative card-back typography | **COMPLETE** |
| **Deck depletion** — deck thins as the pool empties | **COMPLETE** |
| **Release Prep batch 1** (R-1 repo prep, R-4 brand-free SEO) | **COMPLETE** |
| **Release Prep batch 2** (R-2 licensing, R-3 manifest, R-5 README) | **COMPLETE** |
| **App Icon** — full icon set, generated and integrated | **COMPLETE** |

v1 Task 22 was closed by reviewer decision: no `styles/responsive.css` was
created and no existing media query was rewritten; its two remaining
acceptance items were folded into Task 24.

### Key production facts

- **Automated suite: `481` passed, `0` failed, `0` skipped, `0` todo.**
  (`431` → `442` R-1/R-4 → `453` deck depletion → `466` R-2/R-3/R-5 →
  `481` App Icon.)
- **The app icon set is complete and integrated.** A gold heart with the
  speech bubble cut out of it as negative space, on a full-bleed
  `#0A2035` plate. `tools/build-icons.mjs` generates the vector master and
  every raster from one geometry definition; PNGs use colour type 2, so they
  cannot carry an alpha channel and opacity is guaranteed by the format.
  Measured mark boxes: `320×280` / `264×232` / `120×106` / `112×98`, all
  centred to within a pixel. The maskable icon's ink reaches `144.7px`
  against a `204.8px` safe radius — **29.3% clearance**.
  `assets/icons/conversation-mark.svg` was **not touched** and its SHA-256 is
  now pinned by test, because `styles/card.css` masks it and the
  protected-file audit would not catch an edit.
- **The deck thins as the question pool empties.** The DOM keeps a fixed
  **8** proxy cards — none are ever added or removed — and the Renderer
  derives a visible depth of `ceil(remaining × 8 ÷ 20)`, clamped to `0…8`.
  The measured twenty-question sequence is
  `8, 8, 7, 7, 6, 6, 6, 5, 5, 4, 4, 4, 3, 3, 2, 2, 2, 1, 1, 0`: never rising,
  never dropping more than one layer per step. The card in hand is not counted
  twice, so the deck reaches `0` exactly as the last question turns face up.
  `complete` holds `0`. **Restart returns to a full 8 immediately**, on entry
  to `shuffling`, so the shuffle animates a complete deck.
- **DOM topology is still 3 Home Hero / 8 deck proxies / 1 active card.**
  Proxies retire from index 0 upward, so the fully decorated top card is the
  last to go. All 8 stay `pointer-events: none`, `aria-hidden="true"` and
  non-focusable at every depth.
- **Depth is attribute-led, never inline.** The Renderer writes
  `data-deck-depth` and `data-deck-layer`; the stylesheet owns opacity. No
  inline `opacity` or `transform` is set, so GSAP's end-of-animation
  `clearProps` cannot wipe the retirement. No new runtime owner was added.
- **Standard motion fades over `320ms`**, armed only on the six dealt statuses
  (`readyToDraw`, `drawing`, `cardBack`, `flipping`, `cardFront`,
  `discarding`) so it never fights the GSAP-driven entrance or shuffle.
  **Reduced motion resolves to `transition-property: none`, `0s`** and snaps
  straight to the correct layer count. Thickness cannot change mid-animation:
  the reducer only alters `remainingIds` on `*_COMPLETED`.
- **Home Hero horizontal share is `60.5%`** at 390 × 844, against the Final
  Visual Reference's `58.5%` — a `+2.0` percentage-point gap, down from
  `72.2%` before the polish work. The Home Card uses `--card-ratio: 0.62`.
- **The gameplay Table keeps the approved `3 : 4` ratio.** It sets no
  `--card-*` override and runs the `aspect-ratio: var(--card-ratio, 3 / 4)`
  default. Card sizes stay `204.48 × 272.64` / `265.20 × 353.60` /
  `300 × 400`, and the `26px` reading endpoint is unchanged.
- **Card-back typography is container-relative.** `.card-root` is an
  `inline-size` container; the brand line is `clamp(0.75rem, 6.9cqw, 1.35rem)`
  and the sub-line `clamp(0.4rem, 2.8cqw, 0.62rem)`, calibrated so the Table
  card at 390 keeps its approved `18.30px` / `7.43px` rendering.
- **Below a `155px` card width the central gold ring is hidden** by
  `@container (max-width: 155px)`. Under that width the type sits on its
  readability floor and stops scaling with the Card, so the decorative ring
  stands down rather than crowding the wordmark. This only occurs under heavy
  browser zoom; no text clips or wraps there.
- The card back carries the reference ornaments on **both** screens: the
  Chinese sub-line 家庭互動對話卡牌, the central gold ring, four distinct
  corner glyphs and a top-lit navy gradient.
- Home may set exactly one Card custom property (`--card-ratio`), enforced by
  test; Home CSS may not style any Card anatomy selector.

### Known non-blocking follow-up

- **The Question Face still uses viewport-relative sizing**
  (`styles/card.css`, the rules from roughly line 388 onward). This is a
  deliberate deferral, **not a defect**: the Question Face renders only on the
  Table, whose ratio and widths are unchanged, and it passed every check at
  320 × 568, 390 × 844, 768 × 1024, 1440 × 900 and at 200% zoom, with no
  clipping, no unintended wrapping and a complete gameplay flow. Converting it
  to `cqw` for consistency with the card back is a future technical
  improvement and does not block release.

### Still blocked or unverified

- **Final Visual Match: ASSET PENDING.** The four approved editorial
  background files remain absent, so the CSS fallback is still active and the
  photographic leaf shadow and curved plinth cannot be reproduced. No
  placeholder has been created, and production emits no asset request or 404.
- **Cross-browser certification: PENDING.** Firefox, Edge and desktop Safari
  are unavailable in this environment.
- **Physical-device certification and the 60fps performance gate: PENDING.**
  No iOS or Android device and no performance-trace capability here.
- Canonical screenshots were never captured; the QA pane does not composite
  frames, so all evidence is recorded as measured values.

### Protected-file baseline

`tests/manual/visual-redesign-protected-hashes.json` holds 19 entries and the
full audit passes. Two files were re-baselined with reviewer approval; the
other 17 have never changed.

| File | Before F-1 | After F-1/F-2 | After F-3 |
|---|---|---|---|
| `styles/card.css` | `36a1d844…ac8aad75` | `e9046559…885b3f46` | `d9eee710…576009db` |
| `src/ui/cardView.js` | `81cb6667…10daa230` | `2fc1198e…7a3c3648` | `2fc1198e…7a3c3648` (unchanged in F-3) |

### Release Preparation status

| Batch | Scope | Status |
|---|---|---|
| R-1 | `.gitignore`, theme-color, sub-path compatibility, allowlist draft | COMPLETE |
| R-4 | Brand-free, URL-free SEO metadata | COMPLETE |
| R-2 | `LICENSE.md`, `NOTICE.md`, GSAP notices preserved | COMPLETE |
| R-3 | `manifest.webmanifest`, no service worker | COMPLETE |
| R-5 | `README.md` | COMPLETE |
| R-3 icons | App icon set, generated and wired into manifest and document | COMPLETE |
| R-6…R-9 | Git init, GitHub repo, Actions workflow, Pages, canonical/OG | **NOT STARTED — needs explicit approval** |

**No version-control operation has ever been performed on this project.**
There is no `.git` directory, no remote, no workflow and no deployment.

### Next phase

Deployment enablement (R-6…R-9), which is gated on reviewer approval for Git
and GitHub operations, plus the outstanding brand name, background assets and
app-icon artwork.

---

## Run information

| Field | Value |
|---|---|
| Date | 2026-07-28 |
| Task | Task 1 — Project Shell, Local Preview, and Pinned GSAP |
| Preview URL | `http://localhost:4173` |
| Operator | Codex |

## Task 1 checks

| Check | Device / viewport | Browser | Result | Evidence |
|---|---|---|---|---|
| `index.html` returns HTTP 200 | Local desktop / 1280 × 720 | Codex in-app browser | PASS | HTTP check returned `200`, `text/html; charset=utf-8`, 825 bytes |
| Browser console has no Task 1 error | Local desktop / 1280 × 720 | Codex in-app browser | PASS | Browser log query returned zero warnings and zero errors after reload |
| `window.gsap.version` is `3.12.5` | Local desktop / 1280 × 720 | Codex in-app browser | PASS | Runtime version guard completed and exposed `data-gsap-version="3.12.5"` |
| Original conversation SVG is visible | Local desktop / 1280 × 720 | Codex in-app browser | PASS | Image loaded, locator was visible, rendered size was `64 × 64` |
| Shell reports runtime ready | Local desktop / 1280 × 720 | Codex in-app browser | PASS | `data-runtime-status="ready"`, `aria-busy="false"`, text「基礎載入完成」 |

## Task 2 run information

| Field | Value |
|---|---|
| Date | 2026-07-28 |
| Task | Task 2 — CSS Design Tokens and Global Layout Foundation |
| Preview URL | `http://localhost:4173` |
| Operator | Codex |

## Task 2 checks

| Check | Device / viewport | Browser | Result | Evidence |
|---|---|---|---|---|
| Token and base stylesheets load in order | Local preview | Codex in-app browser | PASS | CSSOM listed `tokens.css`, then `base.css`; both HTTP resources loaded without console errors |
| Mobile layout has no horizontal overflow | 320 × 568 | Codex in-app browser | PASS | Viewport and document scroll width were both `320px`; inline padding resolved to `20px` |
| Common phone layout remains stable | 390 × 844 | Codex in-app browser | PASS | Viewport and document scroll width were both `390px`; runtime remained ready |
| Tablet foundation remains single-container | 768 × 1024 | Codex in-app browser | PASS | Viewport and document scroll width were both `768px`; screen used the available width |
| Desktop content width is bounded | 1440 × 900 | Codex in-app browser | PASS | `.screen` resolved to `960px` wide and was centered from `x=240px` to `x=1200px` |
| Brand base colors resolve from tokens | All Task 2 viewports | Codex in-app browser | PASS | Body background was `rgb(6, 21, 34)` (`#061522`) and text was `rgb(247, 242, 232)` (`#F7F2E8`) |
| System font fallback is available | All Task 2 viewports | Codex in-app browser | PASS | Computed stack was `Inter`, `Noto Sans TC`, `system-ui`, platform UI fonts, then `sans-serif`; no web-font request exists |
| Focus foundation remains visible | CSSOM and contrast audit | Codex in-app browser | PASS | `:focus-visible` uses a `2px` gold outline with `3px` offset; no outline-removal rule exists; gold/navy contrast was `7.77:1` |
| Card sizing contract is reserved | All Task 2 viewports | Codex in-app browser | PASS | `--card-width` resolved to `min(76vw, 330px)` and `--card-aspect-ratio` to `3 / 4` |
| Browser console is clean | All Task 2 viewports | Codex in-app browser | PASS | Console query returned zero warnings and zero errors |

## Task 8 run information

| Field | Value |
|---|---|
| Date | 2026-07-28 |
| Task | Task 8 — Branded Home Screen |
| Preview URL | `http://localhost:4173` |
| Operator | Codex |
| Initial screenshot | `tests/manual/screenshots/2026-07-28-task-8-home-390x844.jpg` |

## Task 8 checks

| Check | Device / viewport | Browser | Result | Evidence |
|---|---|---|---|---|
| Exact brand copy and semantic hierarchy | 390 × 844 | Codex in-app browser | PASS | DOM snapshot contained one level-1 heading, the exact English subtitle, three exact statement lines, and one native button named「開始對話」 |
| Static card-stack brand visual | 390 × 844 | Codex in-app browser | FAIL — superseded | Functional structure passed, but later Visual QA found a `148 × 198px` outline-only stack with no complete Card Back anatomy |
| Small-phone layout does not clip | 320 × 568 | Codex in-app browser | PASS | Document and viewport were both `320 × 568`; no horizontal or vertical overflow; CTA bottom was `544px`, leaving the required `24px` bottom clearance |
| Common-phone composition remains balanced | 390 × 844 | Codex in-app browser | FAIL — superseded | No overflow, but the small Hero created excessive empty space between copy, cards, and CTA |
| Tablet layout remains centered | 768 × 1024 | Codex in-app browser | PASS | No overflow; 3:4 stack rendered at `176 × 234.66px`; CTA remained `320px` wide and centered |
| Desktop content width stays bounded | 1440 × 900 | Codex in-app browser | PASS | `.screen` remained `960px` wide from `x=240px` to `x=1200px`; no horizontal or vertical overflow |
| CTA is accessible and has keyboard focus treatment | 390 × 844 | Codex in-app browser | PASS | Native `button[type="button"]` had `tabIndex=0`, `52px` height, and keyboard-focused `:focus-visible` resolved to a `2px` gold outline with `3px` offset |
| Decorative content is hidden from assistive technology | 390 × 844 | Codex in-app browser | PASS | Static stack wrapper used `aria-hidden="true"`; brand copy remained real DOM text |
| Home is the only visible product screen | All Task 8 viewports | Codex in-app browser | PASS | No `nav` or `[data-screen="table"]` node exists; CTA activation remains intentionally unwired until the planned integration task |
| System-font strategy remains dependency-free | 390 × 844 | Codex in-app browser | PASS | CSSOM contained zero `@font-face` rules and loaded only `tokens.css`, `base.css`, then `home.css` |
| Browser console is clean | All Task 8 viewports | Codex in-app browser | PASS | Console query returned zero warnings and zero errors after each reload |
| HTML, CSS, SVG, GSAP, and module assets load | Local preview | Static server HTTP checks | PASS | `/`, both existing CSS files, `home.css`, the SVG, GSAP, and `src/main.js` all returned HTTP 200 with expected MIME types |
| Existing automated suite remains green | Local Node 20+ | `npm.cmd test` | PASS | 58 tests passed, 0 failed, 0 skipped, 0 todo |

## Task 8 Visual QA revision run information

| Field | Value |
|---|---|
| Date | 2026-07-28 |
| Task | Task 8 Visual QA revision — Card Back Hero |
| Preview URL | `http://localhost:4173` |
| Operator | Codex |
| Final screenshot | `tests/manual/screenshots/2026-07-28-task-8-home-visual-revision-390x844.jpg` |

## Task 8 Visual QA revision checks

| Check | Device / viewport | Browser | Result | Evidence |
|---|---|---|---|---|
| Card Back Hero is the first-screen focal point | 390 × 844 | Codex in-app browser | PASS | Stack increased from `148 × 198px` to `296 × 395px`; rotated front-card bounds were approximately `310 × 405px` |
| Front Card Back has complete brand anatomy | 390 × 844 | Codex in-app browser | PASS | Solid navy card rendered two `1px` gold frames, four geometric corner ornaments, the existing conversation mark, serif「我們還沒聊過」and restrained English subbrand |
| Card material reads as a physical premium card | 390 × 844 | Codex in-app browser | PASS | Low-opacity radial and cross-grain repeating layers created paper texture; front edge used a 4px dark thickness and four-part environment shadow |
| Rear cards create real stack depth | 390 × 844 | Codex in-app browser | PASS | Three solid 3:4 Card Backs retained `-5deg`, `2deg`, `7deg`; rear cards used different translation, scale, brightness, border opacity, and shadow depth |
| Vertical rhythm is compact and balanced | 390 × 844 | Codex in-app browser | PASS | Statement-to-front-card and front-card-to-CTA gaps were both approximately `77px`, replacing the previous large empty bands |
| CTA matches the Card Back material language | 390 × 844 | Codex in-app browser | PASS | CTA became a `296 × 54px` navy control with double gold hairline, side rules, physical shadow, and exact「開始對話」label |
| Small-phone composition remains usable | 320 × 568 | Codex in-app browser | PASS | No overflow; compact Hero remained 3:4, neighboring gaps were approximately `42px`, CTA was `280 × 48px`, and bottom clearance remained `24px` |
| Tablet composition remains centered | 768 × 1024 | Codex in-app browser | PASS | No overflow; front-card bounds were approximately `345 × 451px`, CTA remained centered, and both vertical gaps were approximately `121px` |
| Desktop container and rhythm remain bounded | 1440 × 900 | Codex in-app browser | PASS | `.screen` remained `960px` wide and centered; no overflow; Hero/CTA gaps were approximately `61px` |
| Copy, semantics, and Task boundary remain unchanged | 390 × 844 | Codex in-app browser | PASS | Exact fixed copy remained; one `h1`; native `button[type="button"]` with `tabIndex=0`; no navigation or table screen |
| Keyboard focus treatment remains visible | 390 × 844 | Codex in-app browser | PASS | Keyboard focus produced `2px` solid gold outline with `3px` offset; CTA activation left the unwired home screen intact |
| Browser runtime and assets remain healthy | All revision viewports | Codex in-app browser | PASS | Console returned zero warnings/errors; required HTML, CSS, SVG, GSAP, and module resources returned HTTP 200 |
| Existing automated suite remains green | Local Node 20+ | `npm.cmd test` | PASS | 58 tests passed, 0 failed, 0 skipped, 0 todo |

## Notes

- This record currently covers Tasks 1, 2, and 8.
- Task 8 adds only the formal home presentation layer. CTA-to-Controller wiring, the table, card components, animation, and gestures remain outside this run.
- The initial Task 8 screenshot is retained as pre-revision evidence; the Visual QA revision screenshot is the current revision render.
- Both Task 8 screenshots are browser-captured JPEG files stored inside the project at the paths recorded above.
- HTTP checks also passed for `src/main.js`, GSAP, and SVG with correct MIME types.
- Missing files returned 404, encoded traversal returned 403, and HEAD returned 200.

## Task 9 run information

| Field | Value |
|---|---|
| Date | 2026-07-29 |
| Task | Task 9 — Production Gameplay Table Shell and Interaction Mounts |
| Preview URL | `http://localhost:4173` |
| Operator | Codex |
| Phone screenshot | `tests/manual/screenshots/2026-07-29-task-9-gameplay-table-390x844.png` |
| Desktop screenshot | `tests/manual/screenshots/2026-07-29-task-9-gameplay-table-1440x900.png` |

## Task 9 checks

| Check | Device / viewport | Browser | Result | Evidence |
|---|---|---|---|---|
| Production table is hidden on initial load | 390 × 844 | Codex in-app browser | PASS | Home was visible, table was hidden, and runtime status was `ready` after the QA-only display state was removed |
| Production mount contract is complete | Static DOM + Node test | Node 24 / Codex in-app browser | PASS | `getDom()` resolved every required mount; a missing selector throws the exact selector-specific error |
| Deck shell uses eight decorative proxies | All Task 9 viewports | Codex in-app browser | PASS | Exactly 8 `[data-deck-proxy]` nodes were present, every proxy was `aria-hidden="true"`, and none contained a Question ID |
| Shared Card and Tabletop presentation is reused | 390 × 844 and 1440 × 900 | Codex in-app browser | PASS | Deck proxies used the existing Card Root / Lift / Float / Tilt / Inner / Card Back / Edge classes on the existing static Editorial Tabletop |
| Gesture-first production surface has no QA controls | Static DOM + browser accessibility tree | Node 24 / Codex in-app browser | PASS | No next, reshuffle, previous, flip, gyro, reduced, Card Back, Edge, or Question Face action control exists in production |
| Only the deck is a new focusable gameplay control | 390 × 844 | Codex in-app browser | PASS | Table contained one focusable element, the native deck button named `牌堆，點一下洗牌` |
| Keyboard focus remains visible | 390 × 844 | Codex in-app browser | PASS | Keyboard focus resolved to a `2px` solid navy outline with an `8px` offset |
| Small-phone shell fits without scrolling | 320 × 568 | Codex in-app browser | PASS | Viewport and document were both `320 × 568`; deck was `204.47 × 272.63px`; hint bottom was `544px` |
| Common-phone shell keeps the deck central | 390 × 844 | Codex in-app browser | PASS | Viewport and document were both `390 × 844`; deck was `265.19 × 353.58px`; aspect ratio was `0.75` |
| Tablet shell stays centered | 768 × 1024 | Codex in-app browser | PASS | Viewport and document were both `768 × 1024`; deck was `300 × 400px`; no overflow |
| Desktop table remains bounded | 1440 × 900 | Codex in-app browser | PASS | `.screen` remained `960px` wide at `x=240px`; deck was `300 × 400px`; no overflow |
| Browser console remains clean | All Task 9 viewports | Codex in-app browser | PASS | Console query returned zero warnings and zero errors |
| Task 9 resources load locally | Local preview | HTTP asset checks | PASS | HTML, Table CSS, Controls CSS, shared Card CSS, Tabletop CSS, `dom.js`, `main.js`, SVG, and local GSAP returned HTTP 200 |
| Full automated suite remains green | Local Node 24 | `npm.cmd test` | PASS | 218 tests passed, 0 failed, 0 skipped, 0 todo |

## Task 9 scope note

- Screenshots were captured by temporarily displaying the already-present hidden table section in the browser QA run; the final production file restores Home as the initial screen and contains no query switch or QA control.
- Task 9 adds mounts and presentation only. Reveal, Flip binding, swipe/drag, discard/next, Controller wiring, keyboard gameplay binding, and the secondary menu remain unimplemented.

## Task 10 run information

| Field | Value |
|---|---|
| Date | 2026-07-29 |
| Task | Task 10 — Gameplay Active Card Mount Using Shared Premium Presentation |
| Preview URL | `http://localhost:4173` |
| Operator | Codex |

## Task 10 checks

| Check | Device / viewport | Browser | Result | Evidence |
|---|---|---|---|---|
| Active-card adapter mounts one shared Card | Fake DOM + 390 × 844 fixture | Node 24 / Codex in-app browser | PASS | Mount contained exactly one `.card-root` with Contact Shadow, Lift, Float, Tilt, Inner, Card Back, Question Face, and 4 shared edges |
| Repeated mounting remains idempotent | Fake DOM | Node 24 | PASS | The same container reused the same frozen Card refs, called the shared creator once, and retained one child |
| Production active Card is not decorative | Fake DOM + Question Face fixture | Node 24 / Codex in-app browser | PASS | Root had no `aria-hidden`, role, or tabindex; interactive semantics remain owned by later interaction tasks |
| Question mapping reuses shared renderer | Fake DOM | Node 24 | PASS | ID formatting, category labels, safe text, Level 1/3/5, five SVG stars, and readable difficulty labels came from existing `renderCard()` |
| All local questions render through stable nodes | 320 × 568 | Codex in-app browser | PASS | All 20 validated questions kept one 3:4 Card, one root, correct active-star count, and no Question Face or horizontal overflow |
| Near-limit question remains inside content area | 320 × 568 | Codex in-app browser | PASS | 53-character fixture used `188 × 193px` question content area; Question remained before divider and face scroll/client dimensions matched |
| Static Card Back orientation remains correct | 390 × 844 | Codex in-app browser | PASS | Initial orientation was 0°, Card Back was visible, hierarchy was complete, and shared card measured `257.39 × 343.19px` |
| Static Question Face orientation remains correct | 390 × 844 | Codex in-app browser | PASS | Level 3 face rendered at 180°, both surfaces retained hidden backfaces, and no duplicate Card existed |
| Homepage presentation remains isolated | 390 × 844 | Codex in-app browser | PASS | Home remained initial screen with three `aria-hidden` shared Hero cards, no Hero focus/runtime, and hidden table |
| Adapter remains presentation-only | Static dependency audit | Node 24 | PASS | No Controller, Session, repository, GSAP, Device Orientation, event listener, or `renderCard` dependency exists in `gameplayCard.js` |
| Browser console remains clean | Fixture and production Home | Codex in-app browser | PASS | Console query returned zero warnings and zero errors |
| Required resources load locally | Local preview | HTTP asset checks | PASS | Production HTML, `gameplayCard.js`, `cardView.js`, `dom.js`, Card/Tabletop CSS, and development fixture resources returned HTTP 200 |
| Automated regression remains green | Local Node 24 | `npm.cmd test` | PASS | 224 tests passed, 0 failed, 0 skipped, 0 todo |

## Task 10 scope note

- Browser QA temporarily routed the development-only Premium fixture through `mountGameplayCard()` and restored the fixture byte-for-byte afterward.
- `main.js` intentionally does not mount the active Card yet; the production composition root remains assigned to the later integration task.
- Task 10 does not own the Gameplay Header responsive wordmark or state-driven status/hint copy, so both observations remain unchanged for their planned CSS/renderer owners.
- No reveal, Flip binding, Gyro/Idle runtime, gesture, Controller, Session, repository, Question cache, visible navigation control, or Task 11 renderer was added.

## Task 13 run information

| Field | Value |
|---|---|
| Date | 2026-07-29 |
| Task | Task 13 — GSAP Deck Entrance Animation |
| Production URL | `http://localhost:4173/` |
| Development-only QA URL | `http://localhost:4173/tests/manual/deck-entrance-fixture.html` |
| Operator | Codex |

## Task 13 checks

| Check | Device / viewport | Browser | Result | Evidence |
|---|---|---|---|---|
| Fixed entrance contract is deterministic | Node 24 | `node --test` | PASS | Eight proxy tweens use literal stack transforms, `0.045s` start offsets, `0.585s` duration, `power3.out`, and `back.out(1.15)` on the top card; the timeline duration is exactly `0.9s` |
| Invalid proxy counts fail before animation | Node 24 | `node --test` | PASS | Missing, 0, 7, and 9-card inputs throw `RangeError("enterDeck requires 8 stack cards")` |
| Cards enter sequentially without a final snap | 390 × 844 | Codex in-app browser | PASS | A running-state sample showed distinct per-card opacity and transforms; the final sample returned all eight cards to the fixed CSS stack with no layout shift |
| Completion clears temporary compositor styles | 390 × 844 | Codex in-app browser | PASS | Every proxy ended with empty inline transform/opacity/will-change, computed opacity `1`, computed fixed stack transforms, and `will-change: auto` |
| Interrupt resolves into the same stable state | Node 24 | `node --test` | PASS | `onInterrupt` uses the same idempotent cleanup path as `onComplete` and resolves the Promise once |
| Animation cannot replay from deck input while entering | 390 × 844 | Codex in-app browser | PASS | The production deck button was disabled throughout the fixture's running state, retained exactly eight proxies, then enabled only after completion; the animation module installs no input listener |
| Common-phone layout remains contained | 390 × 844 | Codex in-app browser | PASS | Deck measured `265.19 × 353.58px`; document and viewport widths were both `390px`; no horizontal or vertical overflow |
| Desktop layout remains bounded | 1440 × 900 | Codex in-app browser | PASS | Deck measured `300 × 400px`, centered from `x=570px` to `x=870px`; document and viewport were both `1440 × 900` |
| Production initial screen remains unchanged | 390 × 844 and 1440 × 900 | Codex in-app browser | PASS | Home remained visible, table remained hidden, runtime was ready, and `motion.css` loaded without starting the entrance animation |
| Production and clean QA consoles remain healthy | 390 × 844 and 1440 × 900 | Codex in-app browser | PASS | Fresh production and development-only QA tabs returned zero warnings and zero errors |
| Required Task 13 resources load locally | Local preview | HTTP checks | PASS | `motion.css`, `deckAnimations.js`, the development-only fixture, Table/Card CSS, local GSAP 3.12.5, and production HTML returned HTTP 200 |
| Full automated regression remains green | Local Node 24 | `npm.cmd test` | PASS | 243 tests passed, 0 failed, 0 skipped, 0 todo |

## Task 13 scope note

- The QA fixture embeds the actual production `index.html`, temporarily reveals its existing table/deck mounts, and invokes the real `enterDeck()` with local GSAP 3.12.5. It does not duplicate the Gameplay DOM or enter the production dependency graph.
- Production `main.js` remains intentionally unwired for gameplay; Task 20 still owns Session, Controller, Renderer, Controls, Animation Context, and Motion Gate composition.
- Task 13 adds only the entrance function, motion stylesheet baseline, stylesheet loading, tests, and QA evidence. It does not implement shuffle, draw, Flip binding, gestures, keyboard gameplay, or secondary actions.

## Task 14 run information

| Field | Value |
|---|---|
| Date | 2026-08-01 |
| Task | Task 14 — Physical Two-Pass Shuffle Animation |
| Production URL | `http://localhost:4173/` |
| Development-only QA URL | `http://localhost:4173/tests/manual/deck-shuffle-fixture.html` |
| Operator | Codex |

## Task 14 checks

| Check | Device / viewport | Browser | Result | Evidence |
|---|---|---|---|---|
| Six-stage choreography is recognizable | 390 × 844 at 0.5× plus paused phase samples | Codex in-app browser | PASS | Samples at 0.20s, 0.55s, 1.10s, 1.55s, 2.00s, 2.50s, and 3.00s showed fan, first split, first interleave, collect, reversed split, second interleave, and center settle; no stage used random shake |
| Timeline contract is deterministic | Node 24 | `node --test` | PASS | Fixed labels end at 3.2s; both passes use `0.055s` interleave stagger, fixed odd/even offsets, and literal z-order updates |
| Invalid proxy counts fail before animation | Node 24 | `node --test` | PASS | Missing, 0, 7, and 9-card inputs throw `RangeError("shuffleDeck requires 8 stack cards")` |
| Stable end state comes from production CSS | 390 × 844 and 1440 × 900 | Codex in-app browser | PASS | All 8 proxies returned to Task 9 fixed transforms with computed opacity `1`, computed `will-change: auto`, and no inline transform, opacity, will-change, or z-index |
| Complete and interrupt cannot leave a pending Promise | Node 24 | `node --test` | PASS | Both callbacks share one idempotent cleanup; duplicate completion resolves once and interruption restores the CSS stack |
| Sequential rerun starts cleanly | 390 × 844 | Codex in-app browser | PASS | Query-driven fixture completed two full passes with 8 proxies, then restored the enabled deck shell and clean inline presentation |
| Interaction lock remains a Controller responsibility | Controller regression + fixture | Node 24 / Codex in-app browser | PASS | Existing pending-animation test permits only one `SHUFFLE_STARTED` and one `shuffleDeck` call; QA fixture disables the deck during its operation and adds no input listener |
| Small-phone transient motion does not create page overflow | 320 × 568 | Codex in-app browser | PASS | During reversed split, proxy bounds stayed within `0.42px...319.58px`; document and viewport widths remained exactly `320px` |
| Common-phone transient motion does not create page overflow | 390 × 844 | Codex in-app browser | PASS | First interleave allowed the approved stage-clipped visual spread while document and viewport widths both remained exactly `390px`; no horizontal scroll appeared |
| Desktop motion stays centered and bounded | 1440 × 900 | Codex in-app browser | PASS | Reversed split bounds stayed within `506.45px...933.55px`; document and viewport remained exactly `1440 × 900` |
| Production initial screen remains unchanged | 390 × 844 | Codex in-app browser | PASS | Home remained visible, table remained hidden, 8 deck proxies had no transient inline animation state, and Task 14 did not start automatically |
| Production and fixture consoles remain healthy | 320 × 568, 390 × 844, and 1440 × 900 | Codex in-app browser | PASS | Fresh production and fixture runs returned zero warnings and zero errors |
| Required Task 14 resources load locally | Local preview | HTTP checks | PASS | Production HTML, local GSAP 3.12.5, `deckAnimations.js`, and both development-only fixture resources returned HTTP 200 |
| Full automated regression remains green | Local Node 24 | `npm.cmd test` | PASS | 248 tests passed, 0 failed, 0 skipped, 0 todo |

## Task 14 scope note

- The shuffle operates only on Task 9's 8 `aria-hidden` presentation proxies; it neither reads nor writes Question IDs, Domain order, State, Controller, Renderer, announcements, or active Premium Card DOM.
- The development-only fixture imports the real production animation module and reuses the real production Table/Card DOM inside `index.html`. It does not enter the production dependency graph or add production QA controls.
- Task 20 still owns production composition. The fixture validates the raw animation while the existing Controller test validates the one-operation lock; their final combined click path remains a Task 20 integration checkpoint.
- Task 14 does not implement draw/replacement/reset, reduced shuffle binding, gestures, keyboard gameplay, secondary actions, or any Task 15+ behavior.

## Task 15 run information

| Field | Value |
|---|---|
| Date | 2026-08-01 |
| Task | Task 15 — Draw, Replacement, and Reset-to-Deck Animations |
| Production URL | `http://localhost:4173/` |
| Development-only QA URL | `http://localhost:4173/tests/manual/deck-draw-fixture.html` |
| Operator | Codex |

## Task 15 checks

| Check | Device / viewport | Browser | Result | Evidence |
|---|---|---|---|---|
| RED proves the new APIs were absent | Node 24 | `node --test tests/deckAnimations.test.mjs` | PASS | The focused suite failed at ESM import because `drawCard` was not exported; a second CSS-first RED failed because the production active Card had no shared responsive geometry or 26px stable reading offset |
| First draw follows the fixed physical path | 390 × 844 at start, 0.16s, and complete | Node 24 / Codex in-app browser | PASS | Active Card starts over the deck at scale `0.96`, `.card-lift` reaches `-12px` at 0.16s, the stack retreats toward `-10px` and scale `0.96`, then the Card reaches the CSS-owned reading position 26px toward the player at exactly 0.75s |
| Replacement uses the shorter approved path | 390 × 844 | Node 24 / Codex in-app browser | PASS | `replacement:true` uses a 0.14s lift plus 0.48s travel for exactly 0.62s and finishes with one Card Back at orientation `0deg` |
| Reset returns the active Card to the deck | 390 × 844 | Node 24 / Codex in-app browser | PASS | The 0.3s reset moves the active root to deck center while scaling to `0.72` and fading to 0; the fixture then hides the renderer-owned mount and every animation-owned inline property is clear |
| Shared active Card remains singular | 320 × 568, 390 × 844, and 1440 × 900 | Codex in-app browser | PASS | Every run contained exactly one production `.card-root`; no deck proxy was cloned or promoted into the active Card |
| Card Back remains the initial face | Start, midpoint, completion, replacement | Codex in-app browser | PASS | `--card-orientation` remained `0deg`, both surfaces retained `backface-visibility:hidden`, and no Question Face flashed through |
| Renderer-owned stable state is restored | Completion and interrupt | Node 24 / Codex in-app browser | PASS | Root and Lift had no transient inline transform, opacity, or will-change; all 8 proxies retained only their Task 9 stack custom properties |
| Interrupt resolves deterministically | 390 × 844 at 0.2s | Node 24 / Codex in-app browser | PASS | Killing the raw timeline emitted the fixture interrupt marker, resolved its Promise, restored Card Back orientation, and cleared active/stack transient presentation |
| Sequential rerun starts cleanly | 390 × 844, 2 runs | Node 24 / Codex in-app browser | PASS | The second invocation completed with one active root, clean Root/Lift inline state, and no duplicate timeline owner or DOM |
| Small-phone draw remains contained | 320 × 568 | Codex in-app browser | PASS | Deck and active Card were `204.47 × 272.63px`; active bottom was `403.14px`, document and viewport were both `320 × 568`, and the 26px reading offset caused no overflow |
| Common-phone draw preserves physical scale | 390 × 844 | Codex in-app browser | PASS | Deck and active Card were both `265.19 × 353.58px`; the active Card final Y was exactly 26px below the deck and document width remained 390px |
| Desktop draw remains bounded | 1440 × 900 | Codex in-app browser | PASS | Deck and active Card remained `300 × 400px` within the 960px screen; final Y offset was 26px and document matched the viewport |
| Production initial Home remains unchanged | 390 × 844 | Codex in-app browser | PASS | Home remained visible, Table hidden, all 3 Hero cards remained decorative shared Cards, and the production active Card remained hidden |
| Production contains no QA controls or fixture imports | Static dependency audit | Node 24 | PASS | No fixture/data-QA import exists under `src`, `styles`, or `index.html`; no Next, Previous, Reshuffle, Flip, Card Back, Question Face, Gyro, or Reduced QA control was found |
| Browser console and required resources remain healthy | All Task 15 QA states | Codex in-app browser / HTTP checks | PASS | Browser returned zero warnings and zero errors; production HTML, Table/Card CSS, local GSAP 3.12.5, `deckAnimations.js`, and both draw fixture resources returned HTTP 200 |
| Focused and relevant regression remain green | Local Node 24 | `node --test` | PASS | Task 15 focused geometry and animation suite passed 23/23; Task 9–14, Controller, Premium Flip, Gyro, and Reduced relevant regression passed 104/104 |
| Full automated regression remains green | Local Node 24 | `npm.cmd test` | PASS | 256 tests passed, 0 failed, 0 skipped, 0 todo |

## Task 15 canonical screenshots

- Start: `tests/manual/screenshots/2026-08-01-task-15-draw-start-390x844.png`
- Lift at 0.16s: `tests/manual/screenshots/2026-08-01-task-15-draw-lift-390x844.png`
- Stable Card Back: `tests/manual/screenshots/2026-08-01-task-15-draw-final-390x844.png`
- Desktop stable Card Back: `tests/manual/screenshots/2026-08-01-task-15-draw-final-1440x900.png`

## Task 15 scope note

- `drawCard()` and `resetDeck()` animate only the existing 8 decorative proxies and the Task 10 shared active Card. They do not read Question data, dispatch actions, change Domain state, write announcements, or choose the next Card.
- Draw translation is split correctly: `.card-root` owns temporary origin/scale, `.card-lift` owns the physical 12px lift, `.card-inner` remains untouched at Card Back orientation, and the stable 26px reading offset is CSS-owned after cleanup.
- The supporting `--game-card-width` custom property fixes a presentation prerequisite exposed by Task 15: deck and active Card now share the already-approved mobile/desktop geometry instead of the active Card expanding to the full stage width.
- The query-driven iframe fixture imports the real production module and production DOM, remains under `tests/manual/**`, and does not enter the production dependency graph.
- Task 15 does not add Reduced Draw, Premium Flip binding, Gesture discard, keyboard gameplay, secondary menu behavior, `main.js` composition, or any Task 16+ implementation.

## Task 16 run information

| Field | Value |
|---|---|
| Date | 2026-08-01 |
| Task | Task 16 — Premium 3D Flip Integration and Regression |
| Production URL | `http://localhost:4173/` |
| Development-only QA URL | `http://localhost:4173/tests/manual/gameplay-flip-fixture.html` |
| Browser available in this environment | Codex in-app Chromium browser |
| Operator | Codex |

## Task 16 checks

| Check | Device / viewport | Browser | Result | Evidence |
|---|---|---|---|---|
| RED proves the gameplay adapter was absent | Node 24 | `node --test` | PASS | Focused run failed only with `ERR_MODULE_NOT_FOUND` for `gameplayCardAnimations.js`; all 8 pre-existing raw Premium Flip tests passed in the same run |
| Adapter delegates the exact shared Card refs | Fake DOM | Node 24 | PASS | Injected Premium function received the captured `gsap` and the same frozen `CardPresentationElements` object; no Card, face, edge, or star was recreated |
| Standard Flip remains the approved 700ms five-stage timeline | Fake GSAP + rendered browser Card | Node 24 / Codex in-app Chromium | PASS | The adapter produced one existing timeline with Lift, 86° First Rotation, 90° Edge Moment, 180° Reveal, 182.5° settle, and final 180° orientation |
| Ten rapid invocations share one operation | 390 × 844 | Codex in-app Chromium | PASS | Query-driven fixture reported one timeline, one shared Promise, one active `.card-root`, preserved Question content, and preserved deck proxy state |
| Premium end-state cleanup is deterministic | Fake GSAP + 390 × 844 | Node 24 / Codex in-app Chromium | PASS | `finishImmediately()` killed only five active Card visual targets, applied the existing end-state helper, settled the public Promise, and remained at 180° with `will-change:auto` after an additional 850ms |
| Failure preserves the original error and unlocks | Fake GSAP | Node 24 | PASS | A rejected injected Flip restored the Premium end state, rejected with the same `Error` object, and allowed a later invocation |
| Question content is pre-rendered and unchanged | 390 × 844 and 1440 × 900 | Codex in-app Chromium | PASS | The same Question node and text remained from Card Back through Edge and final Question Face; the animation did not import Repository or Renderer |
| Edge Moment has physical thickness without bleed-through | 390 × 844 and 1440 × 900 | Codex in-app Chromium | PASS | Pausing at 0.34s reported exactly 90°; the existing Card Edge was visible while both surfaces retained `backface-visibility:hidden`, with no mirrored Question text |
| Mobile geometry and overflow remain stable | 320 × 568 | Codex in-app Chromium | PASS | Card stayed `204.47 × 272.63px` at start/edge/final; document and viewport remained exactly `320 × 568` |
| Common-phone geometry and overflow remain stable | 390 × 844 | Codex in-app Chromium | PASS | Card stayed `265.19 × 353.58px` at start/edge/final; document and viewport widths remained exactly `390px` |
| Desktop geometry and overflow remain stable | 1440 × 900 | Codex in-app Chromium | PASS | Card stayed `300 × 400px`, centered from `x=570px` to `x=870px`; document matched the `1440 × 900` viewport |
| Production Homepage remains unchanged | 390 × 844 | Codex in-app Chromium | PASS | Home remained visible, Table and active Card remained hidden, all 3 Hero Cards stayed decorative, runtime was ready, and no Flip/Reveal production control existed |
| Production and fixture consoles remain healthy | 320 × 568, 390 × 844, and 1440 × 900 | Codex in-app Chromium | PASS | Fresh production and development-only QA runs returned zero warnings and zero errors |
| Required Task 16 resources load locally | Local preview | HTTP checks | PASS | Production HTML, local GSAP 3.12.5, `gameplayCardAnimations.js`, `cardAnimations.js`, and both development-only fixture resources returned HTTP 200 |
| Focused and relevant regression remain green | Local Node 24 | `node --test` | PASS | Task 16 + raw Premium focused tests passed 16/16; Task 9–15, Controller, Premium Flip, Gyro, Tilt, and Reduced relevant regression passed 144/144 |
| Full automated regression remains green | Local Node 24 | `npm.cmd test` | PASS | 264 tests passed, 0 failed, 0 skipped, 0 todo |
| Firefox desktop check | Not available in the current environment | — | PENDING | No Firefox runtime is connected; no result is claimed |
| Safari / iOS device check | Not available on this Windows host | — | 裝置待驗證 | Recent Safari desktop/iOS real-device checks for flash, mirror, black compositing layers, and transform residue remain required |

## Task 16 scope note

- `bindGameplayCardFlip()` is the standard raw gameplay adapter required by Task 16. Task 18 remains the owner of Reduced Motion runtime selection and the complete `AnimationContext`; no second media-query owner or Reduced Flip was added here.
- The adapter imports only the existing Premium `flipCard()` and `applyCardFlipEndState()`. It owns no DOM query, input listener, Question selection, State, Controller, Renderer, announcement, deck animation, Gyro scheduler, Tilt writer, or composition bootstrap.
- The development-only fixture imports the production adapter and reuses the actual production table, deck, and single active shared Card inside `index.html`. It is not imported by `src/**`, `styles/**`, or production HTML.
- Task 16 does not bind Card click/keyboard input, implement discard or spring-back, add Reduced Motion animation context, or execute any Task 17+ behavior.

## Task 17 run information

| Field | Value |
|---|---|
| Date | 2026-08-01 |
| Task | Task 17 — Directional Discard and Spring-Back Animations |
| Production URL | `http://localhost:4173/` |
| Development-only QA URL | `http://localhost:4173/tests/manual/gameplay-discard-fixture.html` |
| Browser available in this environment | Codex in-app Chromium browser |
| Operator | Codex |

## Task 17 checks

| Check | Device / viewport | Browser | Result | Evidence |
|---|---|---|---|---|
| RED proves the three presentation APIs were absent | Node 24 | `node --test tests/cardAnimations.test.mjs` | PASS | The focused suite failed at ESM import because `discardCard`, `setDragTransform`, and `springBack` were not exported |
| Left and right exit choreography is deterministic | Fake GSAP | Node 24 | PASS | Both directions use signed `1.2 × viewport width`, signed `10deg`, exactly `0.45s`, and `power2.in`; the stack moves from scale `0.96` to `1` in the same timeline |
| Root is the only drag/discard transform owner | Fake GSAP + static audit | Node 24 | PASS | X/rotation writes target only the existing active `.card-root`; `.card-inner` stays at `180deg` and Float/Tilt/Lift are untouched |
| Drag writes are low-overhead and reusable | Fake GSAP | Node 24 | PASS | `setDragTransform()` caches one X and one rotation `quickSetter` per Root/GSAP pair and rejects non-finite values |
| Below-threshold presentation springs back | 390 × 844 + Fake GSAP | Node 24 / Codex in-app Chromium | PASS | A dragged Question Face returns to CSS center in exactly `0.32s` with `back.out(1.4)`, clears transient Root transform/will-change, and preserves the same Question node |
| Card fully exits before stable cleanup | 390 × 844 | Codex in-app Chromium | PASS | At `0.449s`, left bounds were `-430.99…-108.78px` and right bounds were `498.78…820.99px`; both were completely beyond the `390px` viewport while still visible |
| Completion leaves a deterministic reusable state | 390 × 844 | Codex in-app Chromium | PASS | Root ended at CSS center with opacity `0`; stack scale returned to `1`; Question Face orientation remained `180deg`; transient transform/will-change were cleared |
| Interrupt uses the same cleanup path | 390 × 844 + Fake GSAP | Node 24 / Codex in-app Chromium | PASS | Killing left/right discard or spring-back resolved once, returned stable presentation, and preserved the existing Card and Question content |
| Failure remains observable | Fake GSAP | Node 24 | PASS | A timeline construction error rejects with the original Error after deterministic Root/stack cleanup |
| Ten sequential exits do not grow DOM | 390 × 844 | Codex in-app Chromium | PASS | Both left and right ran 10 times; Card Root count stayed `12`, total element count stayed `350`, and the same Question node/text was preserved |
| Small-phone transient motion stays scroll-safe | 320 × 568 | Codex in-app Chromium | PASS | Left midpoint bounds were `6.82…217.18px`; document overflow remained `0`; active Card stayed at `180deg` |
| Common-phone directions remain symmetric | 390 × 844 | Codex in-app Chromium | PASS | Midpoint Root X was `-58.5px/+58.5px`, rotation was `-1.25deg/+1.25deg`, and stack scale was `0.965` in both directions |
| Desktop motion remains bounded and editorial | 1440 × 900 | Codex in-app Chromium | PASS | Right midpoint Root X was `216px`, rotation `1.25deg`, stack scale `0.965`, and page overflow remained `0` |
| Production Homepage remains unchanged | 390 × 844 | Codex in-app Chromium | PASS | Home remained visible, Table hidden, 3 Hero Cards remained decorative, no QA/gameplay navigation control appeared, and horizontal overflow stayed `0` |
| Production/fixture consoles and resources remain healthy | Task 17 viewport matrix | Codex in-app Chromium / HTTP checks | PASS | Console returned zero warnings/errors; production HTML, local GSAP, animation/UI modules, Card/Table/Tabletop CSS, and both fixture files returned HTTP 200 |
| Focused and relevant regression remain green | Local Node 24 | `node --test` | PASS | Task 17/raw Flip focused suite passed `16/16`; animation, Controller, Renderer, Reduced Motion, Gyro, Tilt, and Controls regression passed `140/140` |
| Full automated regression remains green | Local Node 24 | `npm.cmd test` | PASS | `272` tests passed, `0` failed, `0` skipped, `0` todo |
| Firefox and Safari device checks | Not available in the current environment | — | PENDING | No Firefox runtime or Safari/iOS device is connected; no cross-browser/device result is claimed |

## Task 17 canonical screenshots

- Left midpoint, phone: `tests/manual/screenshots/task-17-left-mid-390x844.png`
- Right midpoint, phone: `tests/manual/screenshots/task-17-right-mid-390x844.png`
- Left midpoint, small phone: `tests/manual/screenshots/task-17-left-mid-320x568.png`
- Right midpoint, desktop: `tests/manual/screenshots/task-17-right-mid-1440x900.png`
- Spring-back midpoint: `tests/manual/screenshots/task-17-spring-mid-390x844.png`
- Left exit boundary: `tests/manual/screenshots/task-17-left-exit-390x844.png`
- Right exit boundary: `tests/manual/screenshots/task-17-right-exit-390x844.png`

## Task 17 scope note

- The production animation module owns only transient presentation. It does not bind Pointer Events, calculate gesture thresholds, dispatch State, call Controller/Renderer/Announcer, choose Questions, draw replacements, or create Card DOM.
- Controller remains the operation-lock and Domain-sequencing owner. Task 18 still owns the complete Animation Context and Reduced Motion strategy; Task 19 still owns Pointer Events and threshold arbitration; Task 20 still owns production composition and replacement sequencing.
- The query-driven fixture reuses the actual production table and single active shared Card. It lives only under `tests/manual/**`, is absent from the production dependency graph, and adds no production control.

## Task 18 run information

| Field | Value |
|---|---|
| Date | 2026-08-02 |
| Task | Task 18 — Reduced-Motion Adapter and Bound Animation Context |
| Production URL | `http://localhost:4173/` |
| Development-only QA URL | `http://localhost:4173/tests/manual/animation-context-fixture.html` |
| Browser available in this environment | Codex in-app Chromium browser |
| Operator | Codex |

## Task 18 checks

| Check | Device / viewport | Browser | Result | Evidence |
|---|---|---|---|---|
| RED proves the Context factory was absent | Node 24 | `node --test tests/animationContext.test.mjs` | PASS | Focused test failed only with `ERR_MODULE_NOT_FOUND` for `src/animations/animationContext.js` before implementation |
| Locked Controller port is complete | Fake GSAP / DOM | Node 24 | PASS | Frozen Context exposes exactly enter, shuffle, draw, flip, discard, reset, spring-back, drag setter, and stage finalizer methods |
| Standard deck and Card paths reuse approved animations | Fake GSAP | Node 24 | PASS | Entrance `0.9s`, shuffle `3.2s`, replacement draw `0.62s`, Flip `0.7s`, spring-back `0.32s`, discard `0.45s`, and reset `0.3s` all delegate to Tasks 13–17 modules |
| Standard Flip has one runtime owner | 390 × 844 + Fake GSAP | Node 24 / Codex in-app Chromium | PASS | Task 16 adapter is the only in-flight owner; one Flip produced one timeline and one `suspend:flip → resume:flip` pair |
| Reduced Flip delegates the approved Premium path | 320 × 568 and 390 × 844 | Codex in-app Chromium | PASS | Reduced final state completed in the existing `0.14s` fade/switch/fade path, with orientation `180deg` and no Gyro suspension calls |
| Reduced deck and discard motion remain bounded | 390 × 844 | Codex in-app Chromium | PASS | Shuffle uses two groups at ±8px and `0.3s`; discard midpoint was X `6px`, rotation `0deg`, opacity `0.25`, and total duration `0.15s` |
| Reduced drag remains directional but limited | Fake GSAP | Node 24 | PASS | Drag X clamps to `-24…24px` and rotation remains neutral; reduced spring-back finishes in `0.12s` without overshoot |
| Runtime preference changes without reload | Fake GSAP | Node 24 | PASS | Each new operation reads the current `motionQuery.matches`; an in-flight operation keeps its selected mode and repeated calls share its Promise |
| Deterministic stage recovery is complete | Fake GSAP | Node 24 | PASS | enter/shuffle settle the stack, draw/reset restore Card Back at 0°, flip settles at 180°, and discard hides the reusable active Card |
| Adapter failure remains observable and retryable | Fake GSAP | Node 24 | PASS | Timeline construction rejection preserved the original Error, applied cleanup, released the local operation, and allowed a clean retry |
| Standard integration chain remains stable | 390 × 844 | Codex in-app Chromium | PASS | Full enter → shuffle → draw → Flip → drag → spring-back → discard → replacement → reset completed in `7256ms`; one active Card, eight proxies, orientation `0deg`, X/rotation `0`, overflow `0` |
| Reduced integration chain remains stable | 390 × 844 | Codex in-app Chromium | PASS | The equivalent reduced chain completed in `1315ms` with no motion suspension, one active Card, eight proxies, orientation `0deg`, and no residual drag transform |
| Small-phone output is contained | 320 × 568 | Codex in-app Chromium | PASS | Reduced Question Face ended at 180°, document width equaled viewport width, and horizontal overflow was `0` |
| Common-phone Edge Moment remains physical | 390 × 844 | Codex in-app Chromium | PASS | Standard sample paused at `91.75deg`; the shared Edge was visible, Card size stayed fixed, and document overflow was `0` |
| Desktop output remains bounded | 1440 × 900 | Codex in-app Chromium | PASS | Standard motion-aware Question Face ended at 180° in `1447ms`; viewport and document width both remained `1440px` |
| Production Homepage remains unchanged | 390 × 844 | Codex in-app Chromium | PASS | Home stayed visible with three shared Hero Cards, CTA and copy intact, Table hidden, no horizontal overflow, and no production QA controls |
| Production and fixture consoles remain healthy | 320 × 568, 390 × 844, and 1440 × 900 | Codex in-app Chromium | PASS | All inspected pages returned zero warnings and zero errors |
| Required resources load locally | Local preview | HTTP checks | PASS | Production HTML, Context module, reduced module, motion CSS, and both development-only fixture files returned HTTP 200 |
| Full automated regression remains green | Local Node 24 | `npm.cmd test` | PASS | `283` tests passed, `0` failed, `0` skipped, `0` todo |
| Firefox and Safari device checks | Not available in the current environment | — | PENDING | No Firefox runtime or Safari/iOS device is connected; no cross-browser/device result is claimed |

## Task 18 scope note

- `createAnimationContext()` captures injected GSAP, DOM refs, shared Card refs, optional Card motion runtime, and one mutable `MediaQueryList`-compatible object. It does not query or create DOM, bind input, import Controller/State/Repository, or render stable UI.
- `createCardFlipBinding()` now delegates its single operation ownership to the existing Task 16 gameplay adapter. Its strategy function selects motion-aware Standard or existing Premium Reduced Flip exactly once per operation; no nested lock or second timeline is created.
- The development-only fixture imports the real production Context and reuses the production Table, eight proxies, and one active shared Card. It remains under `tests/manual/**` and is absent from the production dependency graph.
- Task 18 does not bind Pointer Events or keyboard input, modify `main.js`, create visible gameplay controls, or execute Task 19+.

## Task 19 run information

| Field | Value |
|---|---|
| Date | 2026-08-02 |
| Task | Task 19 — Card Pointer Reveal and Gesture System |
| Production URL | `http://localhost:4173/` |
| Development-only QA URL | `http://localhost:4173/tests/manual/gesture-fixture.html` |
| Browser available in this environment | Codex in-app Chromium browser |
| Operator | Codex |

## Task 19 checks

| Check | Device / viewport | Browser | Result | Evidence |
|---|---|---|---|---|
| RED proves the gesture module was absent | Node 24 | `node --test tests/gestures.test.mjs` | PASS | Focused test failed only with `ERR_MODULE_NOT_FOUND` for `src/ui/gestures.js` before implementation |
| Locked classifier thresholds | Pure JavaScript | Node 24 | PASS | `<10px` is tap; horizontal requires `abs(dx) > 1.2 * abs(dy)`; discard requires `25%` width or `0.5px/ms`; Card Back movement cannot discard |
| Card Back Tap owns only Reveal intent | 390 × 844 | Codex in-app Chromium | PASS | One click produced `reveal:start → suspend:flip → resume:flip → reveal:end`; no `drag` suspension or second Flip owner appeared |
| Card Back movement cannot skip Reveal | 390 × 844 | Codex in-app Chromium | PASS | A right drag returned through `spring:start → spring:end`; face stayed `back`, orientation stayed `0deg`, and no discard intent was emitted |
| Below-threshold Question Face drag springs back | 390 × 844 | Codex in-app Chromium | PASS | A 12px slow drag produced one `suspend:drag`, Root-only drag writes, `spring:start → spring:end`, then one `resume:drag`; X/rotation returned to `0` |
| Fast right flick discards | 390 × 844 | Codex in-app Chromium | PASS | A 30px fast flick crossed the velocity threshold, emitted only `discard:right:gesture`, held `drag` until completion, then resumed once |
| Left threshold discards | 390 × 844 | Codex in-app Chromium | PASS | A 90px left drag emitted only `discard:left:gesture`; Root exited, Controller Promise completed, and motion reasons returned empty |
| Touch PointerEvent follows the same contract | 390 × 844 synthetic touch scenario | Codex in-app Chromium | PASS | `pointerType:touch` at 30% width emitted left discard and exactly one `suspend:drag → resume:drag` pair |
| Vertical intent is ignored | 390 × 844 | Codex in-app Chromium | PASS | A 90px vertical drag emitted no Root transform, spring, reveal, or discard; one local drag reason was resumed and presentation stayed stable |
| Reduced Motion delegates presentation | 390 × 844 | Codex in-app Chromium | PASS | The same 12px drag used the injected reduced AnimationContext, returned X/rotation to `0`, and did not create a gesture-owned media query |
| Responsive containment | 320 × 568, 390 × 844, 768 × 1024, 1440 × 900 | Codex in-app Chromium | PASS | Horizontal overflow was `0` at all four viewports; one active Card and eight deck proxies remained stable |
| Active-card CSS is scoped | 390 × 844 | Codex in-app Chromium | PASS | Production active Root computed `pointer-events:auto`, `touch-action:none`, `user-select:none`, `cursor:grab`, and `aspect-ratio:3/4`; base/Home Cards do not inherit the gesture rule |
| Console and resources remain healthy | Task 19 matrix | Codex in-app Chromium / HTTP checks | PASS | Console returned zero warnings/errors; fixture, gesture module, AnimationContext, Card CSS, local GSAP, and production shell returned HTTP 200 |
| Production has no QA/navigation controls | 390 × 844 | Codex in-app Chromium / static audit | PASS | No Next, Previous, reshuffle, Flip, Gyro, or Reduced control exists; Task 19 fixture is absent from `index.html` and `src/main.js` |
| Motion ownership and cleanup | Fake motion + real Controller/Session integration | Node 24 | PASS | Pending spring/discard stays suspended; rejection, cancel, lost capture, disconnect, capture/write failure, unbind, rebind, and late events clean once without removing nested `flip` reasons |
| Focused gesture regression | Local Node 24 | `node --test tests/gestures.test.mjs` | PASS | `24` tests passed, `0` failed, `0` skipped, `0` todo |
| Premium Tilt compatibility regression | Local Node 24 | `node --test tests/cardTilt.test.mjs tests/gestures.test.mjs` | PASS | `34` tests passed; touch behavior is allowed only on the production active mount and transform ownership remains unchanged |
| Full automated regression | Local Node 24 | `npm.cmd test` | PASS | `307` tests passed, `0` failed, `0` skipped, `0` todo |

## Task 19 scope note

- `bindCardGestures()` consumes one injected existing Card Motion runtime and owns only the `drag` suspension reason. It does not create a sensor, scheduler, lifecycle listener, media query, motion runtime, DOM, Question data, or state mutation path.
- The frozen nine-method `AnimationContext` is unchanged. Gesture movement delegates only to its `setDragTransform()` and `springBack()` methods; Reveal and discard remain Controller intents.
- The development-only fixture reuses the production Table, eight proxies, one active shared Card, real AnimationContext, and the same motion fake for AnimationContext and gesture binding. It exists only under `tests/manual/**` and is not imported by production.
- At the Task 19 checkpoint, Task 20 remained unexecuted and production bootstrap did not yet bind Task 19 gestures; the Task 20 record below supersedes that checkpoint status.

## Task 20 run information

| Field | Value |
|---|---|
| Date | 2026-08-02 |
| Task | Task 20 — Application Bootstrap and Pointer Interaction Integration |
| Production URL | `http://127.0.0.1:4173/` |
| Browser available in this environment | Codex in-app Chromium browser |
| Baseline | `307 / 307` PASS |
| Operator | Codex |

## Task 20 checks

| Check | Device / viewport | Result | Evidence |
|---|---|---|---|
| RED isolates the missing production composition | Node 24 | PASS | The initial Task 20 focused run produced four expected failures for missing production composition, then passed after the minimal bootstrap was added. |
| Composition graph has one owner per dependency | Fake production DOM / GSAP | PASS | One Repository, Session, Controller, Renderer, Announcer, AnimationContext, Motion runtime, controls binding, gesture binding, and subscription are composed for one Document. |
| Shared motion identity | Static and integration tests | PASS | The same `motion` object is passed to AnimationContext and `bindCardGestures()`; only one `createCardGyroFloat()` call exists in production. |
| Import and Home remain passive | Production Home | PASS | Import does not request permission; before Start there is no sensor listener or scheduler, the active Card is hidden, and three decorative Hero Cards have no gesture listeners. |
| Start is gated once | Production / fake permission adapter | PASS | Rapid Start input produces one Motion Access request and one `enterTable()` flow; granted, denied, unsupported, insecure, error, Reduced, and not-required cases all continue according to the approved fallback contract. |
| Gesture-first production flow | 390 × 844 | PASS | Home → entrance → shuffle → draw → 700ms reveal → short-drag spring-back → right discard → replacement → left discard → replacement completed with one active Card and correct progress. |
| Complete state | 390 × 844 | PASS | Twenty cards were revealed and discarded; progress reached `20 / 20`, active/deck interaction hid, the completion panel appeared, and the completion live announcement was emitted once. |
| Small-phone core flow | 320 × 568 | PASS | Start, shuffle, draw, reveal, discard, and replacement completed; the active Card remained inside the viewport and horizontal overflow was `0`. |
| Common-tablet core flow | 768 × 1024 | PASS | Start, shuffle, draw, reveal, right discard, and replacement completed; active Card was `300 × 400`, within viewport, with horizontal overflow `0`. |
| Desktop core flow | 1440 × 900 | PASS | Start, shuffle, draw, reveal, left pointer discard, and replacement completed; active Card stayed `300 × 400`, centered, and horizontal overflow was `0`. |
| Responsive DOM stability | 320 × 568, 390 × 844, 768 × 1024, 1440 × 900 | PASS | Production retained exactly three Hero Cards, eight deck proxies, and one shared active Card without growth across the tested flows. |
| Reduced production composition | Fake production DOM / real Reduced adapters | PASS | Reduced Start requests no orientation permission, creates no sensor listener or scheduler, enters the table, and reuses the approved 140ms presentation path through AnimationContext. The current Browser transport does not expose media emulation, so this portion is automated evidence rather than a new Browser-emulated run. |
| Permission fallback in production Browser | Codex in-app Chromium | PASS | Device Orientation is unavailable in the current Browser, exercising the unsupported fallback; Start still enters and the complete game remains playable. Other permission results are covered by deterministic automated tests. |
| Teardown during active drag | Fake production DOM / GSAP | PASS | Cleanup removes the gesture class/listeners, stops temporary presentation, unregisters lifecycle listeners and scheduler work, destroys the Motion runtime once, and is idempotent. |
| Error bootstrap | Invalid GSAP, HTTP, and Question schema | PASS | All failures enter the existing `SESSION_FAILED` Renderer path without controls or a second error UI; cleanup remains safe even before GSAP composition completes. |
| Console and resources | Production Browser / HTTP | PASS | Browser console returned zero warnings/errors; HTML, main module, local GSAP 3.12.5, Questions JSON, and all production styles returned HTTP 200. |
| Production control boundary | Static and Browser audit | PASS | No Next, Previous, persistent reshuffle, Flip, Reveal, discard-direction, Gyro, Reduced, or QA fixture control/import exists in production. |
| Focused composition tests | Node 24 | PASS | `17` passed, `0` failed, `0` skipped, `0` todo. |
| Relevant Task 9–19 regression | Node 24 | PASS | `102` passed, `0` failed, `0` skipped, `0` todo across Controller, controls, Renderer, AnimationContext, gestures, motion integration, and Reduced Motion. |
| Full automated regression | Node 24 | PASS | `314` passed, `0` failed, `0` skipped, `0` todo. |
| Cross-browser and physical-device certification | Firefox, Edge, Safari, iPhone Safari, Android Chrome | PENDING | Only Codex in-app Chromium was available. No unavailable browser or physical-device result is claimed. |

## Task 20 scope note

- `main()` is the production composition API and returns one idempotent cleanup function. Repeated or concurrent bootstrap for the same Document reuses the same pending/composed application instead of stacking listeners or runtimes.
- Task 20 mounts the existing shared Card, subscribes the existing Renderer, injects the existing gated Controller into the existing controls, and binds the existing gestures. It does not recreate Domain, UI state mapping, animation choreography, motion filtering, or gesture classification.
- `SESSION_FAILED` is the only direct Session dispatch in composition, reserved for bootstrap failures. Every gameplay transition continues through Controller and Renderer contracts.
- The known 390px English gameplay wordmark wrap remains unchanged because responsive header refinement is outside Task 20.
- Task 20 does not add secondary-menu behavior, Card keyboard semantics, final release certification, or any Task 21+ feature.

## 2026-08-02 visual redesign Task 1 run information

| Field | Value |
|---|---|
| Date | 2026-08-02 |
| Task | Task 1 — Editorial Environment Shell, CSS Fallback, and Asset Gate |
| Production URL | `http://127.0.0.1:4173/` |
| Browser available in this environment | Codex in-app Chromium browser |
| Formal editorial assets | ASSET PENDING — the four approved AVIF/WebP files are absent |
| Operator | Codex |

## 2026-08-02 visual redesign Task 1 checks

| Check | Device / viewport | Result | Evidence |
|---|---|---|---|
| One persistent decorative environment | Static DOM + all QA viewports | PASS | Exactly one `[data-editorial-environment]` exists before Home and Table, is `aria-hidden="true"`, and contains no interactive control or content. |
| Environment layering is interaction-safe | All QA viewports | PASS | Environment resolved to `z-index: 0` and `pointer-events: none`; both production screens resolved to `z-index: 1`; hit-testing still reached Start, Deck, and the active Card. |
| CSS-only fallback is complete | 320 × 568, 390 × 844, 768 × 1024, 1440 × 900 | PASS | Static directional light, botanical shadow, tabletop arc, reflection, and ambient-pool layers covered the full viewport without Canvas, WebGL, video, animation, or external texture requests. |
| Small phone remains contained | 320 × 568 | PASS | Environment measured `320 × 568`; document and viewport widths were both `320px`; no horizontal overflow; CTA remained visible and interactive. |
| Common phone remains contained | 390 × 844 | PASS | Environment measured `390 × 844`; document and viewport widths were both `390px`; no horizontal overflow; premium Card stack and CTA remained clear. |
| Tablet remains contained | 768 × 1024 | PASS | Environment measured `768 × 1024`; document and viewport widths were both `768px`; no horizontal overflow. |
| Desktop remains bounded | 1440 × 900 | PASS | Environment measured `1440 × 900`; document and viewport widths were both `1440px`; no horizontal overflow and the existing Home composition remained centered. |
| Production gameplay smoke flow remains usable | 390 × 844 | PASS | Start → deck entrance → shuffle → draw → Premium Flip completed; environment remained one pointer-safe shared layer throughout. |
| Formal asset gate emits no missing request | Static source + network audit | PASS | All four formal asset files were absent, so production emitted no asset node, URL, preload, `<picture>`, or failing request. |
| Browser console remains clean | Canonical production page | PASS | Browser log query returned zero warnings and zero errors. |
| Required production resources load | Local preview | PASS | HTML, tokens/base/tabletop/environment/card/home/table CSS, main module, local GSAP 3.12.5, and conversation SVG all returned HTTP 200. |
| Protected architecture remains unchanged | SHA-256 audit | PASS | All 19 protected Data, State, Session, Controller, Card, Gesture, Motion, and shared Card CSS files matched their captured hashes. |
| Full automated regression remains green | Local Node | PASS | `322` tests passed, `0` failed, `0` skipped, `0` todo. |

## 2026-08-02 visual redesign Task 1 screenshots

- CSS fallback, phone viewport: `tests/manual/screenshots/2026-08-02-editorial-environment-fallback-390x844.png`
- CSS fallback, desktop viewport: `tests/manual/screenshots/2026-08-02-editorial-environment-fallback-1440x900.png`

## 2026-08-02 visual redesign Task 1 gate status

- Implementation: PASS.
- Formal Asset Integration: ASSET PENDING.
- Final Visual Match: ASSET PENDING.
- Task 2 remains unexecuted until the four approved editorial tabletop assets are supplied and the reviewer gate is explicitly reopened.

## 2026-08-02 visual redesign Task 2 run information

| Field | Value |
|---|---|
| Date | 2026-08-02 |
| Task | Task 2 — Homepage Editorial Content and Layout |
| Production URL | `http://127.0.0.1:4173/` |
| Browser available in this environment | Codex in-app Chromium browser |
| Approved visual reference | `docs/references/home-editorial-reference.png` — QA reference only, absent from production dependencies |
| Formal editorial assets | ASSET PENDING — Task 1 CSS fallback remains active |
| Operator | Codex |

## 2026-08-02 visual redesign Task 2 checks

| Check | Device / viewport | Result | Evidence |
|---|---|---|---|
| RED proves the editorial Home contract was absent | Local Node | PASS | Initial focused run had four expected failures for brand hierarchy, value content and content-driven Home CSS while all existing Start controls tests remained green. A later desktop-specific RED isolated the missing two-column composition in one CSS assertion. |
| Exact editorial content and reading order | Static DOM + production Browser | PASS | Decorative brand mark, eyebrow, one H1, fixed three-line statement, Hero mount, one native Start button and the three exact value items occur in the approved reading order. |
| CTA contract and visible keyboard focus | 390 × 844 | PASS | Exactly one `button[data-action="start"]` remains; it measured `312 × 52px`, retained the existing Start binding, and resolved a solid `2px` focus-visible outline. |
| Shared Hero boundary | All QA viewports | PASS | Exactly three decorative shared `.card-root` instances remain in the existing Hero mount; Task 2 adds no fourth Card, interaction listener, motion runtime, Card redraw or final Task 3 presentation. |
| Small-phone layout and scroll | 320 × 568 | PASS | Main title stays on one readable line, Hero remains `195.95 × 261.27px`, CTA remains fully visible at `y=515.72..563.72`, values are reachable by natural page scroll, and horizontal overflow is false. |
| Common-phone editorial hierarchy | 390 × 844 | PASS | H1 is first visual priority, `240 × 320px` Hero is second, `312 × 52px` CTA is third, values begin at `y=771.22`, and the page scroll height is `916px` without horizontal overflow. |
| Tablet layout remains bounded | 768 × 1024 | PASS | Hero remains capped at `330 × 440px`, CTA remains `320 × 52px`, values stay in three readable columns, content scrolls naturally, and horizontal overflow is false. |
| Desktop editorial composition | 1440 × 900 | PASS | The Home screen remains `960px` wide and uses `446.31px / 401.69px` editorial columns; brand narrative is left, Hero and CTA are right, values span the lower row, all content fits within `900px`, and horizontal overflow is false. |
| Persistent Environment remains protected | All QA viewports | PASS | One `.editorial-environment` remains outside both screens with `aria-hidden="true"` and `pointer-events:none`; no duplicate background or formal asset URL was added. |
| Production flow smoke | 390 × 844 | PASS | Start → deck entrance → shuffle → draw → Premium reveal completed on the production page; eight proxies and one active shared Card remained stable and the final Question Face announcement was present. |
| Accessibility semantics | Static DOM + production Browser | PASS | H1 hierarchy is valid, value icons and brand mark are decorative/non-focusable, value copy is readable DOM text, Hero is decorative, and only the existing Start control enters the Home interaction order. |
| Production QA-control boundary | Static DOM + production Browser | PASS | No Next, Previous, reshuffle, Flip, Reveal, discard-direction, Gyro, Reduced or fixture control/import was added. |
| Reference and asset dependency boundary | Static source + HTTP checks | PASS | The approved reference filename and attachment UUID do not occur in production HTML/CSS/JS; no absent formal AVIF/WebP asset is referenced. |
| Browser console | Canonical production page + smoke flow | PASS | Zero warnings and zero errors. |
| Required resources | Local HTTP checks | PASS | HTML, Questions JSON, all production CSS, main module, local GSAP 3.12.5 and the existing conversation mark returned HTTP 200. |
| Protected architecture | SHA-256 audit | PASS | All 19 protected Data, State, Session, Controller, Gesture, Motion and shared Card CSS files match the Task 1 manifest. |
| Focused regression | Local Node | PASS | Home, DOM, Start controls and Tabletop regression passed `30 / 30`. |
| Full automated regression | Local Node | PASS | `325` tests passed, `0` failed, `0` skipped, `0` todo. |

## 2026-08-02 visual redesign Task 2 screenshots

- Small phone: `tests/manual/screenshots/2026-08-02-editorial-home-layout-320x568.png`
- Primary phone: `tests/manual/screenshots/2026-08-02-editorial-home-layout-390x844.png`
- Desktop: `tests/manual/screenshots/2026-08-02-editorial-home-layout-1440x900.png`

## 2026-08-02 visual redesign Task 2 gate status

- Homepage Editorial Layout: PASS.
- Hero Deck Final Product Presentation: TASK 3 PENDING.
- Formal Asset Integration: ASSET PENDING.
- Final Reference Visual Match: PENDING.
- The approved reference is used only for visual comparison; Task 2 does not add it to the production dependency graph.
- Task 3 and original Gameplay Task 21+ remain unexecuted at this reviewer gate.

## 2026-08-03 visual redesign Task 3 run information

| Field | Value |
|---|---|
| Date | 2026-08-03 |
| Task | Task 3 — Shared Hero Deck Product Presentation |
| Production URL | `http://127.0.0.1:4173/` |
| Browser available in this environment | Codex in-app Chromium browser |
| Approved visual reference | `docs/references/home-editorial-reference.png` — QA reference only, absent from production dependencies |
| Formal editorial assets | ASSET PENDING — Task 1 CSS fallback remains active |
| Operator | Codex |

## 2026-08-03 visual redesign Task 3 checks

| Check | Device / viewport | Result | Evidence |
|---|---|---|---|
| RED isolates the missing product presentation | Local Node | PASS | The initial Task 3 focused run passed `20 / 21`; the single expected failure identified the old rear-card offsets and missing wrapper reflection／idle／Reduced override. |
| Shared Card identity and count | Static DOM + all QA viewports | PASS | The Home Hero keeps exactly three shared `.card-root` instances; production remains exactly three Hero Cards, eight deck proxies and one active Card (`12` shared Card Roots total). |
| Compact product stack | 320 × 568, 390 × 844, 768 × 1024, 1440 × 900 | PASS | Front stays `+2deg`; rear-left is `translate(-6%, 2%) rotate(-4deg) scale(.965)` and rear-right is `translate(6%, 3%) rotate(4deg) scale(.978)` with deterministic z-order `1 / 2 / 3`. |
| Product scale and containment | All QA viewports | PASS | Home stack is `195.96 × 261.27px` at 320, `240 × 320px` at 390 and capped at `330 × 440px` from 768 upward; all rear Cards remain in-view and horizontal overflow is false. |
| Shared physical anatomy remains authoritative | Static CSS + Card regression | PASS | Home CSS redraws no Card Back, texture, edge, Lift, Float, Tilt or Inner anatomy; thickness, gold borders, Card texture and existing physical shadows remain owned by `styles/card.css`. |
| Home-only reflection | Static CSS + visual review | PASS | One pointer-safe wrapper reflection uses `--home-hero-reflection-opacity: 0.035`, below the `0.04` cap; it adds a muted warm surface catch without becoming foil or hiding Card content. |
| Home-only idle | Static CSS + production Browser | PASS | Exactly one `home-hero-idle` keyframe runs for `18s`; its asymmetric cycle is bounded to `translateY(-1.5px)` and `rotateZ(.18deg)` and creates no JavaScript runtime. |
| Reduced Motion stop | Static CSS + focused regression | PASS | The existing Reduced block sets `.home-card-stack { animation-name: none !important; }`; Card Float／Tilt and Flip orientation contracts remain unchanged. Browser media emulation was not exposed by the current transport, so this gate uses deterministic stylesheet regression rather than an emulated screenshot. |
| Decorative interaction boundary | Static DOM + production Browser | PASS | Hero Cards are `aria-hidden="true"`, contain zero focusable roles／tab stops and receive no Pointer Tilt, Gyro, Gesture, scheduler, Controller or Session owner. |
| Primary phone visual hierarchy | 390 × 844 | PASS | The `240px` front Card remains the second visual focus below the brand narrative; rear exposure is compact, Card edges and contact depth remain readable, CTA is `312 × 52px`, and the warm editorial surface separates the navy stack. |
| Desktop editorial balance | 1440 × 900 | PASS | Hero stays `330px` wide in the approved right editorial column; the stack does not become a poster and the lower value row remains balanced across the `960px` composition. |
| Homepage and Environment regression | All QA viewports | PASS | Task 2 copy／CTA／values and the single pointer-safe Task 1 Environment remain unchanged; no formal background asset or reference image entered production. |
| Production flow smoke | 390 × 844 | PASS | Start → deck entrance → shuffle → draw → Premium reveal → below-threshold slow drag → spring-back completed; one active Card remained on its Question Face with unchanged progress after spring-back. |
| Browser console and production resources | Production Browser + HTTP | PASS | Browser console returned zero warnings/errors; HTML, Questions JSON, local GSAP 3.12.5, Home module and every production stylesheet returned HTTP 200. |
| Protected architecture | SHA-256 audit | PASS | All `19 / 19` Data, State, Session, Controller, Gesture, Motion and shared Card CSS hashes match the Task 1 manifest. |
| Focused regression | Local Node | PASS | Home Hero, active-card Tilt, shared Card and AnimationContext regression passed `47 / 47`. |
| Relevant production regression | Local Node | PASS | Home, Card, Environment, Controls, Controller, Renderer and Gesture regression passed `98 / 98`. |
| Full automated regression | Local Node | PASS | `326` tests passed, `0` failed, `0` skipped, `0` todo. |

## 2026-08-03 visual redesign Task 3 screenshots

- Primary phone: `tests/manual/screenshots/2026-08-03-home-hero-product-390x844.png`
- Desktop: `tests/manual/screenshots/2026-08-03-home-hero-product-1440x900.png`

## 2026-08-03 visual redesign Task 3 gate status

- Homepage Editorial Layout: PASS.
- Hero Deck Final Product Presentation: PASS.
- Formal Asset Integration: ASSET PENDING.
- Final Reference Visual Match: PENDING.
- The reference remains a composition／hierarchy benchmark only and is not a production asset.
- Task 4 and original Gameplay Task 21+ remain unexecuted at this reviewer gate.

## 2026-08-03 visual redesign Task 4 run information

| Field | Value |
|---|---|
| Date | 2026-08-03 |
| Task | Task 4 — Gameplay Header and Quantitative Stage Layout |
| Production URL | `http://127.0.0.1:4173/` |
| Browser available in this environment | Codex in-app Chromium browser |
| Formal editorial assets | ASSET PENDING — Task 1 CSS fallback remains active |
| Operator | Codex |

## 2026-08-03 visual redesign Task 4 checks

| Check | Device / viewport | Result | Evidence |
|---|---|---|---|
| RED isolates the old Header and missing layout contract | Local Node | PASS | The focused RED run passed `13 / 15`; the two expected failures identified the visible English wordmark and absent workspace／stage-anchor variables. |
| Compact production Header | 320 × 568, 390 × 844 | PASS | The Header is one `44px` row with a decorative `20px` conversation mark, the visible short label「還沒聊過」, existing Progress and an empty secondary slot. The old visible English wordmark is absent. |
| Secondary mount reservation | All QA viewports | PASS | `[data-secondary-menu-mount]` remains empty and measures exactly `44 × 44px`; no button, menu semantics, listener or production control was added. |
| Small-phone stage anchor | 320 × 568 | PASS | Deck-ready visual bounds are `y=118.14..404.30px`; visual center is `261.22px` (`45.99%`), Header-to-card gap is `50.14px`, document height stays `568px`, and horizontal overflow is false. |
| Primary-phone stage anchor | 390 × 844 | PASS | Deck-ready visual bounds are `y=203.00..571.17px`; visual center is `387.08px` (`45.86%`), Header-to-card gap is `135px`, Hint reservation starts at `584.59px`, and horizontal overflow is false. |
| Tablet card cap | 768 × 1024 | PASS | Base Card geometry is capped at `300 × 400px`; deck visual center is `468.39px` (`45.74%`), Header-to-card gap is `192.80px`, and horizontal overflow is false. |
| Desktop stage balance | 1440 × 900 | PASS | The Table remains a centered `960px` shell; base Card geometry is `300 × 400px`, deck visual center is `412.60px` (`45.84%`), Header-to-card gap is `137px`, and horizontal overflow is false. |
| Shuffle remains anchored | 320 × 568 | PASS | During the existing two-pass Shuffle, the proxy-union center measured `246.38px` (`43.38%`) without document overflow; Task 4 adds no transform to `.game-table__deck`. |
| Active Card endpoint remains exact | 390 × 844 | PASS | After Draw, the Active Card top is exactly `26px` below the Stage top and its computed Root transform remains `translate3d(0, 26px, 0)`; one shared Active Card and eight proxies remain. |
| Hint Region foundation only | All QA viewports | PASS | One `[data-hint-region]` owns the existing status, interaction hint, accessible description and live region with a stable `56px` reservation. Final copy decoration and state-specific `28px／54px` flow compensation remain Task 5. |
| Production flow smoke | 390 × 844 | PASS | Home → entrance → shuffle → draw → 700ms reveal → below-threshold slow drag → spring-back → left／right discard → replacement completed; progress advanced correctly and the `8 + 1` Card topology stayed stable. |
| Homepage and Environment regression | 390 × 844 | PASS | Home retains three decorative shared Hero Cards, one Start action and one pointer-safe persistent Environment; Home remains naturally scrollable without horizontal overflow. |
| Browser console and production resources | Production Browser + HTTP | PASS | Browser console returned zero warnings/errors; HTML, Questions JSON, local GSAP 3.12.5, conversation mark and every production stylesheet returned HTTP 200. |
| Protected architecture | SHA-256 audit | PASS | All `19 / 19` protected Data, State, Session, Controller, Gesture, Motion and shared Card CSS hashes match the Task 1 manifest. |
| Focused GREEN | Local Node | PASS | DOM, Gameplay Card, Deck Animation and Card Animation regression passed `47 / 47`. |
| Full automated regression | Local Node | PASS | `327` tests passed, `0` failed, `0` skipped, `0` todo. |

## 2026-08-03 visual redesign Task 4 screenshots

- Primary phone Deck-ready: `tests/manual/screenshots/2026-08-03-gameplay-stage-deck-ready-390x844.png`
- Desktop Deck-ready: `tests/manual/screenshots/2026-08-03-gameplay-stage-deck-ready-1440x900.png`

## 2026-08-03 visual redesign Task 4 gate status

- Gameplay Header and Quantitative Stage Layout: PASS.
- Renderer-Owned Hint Region Presentation: TASK 5 PENDING.
- Formal Asset Integration: ASSET PENDING.
- Final Reference Visual Match: PENDING.
- Task 5 and original Gameplay Task 21+ remain unexecuted at this reviewer gate.

## 2026-08-03 visual redesign Task 5 run information

| Field | Value |
|---|---|
| Date | 2026-08-03 |
| Task | Task 5 — Renderer-Owned Hint Region Presentation |
| Production URL | `http://127.0.0.1:4173/` |
| Browser available in this environment | Codex in-app Chromium browser |
| Formal editorial assets | ASSET PENDING — Task 1 CSS fallback remains active |
| Operator | Codex |

## 2026-08-03 visual redesign Task 5 checks

| Check | Device / viewport | Result | Evidence |
|---|---|---|---|
| RED isolates the missing Hint presentation | Local Node | PASS | The initial focused run passed `15 / 17`; the expected presentation failure identified the absent minimum-height／decoration／transition contract. One fixture-only assumption incorrectly expected Renderer to set `hidden` on the statically `visually-hidden` description and was corrected without changing production behavior. A follow-up shadow-spacing RED passed `7 / 8` before the 24px internal safety inset was added. |
| Single Renderer-owned Hint | Static DOM + all states | PASS | Production keeps exactly one `[data-hint-region]`, one status node, one interaction-hint node, one visually-hidden interaction description and one polite live region. Every GameStatus exposes zero or one primary visible message; complete and error expose none. |
| Fixed presentation slot | 320 × 568, 390 × 844 | PASS | The Hint Region remains `56px` high on Mobile, uses border-box sizing and keeps `24px` internal shadow-safe space. Tablet／Desktop use `64px`; hidden copy does not create another row. |
| Branded visual hierarchy | Production Browser | PASS | The primary copy is centered Navy `14–15px` text at `1.55` line-height. One `28–40px` muted-gold line and a central outlined diamond are CSS-only, pointer-safe decorations; the region has no panel, toast, shadow or control styling. |
| Deck flow compensation | 320 × 568, 390 × 844 | PASS | Deck-ready／shuffle statuses retain `--hint-flow-gap:28px`; the 390px layout slot starts exactly `28px` below the Stage surface and text starts at `52px`, leaving a blur-aware visual separation of approximately `24px` below the existing contact shadow. |
| Active Card flow compensation | 320 × 568, 390 × 844 | PASS | `drawing`／`cardBack`／`flipping`／`cardFront`／`discarding` use `54px`; after the protected `26px` Active Card endpoint, the Hint slot is `28.02px` below the Card and text is `52.02px` below the Card surface. The endpoint and Stage anchor are unchanged. |
| 320px containment and copy | 320 × 568 | PASS | Deck-ready Hint bounds are `418.78..474.78px`; Question Face Hint bounds are `444.78..500.78px`. The current longest primary copy fits at the approved font size, remains wrappable through `overflow-wrap:anywhere`, and is not clipped; document remains exactly `320 × 568` with no scroll or horizontal overflow. |
| Primary phone composition | 390 × 844 | PASS | Stage center remains `379.80px` (`45.00dvh` layout anchor). Deck Hint is `584.59..640.59px`; Active Card Hint is `610.59..666.59px`. One primary message is visible, Card shadows do not cover copy, and the document remains `390 × 844`. |
| Tablet scale | 768 × 1024 | PASS | Card stays capped at `300 × 400px`; Hint is `64px` high at `y=688.80..752.80px`, remains aligned to the Card workspace and causes no overflow. |
| Desktop scale | 1440 × 900 | PASS | The Table remains a centered `960px` shell with a `300 × 400px` Card. Hint bounds are `633..697px`, aligned to the tabletop axis without becoming form help text; no document overflow occurs. |
| State matrix and opacity | Production flow + automated mapping | PASS | `deckReady`、`readyToDraw`、`cardBack`、`cardFront` show only actionable interaction copy; `deckEntering`、`shuffling`、`drawing`、`flipping`、`discarding` show only locked status copy; complete／error show neither. The region uses only a `160ms` opacity transition and adds no timing owner. |
| Reduced Motion | Static CSS + focused regression | PASS | The Reduced block changes only Hint opacity duration to `1ms`; no transform, translate, scale, JavaScript media owner, timer, timeline or RAF was added. Browser media emulation is unavailable in the current transport, so this gate uses deterministic stylesheet regression rather than an emulated screenshot. |
| Accessibility and announcements | Automated Renderer／Announcer + Browser | PASS | `interactionDescription` remains `visually-hidden` and continues to provide the complete keyboard／gesture description. The polite atomic live region is unchanged; repeated `cardFront` render produces one announcement and no duplicate node. Decorations are CSS-only, the region is not focusable and `pointer-events:none`. |
| Gesture-first production flow | 390 × 844 | PASS | Home → entrance → shuffle → draw → 700ms reveal → below-threshold drag → spring-back → right discard → replacement → reveal → left discard → replacement completed. Progress advanced to `2 / 20`; Hint presentation never intercepted input or delayed state. |
| Task 4 layout and animation regression | Browser + Local Node | PASS | Header stays single-line, secondary mount stays `44 × 44px`, Stage anchors remain unchanged, Active Card endpoint stays `26px`, and the Deck／Card animation focused suite remains green. |
| Browser console and production resources | Production Browser + HTTP | PASS | Console returned zero warnings/errors. The browser observed 41 local production resources with no remote font or fixture; an HTTP audit returned `42 / 42` resources at status 200 and no formal background asset request. |
| Production control boundary | Static scan + Browser | PASS | No Next、Previous、Reshuffle、Flip、Reveal、Discard、Gyro or Reduced QA control exists in production; `src/main.js` imports no fixture. Card topology remains `3 / 8 / 1`. |
| Protected architecture | SHA-256 audit | PASS | All `19 / 19` protected Data, State, Session, Controller, Gesture, Motion and shared Card CSS hashes match the Task 1 manifest. |
| Focused GREEN | Local Node | PASS | Renderer、DOM、Controls and Controller focused tests passed `41 / 41`. |
| Relevant production regression | Local Node | PASS | Renderer、DOM、Controls、Controller、Gameplay Card、Deck／Card Animation and Gesture regression passed `104 / 104`. |
| Full automated regression | Local Node | PASS | `328` tests passed, `0` failed, `0` skipped, `0` todo. |
| Node syntax | Local Node | PASS | All `67` production and test JavaScript／MJS files passed `node --check`. |

## 2026-08-03 visual redesign Task 5 gate status

- Gameplay Header and Quantitative Stage Layout: PASS.
- Hint Final Presentation: PASS.
- Home-to-Table Transition: TASK 6–8 PENDING.
- Formal Asset Integration: ASSET PENDING.
- Final Reference Visual Match: PENDING.
- Task 6 and original Gameplay Task 21+ remain unexecuted at this reviewer gate.

## 2026-08-04 visual redesign Task 6 run information

| Field | Value |
|---|---|
| Date | 2026-08-04 |
| Task | Task 6 — Renderer Screen-Presence Contract for the Home-to-Table Handoff |
| Production URL | `http://localhost:4173/` |
| Browser available in this environment | Claude in-app Chromium pane |
| Environment conditions | The QA pane permanently reports `document.visibilityState === "hidden"` (rAF never fires) and forces `prefers-reduced-motion: reduce`. QA therefore drove GSAP with the documented manual clock (`gsap.ticker.remove(gsap.updateRoot)` + timed `gsap.updateRoot()` calls, page-session only; no production source change), and the entry transition exercised the approved Reduced entrance path. The pane cannot composite screenshots, so evidence is recorded as DOM attribute, computed-style, accessibility-tree, and hit-test sampling. |
| Formal editorial assets | ASSET PENDING — Task 1 CSS fallback remains active |
| Operator | Claude |

## 2026-08-04 visual redesign Task 6 checks

| Check | Device / viewport | Result | Evidence |
|---|---|---|---|
| RED isolates the missing screen-presence contract | Local Node | PASS | The focused RED run failed `4` new tests exactly for the absent `viewModel.screenPresence` record and un-managed `inert`/`aria-hidden`/`data-screen-presence` writes while all `27` pre-existing render/controller tests stayed green. |
| Exact frozen presence mapping | Local Node | PASS | All 12 GameStatus values derive the exact three-row mapping (`home` → Home stable/accessible + Table absent；`deckEntering` → Home exiting/accessible + Table entering/`aria-hidden`/`inert`；`deckReady`…`error` → Home absent + Table stable/accessible). Records and nested records are frozen and deterministic across repeated derivation; `viewModel.screen` compatibility field is unchanged. |
| Renderer is the single visibility owner | Local Node static audit | PASS | `src/main.js` contains no Home/Table `hidden`, `aria-hidden`, or `inert` write and no `screenPresence` reference; the Renderer applies `hidden`, `inert`, `aria-hidden`, and `data-screen-presence` for both screens on every render. |
| Before Start | 390 × 844 production Browser | PASS | Home: visible, `inert:false`, no `aria-hidden`, presence `stable`, `pointer-events:auto`. Table: `hidden`, `inert:true`, `aria-hidden="true"`, presence `absent`. One accessible screen. |
| During `deckEntering` (frozen mid-transition) | 390 × 844 production Browser | PASS | Manual clock froze the page inside `deckEntering`: both screens visually mounted (`bothVisible:true`); Home `exiting` stayed accessible (no `aria-hidden`, `inert:false`, focusable Start) at `z-index:3`; Table `entering` was `aria-hidden="true"`, `inert:true` (deck focus attempt was blocked), `position:absolute`, `z-index:2`; both transient screens computed `pointer-events:none`, and `document.elementFromPoint` reached neither screen at the Start/Deck sample points. Accessibility tree showed the Table subtree removed while Home remained readable; no copy duplicated between screens. |
| Start is gated once | 390 × 844 production Browser | PASS | Two rapid Start activations produced one `deckEntering → deckReady` flow; automated coverage additionally asserts one permission request and one Controller flow for a double activation. |
| Handoff at `deckReady` | 390 × 844 production Browser | PASS | Home became `hidden` (`display:none`), `inert:true`, `aria-hidden="true"`, presence `absent` and can no longer cover or capture the Table; Table became `stable`, accessible (`aria-hidden` removed, `inert:false`, `pointer-events:auto`), hit-testing reached the deck, and focus landed on the deck button per the existing `deckEntering → deckReady` rule. |
| Layout protection during and after the handoff | 390 × 844 production Browser | PASS | During the overlap the entering Table pinned to the viewport box (`top:0`, `390 × 844`) while Home kept its natural `916px` flow; after handoff the deck kept the Task 4 anchor (`265 × 354px`, visual center `45%`), document height returned to `844px`, and no horizontal overflow appeared at any sample. |
| Production flow smoke | 390 × 844 production Browser | PASS | Start → entrance → shuffle → draw → reveal → left-swipe discard → replacement completed on the production page; progress reached `1 / 20`, the live region announced each stable state once, Card topology stayed `3 / 8 / 1`, and the active Card kept no inline transform/will-change residue. Synthetic-pointer capture is unavailable in this pane, so the drag QA stubbed `setPointerCapture` for the drag only; capture-failure cleanup itself remains covered by the existing Task 19 automated tests. |
| Reduced Motion path | 390 × 844 production Browser + automated | PASS | The pane forces Reduce, so the production entry exercised the approved `120ms` Reduced entrance with identical presence semantics and status order; standard-path semantics are covered by the automated harness where both modes share the same state-derived mapping. |
| Browser console and resources | Production Browser + network audit | PASS | Console returned zero warnings and zero errors across all samples; all production resources returned HTTP 200 and no formal background asset was requested. |
| Focused GREEN and regression | Local Node | PASS | `tests/render.test.mjs`, `tests/gameController.test.mjs`, `tests/dom.test.mjs`, `tests/controls.test.mjs`, `tests/environment.test.mjs`, `tests/tabletopStyles.test.mjs` passed `58 / 58`. |
| Full automated regression | Local Node | PASS | `333` tests passed, `0` failed, `0` skipped, `0` todo (baseline `328` plus `5` new Task 6 tests). |

## 2026-08-04 visual redesign Task 6 gate status

- Renderer Screen-Presence Contract: PASS.
- Screen Transition Adapter: TASK 7 PENDING.
- Formal Asset Integration: ASSET PENDING.
- Final Reference Visual Match: PENDING.
- No animation, timeout, listener, or DOM clone was introduced; Task 7 owns the transition choreography.

## 2026-08-04 visual redesign Task 7 run information

| Field | Value |
|---|---|
| Date | 2026-08-04 |
| Task | Task 7 — Interruptible Editorial Screen-Transition Adapter |
| Production URL | `http://localhost:4173/` |
| Development-only QA URL | `http://localhost:4173/tests/manual/screen-transition-fixture.html` |
| Browser available in this environment | Claude in-app Chromium pane |
| Environment conditions | Same as Task 6: the pane never fires rAF (`visibilityState` stays `hidden`), so fixture QA drove the iframe's GSAP with the documented manual clock (`gsap.ticker.remove(gsap.updateRoot)` + timed `gsap.updateRoot()`; page-session only). Fixed boundaries are therefore verified exactly by the fake-GSAP automated suite and within one 20–33ms manual tick in the Browser. The pane cannot composite screenshots; evidence is DOM/computed-style/marker sampling. |
| Formal editorial assets | ASSET PENDING — Task 1 CSS fallback remains active |
| Operator | Claude |

## 2026-08-04 visual redesign Task 7 checks

| Check | Device / viewport | Result | Evidence |
|---|---|---|---|
| RED proves the adapter and target contract were absent | Local Node | PASS | The focused RED run failed at ESM import (`ERR_MODULE_NOT_FOUND` for `src/animations/screenTransition.js`) and failed the two new `getDom` transition-target assertions while the `8` pre-existing DOM-contract tests stayed green. |
| Constructor and target contract | Fake GSAP / Node | PASS | Frozen three-method API (`play`, `finishImmediately`, `destroy`); GSAP without `timeline` throws `TypeError`; each of the ten missing targets throws a named `ScreenTransitionConfigurationError` naming the missing key; zero screen refs activates the documented raw-only development path; construction performs no GSAP write and creates no timeline. |
| Standard sequence fixed boundaries | Fake GSAP / Node | PASS | One timeline of exactly `0.52s` with labels `home-exit`／`table-reveal`／`table-chrome`; CTA＋values fade ends `180ms`; brand＋copy ends `220ms`; Hero reaches opacity `0`／scale `0.97`／Y `-14px` at `280ms`; deck reveal ends `360ms`; `startDeckEntrance()` fires at exactly `240ms` once; Table chrome reveal ends `520ms`; the play Promise stays pending until the raw promise resolves. |
| Reduced sequence fixed boundaries | Fake GSAP / Node | PASS | One `0.14s` timeline touching only the two screens with opacity-only vars; Home fade `0–70ms`; raw invocation at `60ms`; Table fade `60–140ms`; no scale／translate entry exists. |
| Concurrency, finish, interruption, destroy | Fake GSAP / Node | PASS | Repeated `play()` shares one Promise and one timeline; a later retry creates one clean operation; `finishImmediately()` before `240ms` starts raw exactly once and settles; after raw start it never double-invokes; timeline interruption resolves through the finish path; raw rejection (async and sync) cleans up and rejects with the original error as `cause`; `destroy()` resolves the active operation without starting raw work, suppresses late timeline entries, poisons later `play()` with `ScreenTransitionDestroyedError`, stays idempotent, and a fresh adapter instance works afterward. |
| Cleanup contract | Fake GSAP / Node | PASS | Success, finish, failure, and destroy all clear `opacity,transform,willChange` on all ten targets; temporary `will-change` is applied only at `play()` start (`opacity` on fade targets, `transform,opacity` on the Hero). |
| Module dependency boundary | Static audit / Node | PASS | `screenTransition.js` contains no `querySelector`, `setTimeout`, RAF, listener, Controller／State／UI／Data import, or `tests/manual` reference. |
| Real-GSAP interruption defect found and fixed | 390 × 844 fixture Browser | PASS | Browser QA exposed that real GSAP fires `onInterrupt` synchronously inside `timeline.kill()`, which recursed through the finish path (`RangeError: Maximum call stack size exceeded`) — invisible to the fake-GSAP suite. The adapter now marks the operation finished and releases it before killing the timeline, so reentrant callbacks are guarded. All automated suites re-ran green after the fix and every Browser scenario below was re-verified against the fixed module. |
| Fixture standard run | 390 × 844 fixture Browser | PASS | Frozen mid-transition sample at `198ms`: brand `0.001`／CTA `0` faded, Hero at opacity `0.16`／scale `0.9748`／Y `-11.77px` mid-flight, deck fading in at `0.47`, Table header still `0`, both screens visually mounted, `8` proxies and `1` active Card, no clone. `raw-start` fired once at `264ms` and `play-resolved` at `1188ms` (240／1140ms targets within manual-tick quantization); final state had zero inline residue on all ten targets and proxies, and proxies composed the stable stack at computed opacity `1`. |
| Fixture reduced run | 390 × 844 fixture Browser | PASS | `raw-start` at exactly `60ms`, completion at exactly `180ms`, zero inline residue, both screens at computed opacity `1`, `8` proxies stable. |
| Fixture interruption at 100ms with double play | 390 × 844 fixture Browser | PASS | Two rapid `play()` calls shared one Promise (`double-play-shared`); `finishImmediately()` at `100ms` started raw exactly once, resolved the play Promise, and left zero inline residue with both screens at computed opacity `1`. |
| Fixture destroy path | 390 × 844 fixture Browser | PASS | `destroy()` before the raw boundary resolved the in-flight play without starting raw work (`raw-start` count `0`), left zero residue, and a later `play()` rejected with `ScreenTransitionDestroyedError`. |
| Desktop fixture smoke | 1440 × 900 fixture Browser | PASS | The standard fixture flow completed with the same markers, cleanup, and `8 + 1` topology; no horizontal overflow. |
| Production regression | 390 × 844 production Browser | PASS | Production remains visually and structurally unchanged: Home stable／Table hidden, `3` Hero Cards, `8` proxies, no horizontal overflow, and the browser never requested `screenTransition.js` because Task 8 has not composed it. Console returned zero warnings and zero errors. |
| Focused GREEN | Local Node | PASS | `tests/screenTransition.test.mjs`, `tests/dom.test.mjs`, `tests/vendor.test.mjs` passed `27 / 27`. |
| Full automated regression | Local Node | PASS | `348` tests passed, `0` failed, `0` skipped, `0` todo (`333` baseline plus `14` adapter tests and `1` DOM-contract test). |
| Node syntax | Local Node | PASS | `node --check` passed for `src/animations/screenTransition.js` and `src/ui/dom.js`. |

## 2026-08-04 visual redesign Task 7 scope note

- `getDom()` now returns the six transition targets (`homeBrand`, `homeCopy`, `homeHero`, `homeValues`, `tableHeader`, `hintRegion`) from existing production markup; `homeCopy` resolves the existing `.home-screen__statement` node because Task 2 shipped that markup without a data attribute and Task 7 does not modify `index.html`.
- Because `getDom()` gained required selectors, the existing production-document fixture in `tests/gameController.test.mjs` was extended with the same six selector entries. This is test-harness upkeep for the Task 20 composition suite, not a behavior change.
- The adapter is not yet part of the production graph; `AnimationContext` composition remains Task 8.

## 2026-08-04 visual redesign Task 7 gate status

- Screen Transition Adapter: PASS.
- AnimationContext Composition: TASK 8 PENDING.
- Formal Asset Integration: ASSET PENDING.
- Final Reference Visual Match: PENDING.

## 2026-08-04 visual redesign Task 8 run information

| Field | Value |
|---|---|
| Date | 2026-08-04 |
| Task | Task 8 — Compose Screen Transition Through the Existing AnimationContext |
| Production URL | `http://localhost:4173/` |
| Browser available in this environment | Claude in-app Chromium pane |
| Environment conditions | Same as Tasks 6–7: the pane never fires rAF and forces `prefers-reduced-motion: reduce`, so the in-browser production entry exercised the composed Reduced sequence under the documented GSAP manual clock (page-session only). The standard composed sequence (`0.52s` screen timeline + raw invocation at `240ms` + `0.9s` raw entrance) is verified exactly by the fake-GSAP production-harness suite, and the standard adapter choreography was verified against real GSAP in the Task 7 fixture. Screenshots cannot composite in this pane; evidence is DOM/computed-style sampling. |
| Formal editorial assets | ASSET PENDING — Task 1 CSS fallback remains active |
| Operator | Claude |

## 2026-08-04 visual redesign Task 8 checks

| Check | Device / viewport | Result | Evidence |
|---|---|---|---|
| RED isolates the missing composition | Local Node | PASS | The focused RED run failed `7` new tests (4 AnimationContext composition contracts, 3 production-harness entry contracts) because `enterDeck` still invoked the raw entrance directly with no screen adapter; all `29` pre-existing tests in the same run stayed green. |
| Nine-method port is unchanged | Local Node | PASS | The existing frozen-contract test still passes: `AnimationContext` exposes exactly `enterDeck`、`shuffleDeck`、`drawCard`、`flipCard`、`discardCard`、`resetDeck`、`springBack`、`setDragTransform`、`finishImmediately`; no method was added, removed, or renamed, and Controller source is untouched. |
| Standard composition boundaries | Fake GSAP / Node | PASS | `enterDeck()` creates one `0.52s` screen timeline; the raw entrance does not exist at `230ms`, starts at exactly `240ms`, and is the approved `0.9s` Task 13 timeline; the entry Promise stays pending until the raw entrance completes; success clears `opacity,transform,willChange` on the transition targets and restores the Task 9 proxy end state. |
| Reduced composition boundaries | Fake GSAP / Node | PASS | Reduced `enterDeck()` creates the `0.14s` opacity-only screen timeline, invokes the approved `0.12s` reduced raw entrance at exactly `60ms`, and cleans both screens on completion. |
| Captured mode is immutable per operation | Fake GSAP / Node | PASS | Flipping `motionQuery.matches` mid-operation changes nothing: the in-flight entry keeps its `0.52s`／`0.9s` standard pair; the next operation then selects the `0.14s`／`0.12s` reduced pair. |
| Lock, finish, and retry | Fake GSAP / Node | PASS | Four rapid `enterDeck()` calls share one Promise and one composed timeline; `finishImmediately("enter")` settles both layers, starts the raw entrance exactly once, and leaves the stable stack；a later retry creates one clean second composition. |
| Failure containment | Fake GSAP / Node | PASS | A thrown `gsap.timeline` rejects the entry with the original failure observable (`error.cause`), presentation is cleaned, and a later retry succeeds — the existing Controller failure handling continues to own the error path. |
| Production Start flow with the composed transition | Fake production DOM / Node | PASS | Four rapid Start activations produce one Motion Access request, one `deckEntering` flow, one `0.52s` screen timeline, and exactly one `0.9s` raw entrance; at `deckReady` the Home is hidden, focus lands on the deck, and transition targets plus all eight proxies carry their stable `clearProps` end state. |
| Reduced production entry | Fake production DOM / Node | PASS | With Reduce set, Start requests no permission and enters through the composed `0.14s`＋`0.12s` sequence to `deckReady`. |
| Cleanup during `deckEntering` | Fake production DOM / Node | PASS | Bootstrap cleanup during the composed entry is idempotent, settles the entry through the all-stage finish loop, suppresses late timeline callbacks, and leaves the transition targets at their cleared stable endpoints. |
| Composed production entry in the Browser | 390 × 844 production Browser | PASS | Stepwise manual-clock sampling of the real composed Reduced entry: at `1ms` Home is at opacity `0.97` with the Table mounted at opacity `0` (Home never disappears before the Table exists and the transparent Table prevents any empty-Table flash); at `50ms` Home has faded to `0.08` while the Table is still `0`; at `100ms` Home is `0` and the Table is fading in at `0.75`; at `deckReady` Home is hidden/`absent`, the Table is `stable` at opacity `1`, focus is on the deck, and no transition target keeps inline opacity/transform/will-change residue. Four rapid Start activations produced one flow. Card topology stayed `3 / 8 / 1` with no horizontal overflow. |
| Small-phone composed entry and gameplay continuation | 320 × 568 production Browser | PASS | Start → composed entry → `deckReady` → shuffle → draw reached `cardBack` with one active Card, Home hidden, and no horizontal overflow. |
| Desktop composed entry | 1440 × 900 production Browser | PASS | Start → composed entry reached `deckReady` inside the centered `960px` shell with the `300 × 400px` deck at visual center `45%`, focus on the deck, and no horizontal overflow. |
| Console and resources | Production Browser + network audit | PASS | Console returned zero warnings and zero errors across all runs; `src/animations/screenTransition.js` now loads HTTP 200 as part of the production graph and no formal background asset was requested. |
| Focused GREEN and entry-flow regression | Local Node | PASS | `tests/animationContext.test.mjs`, `tests/gameController.test.mjs`, `tests/controls.test.mjs`, `tests/render.test.mjs`, `tests/deckAnimations.test.mjs`, `tests/reducedMotion.test.mjs`, `tests/screenTransition.test.mjs` passed `104 / 104`. |
| Full automated regression | Local Node | PASS | `355` tests passed, `0` failed, `0` skipped, `0` todo (`348` baseline plus `7` Task 8 tests). |
| Node syntax | Local Node | PASS | `node --check` passed for `src/animations/animationContext.js`. |

## 2026-08-04 visual redesign Task 8 scope note

- `AnimationContext` owns the single `createScreenTransition()` instance and composes it only inside `enterDeck`; the reduced/standard mode is captured once per operation and drives both the screen sequence and the raw entrance selection.
- `src/main.js` required no edit: the transition targets added to `getDom()` in Task 7 already flow into `createAnimationContext()` through the existing `elements.dom` injection, so the single composition root, `activeBootstraps` WeakMap, and cleanup order are byte-for-byte unchanged. This satisfies the Task 8 injection requirement without creating any new owner.
- Harnesses without screen refs (existing AnimationContext tests and fixtures) transparently keep the raw-only entrance path; a partial screen set fails loudly through the adapter's all-or-none `ScreenTransitionConfigurationError`.
- Raw deck choreography, Premium Flip, Gyro/Float, gestures, and all other eight animation methods are untouched.

## 2026-08-04 visual redesign Task 9 run information

| Field | Value |
|---|---|
| Date | 2026-08-04 |
| Task | Task 9 — Static Editorial Environment Micro-Motion and Layer Polish |
| Production URL | `http://localhost:4173/` |
| Browser available in this environment | Claude in-app Chromium pane |
| Environment conditions | The pane forces `prefers-reduced-motion: reduce`, which is the ideal condition for the Reduced gate and means the production layers are correctly stopped there. The no-preference interpolation was therefore measured through the browser's own animation engine using a temporary offscreen probe element running the same approved keyframes, sampled at 21 points per cycle via `Animation.currentTime`; the probe was removed afterward. The pane cannot composite frames, so no 20-second video recording exists. |
| Formal editorial assets | ASSET PENDING — Task 1 CSS fallback remains active |
| Operator | Claude |

## 2026-08-04 visual redesign Task 9 checks

| Check | Device / viewport | Result | Evidence |
|---|---|---|---|
| RED proves the approved cycles were absent | Local Node | PASS | The focused RED run failed `6 / 8` new contract tests for the missing keyframes, duration variables, amplitude ceilings, animated-selector allowlist and Reduced cancellation; the two absence-based tests (Home idle ownership, JavaScript audit) stayed green. |
| Three independent approved cycles | Local Node + CSSOM | PASS | `environment-botanical-drift` `18s`, `environment-window-light-breathe` `16s`, `environment-warm-reflection-drift` `20s` each appear exactly once, run `infinite`, and read their period from `.app-shell` custom properties. Browser CSSOM resolved the three durations to `18s / 16s / 20s` and confirmed three different directions (`normal`, `alternate`, `reverse`), so the combined backdrop has no single loop rhythm. |
| Botanical amplitude ceiling | Local Node + 390 × 844 probe | PASS | Static stops stay within `4px` X, `3px` Y and `0.25deg` of the approved `-7deg` base. Real browser interpolation measured max `|x| = 3.98px`, max `|y| = 2.968px`, rotation range `-7.176deg…-6.862deg` (max delta `0.176deg`), and a seamless `0% ↔ 100%` loop. |
| Window light ceiling | Local Node + 390 × 844 probe | PASS | Opacity-only keyframes with no transform token; interpolation measured `0.409…0.435` around the `0.42` base (max delta `0.015`) and zero X/Y movement, looping seamlessly. |
| Warm reflection ceiling | Local Node + 390 × 844 probe | PASS | Interpolation measured `|x| ≤ 1.996px`, zero vertical drift, opacity `0.126…0.158` around the `0.14` base (max delta `0.018`), looping seamlessly. |
| Transform/opacity-only, no layer cost | Local Node + CSSOM | PASS | CSSOM reports every keyframe stop declares only `transform`/`opacity` (`otherProps: []`); no `filter`, `background-position`, geometry or shadow property animates; `environment.css` declares no `will-change`, and all four environment layers computed `will-change: auto` in the browser. |
| Only decorative environment layers animate | Local Node + CSSOM | PASS | The animated-selector allowlist is exactly the three environment layers; the table arc and ambient layers stay static; no rule with `animation` targets a Card, Hero stack, screen or gameplay selector; `home.css` still owns exactly one `home-hero-idle` keyframe (Task 3 remains its sole owner) and declares no environment keyframes. |
| Reduced Motion produces a completely stable environment | 320 × 568, 390 × 844, 1440 × 900 production Browser | PASS | With the pane's forced Reduce, `document.getAnimations()` returned `0` on Home: all three layers reported zero running animations, retained their approved static opacities (`0.42 / 0.08 / 0.14`), the botanical layer kept its approved `rotate(-7deg)` projection, and the reflection reset to `transform: none`. Card Flip, Float/Tilt and Gyro contracts were untouched. |
| Background stays static and overflow-free | 390 × 844 and 1440 × 900 production Browser | PASS | The environment measured exactly `390 × 844` and `1440 × 900`, stayed `pointer-events: none`, produced no horizontal overflow on Home or the stable Table, and no layer left the composition bounds. |
| No scripting cost or DOM growth | Production Browser + static audit | PASS | On the stable Table the only live animation object was the pre-existing Task 5 Hint `opacity` CSSTransition — no environment animation contributes scripting work. `main.js`, `animationContext.js`, `screenTransition.js` and `reducedMotion.js` contain none of the three keyframe names and no environment reference, so no JS, GSAP ticker, RAF, sensor or listener owner was added. Card topology stayed `3 / 8 / 1`. |
| Gameplay regression | 1440 × 900 production Browser | PASS | Start → composed entry → `deckReady` still completed with `8` proxies, the `300 × 400px` deck and no overflow while the environment layers remained decorative. |
| Focused GREEN and presentation regression | Local Node | PASS | `tests/editorialMotion.test.mjs`, `tests/homeHero.test.mjs`, `tests/tabletopStyles.test.mjs`, `tests/reducedMotion.test.mjs`, `tests/environment.test.mjs` passed `48 / 48`. |
| Full automated regression | Local Node | PASS | `363` tests passed, `0` failed, `0` skipped, `0` todo (`355` baseline plus `8` Task 9 tests). |

## 2026-08-04 visual redesign Task 9 scope note

- Three Task 1/18 assertions asserted a completely static presentation and had to be narrowed because Task 9 explicitly introduces approved environment motion: `tests/environment.test.mjs` and `tests/tabletopStyles.test.mjs` (environment.css) now allow exactly the three approved keyframes and the three environment animated selectors while still forbidding external URLs, `data:`／`url()` assets, Canvas/WebGL/video and any `will-change`; `tests/animationContext.test.mjs` (motion.css) now forbids `@keyframes` and any `animation` value other than `none !important`, so motion.css may cancel motion but never declare choreography. Amplitude, period and Reduced ceilings are owned by the new `tests/editorialMotion.test.mjs`.
- `styles/home.css` was not modified. The plan listed it for "Home scope variables for environment positioning only", but the environment shell is a shared sibling of both screens whose placement is already owned by Task 1 and validated by Task 10; adding a Home-scoped positioning variable would have introduced unused CSS and a second positioning owner.
- No JavaScript, GSAP, RAF, ticker, Canvas, WebGL, listener or external asset was added, and no gameplay, Card or Renderer behavior changed.

## 2026-08-04 visual redesign Task 9 gate status

- Environmental Micro-Motion: PASS.
- Reduced Motion Environment Stability: PASS.
- Responsive Composition Matrix: TASK 10 PENDING.
- Formal Asset Integration: ASSET PENDING.
- Final Reference Visual Match: PENDING.

## 2026-08-04 visual redesign Task 10 run information

| Field | Value |
|---|---|
| Date | 2026-08-04 |
| Task | Task 10 — Responsive Editorial Composition and Accessibility Matrix |
| Production URL | `http://localhost:4173/` |
| Browser available in this environment | Claude in-app Chromium pane |
| Environment conditions | GSAP was driven by the documented manual clock (page-session only) because the pane never fires rAF, and pointer capture was stubbed for the Reveal tap only. 200% browser zoom was reproduced by halving the CSS viewport (`390 × 844 → 195 × 422`, `1440 × 900 → 720 × 450`), which is the exact layout consequence of 200% zoom. The pane cannot composite frames, so no canonical screenshots were captured; every value below is a live DOM/computed-style measurement. |
| Formal editorial assets | ASSET PENDING — Task 1 CSS fallback remains active |
| Operator | Claude |

## 2026-08-04 visual redesign Task 10 checks

| Check | Device / viewport | Result | Evidence |
|---|---|---|---|
| Responsive contracts encode the matrix as numbers | Local Node | PASS | `tests/responsiveContracts.test.mjs` evaluates the real `min()`/`calc()`/`vw`/`dvh` expressions per viewport instead of string-matching, so the Home Hero width, gameplay Card cap, derived height, 3:4 ratio and deck-anchor band are verified as resolved numbers. |
| Contract tests proven to have teeth | Local Node | PASS | The suite passed on arrival, so two deliberate mutations were run and reverted: `--deck-anchor-y: 45dvh → 52dvh` failed with "390 × 844 deck center resolved to 438.88px, expected 371.36–388.24px", and the base Card cap `270px → 320px` initially escaped detection because all four canonical viewports are bound by their `vw`/`dvh` term. Two in-between viewports (`520 × 900`, `1024 × 1200`) were therefore added to pin the literal `270px` and `300px` caps, after which the same mutation failed as expected. |
| Home Hero front Card | 320 / 390 / 768 / 1440 | PASS | Measured `195.95px`, `240px`, `330px`, `330px` against targets `196 ±2`, `240 ±2`, `330 max`, `330 max`; ratio stayed `0.750` and the stack remained fully inside the viewport at every size. |
| Gameplay Card cap and ratio | 320 / 390 / 768 / 1440 | PASS | Measured `204.47 × 272.63`, `265.19 × 353.58`, `300 × 400`, `300 × 400` against targets `204.48 × 272.64 ±2`, `265.20 × 353.60 ±2`, `300 × 400 max`, `300 × 400 max`; ratio stayed `0.750` and desktop Cards never became poster-sized. |
| Deck visual center band | 320 / 390 / 768 / 1440 | PASS | Measured `254.45px` (44.80%), `379.79px` (45.00%), `460.80px` (45.00%), `405.00px` (45.00%) against bands `244.24–261.28`, `371.36–388.24`, `440.32–471.04`, `405–432`. |
| Header, Hint and safe space | 320 / 390 / 768 / 1440 | PASS | Header-to-card gaps `50.14 / 135 / 192.80 / 137px`; card-to-Hint gaps `28.01 / 28.01 / 28 / 28px` (target 24–32); Hint reservation `56px` Mobile and `64px` Tablet/Desktop; horizontal safe space `57.77 / 62.41 / 234 / centered` (targets ≥16 / ≥20 / ≥32 / 960px shell); secondary mount stayed exactly `44 × 44px`; the wordmark never wrapped; Header/Hint never overlapped the deck. |
| Desktop shell | 1440 × 900 | PASS | Both screens stayed a centered `960px` shell at `x = 240px`. |
| Active Card endpoint | 320 / 390 / 768 / 1440 | PASS | The Card top remained exactly `26px` below the stage top at every viewport, and the Card kept the shared `--game-card-width`. |
| Question Face copy | 320 / 390 / 768 / 1440 + long question | PASS | No visible Question Face node was clipped and the face never overflowed. Two flagged nodes were investigated and cleared: the `visually-hidden` difficulty label is intentionally `1 × 1px` with `clip-path: inset(50%)`, and `.card-question-face__level` has `line-height` equal to `font-size`, so its `overflow: visible` box reports a 2px paint overflow while a Range measurement showed the painted text (`578.57–593.60`) sitting entirely inside its only clipping ancestor, the question face (`286.48–687.20`). The longest local question rendered through the real Card nodes stayed fully inside the face with no clipping and no overflow. |
| No overlap or horizontal overflow | All states, all four viewports | PASS | `document.scrollWidth === document.clientWidth` held for Home, `deckReady`, `cardBack` and `cardFront`; Home values never overlapped the CTA and the Hint never overlapped the Card. |
| 200% zoom — defect found and fixed | 195 × 422 (390 × 844 @ 200%) | PASS after fix | Two real defects were measured. (1) `.home-screen` sized its single grid column to the title's max-content (`229px`) inside a `155px` shell, so the H1, eyebrow and statement were cut by the screen's `overflow-x: clip` (title painted `13.52–242.48` against a clip edge at `195`). (2) The Header wordmark, squeezed to a `16.58px` column but set `white-space: nowrap`, painted from `48` to `108.48` and overlapped the Progress readout starting at `76.58`. Fixes: `.home-screen` now uses `grid-template-columns: minmax(0, 1fr)`, and a `@media (max-width: 300px)` rule hides the decorative Header mark and compacts the wordmark to `0.75rem / 0.03em`. After the fix no Home text escapes the clip, the wordmark ends at `69.45` against Progress at `80.58`, both stay on one line, the secondary mount stays `44 × 44`, and there is no horizontal overflow. |
| 200% zoom — desktop | 720 × 450 (1440 × 900 @ 200%) | PASS | Hero `330px`, CTA `320 × 48` (≥44px target), title and wordmark single-line, deck `162 × 216` at `45.00%`, Header gap `26.50px`, Hint gap `28px`, Hint inside the viewport, no overlap and no horizontal overflow. |
| 200% zoom — keyboard and focus | 195 × 422 and 720 × 450 | PASS | Tab reached the Start button on Home and focus transferred to the Deck button at `deckReady`; the focused deck resolved a `3px` solid `rgb(16, 40, 62)` outline; the deck target stayed well above `44 × 44px`. The later Active Card keyboard binding was neither added nor required. |
| Minimum supported viewport unaffected by the zoom fixes | 320 × 568 | PASS | After both corrections the Header keeps its `14px` wordmark and visible decorative mark, the Hero stays `195.95px`, the deck stays `204.47 × 272.63` at `44.80%`, the card-to-Hint gap stays `28.01px`, the brand group stays centered and there is no overflow — the `max-width: 300px` rule sits below the `320px` minimum supported viewport and cannot engage on a supported device. |
| Focused GREEN and CSS regression | Local Node | PASS | `tests/responsiveContracts.test.mjs`, `tests/homeHero.test.mjs`, `tests/dom.test.mjs`, `tests/render.test.mjs`, `tests/tabletopStyles.test.mjs`, `tests/editorialMotion.test.mjs` passed `56 / 56`. |
| Full automated regression | Local Node | PASS | `373` tests passed, `0` failed, `0` skipped, `0` todo (`363` baseline plus `10` Task 10 tests). |

## 2026-08-04 visual redesign Task 10 scope note

- Only two CSS corrections were required, both presentation-only and both scoped to conditions below the `320px` minimum supported viewport or to the Home grid track sizing: `styles/home.css` caps the Home column with `minmax(0, 1fr)`, and `styles/table.css` adds one `@media (max-width: 300px)` Header rule. No gameplay behavior, Premium Card internal, animation timing or JavaScript owner changed, and no production JavaScript measures layout.
- `styles/environment.css`, `styles/controls.css` and `styles/motion.css` were listed in the plan for this Task but needed no change: the environment layers already scale from the shell with no overflow at every viewport, the Hint already wraps within `28rem` with `overflow-wrap: anywhere`, and Reduced Motion behavior was already verified stable at every breakpoint in Task 9.
- Canonical screenshots could not be captured because the QA pane does not composite frames; the responsive matrix is recorded as measured values instead.

## 2026-08-04 visual redesign Task 10 gate status

- Responsive Editorial Composition: PASS.
- 200% Zoom and Existing Keyboard Accessibility: PASS.
- Integration Gate: TASK 11 PENDING.
- Formal Asset Integration: ASSET PENDING.
- Final Reference Visual Match: PENDING.

## 2026-08-04 visual redesign Task 11 run information

| Field | Value |
|---|---|
| Date | 2026-08-04 |
| Task | Task 11 — Full Integration Regression and Final Visual Match Gate |
| Production URL | `http://localhost:4173/` |
| Browser available in this environment | Claude in-app Chromium pane |
| Environment conditions | The pane forces `prefers-reduced-motion: reduce` and never fires rAF, so browser runs used the documented GSAP manual clock and exercised the approved Reduced paths; standard-path timing is covered by the fake-GSAP suites and the Task 7 real-GSAP fixture. Pointer capture was stubbed for synthetic drags only. The pane cannot composite frames, so the canonical screenshot set could not be produced; every browser result below is a live DOM, computed-style, accessibility or Resource Timing measurement. |
| Formal editorial assets | ASSET PENDING — none of the four approved files exist |
| Operator | Claude |

## 2026-08-04 visual redesign Task 11 checks

| Check | Scope | Result | Evidence |
|---|---|---|---|
| RED isolates the missing consolidated audit | Local Node | PASS | The first `tests/visualRedesignBoundaries.test.mjs` run failed `2 / 10`. Both failures were audit-rule defects rather than production defects and were corrected in the audit: the external-resource rule rejected the protected `styles/card.css` local `url("../assets/icons/conversation-mark.svg")` reference, and the owner counter counted `visibilitychange` string occurrences instead of registrations, reading one owner's `addEventListener`/`removeEventListener` pair as two owners. The rules now forbid remote URLs while requiring every `url()` to be repository-relative, and count only `addEventListener` registrations. |
| Production/fixture and remote boundary | Static audit over all `src/**`, `index.html`, `styles/**` | PASS | No production module or stylesheet references `tests/manual` or any remote host. The single `http` match in production is the SVG namespace constant in `cardView.js`. Every CSS `url()` is a repository-relative local asset. `docs/references/home-editorial-reference.png` remains a QA-only reference and appears nowhere in the production graph. |
| Card topology and control boundary | Static audit + production Browser | PASS | Exactly `3` Home Hero Cards, `8` deck proxies, `1` active Card, `1` environment shell, `1` active-card mount and exactly `2` production buttons (Start, Deck). No `next`, `previous`, `reshuffle`, `flip`, `reveal`, `discard`, `gyro` or `reduced` action, no forbidden copy, and the secondary mount is still an empty reserved `<div>`. |
| Runtime owner counts | Static audit over `src/**` | PASS | Exactly one `createCardGyroFloat`, one `createCardTilt`, one `bindCardGestures`, one `createDeviceOrientationSource` and exactly two `matchMedia` calls (reduced-motion, fine-pointer), all in `main.js`; at most one GSAP ticker owner, one visibility owner and one sensor registration exist, and production contains zero `requestAnimationFrame` loops. The Home Hero module has no motion, gesture, scheduler or listener dependency. |
| Nine-method animation port | Live import | PASS | `createAnimationContext()` still returns a frozen object whose keys are exactly the nine Controller methods. |
| Layer boundaries | Static audit | PASS | `src/state/**` imports no DOM or GSAP; `src/animations/**` imports no repository, reducer or session module; Renderer, screen transition and AnimationContext never mutate `remainingIds`, `drawnIds` or `currentCardId`; the Renderer contains no GSAP, timeline or transform write. |
| Protected gameplay contracts | SHA-256 audit, twice | PASS | All `19 / 19` Data, Question schema/repository, shuffle, GameState, Reducer, Selectors, Store, Session, Controller, Card presentation, Gyro, Tilt, Motion gate, gesture and shared `card.css` hashes match the Task 1 baseline before and after this Task. The audit is now enforced by an automated test, not only by manual comparison. |
| Full 20-card round in the browser | 390 × 844 production Browser | PASS | Home → composed entry → shuffle → draw, then 20 consecutive reveal-and-discard rounds alternating right/left gestures, reached `complete` with progress `20 / 20`. All `20` questions and all `20` card numbers were unique (shuffle order `06,15,04,13,19,17,01,07,03,09,18,02,10,20,14,11,16,12,05,08`), the completion panel showed「這一輪，我們聊完了。」, deck and active Card hid, topology stayed `3 / 8 / 1`, the completion announcement fired exactly once, and no horizontal overflow appeared at any point in the round. |
| End-to-end Controller regression | Local Node | PASS | A new deterministic test drives the same Home → `complete` round through the composed production bootstrap and asserts per-round Card Back start, progress `0/20 → 20/20`, `20` unique questions, single completion and shuffle announcements, and stable `8 + 1` topology. A second new test covers `complete → restart → readyToDraw → cardBack`, asserting the cycle counter increments, history clears and all cards return to the deck. |
| Error recovery path | Production Browser | PASS | Re-running the real bootstrap against a failing questions fetch reached the fixed `SESSION_FAILED` view: runtime status `error`, table status `error`, the exact copy「題目暫時無法載入，請重新整理頁面。」, deck/active Card/Home hidden, brand retained, and still only the pre-existing `start` and `deck` actions in the document. |
| Console, network and asset gate | Production Browser | PASS | Console returned zero warnings and zero errors across the full round. All `43` resources loaded with no `>= 400` status, there were zero remote requests and zero background-asset requests, confirming the absent formal assets produce no URL and no 404. |
| Environment cost at rest | Production Browser | PASS | After the complete round the only live animation object was the pre-existing Hint `opacity` CSSTransition; under the pane's forced Reduce every environment cycle stays cancelled, so the redesign adds no scripting work or DOM growth. |
| Asset budget and media boundary | Local Node | PASS | Gzipped `index.html`, `styles/`, `src/`, `data/` and `assets/icons/` total `63,372` bytes against the `184,320` byte budget. The project contains no photo or video production asset; the only image outside `tests/manual/screenshots/**` is the QA-only editorial reference. |
| No external dependency | Static audit | PASS | `package.json` declares no dependencies or devDependencies; no framework, CDN, `@font-face` or web-font request exists; GSAP still loads from the pinned local vendor path. |
| Node syntax | Local Node | PASS | `node --check` passed for all `73` project JavaScript and MJS files, including the six files named in the plan. |
| Focused regression suites | Local Node | PASS | The plan's full focused list (environment, tabletop, homeHero, dom, render, screenTransition, animationContext, editorialMotion, responsiveContracts, cardView, cardAnimations, cardTilt, reducedMotion, gyroMotion, deviceOrientation, cardGyroFloat, cardMotionIntegration, gestures, controls, gameController, visualRedesignBoundaries) passed `306 / 306`. |
| Complete automated suite | Local Node | PASS | `385` tests passed, `0` failed, `0` skipped, `0` todo, against the `314` baseline this redesign started from. |

## 2026-08-04 visual redesign Task 11 measurement corrections

- A first browser round reported `uniqueQuestions: 1`. Investigation showed the probe used a document-wide `.card-question-face__question` selector, which matches four nodes because the three decorative Home Hero Cards also carry an (empty) question face; the probe was reading an empty placeholder. Scoping the probe to `[data-active-card-mount]` showed distinct questions every round, and the re-run recorded `20 / 20` unique questions and card numbers. No production behavior was involved.
- Two Question Face nodes that automated geometry flagged as "clipped" were cleared by direct Range measurement in Task 10 and remain benign here: the `visually-hidden` difficulty label is a deliberate `1 × 1px` clipped node, and `.card-question-face__level` has `line-height` equal to `font-size`, producing paint overflow inside an `overflow: visible` box.

## 2026-08-04 v1 Task 21 run information

| Field | Value |
|---|---|
| Date | 2026-08-04 |
| Task | Task 21 — Exhausted Deck, Secondary Menu, and Recoverable Error UI |
| Production URL | `http://localhost:4173/` |
| Browser available in this environment | Claude in-app Chromium pane |
| Environment conditions | Same pane limits as the redesign tasks (forced Reduce, no rAF, GSAP driven by a page-session manual clock, no screenshots). Additionally, this pane applies Chromium intensive timer throttling after long hidden periods, which stalled a scripted 20-round browser replay at round 8. The `complete` and `error` presentations were therefore measured by rendering those states through the **real production Renderer against the real production DOM**; reaching `complete` by actually playing 20 rounds stays covered by the automated suite and the Task 11 browser run. |
| Formal editorial assets | ASSET PENDING — unchanged |
| Operator | Claude |

## 2026-08-04 v1 Task 21 checks

| Check | Scope | Result | Evidence |
|---|---|---|---|
| RED proves the secondary menu and recovery UI were absent | Local Node | PASS | The focused RED run failed at ESM import (`ERR_MODULE_NOT_FOUND` for `src/ui/secondaryMenu.js`) and failed `4` new Renderer contracts for the trigger availability model and the split complete/error copy nodes. |
| Trigger semantics | Fake DOM + 390 × 844 production Browser | PASS | The trigger is a native `button` with accessible name「更多選項」, `aria-haspopup="menu"`, `aria-controls`, and `aria-expanded` toggling `false ↔ true`; it measured exactly `44 × 44px` and the reserved slot stays mounted at every status. |
| Single approved v1 menu item | Static DOM + Browser | PASS | The menu exposes exactly one `role="menuitem"`,「重新洗牌」, measured `142 × 44px` and fully inside the viewport. No「重新開始」or「回首頁」placeholder, no disabled stub, and「重新洗牌」appears exactly once in the whole document — inside the menu, never as a persistent control. |
| Reshuffle calls only the Controller | Fake DOM | PASS | Selecting the item closes the menu and issues exactly one `controller.restart()`; no other Controller method and no `session.dispatch` is reachable from the module. |
| Animation-lock protection | Fake DOM + Browser | PASS | While `shuffling`, the trigger is `disabled` with `aria-disabled="true"` and neither opening nor selecting has any effect; an open menu closes automatically when the state becomes locked or unavailable, without stealing focus. |
| Keyboard and dismissal behavior | Fake DOM + Browser | PASS | `Escape` closes the menu, prevents default and returns focus to the trigger (`document.activeElement === trigger`); an outside pointer press closes it without moving focus; a press inside the menu keeps it open. |
| Restart from a live round | 390 × 844 production Browser | PASS | From `cardBack` at `1 / 20`, opening the menu and selecting「重新洗牌」returned the table to `readyToDraw` at `0 / 20` with the menu closed and `aria-expanded="false"`; drawing again produced a fresh `cardBack` with one active Card. |
| Restart through the composed production bootstrap | Local Node | PASS | A new integration test drives Start → shuffle → draw → reveal → discard → menu → reshuffle → draw through the real `main()` composition and asserts the menu state, progress reset and single active Card, then verifies cleanup removes both menu listeners. |
| Exhausted-deck panel | 390 × 844 production Browser (real Renderer + real DOM) | PASS | `complete` shows「這一輪，我們聊完了。」with the secondary hint「想再聊一次，可以從更多選項重新洗牌。」, hides the deck and the active Card, keeps progress at `20 / 20`, leaves the `•••` trigger enabled as the only way forward, announces completion once, fits inside the viewport (`390 × 354`) and causes no overflow. Nothing auto-restarts and nothing returns to Home. |
| Recoverable error panel | 390 × 844 production Browser (real Renderer + real DOM) | PASS | `error` shows「題目暫時無法載入，請重新整理頁面。」with a「重新整理」button measured `113 × 44px` (meets the 44px target), hides the complete panel, deck and active Card, disables the secondary trigger, retains the brand header and causes no overflow. |
| Error recovery is bound before bootstrap can fail | Fake production DOM | PASS | The reload action binds immediately after `getDom()`, so the bootstrap-failure path still exposes a working recovery button; the existing failure test now asserts one reload listener, zero reshuffle listeners, and zero listeners after cleanup. |
| Module boundary | Static audit | PASS | `secondaryMenu.js` performs no DOM query, owns no GSAP or timeline, imports no reducer/session/repository module, never calls `session.dispatch`, and references no fixture. |
| Full automated regression | Local Node | PASS | `400` tests passed, `0` failed, `0` skipped, `0` todo (`385` baseline plus `15` Task 21 tests). |
| Console | Production Browser | PASS | Zero warnings and zero errors across every Task 21 browser run. |

## 2026-08-04 v1 Task 21 conflicts with the completed visual redesign

- The redesign locked `secondaryMenuMount` as an **empty** 44 × 44px reservation and several suites asserted that emptiness. Task 21 is the approved owner that fills it, so those assertions were updated rather than deleted: `dom.test.mjs` now requires the `•••` trigger and exactly one `menu-reshuffle` item inside the reserved slot; `responsiveContracts.test.mjs` moved the 44px contract from `.game-table__secondary-mount:empty` to the mount, the trigger and the menu item; `visualRedesignBoundaries.test.mjs` now expects `5` production buttons (Start, Deck, trigger, menu item, reload) and asserts「重新洗牌」exists exactly once and only as a `role="menuitem"`.
- The Renderer previously hid the whole mount when the menu was unavailable. Because the trigger is now a real control that must stay reachable at `complete`, availability moved onto the trigger's `disabled`/`aria-disabled` state and the mount stays permanently mounted, preserving the Task 4 header geometry.
- The complete panel copy follows the plan's Task 21 wording「想再聊一次，可以從更多選項重新洗牌。」, which supersedes the original design spec line「想再聊一次，可以重新洗牌。」now that reshuffle lives inside the menu.

## 2026-08-04 v1 Task 21 scope note

- v1 intentionally ships only「重新洗牌」. 「重新開始」and「回首頁」remain reserved product slots with no approved Controller command, so no placeholder or disabled item was created.
- `bindErrorRecovery()` was added alongside `bindSecondaryMenu()` in the same module. The plan named only `bindSecondaryMenu`, but the error reload is Task 21's own recovery action and must survive a bootstrap failure, so it is bound separately and earlier.
- Task 21 adds no keyboard routing for the active Card and no focus-transfer rules; both remain Task 23.

## 2026-08-04 v1 Task 21 gate status

- Secondary Menu and Reshuffle Entry: PASS.
- Exhausted Deck Panel: PASS.
- Recoverable Error UI: PASS.
- Card Keyboard and Focus Rules: TASK 23 PENDING.
- Formal Asset Integration: ASSET PENDING.

## 2026-08-04 v1 Task 23 run information

| Field | Value |
|---|---|
| Date | 2026-08-04 |
| Task | Task 23 — Keyboard, Focus, and Accessibility Completion |
| Production URL | `http://localhost:4173/` |
| Browser available in this environment | Claude in-app Chromium pane |
| Environment conditions | Same pane limits as previous tasks. Additionally, the pane is not displayed, so a real `Tab` keypress dispatched through the browser does not reach the document's focus manager (focus stayed on `BODY`). Keyboard routing and focus movement were therefore verified with real `KeyboardEvent` dispatch plus `document.activeElement` sampling, and the `:focus-visible` ring was verified through CSSOM rule resolution rather than a rendered screenshot. |
| Formal editorial assets | ASSET PENDING — unchanged |
| Operator | Claude |

## 2026-08-04 v1 Task 23 checks

| Check | Scope | Result | Evidence |
|---|---|---|---|
| RED proves keyboard routing and focus rules were absent | Local Node | PASS | The focused RED run failed at ESM import (`ERR_MODULE_NOT_FOUND` for `src/ui/keyboard.js`) and failed `3` new Renderer contracts for the per-face `aria-keyshortcuts`, the interactive Card semantics and the stable-state focus rules. |
| Card Back reveal keys | Fake DOM + 390 × 844 production Browser | PASS | `Enter`, `Space` and the legacy `Spacebar` key each issue exactly one `controller.reveal()` and call `preventDefault()`; in the browser, pressing `Enter` on a focused Card Back advanced `cardBack → cardFront`. |
| Question Face discard keys | Fake DOM + Browser | PASS | `ArrowLeft`/`ArrowRight` issue exactly `discard("left", "button")` / `discard("right", "button")`; in the browser each arrow completed a full exit-and-replacement round, advancing progress `0 / 20 → 1 / 20 → 2 / 20`. `"button"` remains the existing Controller compatibility token for a non-pointer intent. |
| Per-face key isolation | Fake DOM + Browser | PASS | Card Back ignores both arrows and Question Face ignores `Enter`/`Space`; the browser confirmed arrows pressed on a Card Back leave the status unchanged. |
| Inert keys and modified presses | Fake DOM | PASS | `a`, `Escape`, `Tab`, `ArrowUp`, `ArrowDown`, `Home`, auto-repeat presses and any press carrying Meta/Ctrl/Alt/Shift produce no intent and no `preventDefault()`. |
| Locked and non-card statuses | Fake DOM | PASS | All ten remaining statuses (`home`, `deckEntering`, `deckReady`, `shuffling`, `readyToDraw`, `drawing`, `flipping`, `discarding`, `complete`, `error`) reject every gameplay key. |
| Focus follows stable states only | Fake DOM + Browser | PASS | Focus lands on the deck at `deckReady` and `readyToDraw`, on the active Card at `cardBack` including after a replacement, on the `•••` trigger at `complete`, and on the reload button at `error`. Repeated renders of the same status never re-steal focus, and revealing (`cardBack → cardFront`) deliberately leaves focus on the Card. The browser focus trail was `start → deck → deck → activeCard → activeCard → activeCard → activeCard` across a keyboard-only round. |
| Single focus owner | Static audit + Local Node | PASS | The ad-hoc `deckEntering → deckReady` focus rule was removed from `src/main.js`; the Renderer now applies every focus move from the same snapshot it renders, so exactly one module owns focus. |
| Active Card accessible semantics | Browser accessibility inspection | PASS | The active Card root exposes `role="button"`, `tabindex="0"`, `aria-disabled`, `aria-describedby="table-interaction-description"`, and a per-face `aria-keyshortcuts`: `Enter Space` with label「翻開對話卡牌」on the Card Back, and `ArrowLeft ArrowRight` with a label containing the question plus「使用左右方向鍵前往下一張」on the Question Face. `aria-keyshortcuts` is removed on non-card statuses. |
| Production tab order and targets | 390 × 844 production Browser | PASS | At `cardBack` the only tabbable production elements are the `•••` trigger (`44 × 44px`) and the active Card (`265 × 354px`); the deck correctly leaves the tab order while disabled. All targets meet the 44px minimum. Three Home Hero Cards and eight deck proxies carry no `tabindex` and never enter the tab order. |
| Screen-reader description and announcements | Browser | PASS | `[data-interaction-description]` stays `visually-hidden` and switches per face (Card Back:「點一下卡牌，或按 Enter／Space 翻開問題。」); the polite live region announced「已抽出卡牌，點擊翻面。」exactly once for the stable state. |
| Focus ring | CSSOM resolution | PASS | Four `:focus-visible` rules resolve: the global `base.css` ring plus dedicated rules for the deck, the active Card and the secondary/menu/panel actions. The active Card is matched by `.game-table__active-card > .card-root:focus-visible`, which applies `var(--focus-ring-width) solid var(--focus-ring-color)` — the redesign-approved `2px` navy ring on the light tabletop. A rendered screenshot of the ring under real keyboard focus was not possible in this pane. |
| Keyboard-only round through the composed bootstrap | Local Node | PASS | A new integration test drives Start → deck → deck → `Enter` → `ArrowRight` → `Space` → `ArrowLeft` through the real `main()` composition, asserting the focus target at each stable state, the per-face ARIA, progress `0 → 2 / 20`, one active Card, and that cleanup removes the single `keydown` listener. |
| No hidden fallback controls | Static audit | PASS | Production contains no hidden Next/Previous/Flip/Reveal button and no visually-hidden button acting as a keyboard fallback; the Card itself is the interactive surface. |
| Module boundary | Static audit | PASS | `keyboard.js` performs no DOM query, owns no GSAP, timeline, drag transform, pointer handling, reducer/session/repository import, and never calls `session.dispatch`. |
| Console | Production Browser | PASS | Zero warnings and zero errors. |
| Protected gameplay contracts | SHA-256 audit | PASS | All `19 / 19` protected files, including `src/ui/cardView.js` and `src/ui/gestures.js`, still match the redesign baseline — the interactive Card semantics are applied by the Renderer, not by editing the protected Card factory. |
| Node syntax | Local Node | PASS | `node --check` passed for `keyboard.js`, `secondaryMenu.js`, `render.js`, `main.js` and `dom.js`. |
| Full automated regression | Local Node | PASS | `412` tests passed, `0` failed, `0` skipped, `0` todo (`400` Task 21 baseline plus `12` Task 23 tests). |

## 2026-08-04 v1 Task 23 conflicts with the completed visual redesign

- The original plan specifies a `2px` **gold** focus ring with a `3px` navy offset, which assumed the pre-redesign dark navy tabletop. The approved Editorial Tabletop redesign replaced that surface with a light ivory table and set `--focus-ring-color` to navy for contrast. The existing navy tokens were kept and no token was changed; gold on the light surface would regress focus contrast.
- `src/ui/gestures.js` is listed in the plan's Task 23 modify list but is a protected, hash-locked file and needed no change: it already binds only pointer events, so the new `keydown` routing lives in its own module without touching gesture ownership.
- `src/ui/cardView.js` is protected, so `role`, `tabindex` and `aria-keyshortcuts` are applied by the Renderer on the shared Card root rather than baked into the Card factory.

## 2026-08-04 v1 Task 23 scope note

- Task 23 adds no visible control, no second input owner and no new GameState, action or Controller method. Deck `Enter`/`Space` continues to work through the native button, unchanged.
- Task 22 (`styles/responsive.css`) and Task 24 (final cross-browser/performance gate) were explicitly not started.

## 2026-08-04 UX Polish Phase 1 (A–E) run information

| Field | Value |
|---|---|
| Date | 2026-08-04 |
| Task | UX Polish Phase 1 — A type scale/rhythm, B palette, C ornaments, D value column, E Hero deck depth |
| Visual basis | `docs/references/home-editorial-reference.png` treated as the Final Visual Reference |
| Gap analysis | `docs/visual-gap-analysis-2026-08-04.md` |
| Production URL | `http://localhost:4173/` |
| Explicitly out of scope | `src/ui/cardView.js`, `styles/card.css`, formal background assets, any placeholder |
| Operator | Claude |

### Phase 1 — 390 × 844 geometry against the reference

| Element | Reference | Before | After | Δ vs reference |
|---|---:|---:|---:|---:|
| Brand mark top | 72.2 | 50.6 | 71.7 | **−0.5** |
| Brand mark width | 32.9 | 44.0 | 33.1 | **+0.2** |
| Gold rule top | 95.6 | absent | 101.4 | +5.8 |
| Eyebrow top | 125.3 | 110.1 | 123.6 | **−1.7** |
| H1 top | 160.0 | 142.8 | 158.5 | **−1.5** |
| H1 font-size | ~39.5 | 51.7 | 39.39 | **−0.1** |
| Statement top | 223.6 | 220.1 | 222.8 | **−0.8** |
| Statement bottom | 282.6 | 304.7 | 281.3 | **−1.3** |
| Statement font-size | ~12.9 | 16.77 | 12.87 | **0.0** |
| Hero top | 317.3 | 326.0 | 315.0 | **−2.3** |
| Hero bottom | 616.8 | 654.2 | 615.0 | **−1.8** |
| CTA top | 636.9 | 678.7 | 635.3 | **−1.6** |
| CTA size | 230 × 43.9 | 312 × 52 | 230.1 × 44 | **+0.1 / +0.1** |
| Value icons top | 716.9 | 771.2 | 712.2 | **−4.7** |
| Value titles top | 756.2 | 828.8 | 758.2 | **+2.0** |
| Value labels top | 772.7 | 854.8 | 778.4 | **+5.7** |
| Content bottom | ~820 | 892 | 794.9 | −25.1 |
| Document height | 844 | **916 (overflowed)** | **844 (fits)** | — |

Every load-bearing element now lands within **±2.3 CSS px** of the reference; the largest residual is the decorative gold rule at **+5.8px**, caused by our brand mark being 26.7px tall where the reference glyph measures 22px.

### Phase 1 checks

| Check | Result | Evidence |
|---|---|---|
| RED first | PASS | `tests/homePolish.test.mjs` failed `7 / 8` before implementation (type scale, CTA, rhythm, palette, ornaments, value column, Hero depth). |
| A — first screen holds the whole composition | PASS | `documentElement.scrollHeight` fell from `916` to exactly `844` at 390 × 844; the value column is now above the fold. |
| B — palette brightened and warmed | PASS | `--color-table-light` `#E6DFD5 → #FCF5E9` (L 224 → 245, reference highlight 246.5), `--color-table-base` `#D8D0C5 → #E6DACA` (L 209 → 216), `--color-table-warm-mid` set to the reference sample `#E0D2C8`, `--color-table-shadow` deepened to `#C0B0A2` for range. The ivory Question Face keeps a 26.8 luminance lead over the table, asserted in test. |
| C — ornaments present and decorative-only | PASS | Gold rule with centre diamond under the brand mark, four-point sparkle at the wordmark's upper right (CSS `clip-path`, so the `h1` keeps one text node), sparkle ornaments replacing the CTA's plain rules, and a circular scroll hint. All are `aria-hidden` spans or pseudo-elements; Home still exposes exactly one focusable control and no `tabindex`. |
| D — value column | PASS | Copy replaced with the reference's single-line labels (拉近彼此距離 / 從卡牌開始 / 創造更多連結), icons replaced with bubble-with-heart, two-people and heart, frame restyled as a soft embossed disc. All three labels render on one line at every viewport. |
| E — Hero deck depth | PASS | One `::before` pseudo-element behind the three shared Cards renders a repeating card-edge gradient. Visible depth rose from `8.1px` to `21.6px` at 390 (~3 card edges), `31.7px` at 768/1440. No DOM node, no focus stop, no runtime owner, and the Hero still mounts exactly three shared Cards. |
| 200% zoom defect found and fixed | PASS | At `195 × 422` the CTA's old `13rem` clamp floor (208px) exceeded the viewport and was being cut by the screen clip. The floor moved to `10.5rem`; the CTA now measures `168 × 44` with 13.5px clear each side and an unclipped label. |
| Four-viewport regression | PASS | 320 × 568, 390 × 844, 768 × 1024 and 1440 × 900 all report no horizontal overflow, CTA ≥ 44px, single-line value labels, and the depth layer inside the viewport. 390/768/1440 fit in one screen; 320 keeps its previously approved natural scroll. |
| Text clipping | PASS | The title's `scrollWidth` overhang is the intentional sparkle (12px), not text: a Range measurement shows the glyph run identical to the element box and fully inside the screen clip at 320 and at 200% zoom. |
| Functional regression | PASS | Start → entrance → shuffle → draw → keyboard reveal → arrow discard → secondary-menu reshuffle all completed; progress reset to `0 / 20`; Card topology stayed `3 / 8 / 1`. |
| Accessibility | PASS | Home exposes one focusable control and one `h1`; brand mark, gold rule, scroll hint, Hero and all value icons are `aria-hidden`; deck focus at `deckReady`; `aria-expanded` toggles correctly. |
| Reduced motion | PASS | Under the pane's forced Reduce, zero environment or Hero idle animations run. |
| Console | PASS | Zero warnings and zero errors. |
| Protected files | PASS | All `19 / 19` SHA-256 hashes unchanged; `cardView.js` and `card.css` untouched. |
| Full automated regression | PASS | `420` tests passed, `0` failed, `0` skipped, `0` todo. |

### Phase 1 contract updates and their reasons

| Contract | Change | Reason |
|---|---|---|
| `homeHero.test.mjs` value copy | full sentences → single-line labels | The reference renders labels; sentences wrapped to two lines and pushed the value row below the fold. |
| `homeHero.test.mjs` CTA rule | `clamp(14.5rem, 80vw, 20rem)` / `3.25rem` → `clamp(10.5rem, 59vw, 15rem)` / `2.75rem` | The reference CTA is a compact 230 × 44 pill; the new floor also fixes the 200% zoom clip. |
| `homeHero.test.mjs` Hero width | `240px` → `225px` | The reference front Card is ~225 × 300 CSS px. |
| `responsiveContracts.test.mjs` Hero target | 390 target `240 → 225` | Same reason; 320 and 768+ targets unchanged. |
| `tabletopStyles.test.mjs` palette | five `--color-table-*` values | Retuned against the reference backdrop; luminance and warmth floors now asserted numerically in `homePolish.test.mjs`. |

### Phase 1 remaining gaps

- **Hero horizontal proportion — blocked by the protected Card geometry.** The reference front Card measures ~158 × 300 CSS px (ratio 0.53); our shared Card is locked to 3:4 by `styles/card.css`. Matching the reference's card *height* (which drives the whole vertical rhythm) makes our card 225 wide, so the Hero assembly spans 72% of the viewport where the reference spans 58.5%. Closing this needs the protected Card ratio released.
- **Card back detail — deliberately out of scope.** Chinese sub-line, centre ring, varied corner ornaments and the lit navy gradient all live in `src/ui/cardView.js` and `styles/card.css`.
- **Background photography — ASSET PENDING.** The leaf shadow shape and the curved plinth the cards rest on cannot be reproduced by the CSS fallback; no placeholder was created.
- **Decorative gold rule sits 5.8px lower** than the reference because our brand mark glyph is taller than the reference's.

## 2026-08-05 Local Git initialisation and first commit

| Field | Value |
|---|---|
| Date | 2026-08-05 |
| Scope | Local `git init` and first commit only |
| Branch | `main` |
| Commit | `976da39 feat: complete conversation card game v1 release candidate` |
| Author and committer | `Gary <210468199+neo423@users.noreply.github.com>` |
| Remote | **none** — no remote configured, nothing pushed |
| Repository created | **no** |

Not performed, per instruction: `gh repo create`, `git remote add`, `git push`,
GitHub repository, Actions workflow, Pages, deployment.

### History slimming

`tests/manual/screenshots/` and `docs/references/` added to `.gitignore`.
Both remain on disk in full (63 files / 9.5 MB and 1 file / 1.8 MB); neither
is tracked.

| | Files | Size |
|---|---:|---:|
| Before | 202 | 12.78 MB |
| **Committed** | **139** | **1.70 MB** |

### A defect found and fixed before the commit stood

`core.autocrlf=true` is set globally on this machine, so Git rewrites LF to
CRLF **on checkout**. This repository verifies itself by SHA-256, so that
conversion is not cosmetic. Measured on a real clone of the first commit:

| Symptom | Result |
|---|---|
| `gsap.min.js` | 72,225 bytes with 11 CRLF pairs, against 72,214 at origin |
| GSAP vs its recorded `SOURCE.txt` hash | **MISMATCH** — contradicting `NOTICE.md`'s "redistributed unmodified" |
| 19 protected files | **all 19 changed** |
| `npm test` in the clone | **479 / 481, 2 failed** |

A fresh clone of the repository failed the repository's own integrity guards.

Fixed by adding `.gitattributes`: `* text=auto eol=lf`, explicit `binary` for
raster formats, and `-text` on the vendored GSAP runtime. The index was
renormalised and the commit amended — nothing had been pushed, so the history
still contains exactly one commit.

Re-verified on a second real clone:

| Check | Result |
|---|---|
| `gsap.min.js` | 72,214 bytes, **0 CRLF**, provenance hash **MATCH** |
| 19 protected files | **0 changed** |
| `conversation-mark.svg` pin | intact |
| Five icon binaries | byte-identical to origin, hash for hash |
| `npm test` in the clone | **481 / 481** |

This is a Git-level file only. No production behaviour, gameplay, visual or
asset content was altered.

### Pre-commit verification

`npm test` **481 / 481**; `node --check` 84 files, 0 errors; 19 protected
hashes unchanged; secret scan clean (validated against a bait file);
`tests/manual/screenshots`, `docs/references`, `dist/` and `.claude/` all
confirmed untracked.

### Author identity — resolved

The commit was first made with the machine's existing global identity,
`Gary <gary@example.com>`, which would not have attributed it to the `neo423`
GitHub account. Corrected before any push:

- `user.name` and `user.email` set **repository-locally only**; the global
  configuration was deliberately left untouched and still reads
  `Gary <gary@example.com>`.
- The first commit was amended with `--reset-author`, so **both** author and
  committer are now `Gary <210468199+neo423@users.noreply.github.com>`.
- The amend replaced the original commit, so the first commit is now
  **`976da39`**. The superseded commit is unreachable and is deliberately not
  named anywhere, so no dead hash is left in the repository.

The noreply address links the commit to the GitHub account without exposing a
real mailbox.

---

## 2026-08-05 Pre-Git Release Gate

| Field | Value |
|---|---|
| Date | 2026-08-05 |
| Scope | Verification gate before any Git or GitHub operation |
| Preview URL | `http://localhost:4190/conversation-card-game/` (dist staging at the Pages sub-path) |
| Result | **PASS**, with one minimal favicon metadata correction |
| Git operations performed | **none** — no `init`, `commit`, `push`, repository or deployment |

### Icon declarations

All three present in `index.html`: `favicon.ico` (ICO fallback), `app-icon.svg`
(typed `image/svg+xml`), `apple-touch-icon.png`. All three files exist.

Manifest icons verified against the real files by decoding each IHDR:

| Declared | `purpose` | `type` | Actual | |
|---|---|---|---|---|
| `icon-192.png` 192x192 | `any` | `image/png` | 192×192, type 2, 8-bit | MATCH |
| `icon-512.png` 512x512 | `any` | `image/png` | 512×512, type 2, 8-bit | MATCH |
| `icon-maskable-512.png` 512x512 | `maskable` | `image/png` | 512×512, type 2, 8-bit | MATCH |

### The one production change

`<link rel="icon" href="./assets/icons/favicon.ico">` declared
`sizes="32x32"`, but the file contains **three** frames (16/32/48). A browser
looking for a size not listed can skip the file. Corrected to
`sizes="16x16 32x32 48x48"`, and `tests/appIcons.test.mjs` now decodes the ICO
directory and asserts the declared sizes equal the frames actually present, so
the two cannot drift apart again.

Nothing else was changed: no gameplay, no visual, no other production
behaviour.

### dist staging, rebuilt clean from the allowlist

**56 files, 385,174 bytes.** Contents: `index.html`, `manifest.webmanifest`,
`LICENSE.md`, `NOTICE.md`, `assets/icons/` (7), `assets/vendor/gsap/` (3),
`data/` (1), `src/` (25), `styles/` (9).

| Check | Result |
|---|---|
| tests, docs, tools, references, screenshots, internal QA | **absent** |
| `README.md`, `package.json`, dotfiles | **absent** |
| Markdown in the artifact | only `LICENSE.md` and `NOTICE.md` |
| Root-absolute paths (`href="/`, `src="/`, `url("/`) | **none** |
| Resources loaded / non-200 / escaping the sub-path / cross-origin | 45–46 / **0** / **0** / **0** |

MIME on every shipped asset: `image/x-icon`, `image/svg+xml`, `image/png` ×4,
`application/manifest+json`, `application/json`, `text/markdown` ×2,
`text/plain` ×2. All rasters decode through the browser at their declared
sizes. `start_url` and `scope` both resolve to the sub-path root.

### Pre-commit hygiene scan

133 text files scanned against 20 credential and path patterns. **10 matches,
all benign**: seven documentation references to `dist/`, the `.gitignore` line
that excludes `.claude/`, one documentation mention of the word "scratchpad"
(no path), and GSAP's upstream author email inside the vendored library.

**Zero credentials. Zero personal absolute paths. Zero `.claude` content. Zero
scratchpad paths. Zero staging output.** `.git` and `.claude` do not exist.

The scanner was validated against a bait file first and caught all eleven
planted categories, so the clean result is not a silent failure.

### Repository size

**202 files, 12.78 MB** would enter the first commit.

| Area | Size |
|---|---:|
| `tests/` | 10.13 MB (of which `tests/manual/screenshots/` is ~9.5 MB) |
| `docs/` | 2.24 MB (of which `docs/references/` is ~1.87 MB) |
| everything else | 0.41 MB |

The deployed artifact is unaffected — this is repository weight only, but Git
history is effectively permanent, so it is a decision to make **before**
`git init`, not after.

### Verification suite

| Check | Result |
|---|---|
| `npm test` | **481 / 481**, 0 failed |
| `node --check` | 84 JS/MJS files, **0 syntax errors** |
| JSON validity | `package.json`, `manifest.webmanifest`, `questions.json`, hash manifest — all valid |
| 19 protected-file hashes | **19 OK, 0 changed** |
| `conversation-mark.svg` pin | unchanged |
| GSAP runtime vs its own `SOURCE.txt` hash | **MATCH** — redistributed unmodified, as `NOTICE.md` states |

### Game smoke test, run on the dist staging build

Boot → home (depth 8, 3 Hero cards) → start → `deckReady` → shuffle →
`readyToDraw` (depth 8) → twenty questions → `complete`.

| Check | Result |
|---|---|
| Questions seen / unique | **20 / 20** |
| Depth sequence | `8,8,7,7,6,6,6,5,5,4,4,4,3,3,2,2,2,1,1,0`, monotonic |
| Discard both directions | ArrowLeft and ArrowRight alternated, both worked |
| `complete` | depth 0, complete panel shown |
| Restart via secondary menu | `aria-expanded="true"`, depth **8 immediately** in `shuffling`, 8 settled |
| Space to flip, focus on card | both correct |
| Topology | 8 proxies, 0 focusable, 1 active card |
| Horizontal overflow / failed resources | none / 0 |
| GSAP | 3.12.5 |

`dist/` was removed after verification; it is generated from the allowlist and
is git-ignored.

---

## 2026-08-05 App Icon — generation and integration

| Field | Value |
|---|---|
| Date | 2026-08-05 |
| Scope | App icon artwork, all raster outputs, manifest and document integration |
| Basis | The approved App Icon reference sheet (「對話心」) |
| Preview URL | `http://localhost:4188` and `http://localhost:4189/conversation-card-game/` |
| Baseline entering this round | `466` passed |
| Result | `481` passed, `0` failed |

### Files

| File | Action |
|---|---|
| `assets/icons/app-icon.svg` | **new** — 774 B vector master, also the modern favicon |
| `assets/icons/favicon.ico` | **new** — 15,086 B, three independently drawn frames |
| `assets/icons/icon-192.png` | **new** — 2,837 B |
| `assets/icons/icon-512.png` | **new** — 8,174 B |
| `assets/icons/icon-maskable-512.png` | **new** — 7,033 B |
| `assets/icons/apple-touch-icon.png` | **new** — 2,688 B |
| `tools/build-icons.mjs` | **new** — generator, denylisted, never ships |
| `tests/appIcons.test.mjs` | **new** — 15 contracts |
| `manifest.webmanifest` | `icons` array added |
| `index.html` | favicon links replaced, `apple-touch-icon` added |
| `tests/releaseArtifact.test.mjs` | `apple-touch-icon` absence assertion removed |
| `tools/dev-server.mjs` | `.ico` and `.png` MIME types |

`assets/icons/conversation-mark.svg` — **unchanged**, all four in-app uses intact.
The deployment allowlist needed **no change**: `assets/icons` was already recursive.

### Two inconsistencies in the reference, and how they were resolved

| Item | Reference | Used | Why |
|---|---|---|---|
| Heart aspect | dimension lines give `280 / 320 = 0.875`; the caption says `0.798` | **0.875** | The dimension lines are the explicit engineering callout and they match the drawn artwork |
| Maskable clearance | `≈35.8px (17.5%)` | **measured 60.1px (29.3%)** | The sheet's figure is a bounding-box half-diagonal estimate; the heart's box corners are empty, so real maximum ink radius is far lower |

The `266.0 (51.9%)` callout was read as the **maskable variant's mark width**
shown as inner dashed construction (264 ≈ 266), not as the bubble width —
reading it as the bubble would make the bubble 83% of the heart, which
contradicts the drawn artwork. Bubble geometry was therefore taken from the
artwork, not derived from that callout.

### Measured geometry (decoded from the PNGs, not self-reported)

| File | Mark box | Spec width | Aspect | Centring | Max ink radius / safe |
|---|---|---:|---:|---|---|
| `icon-512.png` | **320 × 280** | 320 | 0.875 | 96/96, 116/116 | 175.4 / 204.8 |
| `icon-maskable-512.png` | **264 × 232** | 264 | 0.879 | 124/124, 140/140 | **144.7 / 204.8** |
| `icon-192.png` | **120 × 106** | 120 | 0.883 | 36/36, 43/43 | 65.9 / 76.8 |
| `apple-touch-icon.png` | **112 × 98** | 112 | 0.875 | 34/34, 41/41 | 61.5 / 72.0 |

The `any` 512 icon also fits inside the safe circle, so it survives masking too.

### Format verification

- PNGs: `512/512/192/180`, 8-bit, **colour type 2 (truecolour, no alpha
  channel possible)**, non-interlaced, no `tRNS`, all four corners exactly
  `rgb(10,32,53)`.
- ICO: three entries `16/32/48`, all 32-bit, every pixel alpha `255`.
- Tier separation proven numerically: the 16px frame's ink share is
  measurably higher than the 32px frame's, which it could not be if one
  drawing had simply been rescaled.

### Master versus raster

`app-icon.svg` and `icon-512.png` drawn into a 512 canvas and compared per
pixel: mean channel delta **0.062**, only **1,152 / 262,144 (0.439%)** pixels
differ beyond the antialiasing threshold and all of those are edge pixels.
Sampled colours are exact: plate `rgb(10,32,53)`, glyph `rgb(197,164,94)`.

### Browser QA

At the repository root and on the sub-path mirror: all six icons HTTP `200`
with correct MIME, all decode to their declared sizes, and the three manifest
icons resolve **inside** `/conversation-card-game/` when resolved against the
manifest URL. 46 resources, `0` failed, `0` escaping the sub-path.

Full twenty-question playthrough re-run on the mirror after the `<head>`
change: depth sequence `8,8,7,7,6,6,6,5,5,4,4,4,3,3,2,2,2,1,1,0`, identical to
previous runs; `complete` at depth `0`; the card back still masks from
`conversation-mark.svg`; `0` focusable proxies; no horizontal overflow.

### Deviation from the proposal, with reason

The proposal said the SVG master would be the single geometry source and the
rasteriser would parse it. **The generator owns the geometry instead, and
writes both the master and the rasters.** Deriving tiers B and C by
recombining subpaths of the master would need boolean geometry — under both
even-odd and nonzero winding, the region where the tail overlaps the bubble
body fills back in as gold. Parameterising the outline makes tier B simply
`withTail: false` and tier C `bubble: null`, with still only one definition.

### Remaining

Social share image (`assets/social/og-image.png`) — spec written, not
produced; it needs the real URL to be useful, and `assets/social/` would have
to be added to the allowlist explicitly.

---

## 2026-08-04 Release Preparation batch 2 — R-2 licensing, R-3 manifest, R-5 README

| Field | Value |
|---|---|
| Date | 2026-08-04 |
| Scope | R-2 licensing documents, R-3 Web App manifest, R-5 README, plus the index.html release-metadata moves |
| Preview URL | `http://localhost:4188` (repository root) and `http://localhost:4189/conversation-card-game/` (Pages sub-path mirror) |
| Baseline entering this round | `453` passed |
| Result | `466` passed, `0` failed |

### Files

| File | Action |
|---|---|
| `LICENSE.md` | **new** — first-party All Rights Reserved, © 2026 G423 Studio |
| `NOTICE.md` | **new** — third-party components, GSAP attribution and ownership disclaimer |
| `manifest.webmanifest` | **new** — work-title manifest, no icons, no service worker |
| `README.md` | **new** — public project documentation |
| `index.html` | `RELEASE PENDING` comment removed; `robots` and `rel="manifest"` added |
| `tools/dev-server.mjs` | `.webmanifest` and `.md` MIME types (dev only, not deployed) |
| `tests/releaseArtifact.test.mjs` | allowlist extended; 13 new contracts |

### Contract changes, with reasons

| Assertion | Change | Reason |
|---|---|---|
| `RELEASE PENDING` present in `index.html` | **inverted** to must-be-absent | Reviewer decision: outstanding work moves to the release document; shipped markup carries no pending commentary. The same test now asserts the release document names every moved item. |
| `rel="manifest"` absent | **removed** from the brand-absent test | The manifest no longer depends on the undecided brand — it uses the work title. `apple-touch-icon` and `og:site_name` remain asserted absent. |

### Verification at the repository root

| Check | Result |
|---|---|
| `robots` meta as parsed by the browser | `noindex, nofollow` |
| `RELEASE PENDING` / `TODO` / `FIXME` in served HTML | none |
| Manifest HTTP status and type | `200`, `application/manifest+json` |
| Manifest `icons` key | **absent** — nothing points at unbuilt artwork |
| `theme_color` / `background_color` | `#E6DACA` / `#E6DACA`, matching `--color-page` and the document `theme-color` |
| Service worker registrations / controller | `0` / none |
| `LICENSE.md`, `NOTICE.md`, GSAP `LICENSE.txt`, `SOURCE.txt` | all `200` |
| Console | clean |

### Verification on the GitHub Pages sub-path mirror

A `dist/`-shaped mirror was built strictly from the allowlist and served at
`/conversation-card-game/`.

| Check | Result |
|---|---|
| Artifact contents | 8 top-level entries, **348 KB**; only `LICENSE.md` and `NOTICE.md` are Markdown |
| Tests, docs, tools, screenshots, `README.md`, `package.json` present? | **none** |
| Resources loaded / failed | `46` / **`0`** |
| Resources resolving outside `/conversation-card-game/` | **`0`** |
| `start_url` and `scope` resolution | both `http://localhost:4189/conversation-card-game/` — the sub-path root, not the origin root |
| Document within manifest scope | yes |
| App boot | reached `home`, 20 questions loaded |

### Functional regression on the mirror

A complete twenty-question playthrough was driven on the sub-path mirror after
the `<head>` changes.

| Check | Result |
|---|---|
| Depth sequence | `8, 8, 7, 7, 6, 6, 6, 5, 5, 4, 4, 4, 3, 3, 2, 2, 2, 1, 1, 0` — identical to the pre-release run |
| Monotonic, max drop per step | yes, `1` |
| `data-deck-depth` vs active-layer count vs painted layers | agreed on **every** round, zero mismatches |
| Progress readout | `0 / 20` … `19 / 20`, 20 distinct values |
| `complete` | depth `0`, deck mount not rendered |
| Restart | `8` immediately on entering `shuffling`, `8` after settling |
| Topology | 3 Hero / 8 proxies / 1 active |
| Focusable proxies | `0` |
| Keyboard flip and directional discard | working |
| Horizontal overflow | none |

### Decisions recorded

- **`display: standalone`.** `fullscreen` was rejected because it hides the OS
  status bar and the safe-area insets the layout budgets around, and a game
  with no navigation offers no way back out. `minimal-ui` was considered for
  its reload affordance given there is no service worker, but the app already
  ships an in-page error panel with a reload action, so the recovery path
  exists without surrendering the app-like presentation.
- **`background_color` equals `theme_color` equals `#E6DACA`**, matching
  `--color-page`, so an installed launch shows no colour flash before paint.
- **No `icons` member at all.** Declaring icons that do not exist would make
  the manifest invalid in DevTools and could ship broken install artwork; the
  key is omitted until the artwork exists.
- **`.md` in the artifact is safe under the chosen deployment method.** The
  Actions-artifact path serves files verbatim with no Jekyll pass, so
  `LICENSE.md` and `NOTICE.md` stay reachable at their own paths. Browsers
  will download rather than render them, which is acceptable — they ship for
  licence-compliance, not for reading in place. This is also why `.nojekyll`
  remains unnecessary.

### Batch 1 (R-1, R-4) evidence

Recorded in `docs/deployment-allowlist-2026-08-04.md`: `.gitignore` created,
`theme-color` corrected to `#E6DACA`, sub-path compatibility proven against a
served mirror, allowlist encoded as executable contracts, `404.html` judged
unnecessary for a single-page app with no client routing, and `.nojekyll`
deliberately not added.

### Batch 2 remaining gaps

- G423 Studio is the production/copyright brand, not the product name; `og:site_name` and a visible footer remain intentionally absent.
- `canonical`, `og:url`, `og:image` and `sitemap.xml` still need the real
  deployment URL; no placeholder URL was written anywhere.
- App icon artwork not produced; manifest `icons` and `apple-touch-icon`
  stay absent until it is.
- `noindex, nofollow` is a Release Candidate hold, to be revisited at v1.0.

---

## 2026-08-04 Deck depletion — deck thickness follows the remaining cards

| Field | Value |
|---|---|
| Date | 2026-08-04 |
| Proposal | `docs/deck-depletion-proposal-2026-08-04.md` |
| Files changed | `src/ui/render.js`, `styles/table.css`, `styles/motion.css` (+ tests) |
| Not changed | `index.html`, `src/ui/dom.js`, `src/animations/**`, all 19 protected files |
| Operator | Claude |

### Depth model

`visibleProxyCount = min(8, max(0, ceil(remainingIds.length × 8 ÷ 20)))`, with
`home` / `deckEntering` / `deckReady` / `shuffling` forced to the full 8 so the
entrance and shuffle choreography still has all eight proxies to move.

`remainingIds` already excludes the card in hand, so it is used directly with
no extra subtraction — the last card in play leaves zero layers behind it.

| Remaining | Layers | Remaining | Layers |
|---:|---:|---:|---:|
| 20 · 19 · 18 | 8 | 8 · 9 · 10 | 4 |
| 17 · 16 | 7 | 6 · 7 | 3 |
| 15 · 14 · 13 | 6 | 3 · 4 · 5 | 2 |
| 12 · 11 | 5 | 1 · 2 | 1 |
| — | — | **0** | **0** |

### Measured 20-round sequence (390 × 844, live browser)

`8, 8, 7, 7, 6, 6, 6, 5, 5, 4, 4, 4, 3, 3, 2, 2, 2, 1, 1, 0`

- Maximum drop in any single step: **1 layer**
- Depth never increased at any point
- `data-deck-depth`, the count of `data-deck-layer="active"` proxies and the
  count of proxies with computed `opacity > 0.5` agreed on **every** round

### Endgame and restart

| State | Result |
|---|---|
| Last three cards (remaining 2) | depth **1**, decorated top proxy still active |
| Last two cards (remaining 1) | depth **1** |
| Last card in hand (remaining 0) | depth **0**, all eight proxies retired |
| `complete` | depth **0**; deck mount hidden by the existing renderer rule |
| Immediately after restart (`RESTART_STARTED` → `shuffling`) | depth back to **8**, all eight active |
| After `RESTART_COMPLETED` (`readyToDraw`) | depth **8**, eight visible |

### Retirement order and ownership

At depth 6 the layer map was `retired, retired, active × 6` — retirement always
starts at DOM index 0 (the deepest proxy) and DOM index 7, which carries the
full card-back artwork, is the last to go.

The only inline styles on the proxies are the original `--stack-*` custom
properties from the markup; **no inline `opacity` or `transform` from the
renderer** (`anyInlineOpacity: false`). Retirement is a stylesheet rule
(`.table-deck__proxy[data-deck-layer="retired"] { opacity: 0 }`), so the deck
animations' `clearProps: "transform,opacity,willChange"` cannot wipe it.

### Animation behaviour

The fade is armed by status. Measured through the CSSOM against all twelve
statuses:

| Armed | Not armed |
|---|---|
| `readyToDraw`, `drawing`, `cardBack`, `flipping`, `cardFront`, `discarding` | `home`, `deckEntering`, `deckReady`, `shuffling`, `complete`, `error` |

Entrance and shuffle drive proxy opacity through GSAP per frame, so they are
excluded. Arming `drawing` and `discarding` means the transition is already in
place before the depth changes on entering the next stable state — and because
the reducer only mutates `remainingIds` on the `*_COMPLETED` actions, the
thickness never changes mid-animation.

- Standard motion: `transition: opacity 320ms var(--ease-standard)`, verified
  present in `table.css` and matching the proxy element in every armed status.
- Reduced motion: the QA pane forces Reduce, and the proxies resolved
  `transition-property: none`, `transition-duration: 0s` — the deck snaps
  straight to the correct layer count.

### Regression

| Check | Result |
|---|---|
| DOM topology | **3 / 8 / 1**, unchanged — all eight proxies stay in the DOM |
| Layout stability | deck box identical full vs thinned: `204 × 273 @118` at 320, `300 × 400 @205` at 1440 |
| Keyboard reveal / arrow discard | PASS on a thinned deck |
| Tap flip / swipe discard / replacement | PASS on a thinned deck |
| Focus after replacement | stays on the active Card |
| Secondary menu | `aria-expanded` toggles correctly |
| Proxies still `pointer-events: none` | yes, all 8 |
| Proxies still `aria-hidden="true"` | yes, all 8 |
| Proxies focusable | **0** |
| Deck button ARIA | unchanged (`牌堆目前無法操作` while disabled) |
| Drag residue | none |
| Horizontal overflow | none at any viewport |
| Console | zero warnings, zero errors |
| Protected files | all **19 / 19** hashes unchanged |
| Full automated suite | **453 passed, 0 failed, 0 skipped, 0 todo** |

### Contract additions

The DOM topology contract is unchanged and now sits alongside an orthogonal
one: **visible proxy depth is a pure function of GameState, valued 0–8**.
`tests/deckDepletion.test.mjs` adds 11 checks (full 21-value mapping, pre-deal
statuses, no double-counting of the in-hand card, endgame depths, monotonic
non-increasing sequence, retirement order, no renderer inline styles, restart
recovery, stylesheet/transition scoping, reduced motion, DOM topology).
`tests/gameController.test.mjs` now asserts the depth sequence across a real
20-round production run.

## 2026-08-04 UX Polish F-3 — Container-relative card-back typography

| Field | Value |
|---|---|
| Date | 2026-08-04 |
| Scope | Card-back typography and internal spacing only. No ratio, gesture, animation, focus, ARIA, topology or 26px endpoint change. |
| Files changed | `styles/card.css` only (plus tests and QA). `src/ui/cardView.js` was **not** touched again. |
| Operator | Claude |

### Final formulas

Calibrated so the Table card at 390 × 844 (265.19px wide) keeps its approved rendering exactly.

| Property | Before | After |
|---|---|---|
| `.card-root` container | — | `container-type: inline-size` |
| `.card-back__brand` font-size | `clamp(1rem, calc(0.78rem + 1.5vw), 1.35rem)` | `clamp(0.75rem, 6.9cqw, 1.35rem)` |
| `.card-back__subbrand` font-size | `clamp(0.46rem, calc(0.38rem + 0.34vw), 0.62rem)` | `clamp(0.4rem, 2.8cqw, 0.62rem)` |
| `.card-back__content` gap | `clamp(0.3rem, 1.4vw, 0.65rem)` | `clamp(0.2rem, 2.06cqw, 0.65rem)` |
| `.card-back__divider` margin-block | `clamp(0.05rem, 0.45vw, 0.2rem)` | `clamp(0.03rem, 0.66cqw, 0.2rem)` |

Containment sits on `.card-root`, above the 3D chain, so flip, tilt and float layers are untouched. `container-type` appears exactly once in the file.

### Measured type at every required size

| Surface | Viewport | Card width | Brand | Sub-line | Brand ÷ card |
|---|---|---:|---:|---:|---:|
| Home | 320 × 568 | 171 | 12.00 (floor) | 6.40 (floor) | 7.01% |
| Home | 390 × 844 | 197 | 12.83 | 6.40 (floor) | 6.53% |
| Home | 768 × 1024 | 289 | 18.84 | 7.64 | 6.52% |
| Home | 1440 × 900 | 289 | 18.84 | 7.64 | 6.52% |
| Home | 200% zoom (195 × 422) | 127 | 12.00 (floor) | 6.40 (floor) | — |
| Table | 320 × 568 | 205 | 14.11 | 6.40 (floor) | 6.89% |
| Table | 390 × 844 | 266 | **18.30** | **7.43** | 6.89% |
| Table | 768 × 1024 | 301 | 20.70 | 8.40 | 6.89% |
| Table | 1440 × 900 | 301 | 20.70 | 8.40 | 6.89% |
| Table | 200% zoom (195 × 422) | 133 | 12.00 (floor) | 6.40 (floor) | — |

The Table at 390 keeps its approved 18.33px brand line (now 18.30px) and 7.41px sub-line (now 7.43px). Inside the clamp the brand-to-card ratio is a constant 6.89–6.90% on every surface; the two Home readings at 6.52% are the same constant measured against the rotated bounding box rather than the container. Before F-3 the same Table card rendered 17.28px at 320 and 21.60px at 1440 purely because the viewport changed — that inconsistency is gone.

### Clipping, wrapping and collision results

Across all ten surface × viewport combinations above:

| Check | Result |
|---|---|
| Brand text clipped | **never** |
| Sub-line clipped | **never** |
| Brand lines | **1** everywhere |
| Sub-line lines | **1** everywhere |
| Card back overflow | **none** |
| Corner ornaments overlapping text | **never** |
| Corner ornaments overlapping the brand mark | **never** |
| Ring overlapping text | **never** (see the ring correction below) |
| Ring enclosing the brand mark | yes at every size where the ring is shown |

### Ring correction found by the requirement-10 checks

The F-2 ring failed the "ring must not cover text" check: it spanned 26.7%–68.3% of card height and crossed both the wordmark and the sub-line on Home and Table. Two defects were found and fixed:

1. **Percentage translate resolves against the element, not the card.** `translateY(-6%)` moved the ring by 6% of its own diameter, not 6% of the card, so it sat far lower than intended. The centre is now set with `inset-block-start: 43.5%` and a plain `translate(-50%, -50%)`.
2. **A width-driven ring cannot satisfy both ratios.** Sized from the Card height instead (`height: 21%; aspect-ratio: 1`), the ring encircles the mark and finishes above the wordmark at both the 3:4 Table ratio and the 0.62 Home ratio: measured `33.1%–54.2%` on Home against a wordmark starting at `54.9%`, and `33.1%–54.0%` on Table against `57.0%`.

At 200% zoom the card shrinks to 127–133px, where the type has hit its readability floor and therefore stops scaling with the card; the content block then grows into the ring band. A container query (`@container (max-width: 155px)`) stands the purely decorative ring down at those sizes, which restored a clean result at 200% zoom on both surfaces.

### Regression

| Check | Result |
|---|---|
| Table card ratio | **0.7500**, unchanged |
| Table card sizes | 205 × 273 / 266 × 354 / 301 × 401, unchanged |
| 26px reading endpoint | unchanged |
| Entrance → shuffle → draw → tap flip → swipe discard → replacement | PASS, progress `0 → 1 / 20` |
| Keyboard reveal and arrow discard | PASS |
| Secondary menu reshuffle | PASS, progress reset to `0 / 20` |
| Focus to deck at `deckReady` | PASS |
| Question Face rendering and star count | PASS (level stars correct) |
| Drag residue | none |
| Topology | `3 / 8 / 1` |
| Console | zero warnings, zero errors |
| Full automated suite | **431 passed, 0 failed, 0 skipped, 0 todo** |
| `node --check` | passes |

### Hashes

| File | Before F-1 | After F-1/F-2 | After F-3 |
|---|---|---|---|
| `styles/card.css` | `36a1d844…ac8aad75` | `e9046559…885b3f46` | `d9eee710…576009db` |
| `src/ui/cardView.js` | `81cb6667…10daa230` | `2fc1198e…7a3c3648` | `2fc1198e…7a3c3648` (**unchanged**) |

Only `styles/card.css` moved in F-3. The other **18 protected files, including `src/ui/cardView.js`, are byte-identical** to their post-F-2 values, and the full 19-entry audit passes.

### Remaining card-back risks

- Below ~155px card width the type sits on its floor rather than scaling, so the back's internal proportions stop being constant and the ring stands down. This only occurs under heavy browser zoom; no text clips or wraps there.
- The **Question Face** still uses viewport units (`styles/card.css` lines ~388+). It was deliberately left alone: F-3 was scoped to the card back, and the Question Face only ever renders on the Table, whose ratio and width are unchanged. Converting it would be a natural follow-up.
- Home hero share, vertical rhythm, deck depth and Table geometry were not touched in F-3.

## 2026-08-04 UX Polish F-1 / F-2 — Card ratio knob and shared card-back ornaments

| Field | Value |
|---|---|
| Date | 2026-08-04 |
| Scope | F-1 ratio parameterisation, F-2 shared card-back decoration. **F-3 (container-relative text) NOT started** — separate reviewer gate. |
| Approved unprotection | `styles/card.css`, `src/ui/cardView.js` only |
| Home ratio | Reviewer chose the compromise **0.62** rather than the reference's 158/300 (0.527) |
| Operator | Claude |

### Hash re-baseline (2 files only)

| File | Previous | Current |
|---|---|---|
| `styles/card.css` | `36a1d844…ac8aad75` | `e9046559…885b3f46` |
| `src/ui/cardView.js` | `81cb6667…10daa230` | `2fc1198e…7a3c3648` |

The other **17 protected files were verified byte-identical both before and after** the change (`unchanged=17, unexpectedly-changed=0`), and the full 19-entry audit passes against the updated manifest. The manifest records the previous values and the reason under a `rebaselined` block.

### Home Hero result at 390 × 844

| Metric | Before F | After F | Reference |
|---|---:|---:|---:|
| Card ratio | 0.75 | **0.62** | 0.527 |
| Hero wrapper | 225 × 300 | **186 × 300** | — |
| Front Card (rotated) | 235 × 301 | **196 × 306** | 158 × 300 |
| Visible deck depth | 21.6 | 16.4 | ~41 |
| **Hero horizontal share** | **72.2%** | **60.5%** | **58.5%** |
| Hero top / bottom | 315 / 615 | **315 / 615** | 317.3 / 616.8 |
| Document height | 844 | **844 (still one screen)** | 844 |

**Gap to the reference closed from +13.7 to +2.0 percentage points**, with the vertical rhythm unchanged (Hero top/bottom identical to the pre-F values, still within 2.3px of the reference).

### Gameplay Table — unchanged geometry

| Contract | Result |
|---|---|
| `--card-ratio` on the Table | **unset** — runs the `3 / 4` default |
| Active Card | `265 × 354`, ratio **0.7500** |
| Deck proxy | `265 × 354`, ratio **0.7500** |
| Reading endpoint | **26px**, unchanged |
| Topology | `3 / 8 / 1`, unchanged |

### Card back after F-2 (both screens)

| Item | Home | Table |
|---|---|---|
| Sub-line | 家庭互動對話卡牌 | 家庭互動對話卡牌 |
| Centre gold ring | `107 × 107` = **54.3%** of card | `148 × 148` = **55.6%** of card |
| Corner ornaments | 4 corners, **2 distinct glyphs** (3 sparkles + 1 heart), no rotated duplicates | same |
| Navy gradient | top-lit `178deg` gradient added | same |
| Brand text clipped | **no** | **no** |
| Sub-line clipped | **no** | **no** |
| Back overflow | — | **none** |

`STORIES WE NEVER ASKED` no longer appears in `cardView.js` or `index.html`.

### Structural guard rails added

| Guard | Assertion |
|---|---|
| One knob only | `card.css` must declare `aspect-ratio: var(--card-ratio, 3 / 4)` |
| Home allowlist | the set of `--card-*` properties declared in `home.css` must equal exactly `{ --card-ratio }` |
| Table zero-override | `table.css`, `controls.css`, `environment.css`, `motion.css`, `tabletop.css` must never declare `--card-ratio` |
| No second implementation | `home.css` must not style `.card-back`, `.card-inner`, `.card-lift`, `.card-float`, `.card-tilt`, `.card-surface`, `.card-edge` or `.card-question-face` |
| Ornament contract | ring ≥45% width and pointer-safe, four corner glyphs with ≥2 distinct paths, no `rotate` on corners, `178deg` gradient present |

### Four-viewport results

| Viewport | Hero wrapper | Hero share | Brand / sub-line clipped | Fits one screen | Horizontal overflow |
|---|---|---:|---|---|---|
| 320 × 568 | 162 × 261 | 64.2% | no / no | no (approved scroll) | none |
| 390 × 844 | 186 × 300 | 60.5% | no / no | **yes** | none |
| 768 × 1024 | 273 × 440 | 45.1% | no / no | **yes** | none |
| 1440 × 900 | 273 × 440 | 24.0% (36.0% of the 960 shell) | no / no | **yes** | none |

The `320` Hero height stays `261` exactly as before F, because the `46dvh` cap term was scaled by the Home ratio.

### Functional and accessibility regression

| Check | Result |
|---|---|
| Tap flip → Question Face | PASS |
| Swipe discard + replacement | PASS, progress `0 → 1 / 20` |
| Keyboard reveal (`Enter`) and discard (`ArrowRight`) | PASS, progress `1 → 2 / 20` |
| Focus moves to the replacement Card | PASS |
| Secondary menu reshuffle | PASS, `aria-expanded` toggles |
| Drag residue after the round | none (no inline transform, will-change or `is-dragging`) |
| Console | zero warnings, zero errors |
| Full automated suite | **424 passed, 0 failed, 0 skipped, 0 todo** |
| `node --check` | passes |

No gesture threshold, animation timing, focus rule or responsive cap changed — the Table's card width, the only input to those contracts, is unchanged.

### F-1 / F-2 remaining gaps

- **Hero share is 60.5% vs the reference 58.5%.** Closing the last 2 points would need either the reference's 0.527 ratio (reviewer chose 0.62) or cutting the deck depth from 16.4px to ~9px, which would weaken the thick-deck read. Left as is.
- **Card-back text still scales with the viewport, not the card.** This is exactly the F-3 change and is deliberately not started; at 0.62 the Home card back is wide enough that nothing clips today, verified at all four viewports.
- **Background photography** remains ASSET PENDING and unaffected by this phase.

## 2026-08-04 v1 Task 24 — Final QA Gate

| Field | Value |
|---|---|
| Date | 2026-08-04 |
| Task | Task 24 — Full Flow Regression, Cross-Browser QA, and Performance Gate (with the reduced Task 22 items folded in) |
| Production URL | `http://localhost:4173/` |
| Browser available in this environment | Claude in-app Chromium pane |
| Scope decision | Reviewer approved dropping the original Task 22: no `styles/responsive.css` was created, no existing media query was rewritten, and no second breakpoint owner was introduced. Task 22's two remaining acceptance items — the 20 × 4 question matrix and the orientation-switch check — were executed here. |
| Environment conditions | The pane forces `prefers-reduced-motion: reduce`, never fires rAF, cannot composite screenshots, and applies Chromium intensive timer throttling (`setTimeout` clamped to roughly 1s). All browser driving therefore used the documented GSAP manual clock plus **microtask-only** stepping, which is unaffected by timer throttling. Synthetic `PointerEvent.timeStamp` is read-only, so a realistic slow drag cannot be forged in this pane. |
| Formal editorial assets | ASSET PENDING — none of the four approved files exist |
| Operator | Claude |

### 1. Question × viewport matrix — 80 combinations

Each of the 20 approved questions was rendered through the **real production Renderer and the real `renderCard()`** onto the real production DOM at each viewport, and measured against 23 checks per combination (1,840 assertions total).

| Viewport | Combinations | Passed | Failed | Level distribution |
|---|---:|---:|---:|---|
| 320 × 568 | 20 | 20 | 0 | 4 / 4 / 4 / 4 / 4 |
| 390 × 844 | 20 | 20 | 0 | 4 / 4 / 4 / 4 / 4 |
| 768 × 1024 | 20 | 20 | 0 | 4 / 4 / 4 / 4 / 4 |
| 1440 × 900 | 20 | 20 | 0 | 4 / 4 / 4 / 4 / 4 |
| **Total** | **80** | **80** | **0** | — |

Checks applied to every combination: question text not clipped, question inside the face, face not overflowing, question text matches the data exactly, exactly 5 stars, **active star count equals the question level**, stars inside the face and not clipped, `Level N` text matches, hidden difficulty label「難度 N，共 5 級」matches, zero-padded card number matches, category not clipped, card inside the viewport, card ratio within 0.01 of 3:4, hint not clipped, hint not overlapping the card, hint inside the viewport, progress not clipped, header not overlapping the card, secondary trigger at least 44 × 44, trigger inside the viewport, trigger not overlapping progress, and no horizontal overflow.

### 2. Orientation switching

| Surface | Portrait 390 × 844 | Landscape 844 × 390 | Result |
|---|---|---|---|
| Home | Hero `240 × 320`, CTA `312 × 52`, no overflow | Hero `330 × 440` inside the viewport, CTA `320 × 48`, single-line title, natural vertical scroll, no horizontal overflow | PASS |
| `readyToDraw` | Deck `265.2 × 353.6`, centre `45.0%`, hint top `584.6` | Deck `157.9 × 210.6`, centre `45.0%`, hint top `308.8` | PASS |
| `cardBack` | — | Card `157.9 × 210.6` at centre `51.7%` (the protected 26px reading offset), header/hint never overlap the card | PASS |
| Question Face → rotate back to portrait | Card `265.2 × 353.6`, centre `48.1%`, question intact, 1 active star, `aria-keyshortcuts="ArrowLeft ArrowRight"`, `role="button"`, `tabindex="0"` | — | PASS |

Residue after every rotation, including a rotation performed straight after a drag: no inline `transform`, `will-change` or `opacity` on the active Card, no `is-dragging` class, zero deck proxies carrying inline presentation, no inline opacity on either screen or the Hero, pointer capture released (`hasPointerCapture` false), and no interaction lock left engaged. Progress and the secondary trigger (`44 × 44`) stayed correct in both orientations.

**One measured imperfection (no user impact, not fixed during the gate):** at landscape `844 × 390` the hint region's reserved box ends at `398.8px` against a `390px` viewport — `8.8px` of empty bottom padding sits past the edge because `controls.css` raises the hint reservation to `min-height: 64px` on a width-only `min-width: 768px` query. The hint copy itself is fully visible (`358.8 – 381.3`), the document does not scroll (`scrollHeight === clientHeight === 390`), and `.game-table` is `overflow: clip`, so nothing spills and nothing is clipped. The minimal correction would be to add a height condition to that existing rule; it was deliberately **not** applied because production must not change during the final gate and because the reviewer scoped this task to verification only.

### 3. Full functional regression

| Flow step | Result | Evidence |
|---|---|---|
| Home entrance | PASS | Status sequence `home → deckEntering → deckReady`, focus lands on the deck. |
| Shuffle | PASS | `deckReady → shuffling → readyToDraw`, announced「牌堆已洗好，可以抽一張。」once. |
| Draw | PASS | `readyToDraw → drawing → cardBack`, announced「已抽出卡牌，點擊翻面。」once. |
| Tap flip | PASS | `cardBack → flipping → cardFront`, `aria-keyshortcuts` switches to `ArrowLeft ArrowRight`, announced「問題已顯示，難度 N，共 5 級。」 |
| Swipe discard + replacement | PASS | Left swipe reached `discarding → cardBack` with progress `0 / 20 → 1 / 20`, focus moved to the replacement Card, `aria-keyshortcuts` back to `Enter Space`. |
| Keyboard reveal and discard | PASS | `Enter` revealed and `ArrowRight` discarded, progress advanced to `2 / 20`. |
| Secondary menu reshuffle | PASS | `aria-expanded` `false → true → false`, menu hidden after selection, status returned to `readyToDraw` and progress reset to `0 / 20`. |
| 20-question completion | PASS | Verified by the automated end-to-end test (20 unique questions, `20 / 20`, single completion announcement) and by the Task 11 browser run (shuffle order `06,15,04,…,08`, all 20 unique). |
| Complete state | PASS | Panel shows「這一輪，我們聊完了。」and「想再聊一次，可以從更多選項重新洗牌。」, deck and Card hidden, trigger enabled, `20 / 20`. |
| Error recovery | PASS | Fixed error copy plus a `113 × 44` 重新整理 button; deck, Card and Home hidden; brand retained; recovery stays bound even when bootstrap itself fails. |
| Reduced-motion path | PASS | The pane forces Reduce, so every run above exercised the approved reduced path; `document.getAnimations()` shows no environment animation and the composed entry uses the `0.14s + 0.12s` reduced sequence. |
| Spring-back (below threshold) | PASS by automated coverage; not reproducible in this pane | `PointerEvent.timeStamp` is read-only, so synthetic events always register as a maximum-velocity flick and correctly discard. The spring-back path is covered by `tests/gestures.test.mjs` (`24 / 24`, including threshold classification, spring-back settle, rejection and cleanup) and by the earlier Task 19/20 fixture QA. |

Topology stayed `3 / 8 / 1` and horizontal overflow stayed absent through every step; the final state left no inline presentation on the Card or any proxy.

### 4. Accessibility

| Check | Result | Evidence |
|---|---|---|
| Tab order | PASS | At `cardBack` the only tabbable production elements are the `•••` trigger and the active Card; the deck correctly leaves the order while disabled; Home exposes exactly one control. |
| Focus restoration | PASS | Deck at `deckReady`/`readyToDraw`, active Card at `cardBack` and after each replacement, trigger at `complete`, reload at `error`; repeated renders never re-steal focus. |
| `aria-expanded` | PASS | Toggles `false ↔ true` on the trigger and returns to `false` after selection, Escape and outside dismissal. |
| `aria-keyshortcuts` | PASS | `Enter Space` on the Card Back, `ArrowLeft ArrowRight` on the Question Face, removed on non-card statuses. |
| `inert` / `aria-hidden` | PASS | Before Start the Table is `aria-hidden="true"` and `inert`; after the handoff Home becomes `hidden`, `inert`, `aria-hidden="true"` and the Table is fully exposed. Exactly one accessible screen at every sample. |
| Live region | PASS | `aria-live="polite"`, `aria-atomic="true"`, one announcement per stable state and no duplicates across the recorded flow. |
| 200% zoom (`195 × 422`) | PASS | Tab order still exactly trigger + Card, both meeting 44px; wordmark does not escape the clip; progress and hint not clipped; Card inside the viewport; no horizontal overflow; all ARIA intact. |
| 44px minimum targets | PASS | Trigger `44 × 44`, menu item `142 × 44`, reload `113 × 44`, deck and Card far larger — at every viewport including 200% zoom. |
| Focus ring | PASS by CSSOM resolution | Four `:focus-visible` rules resolve, with the active Card matched by its dedicated rule applying `2px solid` navy. A rendered ring could not be captured because the pane is not displayed and real `Tab` never reaches the focus manager. |

### 5. Technical and boundary audits

| Audit | Result | Evidence |
|---|---|---|
| Full automated suite | PASS | `412` tests, `412` passed, `0` failed, `0` skipped, `0` todo. |
| `node --check` | PASS | All `77` project JavaScript/MJS files pass. |
| Protected contracts | PASS | All `19 / 19` SHA-256 hashes match the redesign baseline, verified before and after this gate. |
| Remote dependencies | PASS | No remote URL in `src/**`, `index.html` or `styles/**` other than the SVG namespace constant; no `@import`; every CSS `url()` is repository-relative; no web font; `package.json` declares no dependencies. Runtime resources: `45` requests, `0` failures, `0` remote. |
| Unauthorised placeholder | PASS | `assets/backgrounds/` does not exist, production references no asset URL, and the only occurrence of the word "placeholder" is a comment forbidding them. |
| Console | PASS | Zero warnings and zero errors across every Task 24 browser run. |
| Runtime owners | PASS | Exactly one `createCardGyroFloat` call, one Card Tilt, one gesture binding, one keyboard binding, one sensor registration with a matching removal, one visibility owner with a matching removal, one GSAP ticker owner, exactly two `matchMedia` owners, and zero `requestAnimationFrame` loops. |
| Forbidden controls | PASS | No `next`, `reshuffle`, `previous`, `flip`, `gyro` or `reduced` action and no `nextButton`/`reshuffleButton` anywhere in production. |
| Asset budget | PASS | Gzipped production payload `67,377` bytes against the `184,320` byte budget. |

### 6. Final gate status

- **Implementation: PASS.**
- Automated regression: **PASS** — `412 / 412`.
- 20 × 4 question matrix: **PASS** — 80 / 80 combinations, 1,840 assertions, 0 failures.
- Orientation switching: **PASS**, with one documented no-impact landscape hint-reservation overhang.
- Functional regression, accessibility, boundary and budget audits: **PASS**.
- Formal Asset Integration: **ASSET PENDING** — the four approved AVIF/WebP files are absent; the CSS fallback remains active and no placeholder was created.
- Final Visual Match: **ASSET PENDING** — cannot be certified until those assets are supplied.
- Canonical screenshot set: **NOT CAPTURED** — the QA pane does not composite frames.
- Cross-browser certification (Firefox, Edge, desktop Safari): **PENDING** — unavailable in this environment.
- Physical-device certification (iPhone Safari, Android Chrome) and the 60fps frame-time gate: **PENDING** — no device or performance-trace capability in this environment.
- Original Task 22: **CLOSED BY REVIEWER DECISION** — no `styles/responsive.css`, no rewritten media query, no second breakpoint owner; its two remaining acceptance items were executed above.

## 2026-08-04 v1 Task 23 gate status

- Card Keyboard Equivalents: PASS.
- Stable-State Focus Rules: PASS.
- Active Card Accessible Semantics and 44px Targets: PASS.
- Focus Ring: PASS by CSSOM resolution; rendered visual confirmation not possible in this pane.
- Formal Asset Integration: ASSET PENDING.
- Task 22 and Task 24: NOT STARTED, awaiting reviewer approval.

## 2026-08-04 visual redesign Task 11 gate status

- Implementation: **PASS**.
- Automated regression: **PASS** — `385 / 385`, `0` failed, `0` skipped, `0` todo.
- Production boundary, owner-count and protected-contract audits: **PASS**.
- Responsive, accessibility, interaction, console, network and asset-budget gates: **PASS**.
- Formal Asset Integration: **ASSET PENDING** — none of the four approved AVIF/WebP files exist, so the CSS fallback remains active, production emits no asset URL and no placeholder was created.
- Final Visual Match: **ASSET PENDING** — cannot be certified until the four approved editorial tabletop assets are supplied.
- Canonical screenshot set: **NOT CAPTURED** — the QA browser pane does not composite frames; all evidence is recorded as measured values instead.
- Cross-browser and physical-device certification: **PENDING** — only the in-app Chromium pane was available; no Firefox, Safari, iOS or Android result is claimed.
- Original Gameplay Task 21+ remains unexecuted at this reviewer gate.

## 2026-08-04 visual redesign Task 8 gate status

- Renderer Screen-Presence Contract: PASS.
- Screen Transition Adapter: PASS.
- AnimationContext Composition: PASS.
- Home-to-Table Matched Transition (Tasks 6–8): PASS — implementation complete.
- Environmental Micro-Motion: TASK 9 PENDING.
- Formal Asset Integration: ASSET PENDING.
- Final Reference Visual Match: PENDING.
- Task 9 and original Gameplay Task 21+ remain unexecuted at this reviewer gate.

## 2026-12-29 correction: phone landscape

The landscape PASS recorded above at `844 × 390` was wrong. All 20 questions overlapped the difficulty row there (up to `96px`), and also at `932 × 430` and `667 × 375`. Fixed in optimization phase 1 with a 7:4 landscape Card; the same measurement now reports 0 of 20 overlapping at every size. Chromium only; real devices are still pending. See `docs/optimization-plan-2026-12-29.md`.

## 2026-12-29 optimization phase 2

- Layout, 12 sizes from `320 × 568` to `1280 × 800`, all 20 questions: 0 overlaps, 0 split phrases, supporting text at least `12px`.
- Skip shuffle, skip question, menu confirmation, order toggle, reload and resume: PASS.
- Touch: slow `27px` drag springs back, `200px` drag discards; identical to the previous version.
- KNOWN: the first Start in a brand-new browser profile holds one frame for about one second; repeat visits do not. Present before this change.
- Headless Edge only. Real devices, Safari and Firefox are still pending.

## 2026-12-29 optimization phase 3

- Layout, the same 12 sizes, all 100 questions: 0 overlaps, 0 split phrases. Start stays on screen without scrolling at every size.
- Deck choice by pointer and arrow keys, 換牌組 from an open question, one saved round per deck, reload and resume on the same card: PASS at `390 × 844` and `320 × 568`.
- The one-second hold on the first Start noted in phase 2 no longer reproduces since Home shows one rendered picture (872–1128 ms before, 72–128 ms after, three interleaved runs).
- Headless Edge only. Real devices, Safari and Firefox are still pending.
