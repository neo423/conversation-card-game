# Home and Gameplay Table Editorial Visual Redesign Implementation Plan

中文名稱：首頁與遊戲桌面精品視覺改版實作計畫

> **For agentic workers:** REQUIRED SUB-SKILL: Use `superpowers:subagent-driven-development` or `superpowers:executing-plans` to implement this plan one Task at a time. Every Task ends at a Reviewer Gate; do not continue without explicit approval.

**Goal:** 在不變更 Task 9–20 gameplay contracts 的前提下，將 Home 與 Gameplay 升級為共用 Editorial Environment、完整品牌封面、量化牌桌構圖與 matched-transition illusion。

**Architecture:** 使用一個位於 `#app` 內、Home／Table 之外的 persistent decorative environment shell，讓兩個 Screen 共用同一份 CSS fallback 與一份 responsive asset decode。Renderer 繼續由 GameState 衍生 stable／transient screen presence；新的 Screen Transition Adapter 只寫 presentation opacity／transform，並由現有 `AnimationContext.enterDeck()` 組合既有 raw 900ms `enterDeck()`，Controller 與九方法 Animation Port 均不改。

**Tech Stack:** HTML、CSS、Vanilla JavaScript ES modules、Node `node:test`、本地 GSAP 3.12.5、AVIF／WebP responsive environment assets、現有 fake DOM／fake GSAP 測試工具。

**Current automated baseline:** `314 / 314 PASS`，`0 failed`、`0 skipped`、`0 todo`。此數字來自 Task 20 已核准證據；Plan 建立階段不重跑測試。

**Production QA URL:** `http://127.0.0.1:4173/`

## Global Constraints

- 保護 Task 9–20 的全部公開 contracts 與 production ownership。
- 保持 3 張 Home shared decorative Cards、8 張 Deck proxies、1 張 Active Premium Card。
- Renderer 繼續擁有 stable Screen visibility 與 state-derived presentation。
- Controller／Session 繼續擁有 gameplay truth；不新增 GameStatus、Action 或 transition State。
- `AnimationContext` frozen public interface 維持九方法：`enterDeck`、`shuffleDeck`、`drawCard`、`flipCard`、`discardCard`、`resetDeck`、`springBack`、`setDragTransform`、`finishImmediately`。
- `main({ documentRef, fetchImpl, gsap }): Promise<() => void>` 公開 API 不變。
- Gesture constants保持：Tap `<10px`、horizontal ratio `1.2`、discard distance `25%`、velocity `0.5px/ms`、drag rotation `±8deg`。
- Raw Deck entrance 維持 900ms；不改 8 proxies 的 transform、stagger、ease 與 end state。
- Shuffle 維持 3.2s two-pass choreography。
- Draw 維持 first `0.75s`、replacement `0.62s`、Root stable endpoint `26px`、Deck retreat `-10px / 0.96`。
- Premium Flip 維持 700ms、86°／90°／94°／180°／182.5°／180° choreography。
- Standard Discard 維持 450ms、`1.2 × viewport width`、`±10deg`。
- Reduced Motion gameplay path、runtime preference switching 與 Card Motion behavior 不變。
- 保持單一 Card Motion runtime、單一 GSAP ticker owner 與單一 motionQuery JavaScript owner。
- 保持 WeakMap bootstrap、repeated bootstrap identity、idempotent destroy／cleanup。
- 不新增外部 framework、外部字型、動畫 dependency、Canvas、WebGL 或影片背景。
- 不新增 JavaScript RAF owner、GSAP ticker owner、sensor owner 或 `matchMedia()` owner。
- Production 不得 import `tests/manual/**`，QA controls 只能留在 development-only fixture。
- `secondaryMenuMount` 僅保留 44 × 44px 空間；不建立 trigger 或 menu action。
- 不進行任何版本控制操作；每個 Task 以 Reviewer Gate 取代 commit。
- 每個 Task 只跑 focused tests 與列出的 relevant regression；完整 `npm.cmd test` 僅在 Task 11 執行。

## Asset Precondition and Final Visual Gate

### Current repository fact

2026-08-02 Plan 建立時，下列四個正式檔案全部不存在：

```text
assets/backgrounds/editorial-tabletop-portrait.avif
assets/backgrounds/editorial-tabletop-portrait.webp
assets/backgrounds/editorial-tabletop-landscape.avif
assets/backgrounds/editorial-tabletop-landscape.webp
```

### Gate result semantics

- 四檔皆不存在：實作 CSS fallback environment 與不發送圖片 request 的 DOM shell；`Implementation PASS` 可成立，`Final Visual Match: ASSET PENDING`。
- 四檔皆存在：整合單一 `<picture>`，AVIF source 排在 WebP source 前方，執行格式、尺寸、檔案預算、responsive selection、decode 與 Network QA；Final Visual Match 可進入人工驗收。
- 僅存在 1–3 檔：Asset Gate 為 `BLOCKED`，不得引用任何缺檔、不得建立 partial `<picture>`、不得開始最終參考圖驗收。
- 不得用 stock image、網路圖片、臨時生成圖或含文字／卡牌的 placeholder 代替正式素材。
- 素材產製不屬於本 Plan；此 Plan 只負責 shell、fallback、格式選擇與整合驗證。

### Required asset contract

- Portrait：1536 × 2048；最低 1200 × 1600；AVIF ≤ 260 KB；WebP ≤ 380 KB。
- Landscape：2560 × 1600；最低 1920 × 1200；AVIF ≤ 360 KB；WebP ≤ 520 KB。
- 素材只含暖象牙紙張、植物投影、柔和窗光、弧形桌面、環境陰影、極淡暖金反射。
- 素材不得含卡牌、文字、Logo、CTA、icon、Progress 或任何 UI。

## Non-goals

- 不實作 Task 21 Secondary Menu、menu trigger、menu item 或常駐 gameplay control。
- 不實作後續 Active Card keyboard binding；200% zoom QA 只驗證現有 Start／Deck 鍵盤操作、閱讀性與焦點可見性。
- 不修改題目、Data、State、Reducer、Store、Session、Controller semantics、Gesture thresholds 或 gameplay timing。
- 不產製、下載或替代正式 environment assets。
- 不執行 Release Device Certification；既有 Gyro device certification 狀態不由本 Plan 改變。
- 不新增音效、玩法、多人、登入、後端、資料庫或外部 dependency。

## Locked file responsibility map

| File | Responsibility in this Plan |
|---|---|
| `styles/environment.css` | Persistent environment shell、fallback、asset layer、micro-motion、Reduced Motion override |
| `styles/home.css` | Home editorial flow、CTA、values、Hero stack positioning／CSS-only idle |
| `styles/table.css` | Header、viewport Deck anchor、Active Card reading zone、workspace geometry |
| `styles/controls.css` | Hint Region、Deck focus、secondary mount reservation |
| `styles/motion.css` | Existing Card Reduced rules plus scoped editorial motion stop rules |
| `styles/card.css` | Protected Premium Card; no redesign in this Plan |
| `src/ui/render.js` | Stable／transient screen presence and existing copy mapping |
| `src/ui/dom.js` | Centralized stable refs for transition adapter; no global querying elsewhere |
| `src/animations/screenTransition.js` | Screen-level visual choreography, single-flight Promise, finish／destroy cleanup |
| `src/animations/deckAnimations.js` | Protected raw 900ms Deck entrance; no modification planned |
| `src/animations/animationContext.js` | Compose Screen Transition with raw entrance while preserving nine methods |
| `src/main.js` | Protected wiring／cleanup API; no Screen visibility writes |

---

### Task 1: Editorial Environment Shell, CSS Fallback, and Asset Gate

**Purpose:** 建立 Home／Gameplay 共用且永不因 screen switch 重建的 decorative environment shell、CSS fallback 與正式素材 precondition；不改 Home 或 Gameplay layout，不加入動畫。

**Files:**

- Create: `styles/environment.css`
- Create: `tests/environment.test.mjs`
- Create: `tests/manual/visual-redesign-protected-hashes.json` — pre-implementation SHA-256 baseline for protected contracts
- Modify: `index.html` — stylesheet order at current lines 8–15；one environment node immediately inside `#app` before both Screen sections
- Modify: `styles/tokens.css` — Editorial Tabletop tokens section
- Modify: `tests/dom.test.mjs` — production shell and asset-request boundary assertions
- Modify: `tests/tabletopStyles.test.mjs` — CSS fallback layering regression
- Modify: `tests/manual/v1-browser-qa.md` — Task 1 reviewer evidence and Asset status
- Test: `tests/environment.test.mjs`
- Test: `tests/dom.test.mjs`
- Test: `tests/tabletopStyles.test.mjs`
- Test: `tests/vendor.test.mjs`

**Interfaces:**

- Consumes: existing `.app-shell.tabletop-surface` and `--color-table-*` fallback tokens.
- Produces: one `[data-editorial-environment]` node shared by Home／Table; `.editorial-environment`, `.editorial-environment__asset`, `.editorial-environment__light`, `.editorial-environment__botanical-shadow`, `.editorial-environment__table-arc`, `.editorial-environment__reflection` selectors.
- Public API: none; environment is static presentation DOM.
- Internal-only API: optional `[data-editorial-environment-asset]` `<picture>` exists only after all four asset files pass the precondition.
- Later Task dependencies: Tasks 2–5 layer content above this shell；Task 9 animates only its light／shadow／reflection children；Task 10 validates crop and responsive bounds.

**TDD Steps:**

- [ ] **Step 1: Add the failing environment contract tests.**

  In `tests/environment.test.mjs`, read `index.html`, `styles/environment.css`, `styles/tokens.css` and the four asset paths. Assert exactly one `[data-editorial-environment]`, `aria-hidden="true"`, no focusable attributes, `pointer-events:none`, z-index below `.screen`, and no animation declarations. Use this explicit asset branch:

  ```js
  assert.ok(assetCount === 0 || assetCount === 4);
  if (assetCount === 0) {
    assert.doesNotMatch(html, /editorial-tabletop-(portrait|landscape)\.(avif|webp)/);
  } else {
    assert.match(html, /type="image\/avif"[\s\S]*type="image\/webp"/);
  }
  ```

  Extend `tests/dom.test.mjs` to assert environment markup appears once outside both `[data-screen]` sections. Extend `tests/tabletopStyles.test.mjs` to assert CSS fallback remains available without an image.

  Before any production edit, record SHA-256 values in `tests/manual/visual-redesign-protected-hashes.json` for `data/questions.json`, `src/data/questionSchema.js`, `src/data/questionRepository.js`, `src/state/shuffle.js`, `src/state/gameState.js`, `src/state/gameReducer.js`, `src/state/selectors.js`, `src/state/gameStore.js`, `src/state/localGameSession.js`, `src/controllers/gameController.js`, `src/ui/cardView.js`, `src/ui/gestures.js`, `src/animations/cardAnimations.js`, `src/animations/cardTilt.js`, `src/animations/cardGyroFloat.js`, `styles/card.css` and the Gyro model/source modules present under `src/animations/`. Store normalized workspace-relative paths and lowercase SHA-256 strings; this file is evidence, not a production import.

- [ ] **Step 2: Run the focused RED test.**

  Run:

  ```powershell
  node --test tests/environment.test.mjs tests/dom.test.mjs tests/tabletopStyles.test.mjs
  ```

  Expected RED: missing `styles/environment.css` and missing `[data-editorial-environment]`; existing Task 9 mounts remain present.

- [ ] **Step 3: Implement the minimum static environment shell.**

  Add the stylesheet after `tabletop.css` and before `card.css`. Add this single sibling before Home:

  ```html
  <div
    class="editorial-environment"
    data-editorial-environment
    aria-hidden="true"
  >
    <!-- Insert the picture here only when all four formal assets exist. -->
    <span class="editorial-environment__light"></span>
    <span class="editorial-environment__botanical-shadow"></span>
    <span class="editorial-environment__table-arc"></span>
    <span class="editorial-environment__reflection"></span>
  </div>
  ```

  `environment.css` sets the wrapper to `position:absolute; inset:0; z-index:0; overflow:hidden; pointer-events:none`. Keep `.screen` at z-index 1. Use tokens for all fallback colors and keep existing `.tabletop-surface` gradients as the final fallback.

- [ ] **Step 4: Apply the formal asset branch only if all four files exist.**

  Re-run the four-path precondition. If all exist, insert one `<picture data-editorial-environment-asset>` as the first child with Landscape sources before Portrait sources, and AVIF before WebP within each media branch:

  ```html
  <picture class="editorial-environment__asset" data-editorial-environment-asset>
    <source media="(min-width: 768px)" type="image/avif" srcset="./assets/backgrounds/editorial-tabletop-landscape.avif" />
    <source media="(min-width: 768px)" type="image/webp" srcset="./assets/backgrounds/editorial-tabletop-landscape.webp" />
    <source media="(max-width: 767px)" type="image/avif" srcset="./assets/backgrounds/editorial-tabletop-portrait.avif" />
    <source media="(max-width: 767px)" type="image/webp" srcset="./assets/backgrounds/editorial-tabletop-portrait.webp" />
    <img src="./assets/backgrounds/editorial-tabletop-portrait.webp" alt="" aria-hidden="true" decoding="async" fetchpriority="high" />
  </picture>
  ```

  If all four remain absent, keep the shell image-free and record `Final Visual Match: ASSET PENDING`. If only a partial set exists, stop Task 1 as `BLOCKED` without modifying asset references.

  Do not add a separate `<link rel="preload">`; the single high-priority `<picture>` request is the preload strategy and prevents portrait plus landscape from both being fetched. Browser QA must intentionally block the selected AVIF request to prove WebP fallback without a second environment decode.

- [ ] **Step 5: Run focused GREEN and relevant regression.**

  Run:

  ```powershell
  node --test tests/environment.test.mjs tests/dom.test.mjs tests/tabletopStyles.test.mjs tests/vendor.test.mjs
  ```

  Expected GREEN: one environment shell, no missing-file reference, CSS fallback present, GSAP pin unchanged.

- [ ] **Step 6: Browser QA on the production page.**

  Start with `npm.cmd run serve`, open `http://127.0.0.1:4173/`, then verify 320 × 568、390 × 844、768 × 1024、1440 × 900: `document.scrollWidth <= innerWidth`, environment does not receive pointer hits, Home remains interactive, console has 0 errors／warnings, and Network has no 404. If assets are present, verify exactly one responsive image request and natural dimensions meet the asset contract. Save fallback screenshots as `tests/manual/screenshots/2026-08-02-editorial-environment-fallback-390x844.png` and `...-1440x900.png`.

- [ ] **Step 7: Reviewer Gate.**

  Report `Implementation PASS / Final Visual Match ASSET PENDING` when the four assets remain absent. Stop before Task 2.

**Acceptance Criteria:**

- [ ] One shared decorative environment shell exists outside both Screens.
- [ ] Missing assets produce no request and no console／network error.
- [ ] All-four asset presence selects one `<picture>` decode with AVIF priority and WebP fallback.
- [ ] CSS fallback keeps Card Back／Question Face readable.
- [ ] No layout, Card, Gesture, Controller or animation behavior changes.

---

### Task 2: Homepage Editorial Content and Layout

**Purpose:** 將 Home 重新排列為品牌圖騰、小標、主標、三行文案、Hero、CTA 與三項品牌價值；保持真實 DOM、Start selector 與短螢幕自然捲動，不處理 transition。

**Files:**

- Create: none
- Modify: `index.html` — Home section current lines 29–62
- Modify: `styles/home.css` — `.home-screen`, brand／statement／action layout, values selectors
- Modify: `tests/homeHero.test.mjs` — Home copy、DOM order、semantics、Start contract
- Modify: `tests/dom.test.mjs` — no QA controls and environment／Home sibling contract
- Modify: `tests/manual/v1-browser-qa.md` — Home editorial reviewer evidence
- Test: `tests/homeHero.test.mjs`
- Test: `tests/dom.test.mjs`
- Test: `tests/controls.test.mjs`

**Interfaces:**

- Consumes: `[data-home-hero]`, `button[data-action="start"]`, existing `mountHomeHero()` and environment shell.
- Produces: `[data-home-brand-group]`, `[data-home-action]`, `[data-home-values]`; exact approved Home copy and three value items.
- Public API: Start button selector and `mountHomeHero()` remain unchanged.
- Internal-only API: presentation markers used by Task 7; no event listener is added.
- Later Task dependencies: Task 3 styles Hero; Task 7 receives the three transition groups through `getDom()`.

**TDD Steps:**

- [ ] **Step 1: Extend Home DOM tests with exact content and order.**

  Add assertions for one decorative brand mark, eyebrow「我們從未聊過的故事」、one `h1`「我們還沒聊過」、CTA, and this exact three-line statement represented by real text nodes:

  ```text
  有些故事，
  我們認識了一輩子，
  卻從來沒有問過。
  ```

  Assert the values in this order:

  ```js
  assert.deepEqual(valueTitles, ["促進理解", "啟發對話", "珍藏回憶"]);
  assert.equal(startButton.getAttribute("data-action"), "start");
  assert.equal(startButton.tagName, "BUTTON");
  ```

  Assert all value icons are `aria-hidden="true"`, no copy is in CSS pseudo-content, and `[data-home-brand-group]` precedes `[data-home-hero]`, which precedes `[data-home-action]`, which precedes `[data-home-values]`.

- [ ] **Step 2: Run the focused RED test.**

  Run:

  ```powershell
  node --test tests/homeHero.test.mjs tests/dom.test.mjs tests/controls.test.mjs
  ```

  Expected RED: eyebrow、brand mark、values and transition group markers are absent; Start binding tests remain green.

- [ ] **Step 3: Implement exact Home DOM content.**

  Use real text nodes and these value contracts:

  ```text
  促進理解 — 聽見那些還沒說出口的想法。
  啟發對話 — 從一個問題，走進更深的交流。
  珍藏回憶 — 把熟悉的人，再認識一次。
  ```

  Keep the Hero mount empty for `mountHomeHero()`. Use inline decorative SVG or the existing conversation mark strategy; do not add an image font, external icon package or baked copy.

- [ ] **Step 4: Implement mobile-first Home layout.**

  Replace the forced `auto auto minmax(0, 1fr) auto` rhythm with content-driven rows. Lock gaps to: brand internal 10–16px、statement-to-Hero 18–28px、Hero-to-CTA 24–32px、CTA-to-values 32–44px. Allow `.home-screen` vertical overflow and preserve horizontal clipping. CTA width uses `clamp(14.5rem, 80vw, 20rem)` and height ≥52px, reduced to ≥48px only under 620px height. Values use three columns at widths ≥360px and one column below 360px; title text stays ≥13px and supporting text ≥11px.

- [ ] **Step 5: Run focused GREEN and regression.**

  Run:

  ```powershell
  node --test tests/homeHero.test.mjs tests/dom.test.mjs tests/controls.test.mjs tests/tabletopStyles.test.mjs
  ```

  Expected GREEN: exact copy and semantics pass; three Hero Cards and one Start listener contract remain intact.

- [ ] **Step 6: Browser QA.**

  On production Home at 320 × 568、390 × 844、768 × 1024、1440 × 900 verify semantic heading order, visible focus, CTA dimensions, natural scroll on 320, no horizontal overflow, and three values remain lower priority than Hero. Capture `2026-08-02-editorial-home-layout-320x568.png`, `...-390x844.png`, `...-1440x900.png`.

- [ ] **Step 7: Reviewer Gate.**

  Stop with Home layout evidence; do not style Hero idle or begin Task 3.

**Acceptance Criteria:**

- [ ] Approved Home copy exists as real DOM in the exact order.
- [ ] CTA remains one native Start button with the existing binding selector.
- [ ] Three values are readable without displacing the Hero priority.
- [ ] Home scrolls naturally on short screens and never overflows horizontally.
- [ ] No transition, Controller, Card Motion or Gameplay change is present.

---

### Task 3: Shared Hero Deck Product Presentation

**Purpose:** 僅透過 Home-scoped CSS 重組現有三張 shared decorative Cards，建立自然厚卡 stack、接觸陰影、低對比反射與 CSS-only idle；不建立新的 Card 或 runtime。

**Files:**

- Create: none
- Modify: `styles/home.css` — `.home-card-stack` and `[data-stack-position]` rules
- Modify: `styles/motion.css` — Reduced Motion stop for Home idle only
- Modify: `tests/homeHero.test.mjs` — shared Card、transform、no-runtime、Reduced assertions
- Modify: `tests/cardTilt.test.mjs` — active-card-only interaction scope regression
- Modify: `tests/manual/v1-browser-qa.md` — Hero product presentation evidence
- Test: `tests/homeHero.test.mjs`
- Test: `tests/cardTilt.test.mjs`

**Interfaces:**

- Consumes: exactly three `mountHomeHero()` cards with `data-stack-position="left|right|front"` and shared `.card-root` anatomy.
- Produces: Home-only stack positioning and `home-hero-idle` CSS keyframes on `.home-card-stack` wrapper.
- Public API: none; `mountHomeHero()` return shape remains unchanged.
- Internal-only API: `--home-hero-reflection-opacity` component property, capped at `0.04`.
- Later Task dependencies: Task 7 animates the Hero wrapper only; Task 9 audits environment／Hero motion ownership.

**TDD Steps:**

- [ ] **Step 1: Write failing product-presentation assertions.**

  Extend `tests/homeHero.test.mjs` to assert three `.card-root` children, front `rotate(2deg)`, rear rotations `-4deg/+4deg`, rear exposure `5%–7%`, no `.card-back` redraw selector under Home, one CSS keyframe, and Reduced Motion disables that keyframe. Keep the source audit:

  ```js
  assert.doesNotMatch(heroSource, /cardGyroFloat|cardTilt|gesture|scheduler/i);
  assert.doesNotMatch(mainSource, /querySelectorAll\(["']\.home-card-stack .*card-root/);
  ```

- [ ] **Step 2: Run the focused RED test.**

  Run:

  ```powershell
  node --test tests/homeHero.test.mjs tests/cardTilt.test.mjs
  ```

  Expected RED: existing static transforms pass partly, but no approved wrapper reflection／idle／Reduced override exists.

- [ ] **Step 3: Implement the Home-only stack presentation.**

  Keep front `+2deg`; set rear-left `translate(-6%, 2%) rotate(-4deg) scale(.965)` and rear-right `translate(6%, 3%) rotate(4deg) scale(.978)`. Add one wrapper pseudo-element reflection with opacity ≤4% and `pointer-events:none`. Do not touch `.card-lift`、`.card-float`、`.card-tilt` or `.card-inner` transforms.

- [ ] **Step 4: Add CSS-only idle and Reduced stop.**

  Use a 18s asymmetric cycle on `.home-card-stack`: maximum `translateY(1.5px)` and `rotateZ(.18deg)`. In `styles/motion.css`, set this animation to `none` under the existing `prefers-reduced-motion: reduce` block. Do not add a JavaScript media query.

- [ ] **Step 5: Run focused GREEN and regression.**

  Run:

  ```powershell
  node --test tests/homeHero.test.mjs tests/cardTilt.test.mjs tests/cardView.test.mjs
  ```

  Expected GREEN: Hero remains decorative and shared; Premium Card DOM／CSS identity and active-card Tilt scope remain unchanged.

- [ ] **Step 6: Browser QA.**

  Verify 320 × 568 front width ≈196px、390 × 844 ≈240px、768+ ≤330px; all three cards stay inside viewport, reflection is barely visible, no Tab stop/listener/runtime exists, and Reduced Motion is static. Capture Home 390 and 1440 screenshots.

- [ ] **Step 7: Reviewer Gate.**

  Stop after Hero Visual QA; do not begin Gameplay layout.

**Acceptance Criteria:**

- [ ] Exactly three shared decorative Cards remain.
- [ ] Hero looks like a compact physical stack, not a fan or three posters.
- [ ] Home CSS does not redraw Card Back anatomy.
- [ ] Idle stays within 1.5px／0.18deg and Reduced Motion stops it.
- [ ] No production Card Motion runtime, Gesture or focus semantics are added.

---

### Task 4: Gameplay Header and Quantitative Stage Layout

**Purpose:** 將 Gameplay Header 改為單行短品牌，保留 Progress 與空 secondary slot；以 CSS layout anchor 將 Deck 下移至規格範圍，並保護 Active Card 26px endpoint。

**Files:**

- Create: none
- Modify: `index.html` — Gameplay Header current lines 70–89；workspace wrapper around status／stage／hint
- Modify: `styles/table.css` — `.game-table`, header, workspace, stage anchor, card geometry
- Modify: `styles/controls.css` — 44 × 44px secondary mount reservation
- Modify: `tests/dom.test.mjs` — short Header DOM and empty mount contract
- Modify: `tests/gameplayCard.test.mjs` — card cap、26px endpoint、8+1 geometry regression
- Modify: `tests/manual/v1-browser-qa.md` — Header／stage measurements
- Test: `tests/dom.test.mjs`
- Test: `tests/gameplayCard.test.mjs`

**Interfaces:**

- Consumes: existing `[data-progress-text]`, `[data-secondary-menu-mount]`, `[data-game-stage]`, Deck／Active mounts and `--game-card-width`.
- Produces: `[data-game-header]`, `[data-game-workspace]`, `[data-hint-region]`; CSS variables `--game-card-height`, `--deck-anchor-y`, `--hint-flow-gap`.
- Public API: all existing `data-*` mounts and 8 proxy／1 active Card contracts remain unchanged.
- Internal-only API: stage anchor variables; no JavaScript geometry writer.
- Later Task dependencies: Task 5 finishes Hint Region；Task 7 receives Header／Hint refs；Task 10 measures visual bounds.

**TDD Steps:**

- [ ] **Step 1: Add failing Header and layout contract tests.**

  Assert Gameplay Header contains a decorative conversation mark plus visible「還沒聊過」, no visible full English wordmark, existing Progress, and an empty 44 × 44px mount. Assert table CSS defines `--deck-anchor-y:45dvh`, derives `--game-card-height: calc(var(--game-card-width) * 4 / 3)`, and preserves:

  ```js
  assert.match(tableCss, /transform:\s*translate3d\(0,\s*26px,\s*0\)/);
  assert.doesNotMatch(tableCss, /\.game-table__deck[^}]*transform\s*:/s);
  ```

- [ ] **Step 2: Run the focused RED test.**

  Run:

  ```powershell
  node --test tests/dom.test.mjs tests/gameplayCard.test.mjs
  ```

  Expected RED: Header still exposes full English copy; workspace／anchor contracts do not exist.

- [ ] **Step 3: Implement the compact Header and stable workspace.**

  Add `data-game-header`; render `conversation-mark.svg` as decorative mask／inline image plus text「還沒聊過」. Keep Progress and the empty secondary mount. Add one `data-game-workspace` wrapper and one `data-hint-region` wrapper without new controls or copy owner.

- [ ] **Step 4: Implement the layout anchor without Card transforms.**

  Make `.game-table` a positioned 100dvh shell. Set Mobile `--deck-anchor-y:45dvh`; place `.game-table__stage` by layout top plus negative half-height margin, not transform. Use `--game-card-width:min(68vw, calc(48dvh * .75), 270px)` and the existing 300px desktop cap. Preserve Deck proxy transforms and Active Card `translate3d(0,26px,0)` untouched.

- [ ] **Step 5: Run focused GREEN and regression.**

  Run:

  ```powershell
  node --test tests/dom.test.mjs tests/gameplayCard.test.mjs tests/deckAnimations.test.mjs tests/cardAnimations.test.mjs
  ```

  Expected GREEN: Header／stage contracts pass; raw entrance、draw、discard geometry tests remain unchanged.

- [ ] **Step 6: Browser QA with quantitative measurements.**

  On production reach `deckReady` and `shuffling`. At 390 × 844 assert visual center `371.36–388.24px`；at 320 × 568 assert center `244.24–261.28px`. Verify Header-to-card top gap ≥56px at 390 and ≥32px at 320, Header is single-line, mount is empty, Card cap is 300 × 400 at 768／1440, and no horizontal overflow. Capture Deck-ready 390 and 1440 screenshots.

- [ ] **Step 7: Reviewer Gate.**

  Stop after Header and stage evidence; Hint decoration remains Task 5.

**Acceptance Criteria:**

- [ ] 320px／390px Header never wraps or overlaps Progress.
- [ ] Secondary mount remains empty and reserves 44 × 44px.
- [ ] 390px Deck center is 44%–46% viewport height.
- [ ] Active Card retains the exact 26px stable endpoint and Card max 300 × 400.
- [ ] No Task 21 UI, animation choreography or gameplay owner changes.

---

### Task 5: Renderer-Owned Hint Region Presentation

**Purpose:** 以現有 Renderer refs 建立固定高度、淡金裝飾與 state-safe opacity transition；確保每個狀態只有一個主要提示，Card Shadow 不蓋住文字。

**Files:**

- Create: none
- Modify: `styles/controls.css` — `.game-table__hint-region`, status／hint spacing and decoration
- Modify: `styles/table.css` — status-specific `--hint-flow-gap` and workspace positioning
- Modify: `styles/motion.css` — Hint Reduced Motion opacity-only rule
- Modify: `tests/render.test.mjs` — status／hint mutual-exclusion and no duplicate announcements
- Modify: `tests/dom.test.mjs` — existing refs inside one `[data-hint-region]`
- Modify: `tests/manual/v1-browser-qa.md` — Hint spacing evidence
- Test: `tests/render.test.mjs`
- Test: `tests/dom.test.mjs`

**Interfaces:**

- Consumes: `[data-status-text]`, `[data-interaction-hint]`, `[data-interaction-description]`, existing `COPY_BY_STATUS` and Announcer.
- Produces: one `[data-hint-region]` presentation container with `min-height:56px` Mobile／64px Desktop and gold-line decoration.
- Public API: `deriveViewModel()` copy fields and `createRenderer().render()` remain unchanged in this Task.
- Internal-only API: `--hint-flow-gap:28px` for Deck statuses and `54px` for Question statuses, compensating the 26px Active Card endpoint.
- Later Task dependencies: Task 7 fades this whole region; Task 10 measures its visual gap and wrapping.

**TDD Steps:**

- [ ] **Step 1: Add failing mutual-exclusion and DOM-placement tests.**

  For every GameStatus, assert at most one of `statusText`／`interactionHint` is non-empty and visible. Assert `interactionDescription` stays visually hidden and all three refs keep their selectors. Assert repeated render of one status does not add nodes or announcements.

- [ ] **Step 2: Run the focused RED test.**

  Run:

  ```powershell
  node --test tests/render.test.mjs tests/dom.test.mjs
  ```

  Expected RED: Hint Region style／minimum-height／decoration contract is absent; existing Renderer copy tests stay green.

- [ ] **Step 3: Implement presentation-only Hint styling.**

  Center the region below the visual Card bounds, use 14–15px Navy text, line-height 1.55, max-width 28rem, and a 28–40px gold line with a central diamond pseudo-element. Use one 160ms opacity transition, with no translate or scale. Set `pointer-events:none`; keep important copy in DOM. Do not add text through CSS.

- [ ] **Step 4: Add status-specific flow compensation.**

  Use `tableScreen.dataset.status` selectors: Deck／shuffle states use 28px flow gap; `drawing|cardBack|flipping|cardFront|discarding` use 54px so the final visible gap after the existing 26px Active Card offset remains 28px. Hidden copy must not create a second line, while the container minimum height remains stable.

- [ ] **Step 5: Run focused GREEN and regression.**

  Run:

  ```powershell
  node --test tests/render.test.mjs tests/dom.test.mjs tests/controls.test.mjs tests/gameController.test.mjs
  ```

  Expected GREEN: existing copy／announcement contracts and full controller flow remain unchanged; no duplicate message owner exists.

- [ ] **Step 6: Browser QA.**

  At 320 × 568 and 390 × 844 inspect `deckReady`、`shuffling`、`readyToDraw`、`cardBack`、`cardFront`、`complete`. Measure Hint top minus Card visual bottom at 24–32px, include contact-shadow blur in the visual bound, verify long cardFront instruction wraps without clipping, opacity transition emits no extra live announcement, and Reduced Motion uses no position movement.

- [ ] **Step 7: Reviewer Gate.**

  Stop after Hint evidence; Renderer screen presence remains unchanged until Task 6.

**Acceptance Criteria:**

- [ ] Existing Renderer is the only copy owner.
- [ ] Exactly one primary visible hint exists per status.
- [ ] Visual Card-to-Hint gap is 24–32px and the region does not jump height.
- [ ] Shadow does not overlap text at 320 or 390.
- [ ] No announcement duplication or Reduced Motion movement is introduced.

---

### Task 6: Renderer Screen-Presence Contract for the Home-to-Table Handoff

**Purpose:** Extend the existing Renderer with a deterministic presentation-only screen-presence model so `deckEntering` can keep Home and Gameplay Table mounted for one visual handoff while exposing only one screen to assistive technology. GameState, Controller actions, copy ownership and live announcements remain unchanged.

**Files:**

- Create: none
- Modify: `src/ui/render.js` — derive and apply the immutable screen-presence model
- Modify: `styles/environment.css` — define pointer and stacking behavior for `stable`, `exiting`, `entering` and `absent` phases
- Modify: `tests/render.test.mjs` — cover all status-to-presence mappings and repeat-render stability
- Modify: `tests/gameController.test.mjs` — verify entry-flow visibility, accessibility state and existing focus timing
- Modify: `tests/manual/v1-browser-qa.md` — record screen-presence inspection evidence
- Test: `tests/render.test.mjs`
- Test: `tests/gameController.test.mjs`

**Interfaces:**

- Consumes: existing `GameState.status`, `deriveViewModel(state, repository)` inputs, Home/Table nodes returned by `getDom()`, and existing Renderer copy fields.
- Produces: `viewModel.screenPresence`, frozen with the containing view model:

  ```js
  {
    accessible: "home" | "table",
    home: {
      hidden: boolean,
      ariaHidden: boolean,
      inert: boolean,
      phase: "stable" | "exiting" | "absent"
    },
    table: {
      hidden: boolean,
      ariaHidden: boolean,
      inert: boolean,
      phase: "stable" | "entering" | "absent"
    }
  }
  ```

- Public API: `deriveViewModel(state, repository)` and `createRenderer(elements, repository)` signatures do not change.
- Internal-only API: `deriveScreenPresence(status)` returns the exact mapping below and is exported only when the current module's test convention requires direct pure-function coverage.
- Dependencies: Renderer may read state and write semantic/presentation properties; it must not import GSAP, Controller, Session or animation modules. CSS consumes only `data-screen-presence` values written by Renderer.
- Later Task dependencies: Task 7 consumes the phase attributes as visual targets; Task 8 composes the transition; Task 11 proves one visibility owner and deterministic recovery.

The current `viewModel.screen: "home" | "table"` field remains for compatibility. It maps `home` to `"home"` and every other valid status to `"table"`; `screenPresence` is the only new internal presentation detail and does not become a second state machine.

Exact mapping:

| Status group | Home | Table | Accessible screen |
|---|---|---|---|
| `home` | visible, `stable`, accessible | hidden, `absent`, inert | `home` |
| `deckEntering` | visible, `exiting`, accessible | visible, `entering`, `aria-hidden`, inert | `home` |
| `deckReady` through `error` | hidden, `absent`, inert | visible, `stable`, accessible | `table` |

**TDD Steps:**

- [ ] **Step 1: Add failing pure mapping and Renderer integration tests.**

  Test the three exact rows above, frozen nested records, `hidden`, `aria-hidden`, `inert`, `data-screen-presence`, and deterministic repeat renders. Assert `deckEntering` has two visually mounted screens but one accessible screen. Assert existing `viewModel.screen`, status text, Hint, Progress and Announcer outputs are byte-for-byte unchanged. Add a static assertion that `src/main.js` contains no Home/Table `.hidden` or `aria-hidden` write.

- [ ] **Step 2: Run the focused RED test.**

  Run:

  ```powershell
  node --test tests/render.test.mjs tests/gameController.test.mjs
  ```

  Expected RED: current Renderer immediately hides Home during `deckEntering`, and no screen-presence record or phase attributes exist.

- [ ] **Step 3: Implement the pure screen-presence mapping.**

  Add the frozen mapping to the view model. Reject unknown statuses through the existing status-validation path. Do not add a GameState field, Reducer action, Controller method or second view-model owner.

- [ ] **Step 4: Apply semantic and visual properties in Renderer.**

  Set each screen's `hidden`, `aria-hidden`, `inert` and `data-screen-presence` from the view model. During `deckEntering`, Table remains non-interactive and absent from the accessibility tree until `deckReady`; existing main bootstrap focus remains on the deck at `deckReady`.

- [ ] **Step 5: Add non-interactive phase CSS.**

  Give `exiting` and `entering` screens explicit stacking contexts and `pointer-events:none`; do not animate them in this Task. Ensure the exiting Home cannot cover or capture the production Table after the state reaches `deckReady`.

- [ ] **Step 6: Run focused GREEN and controller regression.**

  Run:

  ```powershell
  node --test tests/render.test.mjs tests/gameController.test.mjs tests/dom.test.mjs tests/controls.test.mjs
  ```

  Expected GREEN: all presence, copy, live-region, focus and repeated-entry contracts pass.

- [ ] **Step 7: Browser QA.**

  On the production page at 390 × 844, inspect the accessibility tree before Start, during `deckEntering`, and at `deckReady`. Confirm one accessible screen at every sample; two visual layers exist only during `deckEntering`; Start cannot be triggered a second time; no copy duplicates; no flash of an empty Table.

- [ ] **Step 8: Reviewer Gate.**

  Stop after state-to-presence evidence. Screen animation remains Task 7.

**Acceptance Criteria:**

- [ ] Renderer is the single owner of screen visibility and accessibility state.
- [ ] `deckEntering` keeps both screens visually mounted but only Home accessible.
- [ ] Every other status exposes exactly one visible and accessible production screen.
- [ ] No new GameState, Controller or Announcer contract exists.
- [ ] No animation, timeout, listener or DOM clone is introduced.

---

### Task 7: Interruptible Editorial Screen-Transition Adapter

**Purpose:** Build one presentation adapter that choreographs the approved Home exit, Gameplay Table reveal and existing raw deck entrance without owning state, input or Card motion. The adapter must be deterministic, interruptible, Reduced-Motion-aware and reusable by the existing AnimationContext.

**Files:**

- Create: `src/animations/screenTransition.js` — transition adapter and lifecycle
- Create: `tests/screenTransition.test.mjs` — fake-GSAP choreography and interruption coverage
- Create: `tests/manual/screen-transition-fixture.html` — development-only transition host
- Create: `tests/manual/screen-transition-fixture.mjs` — development-only deterministic fixture bootstrap
- Modify: `src/ui/dom.js` — return the exact existing Home/Table transition targets without querying inside animation code
- Modify: `tests/dom.test.mjs` — require the transition target contract
- Modify: `tests/manual/v1-browser-qa.md` — add screen-transition evidence fields
- Test: `tests/screenTransition.test.mjs`
- Test: `tests/dom.test.mjs`

**Interfaces:**

- Consumes: injected GSAP 3.12.5, exact element refs from `getDom()`, a captured Reduced Motion boolean, and a `startDeckEntrance()` callback supplied by the caller.
- Produces:

  ```js
  createScreenTransition({ gsap, elements }) => Object.freeze({
    play({ reduced, startDeckEntrance }): Promise<void>,
    finishImmediately(): void,
    destroy(): void
  })
  ```

- Public API: the three methods above. `play()` resolves only when both the screen choreography and the returned raw deck-entrance promise complete.
- Internal-only API: one active-operation record containing `timeline`, `rawPromise`, `resolve`, `reject`, `finished`; repeated `play()` while active returns the same Promise.
- Dependencies: imports no Controller, Session, State, Renderer, gesture or motion-runtime module. It receives refs and callback by injection. Manual fixture code under `tests/manual/**` must never be imported from `src/**`.
- Later Task dependencies: Task 8 is the sole production consumer; Task 11 verifies production/fixture isolation and cleanup.

Required `elements` shape:

```js
{
  homeScreen,
  homeBrand,
  homeCopy,
  homeHero,
  startButton,
  homeValues,
  tableScreen,
  tableHeader,
  tableDeck,
  hintRegion
}
```

Standard sequence uses these fixed offsets from `play()` start:

- Home brand/copy opacity: 0–220ms.
- CTA and values opacity: 0–180ms.
- Hero opacity/scale/offset: 40–280ms, ending at opacity `0`, scale `0.97`, Y `-14px`.
- Gameplay deck reveal: 160–360ms.
- `startDeckEntrance()` invocation: 240ms, exactly once.
- Table Header and Hint reveal: 280–520ms.
- Raw entrance completes at 1140ms total (`240ms + 900ms`).

Reduced sequence:

- Home fade: 0–70ms.
- Table fade: 60–140ms.
- Reduced raw entrance invocation: 60ms and completion at 180ms total (`60ms + 120ms`).
- No scale, translate, arc, overlap motion or decorative micro-motion.

**TDD Steps:**

- [ ] **Step 1: Add failing constructor and target-contract tests.**

  Assert required GSAP and all-or-none production refs, frozen API, no internal query selectors, and no mutation before `play()`. Missing one target must throw a named `ScreenTransitionConfigurationError`; providing no screen refs activates a documented raw-only development path.

- [ ] **Step 2: Add failing standard and Reduced timeline tests.**

  With `tests/helpers/fakeGsap.mjs`, advance to every fixed boundary and assert properties, callback count and unresolved/resolved Promise state. Verify the raw Promise controls final resolution.

- [ ] **Step 3: Add failing concurrency and cleanup tests.**

  Cover repeated `play()`, `finishImmediately()` before and after raw start, raw rejection, timeline interruption, `destroy()`, late callback suppression and a fresh adapter instance after destruction.

- [ ] **Step 4: Run focused RED.**

  Run:

  ```powershell
  node --test tests/screenTransition.test.mjs tests/dom.test.mjs
  ```

  Expected RED: module, target refs and orchestration contract do not exist.

- [ ] **Step 5: Implement the minimal adapter.**

  Build one GSAP timeline per active operation. Use labels and injected callbacks; use no `setTimeout`, RAF, global listener, `querySelector`, temporary Card, copied Card surface or second motion owner. Set temporary `will-change` only on the screen targets at `play()` start, then remove it and all owned opacity/scale/Y inline values on success, interruption, failure and destroy.

- [ ] **Step 6: Implement finish and failure semantics.**

  `finishImmediately()` moves screen targets to their stable Table endpoints, starts or finishes the raw callback exactly once, terminates the owned timeline and settles the operation. `destroy()` performs the same visual cleanup, rejects no already-settled Promise, ignores late callbacks and makes later `play()` reject with `ScreenTransitionDestroyedError`. Raw failures restore finite CSS values and reject with the original error as `cause`.

- [ ] **Step 7: Run focused GREEN and fixture-boundary tests.**

  Run:

  ```powershell
  node --test tests/screenTransition.test.mjs tests/dom.test.mjs tests/vendor.test.mjs
  ```

  Expected GREEN: standard, Reduced, concurrency, cleanup, GSAP version and target contracts pass.

- [ ] **Step 8: Browser QA in the development fixture.**

  At 390 × 844 and 1440 × 900, run standard and Reduced paths, interrupt at 100ms and 300ms, and trigger twice rapidly. Confirm no Card clone, no blank frame, no residual opacity below 1, no transform residue after finish, no console warning, and the raw deck remains the same DOM nodes.

- [ ] **Step 9: Production regression check.**

  Load `http://127.0.0.1:4173/`; verify production remains visually unchanged because Task 8 has not composed the adapter. Confirm production source imports nothing from `tests/manual/**`.

- [ ] **Step 10: Reviewer Gate.**

  Stop after adapter evidence. Production composition remains Task 8.

**Acceptance Criteria:**

- [ ] Standard sequence matches every fixed timing boundary and completes in 1140ms.
- [ ] Reduced sequence uses opacity-only changes and completes in 180ms.
- [ ] One active operation owns one timeline and one raw entrance callback.
- [ ] Finish, destroy and failure leave finite stable endpoints and settled Promises.
- [ ] No Card duplication, state mutation, input binding or production fixture leak exists.

---

### Task 8: Compose Screen Transition Through the Existing AnimationContext

**Purpose:** Replace only the `enterDeck` presentation implementation inside the existing nine-method AnimationContext with the screen-transition adapter while preserving Controller, Renderer, main bootstrap, interaction locks, raw deck animation and all eight other public animation methods.

**Files:**

- Create: none
- Modify: `src/animations/animationContext.js` — compose screen and raw entrance operations
- Modify: `src/main.js` — inject existing `getDom()` transition refs into AnimationContext without adding a second bootstrap or lifecycle owner
- Modify: `tests/animationContext.test.mjs` — cover standard/Reduced composition, finish and retry semantics
- Modify: `tests/gameController.test.mjs` — verify production Start flow, action order, lock, focus and cleanup
- Modify: `tests/manual/v1-browser-qa.md` — record production transition evidence
- Test: `tests/animationContext.test.mjs`
- Test: `tests/gameController.test.mjs`

**Interfaces:**

- Consumes: existing `createAnimationContext(...)`, raw `enterDeck(...)`, Reduced entrance adapter, `createScreenTransition(...)`, Renderer screen presence, existing DOM refs and one captured motion preference per operation.
- Produces: the same exact frozen nine-method `AnimationContext`:

  ```js
  {
    enterDeck,
    shuffleDeck,
    drawCard,
    flipCard,
    discardCard,
    resetDeck,
    springBack,
    setDragTransform,
    finishImmediately
  }
  ```

- Public API: no method is added, removed or renamed. `enterDeck()` remains Promise-based. `finishImmediately("enter")` keeps its existing signature and synchronous call surface.
- Internal-only API: `createScreenTransition()` instance owned by AnimationContext and supplied with `startDeckEntrance`, which invokes the exact standard or Reduced raw entrance selected at operation start.
- Dependencies: Controller continues to depend only on AnimationContext. `main.js` remains the sole production composition root, keeps one `activeBootstraps` WeakMap entry and creates no new input, sensor, query or ticker owner.
- Later Task dependencies: Tasks 10–11 exercise this composition at every viewport, interruption path and complete gameplay flow.

**TDD Steps:**

- [ ] **Step 1: Extend tests with a failing composed-entry contract.**

  Assert all nine public keys are unchanged; `enterDeck()` dispatch order is unchanged; the standard screen adapter invokes raw entrance at 240ms; Reduced invokes it at 60ms; the captured mode cannot change mid-operation; final Promise waits for raw completion.

- [ ] **Step 2: Add failing lock, finish, error and restart coverage.**

  Verify four rapid Start activations still create one Controller flow and one composed animation; `finishImmediately("enter")` settles screen and raw layers; screen or raw rejection reaches existing Controller failure handling; a later valid retry creates one clean operation; cleanup causes no late writes.

- [ ] **Step 3: Run focused RED.**

  Run:

  ```powershell
  node --test tests/animationContext.test.mjs tests/gameController.test.mjs
  ```

  Expected RED: current AnimationContext invokes raw entrance directly and has no screen adapter composition.

- [ ] **Step 4: Compose the adapter in AnimationContext.**

  Capture the operation's Reduced Motion mode once, call `screenTransition.play({ reduced, startDeckEntrance })`, and let the existing bound-operation lock own the resulting Promise. Do not change raw entrance constants, Card nodes, Renderer timing, Controller lifecycle or action types.

- [ ] **Step 5: Inject refs at the single production root.**

  Pass the transition elements already returned by `getDom()` into the existing AnimationContext construction. Preserve the existing Session, Repository, Renderer, Controller, Gyro/Float, gestures, controls and cleanup order. Do not create an additional `matchMedia`, Orientation Source, motion scheduler or query pass.

- [ ] **Step 6: Integrate finish and cleanup.**

  Route the `enter` branch of `finishImmediately()` through both adapter and raw entrance stable endpoints. On bootstrap cleanup, the existing all-stage finish loop must leave Home absent, Table stable, opacity 1 and deck stack at its existing endpoint. Guard all late adapter callbacks after cleanup.

- [ ] **Step 7: Run focused GREEN and full entry-flow regression.**

  Run:

  ```powershell
  node --test tests/animationContext.test.mjs tests/gameController.test.mjs tests/controls.test.mjs tests/render.test.mjs tests/deckAnimations.test.mjs tests/reducedMotion.test.mjs
  ```

  Expected GREEN: nine-method API, Controller ordering, one-flow lock, Renderer presence, raw timing and Reduced behavior all pass.

- [ ] **Step 8: Production Browser QA.**

  At 320 × 568, 390 × 844 and 1440 × 900, activate Start once and rapidly four times. Capture Home start, overlap midpoint and stable Table. Confirm Home does not disappear before Table exists, Hero-to-deck continuity reads as one editorial handoff, Table focus occurs at `deckReady`, no active Card is cloned, and console/network remain clean.

- [ ] **Step 9: Reduced and interruption Browser QA.**

  Run with Reduce before Start, change preference before a second fresh bootstrap, and destroy the bootstrap at 100ms and 300ms through the test harness. Confirm opacity-only 180ms path, stable final opacity, no remaining timeline, no motion runtime on decorative Home Cards and no stale callback.

- [ ] **Step 10: Reviewer Gate.**

  Stop after production composition evidence. Environmental micro-motion remains Task 9.

**Acceptance Criteria:**

- [ ] AnimationContext retains exactly nine methods and Controller code remains unchanged.
- [ ] Standard entry uses the approved 1140ms composed sequence; Reduced uses 180ms opacity-only sequence.
- [ ] Repeated Start, finish, cleanup, failure and retry have one settled operation and stable endpoints.
- [ ] `main.js` remains one bootstrap and introduces no new runtime/query/listener owner.
- [ ] All raw deck, Premium Card, Gyro Float and gameplay interaction contracts remain unchanged.

---

### Task 9: Static Editorial Environment Micro-Motion and Layer Polish

**Purpose:** Add the approved low-amplitude environmental life to the shared editorial backdrop without animating Cards, creating a JS runtime or competing with gameplay animation. This Task is CSS-only production polish plus static contract tests.

**Files:**

- Create: `tests/editorialMotion.test.mjs` — static amplitude, duration, Reduced Motion and no-runtime contracts
- Modify: `styles/environment.css` — environment-only keyframes and shared layer variables
- Modify: `styles/home.css` — Home scope variables for environment positioning only
- Modify: `styles/motion.css` — Reduced Motion cancellation for environment layers
- Modify: `tests/manual/v1-browser-qa.md` — micro-motion and stability evidence
- Test: `tests/editorialMotion.test.mjs`

**Interfaces:**

- Consumes: static decorative environment nodes from Task 1 and CSS media query `prefers-reduced-motion`.
- Produces: three independent environment-only cycles:
  - botanical shadow: 18s, X max `4px`, Y max `3px`, rotation max `0.25deg`;
  - window light: 16s, opacity delta max `±0.015`, no position or scale animation;
  - warm reflection: 20s, X max `2px`, opacity delta max `±0.02`, no Card-surface target.
- Public API: none.
- Internal-only API: CSS keyframes `environment-botanical-drift`, `environment-window-light-breathe`, `environment-warm-reflection-drift` and custom properties scoped to `.app-shell`.
- Dependencies: no JavaScript, GSAP, RAF, ticker, Canvas, WebGL, layout read, listener or external asset.
- Later Task dependencies: Task 10 validates responsive crops; Task 11 audits no scripting cost. Task 3 remains the sole owner of the independent Home Hero idle cycle.

**TDD Steps:**

- [ ] **Step 1: Add failing CSS contract tests.**

  Parse the three CSS files and assert exact duration/amplitude ceilings, static background, `pointer-events:none`, transform/opacity-only animation, no `filter` animation, no `background-position` animation, no persistent `will-change`, no Card selector target, and full cancellation under Reduce.

- [ ] **Step 2: Run focused RED.**

  Run:

  ```powershell
  node --test tests/editorialMotion.test.mjs
  ```

  Expected RED: approved keyframes and Reduced cancellation do not exist.

- [ ] **Step 3: Implement the three deterministic cycles.**

  Use fixed multi-stop keyframes rather than random values. Give each layer a different duration and direction so the combined motion has no single loading-loop rhythm. Do not set persistent `will-change` on the decorative layers or the full tabletop surface.

- [ ] **Step 4: Implement Reduced Motion stability.**

  Under `prefers-reduced-motion: reduce`, set animation to `none`, transform to `none` and stable approved opacity for all three layers. Do not alter GameState, Card geometry, standard/Reduced Flip selection or background visibility.

- [ ] **Step 5: Run focused GREEN and presentation regression.**

  Run:

  ```powershell
  node --test tests/editorialMotion.test.mjs tests/homeHero.test.mjs tests/tabletopStyles.test.mjs tests/reducedMotion.test.mjs
  ```

  Expected GREEN: motion ceilings, Home Card static runtime, Editorial Tabletop and Reduced contracts pass.

- [ ] **Step 6: Browser QA.**

  Record 20 seconds at 390 × 844 and 1440 × 900 on the production Home and stable Table. Confirm the environment feels alive only by comparison, botanical shadow remains a soft left-side projection, window light never changes the text contrast class, warm reflection never sweeps over a Card surface, Card shadows do not drift, no loop snap occurs at 16s/18s/20s, and browser performance shows no scripting activity attributable to this Task.

- [ ] **Step 7: Reviewer Gate.**

  Stop after motion evidence. Responsive matrix remains Task 10.

**Acceptance Criteria:**

- [ ] Only environment decorative layers animate, within every locked amplitude and duration.
- [ ] No JS runtime, ticker, listener, dependency or Card transform owner is added.
- [ ] Reduced Motion produces a completely stable environment.
- [ ] Background remains static in layout and causes no horizontal overflow or paint seam.
- [ ] Home and Table retain the same Editorial Tabletop language.

---

### Task 10: Responsive Editorial Composition and Accessibility Matrix

**Purpose:** Reconcile the approved Home, transition, Table, Hint and environment presentation at all target viewports and zoom levels through measurable CSS-only corrections. This Task changes neither gameplay behavior nor approved Premium Card internals.

**Files:**

- Create: `tests/responsiveContracts.test.mjs` — static responsive values and protected-selector contracts
- Modify: `styles/environment.css` — portrait/landscape layer size and position only
- Modify: `styles/home.css` — Home flow and Hero Stack bounds only
- Modify: `styles/table.css` — Header, stage anchor and Card-cap layout only
- Modify: `styles/controls.css` — Hint wrapping and spacing only
- Modify: `styles/motion.css` — preserve Reduced behavior at every breakpoint
- Modify: `tests/homeHero.test.mjs` — exact Home Card bounds and unchanged shared-card contract
- Modify: `tests/dom.test.mjs` — unchanged production mount/count contract
- Modify: `tests/manual/v1-browser-qa.md` — full responsive and zoom matrix
- Test: `tests/responsiveContracts.test.mjs`
- Test: `tests/homeHero.test.mjs`
- Test: `tests/dom.test.mjs`

**Interfaces:**

- Consumes: CSS variables and DOM contracts completed by Tasks 1–9, safe-area environment variables, `100dvh`, existing `.screen` max-width `960px`, shared Card `aspect-ratio:3/4` and current 26px Active Card endpoint.
- Produces: measurable layout targets:

  | Viewport | Home front Card | Gameplay Card cap | Deck visual center | Horizontal safe space |
  |---|---:|---:|---:|---:|
  | 320 × 568 | 196px ± 2px | 204.48px × 272.64px ± 2px | 244.24–261.28px (43%–46%) | at least 16px |
  | 390 × 844 | 240px ± 2px | 265.20px × 353.60px ± 2px | 371.36–388.24px (44%–46%) | at least 20px |
  | 768 × 1024 | 330px max | 300px × 400px max | 440.32–471.04px (43%–46%) | at least 32px |
  | 1440 × 900 | 330px max | 300px × 400px max | 405–432px (45%–48%) | centered in 960px shell |

- Public API: none; all existing selectors and data attributes stay stable.
- Internal-only API: responsive custom properties for Home Card width, Gameplay Card width, deck anchor, environment scale/position and Hint gap.
- Dependencies: no DOM measurement in production JavaScript, no new breakpoint owner and no change to Card internal transforms.
- Later Task dependencies: Task 11 consumes the completed viewport and zoom evidence as the final integration gate.

**TDD Steps:**

- [ ] **Step 1: Add failing static responsive tests.**

  Assert the exact caps, `aspect-ratio`, safe-area usage, single-line wordmark rule, 960px desktop shell, empty secondary mount, Hint width and no forbidden Card-internal overrides in Home/Table CSS.

- [ ] **Step 2: Run focused RED.**

  Run:

  ```powershell
  node --test tests/responsiveContracts.test.mjs tests/homeHero.test.mjs tests/dom.test.mjs
  ```

  Expected RED: the full target matrix and protected-selector assertions are not yet encoded together.

- [ ] **Step 3: Apply the smallest CSS corrections.**

  Adjust only component-level variables and media-query positions. Keep the 390px front Hero at 240px, the 320px Hero at 196px and 768px+ at 330px max. Keep rear Cards within the viewport. Prevent the Header wordmark from wrapping by using the approved compact text size/letter spacing, without changing its text.

- [ ] **Step 4: Verify vertical flow and Hint geometry.**

  Preserve the fixed deck visual-center bands, Header-to-card minimum gaps, 24–32px visual Card-to-Hint gap, CTA safe-area clearance and no overlap between Home copy, Hero, CTA, Progress, Card, Hint or error/complete panels.

- [ ] **Step 5: Run focused GREEN and CSS regression.**

  Run:

  ```powershell
  node --test tests/responsiveContracts.test.mjs tests/homeHero.test.mjs tests/dom.test.mjs tests/render.test.mjs tests/tabletopStyles.test.mjs tests/editorialMotion.test.mjs
  ```

  Expected GREEN: exact responsive caps, stable DOM, copy and environment contracts pass.

- [ ] **Step 6: Browser QA at the required matrix.**

  Test production Home, transition midpoint, `deckReady`, `cardBack`, `cardFront`, long Question, `complete` and `error` at 320 × 568, 390 × 844, 768 × 1024 and 1440 × 900. For each viewport measure `document.documentElement.scrollWidth === document.documentElement.clientWidth`, bounding-box safe space, Card ratio within 0.01 and no overlap. Capture Home and Table canonical screenshots at 390 and 1440 plus Home at 320.

- [ ] **Step 7: Browser zoom and existing keyboard QA.**

  At 390 × 844 and 1440 × 900 test 200% browser zoom, system text scaling where available, Tab to Start, focus transfer to the existing Deck button and its current Enter/Space intent. Confirm no clipped text, missing focus ring or new horizontal overflow. Do not add or require the later Active Card keyboard binding.

- [ ] **Step 8: Reviewer Gate.**

  Stop after the complete matrix and screenshot review. Integration gate remains Task 11.

**Acceptance Criteria:**

- [ ] All four required viewports meet their exact Card, center and safe-space ranges.
- [ ] Home/Header/Progress/Card/Hint/CTA content does not overlap or clip at normal or 200% zoom.
- [ ] Desktop Cards stay at their approved caps instead of becoming poster-sized.
- [ ] Wordmark remains a single editorial line at 320px and above.
- [ ] No production JS measurement, gameplay behavior or Premium Card internals change.

---

### Task 11: Full Integration Regression and Final Visual Match Gate

**Purpose:** Prove that the completed Home and Gameplay Table redesign integrates without changing the 314-test gameplay baseline, public contracts, production/fixture boundary or runtime ownership; produce canonical visual evidence and apply the explicit asset-certification status.

**Files:**

- Create: `tests/visualRedesignBoundaries.test.mjs` — production boundary, owner-count and protected-contract audit
- Modify: `tests/gameController.test.mjs` — full Home-to-complete and recovery flow with the composed transition
- Modify: `tests/manual/v1-browser-qa.md` — final evidence table, screenshot paths and asset status
- Modify: no production file
- Test: all `tests/*.test.mjs`
- Test: all focused presentation, animation, Controller, gesture, motion and data suites listed below

**Interfaces:**

- Consumes: all completed Tasks 1–10, existing Data/State/Session/Controller APIs, nine-method AnimationContext, one `activeBootstraps` WeakMap owner, eight deck proxies, three decorative Hero Cards, one Active Card, Gesture-first input and the four optional formal asset paths.
- Produces: a reproducible QA evidence record with separate statuses:
  - `Implementation: PASS | BLOCKED`
  - `Final Visual Match: PASS | ASSET PENDING | BLOCKED`
- Public API: none.
- Internal-only API: static assertions in `tests/visualRedesignBoundaries.test.mjs`; they must not be imported by production.
- Dependencies: Node test runner, local GSAP 3.12.5, local server and browser automation/manual inspection. No Git command or external service.
- Later Task dependencies: none; this is the terminal reviewer gate for this independent visual-redesign Plan.

**TDD Steps:**

- [ ] **Step 1: Add failing boundary and owner-count assertions.**

  Assert production imports no `tests/manual/**`; exactly three Home shared Cards, eight proxies and one Active Card exist; no QA controls or visible Next/Previous/Reshuffle controls exist; AnimationContext exposes nine keys; only main owns production composition; Home Cards have no Gyro/Idle/Pointer runtime; no external font, texture, animation or UI dependency exists.

- [ ] **Step 2: Add failing end-to-end Controller regression assertions.**

  Cover Home → `deckEntering` → `deckReady` → shuffle → draw → reveal → discard/next through `20 / 20` complete, plus existing restart/error/recovery paths, using existing fake dependencies. Assert action order, interaction locks, screen presence, focus, live announcements, animation call counts, finish/retry and cleanup. Do not add a new state or Controller action.

- [ ] **Step 3: Run focused RED.**

  Run:

  ```powershell
  node --test tests/visualRedesignBoundaries.test.mjs tests/gameController.test.mjs
  ```

  Expected RED: final consolidated boundary/evidence assertions are absent before this Task; earlier feature tests remain green.

- [ ] **Step 4: Resolve only integration defects within the owning prior Task files.**

  If a failing assertion identifies a defect, modify only the file that owns that contract and add a focused regression in its existing test file. Do not broaden scope, change gameplay behavior, add assets, alter Premium Card internals or rewrite the Controller. Re-run the failing focused command after each correction.

- [ ] **Step 5: Run all focused regression suites.**

  Run:

  ```powershell
  node --test tests/environment.test.mjs tests/tabletopStyles.test.mjs tests/homeHero.test.mjs tests/dom.test.mjs tests/render.test.mjs tests/screenTransition.test.mjs tests/animationContext.test.mjs tests/editorialMotion.test.mjs tests/responsiveContracts.test.mjs tests/cardView.test.mjs tests/cardAnimations.test.mjs tests/cardTilt.test.mjs tests/reducedMotion.test.mjs tests/gyroMotion.test.mjs tests/deviceOrientation.test.mjs tests/cardGyroFloat.test.mjs tests/cardMotionIntegration.test.mjs tests/gestures.test.mjs tests/controls.test.mjs tests/gameController.test.mjs tests/visualRedesignBoundaries.test.mjs
  ```

  Expected GREEN: zero failures, skips and todo items; all existing timing, lifecycle, accessibility and input contracts remain intact.

- [ ] **Step 6: Run the complete automated suite.**

  Run:

  ```powershell
  npm.cmd test
  ```

  Expected GREEN: the 314-test starting baseline plus all redesign tests pass with `0 failed`, `0 skipped`, `0 todo`.

- [ ] **Step 7: Run Node syntax and static dependency checks.**

  Run:

  ```powershell
  node --check src/main.js
  node --check src/ui/dom.js
  node --check src/ui/render.js
  node --check src/animations/screenTransition.js
  node --check src/animations/animationContext.js
  node --check tests/visualRedesignBoundaries.test.mjs
  ```

  Then use `rg` to confirm no `tests/manual` import under `src`, no external HTTP asset/font/library URL, no visible forbidden control copy and no new timer/ticker/query owner. Every check must return the expected empty or exact-count result recorded in the QA document.

- [ ] **Step 8: Run canonical production Browser QA.**

  Start:

  ```powershell
  npm.cmd run serve
  ```

  Open `http://127.0.0.1:4173/`. Capture Home at 320 × 568, 390 × 844 and 1440 × 900; transition at standard midpoint; stable Table at 390 × 844 and 1440 × 900; Card Back; Question Face Level 3; long Question; complete and error states; Reduced final state. Verify console `0 errors / 0 warnings`, required resources HTTP 200 and absent optional assets generate no requests or 404s.

- [ ] **Step 9: Run interaction, accessibility and performance QA.**

  Complete the full existing touch/pointer Gesture-first flow, rapid Start/reveal/discard locks, spring-back, current Start/Deck keyboard operation, screen-reader tree inspection, visible focus, live-message uniqueness and 200% zoom. Do not add or certify the later Active Card keyboard binding. Record a 20-second Home and Table performance trace: decorative Home Cards have no scheduler; active Card has at most one scheduler; sensor events are target-only; no per-frame query/layout read/timeline creation; hidden/Reduce stop the scheduler; background motion causes no scripting work or DOM growth.

- [ ] **Step 10: Apply the formal asset gate.**

  Check all four paths with exact filesystem existence tests. If all exist, verify AVIF/WebP portrait/landscape selection, 200 responses, fallback ordering, separation and final visual match. If any is absent, keep pure CSS fallback with no URL reference, set `Implementation: PASS` when all other checks pass, and set `Final Visual Match: ASSET PENDING`. Never create, approximate, download or name a placeholder asset.

- [ ] **Step 11: Record protected-contract evidence.**

  Record SHA-256 values for Data, Question schema/repository, shuffle, GameState, Reducer, Selectors, Store, Session, Controller, Card Presentation, Gyro and gesture owner files before and after the Task 11 run. Values must match the baseline captured at Task 1 unless that exact file was listed for a prior redesign Task; listed presentation owners must be justified by their Task diff.

- [ ] **Step 12: Reviewer Gate.**

  Stop with the status table, test output, audit results and canonical screenshot paths. Do not continue into original Task 21 or any later implementation.

**Browser QA Matrix:**

| Surface | 320 × 568 | 390 × 844 | 768 × 1024 | 1440 × 900 |
|---|---|---|---|---|
| Home stable | required | required | required | required |
| Standard transition | start/final | start/mid/final | final | start/mid/final |
| Gameplay deck/card | required | required | required | required |
| Hint/Progress/Header | required | required | required | required |
| Long Question | required | required | required | required |
| Reduced transition | required | required | smoke | required |
| 200% zoom | smoke | required | smoke | required |

**Acceptance Criteria:**

- [ ] Full automated suite and focused suites report zero failures, skips and todo items.
- [ ] Browser console/network, accessibility, interaction, performance and responsive matrices pass with recorded evidence.
- [ ] Production/fixture boundary and all owner-count contracts remain exact.
- [ ] Gameplay Data, State, Session, Controller, Premium Card, Gyro Float, gestures and existing timing contracts do not regress.
- [ ] Missing optional formal assets result in `Final Visual Match: ASSET PENDING`, never a false PASS or production 404.
- [ ] No original Task 21+, new product feature, Git operation or external dependency is executed.

---

## Cross-Task Interface Lock

| Owner | Locked output | Consumers | Prohibited duplication |
|---|---|---|---|
| Task 1 Environment | one decorative environment wrapper and optional complete `<picture>` branch | Home and Table | no per-screen backdrop copy |
| Existing `cardView.js` | shared Premium Card DOM and 3:4 geometry | Hero and Gameplay | no Home-specific Card Back implementation |
| Existing Renderer + Task 6 | copy, live announcements and screen presence | Screen transition and UI | no animation-owned status copy |
| Task 7 Screen Transition | visual `play/finishImmediately/destroy` adapter | AnimationContext | no state, input, query or Card clone owner |
| Existing AnimationContext + Task 8 | exact nine-method port | Controller | no second animation API |
| Existing Controller | game operation ordering and lock | Renderer/AnimationContext | no UI direct Reducer or Session mutation |
| Existing Gesture System | reveal, drag and discard touch/pointer intents | Controller | no Task 9–11 input owner or Active Card keyboard expansion |
| CSS Tasks 1–5, 9–10 | presentation variables and keyframes | production screens | no GameState or JS layout owner |

---

## Specification Coverage Matrix

| Approved requirement | Owning Task(s) |
|---|---|
| Editorial environment base, lighting, vignette, grain and asset gate | 1, 11 |
| Home content hierarchy and safe vertical rhythm | 2, 10 |
| Three shared Hero Cards, exact stack geometry and no runtime | 3, 10, 11 |
| Single-line Gameplay Header, eight-proxy deck and active-card stage | 4, 10 |
| Renderer-owned Hint, Progress and live-copy uniqueness | 5, 6, 11 |
| Home/Table overlap without accessibility duplication | 6 |
| Standard and Reduced editorial screen choreography | 7, 8 |
| Existing raw deck entrance and nine-method AnimationContext compatibility | 8, 11 |
| Static, low-amplitude environment micro-motion | 9 |
| 320/390/768/1440 responsive and 200% zoom matrix | 10, 11 |
| Gesture-first, Controller, Premium Card, Gyro and Reduced regression | 11 |
| Final screenshots, console/network/performance/accessibility evidence | 11 |

---

## Plan Verification Commands

These commands are for the later implementation tasks; they are not executed while authoring this Plan.

```powershell
npm.cmd test
node --check src/main.js
node --check src/ui/dom.js
node --check src/ui/render.js
node --check src/animations/screenTransition.js
node --check src/animations/animationContext.js
rg -n "tests/manual|https?://|nextButton|reshuffleButton" src index.html styles
```

Expected final result: automated tests report `0 failed`, `0 skipped`, `0 todo`; syntax checks exit `0`; boundary search contains only reviewed local-source references and no production fixture import or visible forbidden controls.

---

## Plan Self-Review

- [x] All approved redesign requirements map to an independently reviewable Task.
- [x] Files, interfaces, RED reason, GREEN action, verification command, Browser QA and Acceptance Criteria are explicit for every Task.
- [x] Home and Gameplay reuse one environment and one shared Premium Card implementation.
- [x] The plan preserves three Hero Cards, eight deck proxies and one Active Card.
- [x] Renderer remains the only visibility/copy owner; Controller remains the only game-flow owner; AnimationContext remains the only animation port.
- [x] Standard and Reduced transitions have exact time boundaries, interruption behavior and stable endpoints.
- [x] No Task changes Data, State schema, Reducer, Store, Session, Controller public contract, gestures, Premium Flip timing or Gyro ownership.
- [x] No production module imports a manual fixture or adds a second runtime, query, listener, scheduler or animation dependency.
- [x] The four formal assets use an all-present gate; their current absence yields CSS fallback plus `Final Visual Match: ASSET PENDING`.
- [x] Responsive, accessibility, performance, console, network, protected-contract and screenshot gates are explicit.
- [x] Task 21 Secondary Menu, later Active Card keyboard binding and Release Device Certification remain explicit Non-goals.
- [x] The plan contains no Git, branch, commit, push or worktree step.
- [x] The plan does not execute original Task 21 or any later product feature.

Implementation must stop at every Reviewer Gate and wait for approval before starting the next Task.
