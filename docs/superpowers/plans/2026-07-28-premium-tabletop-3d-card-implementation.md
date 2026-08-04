# Premium Tabletop 3D Card Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use `superpowers:subagent-driven-development` or `superpowers:executing-plans` to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 將已通過功能與無障礙驗收的首頁升級為暖灰精品桌面與可重用 3D Card presentation system，完成 Card Back、Question Face、標準 `700ms` flip、Shadow、Tilt、Reduced Motion 與跨 viewport Visual QA，且不改變任何 Domain contract。

**Architecture:** `styles/tabletop.css` 只管理暖桌面，`styles/card.css` 集中管理 Card Back、Question Face、3D geometry、Edge 與靜止陰影；`src/ui/cardView.js` 建立唯一 Card DOM contract 並映射 Question；`src/animations/` 只控制 flip、shadow、tilt 與 reduced-motion。首頁與 gameplay 使用同一個 `createCardPresentation()` 與同一套卡牌 CSS；首頁只提供 stack layout，之後 gameplay table 可直接掛載同一 presentation object。

**Tech Stack:** HTML5、CSS、Vanilla JavaScript ES modules、現有本地 GSAP `3.12.5`、Node 20+ 內建 `node:test`、本機靜態預覽 `http://localhost:4173`。

**產品需求來源：**

1. 視覺、材質、3D presentation、motion 與 Visual QA：`docs/superpowers/specs/2026-07-28-premium-tabletop-3d-card-design.md`
2. 產品流程、題庫、Domain、Session、Controller 與操作規則：`docs/superpowers/specs/2026-07-27-conversation-card-game-design.md`
3. 已鎖定的跨 Task contracts：`docs/superpowers/plans/2026-07-27-conversation-card-game-implementation.md`

## Baseline and Execution Gate

- 原 Implementation Plan 的 Task 1–7 已完成並驗收通過。
- 原 Task 8 的首頁文案、heading hierarchy、原生 CTA、focus 與 safe-area 行為保留。
- 原 Task 8 的深色背景、Hero 卡牌外觀、尺寸與 Visual QA 已被 2026-07-28 規格取代。
- 原 Task 9 尚未開始；本計畫完成前不得建立 table screen、deck proxy、gameplay controls 或其 DOM lookup。
- 本計畫共 8 個 Task；每個 Task 完成、測試與 Browser QA 後停止，等待該 Task 驗收。
- 本計畫不執行版本控制初始化、分支、提交、推送、worktree 或設定變更。

## Global Constraints

- 只修改 `index.html`、`styles/`、`src/ui/`、`src/animations/`、`src/main.js` 與本計畫列出的視覺測試。
- 禁止修改 `data/questions.json`、`src/data/questionSchema.js`、`src/data/questionRepository.js`、`src/state/**`、`src/controllers/gameController.js`。
- 禁止改名或擴充 `GameController` 公開 methods。
- 禁止把 perspective、rotate、translateZ、shadow、tilt、DOM reference 或 GSAP instance 放入 `GameState`。
- Card Back、Question Face、首頁 Hero 與 gameplay active card 固定使用 `aspect-ratio: 3 / 4`。
- GSAP 固定使用現有 `assets/vendor/gsap/gsap.min.js` 版本 `3.12.5`，不下載或安裝其他動畫 dependency。
- 紋理只使用 CSS gradient、pseudo-element、既有本地 SVG 或小型 inline SVG；不加入照片、影片、大型 raster texture 或外部字型。
- 星級只使用 inline SVG 或 CSS geometry；可見星形不得依賴 emoji、Unicode 字型 glyph 或平台字型。
- UI 模組不 fetch 題庫；`renderCard()` 只接收已由 repository 驗證的 `Question`。
- Animation 模組不 import repository、state、reducer、session 或 Controller。
- 自動測試只驗證 DOM、mapping、timing contract、dependency boundary 與 strategy selection；視覺品質以 Browser QA、截圖、跨瀏覽器與真機證據驗收。
- 頁面初始狀態仍只有首頁；本計畫不建立 gameplay table、不接洗牌、抽卡、discard 或 gesture 流程。

---

## Planned File Structure

完成本計畫後，與本計畫直接相關的檔案如下：

```text
conversation-card-game/
├─ index.html                              # 載入 tabletop/card CSS，保留首頁語意與 CTA
├─ src/
│  ├─ main.js                              # 只掛載首頁 Hero presentation
│  ├─ ui/
│  │  ├─ cardView.js                       # 唯一 Card DOM factory、Question mapping、星級
│  │  └─ homeHero.js                       # 使用 cardView 建立 3 張首頁 Card Back
│  └─ animations/
│     ├─ cardAnimations.js                 # 700ms flip、shadow stages、最終狀態
│     ├─ cardTilt.js                       # 純 tilt mapping 與 presentation controller
│     └─ reducedMotion.js                  # 140ms flip 與 card-level binding
├─ styles/
│  ├─ tokens.css                           # Table/Card semantic tokens
│  ├─ base.css                             # Light tabletop 全域文字與 focus 基礎
│  ├─ tabletop.css                         # 暖灰霧面桌面
│  ├─ card.css                             # 共用 Card Back、Question Face、3D、Edge、shadow
│  └─ home.css                             # 首頁構圖、Hero stack offsets、CTA
└─ tests/
   ├─ helpers/
   │  ├─ fakeDom.mjs                       # 最小 DOM test double
   │  └─ fakeGsap.mjs                      # timeline call recorder
   ├─ tabletopStyles.test.mjs
   ├─ cardView.test.mjs
   ├─ homeHero.test.mjs
   ├─ cardAnimations.test.mjs
   ├─ cardTilt.test.mjs
   ├─ reducedMotion.test.mjs
   └─ manual/
      ├─ premium-tabletop-3d-card-qa.md
      ├─ premium-card-visual-fixture.html
      ├─ premium-card-visual-fixture.mjs
      └─ screenshots/
         └─ 2026-07-28-premium-*.png
```

`styles/home.css` 不再定義 Card Back 紙張、邊框、角落、品牌內容或通用 shadow；這些規則全部由 `styles/card.css` 提供。Homepage Stack 與 gameplay deck 可以有不同 positioning，但不得複製 Card Back surface。

## Locked Presentation Contracts

### Card DOM and element references

```text
.card-root                     perspective scene、3:4 positioning root
├── .card-contact-shadow       留在桌面平面，不隨卡體旋轉
└── .card-lift                 translateZ、垂直 lift、Floating Shadow
    └── .card-tilt             pointer tilt 專用 transform layer
        └── .card-inner        rotateY flip、preserve-3d
            ├── .card-surface.card-back
            ├── .card-surface.card-front.card-question-face
            ├── .card-edge.card-edge--top
            ├── .card-edge.card-edge--right
            ├── .card-edge.card-edge--bottom
            └── .card-edge.card-edge--left
```

分層目的固定如下：

- `.card-root`：外部 stack、drag、discard 與 gameplay positioning。
- `.card-lift`：flip 的 `translateZ`、最多 `4px` 螢幕上移與 Floating Shadow。
- `.card-tilt`：只處理 `rotateX ±2deg`、相對角度 `rotateY ±3deg`。
- `.card-inner`：只處理 Card Back `0deg` 到 Question Face `180deg` 的 flip。
- `.card-contact-shadow`：保持在桌面平面，以 scale、offset、opacity 與有限 blur state 表現高度。

```js
/**
 * @typedef {Object} CardPresentationElements
 * @property {HTMLElement} root
 * @property {HTMLElement} contactShadow
 * @property {HTMLElement} liftLayer
 * @property {HTMLElement} tiltLayer
 * @property {HTMLElement} inner
 * @property {HTMLElement} back
 * @property {HTMLElement} questionFace
 * @property {readonly HTMLElement[]} edges
 * @property {HTMLElement} numberText
 * @property {HTMLElement} categoryText
 * @property {HTMLElement} questionText
 * @property {HTMLElement} divider
 * @property {HTMLElement} levelText
 * @property {HTMLElement} starsRoot
 * @property {HTMLElement} levelLabel
 * @property {HTMLElement} guideText
 * @property {HTMLElement} brandMark
 */
```

### UI presentation interface

```js
createCardPresentation({
  documentRef = document,
  ariaHidden = false
} = {}): CardPresentationElements

createDifficultyModel(level):
  Readonly<{
    active: readonly boolean[],
    label: string,
    levelText: string
  }>

renderCard(elements, question): void

mountHomeHero({
  container,
  documentRef = document,
  createCard = createCardPresentation
}): {
  cards: readonly CardPresentationElements[],
  primaryCard: CardPresentationElements,
  destroy: () => void
}
```

### Raw card animation interface

```js
flipCard({
  gsap,
  elements
}: {
  gsap: typeof window.gsap,
  elements: CardPresentationElements
}): Promise<void>

applyCardFlipEndState({
  gsap,
  elements
}): void

createCardTilt({
  gsap,
  element,
  tiltLayer,
  motionQuery
}): {
  setEnabled: (enabled: boolean) => void,
  reset: () => Promise<void>,
  destroy: () => void
}

flipCardReduced({gsap, elements}): Promise<void>

createCardFlipBinding({
  gsap,
  elements,
  motionQuery,
  fullFlip = flipCard,
  reducedFlip = flipCardReduced
}): {
  flipCard: () => Promise<void>,
  finishImmediately: () => void
}
```

`createCardFlipBinding()` 是 `AnimationContext` 的內部組成，不是新的 Controller port。原完整 `AnimationContext` 仍維持：

```js
/**
 * @typedef {Object} AnimationContext
 * @property {() => Promise<void>} enterDeck
 * @property {() => Promise<void>} shuffleDeck
 * @property {(options?:{replacement?:boolean}) => Promise<void>} drawCard
 * @property {() => Promise<void>} flipCard
 * @property {(direction:'left'|'right') => Promise<void>} discardCard
 * @property {() => Promise<void>} resetDeck
 * @property {() => Promise<void>} springBack
 * @property {(position:{x:number, rotation:number}) => void} setDragTransform
 * @property {(stage:'enter'|'shuffle'|'draw'|'flip'|'discard'|'reset') => void} finishImmediately
 */
```

原 AnimationContext 組裝時，`flipCard` 直接使用 binding 的同名 method；`finishImmediately("flip")` 呼叫 binding 的 `finishImmediately()`。其他 stage 繼續由各自 deck/card animation handler 處理。

---

### Task 1: Premium Tabletop Tokens and Background Foundation

**Files:**

- Create: `styles/tabletop.css`
- Create: `tests/tabletopStyles.test.mjs`
- Create: `tests/manual/premium-tabletop-3d-card-qa.md`
- Create: `tests/manual/screenshots/2026-07-28-premium-tabletop-background-390x844.png`
- Modify: `index.html`
- Modify: `styles/tokens.css`
- Modify: `styles/base.css`
- Modify: `styles/home.css`
- Test: `tests/tabletopStyles.test.mjs`
- Test: `tests/manual/premium-tabletop-3d-card-qa.md`

**Purpose:** 建立首頁與之後牌桌共用的暖灰米白霧面桌面、light color scheme、safe-area 與清楚的 Card／Question separation 基礎；在舊 Hero 尚未替換前仍維持首頁文字可讀。

**Interfaces:**

- Consumes: 既有品牌色 token、`.app-shell`、`.screen`、Task 8 首頁 DOM。
- Produces:
  - `--color-table-light: #E7E1D8`
  - `--color-table-mid: #DDD6CC`
  - `--color-table-shadow: #CFC6BA`
  - `--color-table-highlight: #EEE9E2`
  - `--color-card-back: var(--color-navy-900)`
  - `--color-card-back-deep: var(--color-navy-950)`
  - `--color-question-face: var(--color-ivory-100)`
  - `--color-card-edge: var(--color-ivory-200)`
  - `--color-page: var(--color-table-mid)`
  - `.tabletop-surface`

**Steps:**

- [ ] **Step 1: 建立 token 與 stylesheet contract 測試**

  在 `tests/tabletopStyles.test.mjs` 讀取 `tokens.css`、`tabletop.css`、`base.css` 與 `index.html`，斷言四個 Table hex、四個 Card semantic aliases、`color-scheme: light`、`tabletop.css` 載入位置及 `.tabletop-surface` 存在。

- [ ] **Step 2: 執行紅燈測試**

  ```powershell
  node --test tests/tabletopStyles.test.mjs
  ```

  預期：缺少 Table tokens 與 `tabletop.css`，測試失敗。

- [ ] **Step 3: 擴充語意 tokens**

  在 `styles/tokens.css` 加入本 Task 的 Table/Card aliases，將 focus ring 改為 `2px` Navy、offset `3px`、offset color 使用 Table Light；保留既有 Navy、Gold、Ivory 原始 token 供 Card 使用。

- [ ] **Step 4: 建立暖桌面層**

  `styles/tabletop.css` 以 Table Mid 為底、中央 Table Light／Table Highlight 柔光、四周最多 `6%` 暗角與局部明暗差不超過 `2%` 的靜態 CSS grain 建立 `.tabletop-surface`。grain 不動畫、不使用 raster URL、最小可辨識紋理尺度不低於 `256px`。

- [ ] **Step 5: 套用 light page foundation**

  在 `styles/base.css` 將 `html`、`body`、`.app-shell` 切換到 Table page token、`color-scheme: light` 與 Ink 文字；保留 `100dvh`、safe-area、`960px` content max-width 及既有 focus-visible 基礎。

- [ ] **Step 6: 連結 stylesheet 與 theme color**

  在 `index.html` 依序載入 `tokens.css`、`base.css`、`tabletop.css`、`home.css`，將 theme color 改為 `#DDD6CC`，並在 `.app-shell` 加上 `.tabletop-surface`。

- [ ] **Step 7: 維持舊首頁的過渡期對比**

  在 `styles/home.css` 移除深 Navy 頁面 glow，暫時將英文副標、中文標題與三行文案改用 Gold／Ink tokens；不在此步調整 Hero 結構、尺寸或 Card Back surface。

- [ ] **Step 8: 執行綠燈與既有回歸**

  ```powershell
  node --test tests/tabletopStyles.test.mjs
  npm.cmd test
  ```

  預期：新增測試與 Task 1–7 既有測試全部通過。

**Tests:**

- [ ] Table colors、semantic aliases 與 stylesheet order 全部自動驗證。
- [ ] `tabletop.css` 不含 `http:`、`https:`、`.jpg`、`.jpeg`、`.png`、`video` 或動畫中的 grain position。
- [ ] `src/state/**`、`src/controllers/gameController.js` 與 `data/questions.json` 的 hash 與 Task 開始前一致。

**Browser QA:**

- [ ] 執行 `npm.cmd run serve`，開啟 `http://localhost:4173`。
- [ ] 在 `390 × 844` 檢查中央亮區不形成明顯圓斑、暗角不超過背景焦點、舊 Navy Hero 已與桌面分離。
- [ ] 在 `1440 × 900` 檢查背景不出現可辨識 repeating pattern，`.screen` 維持最大 `960px`。
- [ ] 檢查 Network 中 HTML、四個 CSS、SVG、GSAP、main.js 全部 `200`，Console `0 errors`、`0 warnings`。
- [ ] 將背景 checkpoint 截圖存為 `tests/manual/screenshots/2026-07-28-premium-tabletop-background-390x844.png`。

**Acceptance Criteria:**

- [ ] 首頁背景不再是深 Navy。
- [ ] Card Back 與 Table Mid 有清楚明度及色溫分離。
- [ ] Table texture 只在近看察覺，不比首頁文字或卡牌醒目。
- [ ] `320px` 寬度不產生水平 overflow，safe-area 規則未退化。
- [ ] 未建立 table screen、gameplay deck、controls 或 Controller wiring。

---

### Task 2: Reusable 3D Card Structure and Card Back

**Files:**

- Create: `styles/card.css`
- Create: `src/ui/cardView.js`
- Create: `tests/helpers/fakeDom.mjs`
- Create: `tests/cardView.test.mjs`
- Create: `tests/manual/premium-card-visual-fixture.html`
- Create: `tests/manual/premium-card-visual-fixture.mjs`
- Create: `tests/manual/screenshots/2026-07-28-premium-card-back-390x844.png`
- Create: `tests/manual/screenshots/2026-07-28-premium-card-edge-static-390x844.png`
- Modify: `index.html`
- Modify: `tests/manual/premium-tabletop-3d-card-qa.md`
- Test: `tests/cardView.test.mjs`
- Test: `tests/manual/premium-tabletop-3d-card-qa.md`

**Purpose:** 建立唯一、可供首頁與 gameplay 共用的 Card Object DOM、3:4 geometry、Card Back、3–4px Edge、靜止 Contact/Floating Shadow 與 presentation fixture。

**Interfaces:**

- Consumes: Task 1 semantic tokens、`assets/icons/conversation-mark.svg`、`documentRef.createElement()` 與 `createElementNS()`。
- Produces: `createCardPresentation({documentRef, ariaHidden}): CardPresentationElements`，元素欄位與 Locked Presentation Contracts 完全一致。

**Steps:**

- [ ] **Step 1: 建立最小 DOM test double**

  `tests/helpers/fakeDom.mjs` 提供 `createFakeDocument()`，支援本 Task 用到的 `createElement`、`createElementNS`、`append`、`replaceChildren`、`classList`、`dataset`、`setAttribute`、`textContent` 與 child traversal；不模擬 layout 或 CSS。

- [ ] **Step 2: 先寫 Card DOM contract 測試**

  `tests/cardView.test.mjs` 斷言 factory 回傳所有固定 refs、四個 Edge、Card Back 與 Question Face 同時預先存在、層級符合 Locked DOM、`ariaHidden:true` 時 root 為裝飾，且 factory 不建立 button 或綁定事件。

- [ ] **Step 3: 執行紅燈測試**

  ```powershell
  node --test tests/cardView.test.mjs
  ```

  預期：`src/ui/cardView.js` 尚未存在，測試失敗。

- [ ] **Step 4: 實作 Card DOM factory**

  在 `src/ui/cardView.js` 建立 root、Contact Shadow、lift、tilt、inner、兩個 surface、四個 Edge、Card Back 品牌 DOM 與完整但未填入 Question 的 Question Face DOM。factory 不 import GSAP、repository、state、session 或 Controller。

- [ ] **Step 5: 實作 3D geometry**

  `styles/card.css` 設定 `.card-root` 的 `aspect-ratio: 3 / 4`、標準 `18px` 圓角、`perspective: 1100px`；`.card-inner` 使用 `preserve-3d`；兩個 surface 使用標準及 WebKit backface hidden；Question Face 預先 `rotateY(180deg)`。

- [ ] **Step 6: 實作 Edge / Thickness**

  四個 Edge 使用 `--card-thickness: 3px`，在 `min-width:480px` 改為 `4px`；Edge 使用 Ivory Edge 與深卡紙層，四邊輪廓與 surface 圓角一致。`90deg` 靜態狀態必須能看到連續側邊。

- [ ] **Step 7: 實作完整 Card Back**

  Card Back 使用 Card Navy、Card Navy Deep、兩層 `1px` Gold frame、四角最大 `14%` 幾何裝飾、寬度 `22–28%` 的既有 conversation mark、中文品牌與全大寫英文微字。紙紋局部對比不超過 `3.5%`，不使用 glow 或大型 image。

- [ ] **Step 8: 實作靜止 Shadow**

  `.card-contact-shadow` 落桌寬度為卡寬約 `86%`、blur `10–12px`、opacity `0.20–0.22`、Y `6–8px`；`.card-lift` 的靜止 Floating Shadow 使用約 `0 10px 24px`、Navy 黑 `20–22%`。

- [ ] **Step 9: 建立 presentation fixture**

  `premium-card-visual-fixture.html` 載入正式 tokens、base、tabletop、card CSS、本地 GSAP 與 fixture module。fixture module 使用 `createCardPresentation()`，支援 `?state=back`、`?state=edge`、`?state=face`，分別設定 `0deg`、`90deg`、`180deg` 靜態 orientation；fixture controls 只存在測試頁。

- [ ] **Step 10: 執行測試與 syntax checks**

  ```powershell
  node --test tests/cardView.test.mjs
  node --check src/ui/cardView.js
  node --check tests/manual/premium-card-visual-fixture.mjs
  ```

  預期：結構、四個 Edge、品牌內容、ARIA 初始值與 syntax 全部通過。

**Tests:**

- [ ] factory 每次回傳新 Card Object，不共用可變 DOM。
- [ ] `edges.length === 4`，surface 與 Edge 都位於同一 `.card-inner`。
- [ ] Card Back 包含「我們還沒聊過」、「STORIES WE NEVER ASKED」與既有 SVG reference。
- [ ] 模組 import graph 不包含 `src/state`、`src/controllers`、`src/data/questionRepository.js` 或 GSAP。
- [ ] CSS static scan 確認比例 `3 / 4`、perspective `1100px`、厚度 `3px/4px`、兩個 backface declarations。

**Browser QA:**

- [ ] `?state=back`：只看見完整 Card Back，不見 Question Face。
- [ ] `?state=edge`：`90deg` 能辨識紙卡 Edge，不是零厚度消失。
- [ ] `?state=face`：只看見 Question Face surface，不見鏡像 Card Back。
- [ ] `390 × 844` 檢查 Card Back 雙框、四角、品牌、紙紋、紙邊與 shadow。
- [ ] `320 × 568` 檢查 Card Object 與旋轉 Edge 不造成水平 overflow。
- [ ] 截圖存為 `tests/manual/screenshots/2026-07-28-premium-card-back-390x844.png` 與 `tests/manual/screenshots/2026-07-28-premium-card-edge-static-390x844.png`。

**Acceptance Criteria:**

- [ ] Card Back 是完整品牌卡面，不是 outline placeholder。
- [ ] Card Object 同時具備 Card Back、Question Face、四邊 Edge 與 Contact Shadow。
- [ ] Card Object 不包含 gameplay ID、GameState 或 animation timeline。
- [ ] `styles/home.css` 尚未成為第二套 Card surface 來源。
- [ ] fixture 只供 QA，不加入首頁導覽或產品功能。

---

### Task 3: Homepage Hero Revision Using Shared Card Presentation

**Files:**

- Create: `src/ui/homeHero.js`
- Create: `tests/homeHero.test.mjs`
- Create: `tests/manual/screenshots/2026-07-28-premium-home-320x568.png`
- Create: `tests/manual/screenshots/2026-07-28-premium-home-390x844.png`
- Create: `tests/manual/screenshots/2026-07-28-premium-home-768x1024.png`
- Create: `tests/manual/screenshots/2026-07-28-premium-home-1440x900.png`
- Modify: `index.html`
- Modify: `src/main.js`
- Modify: `styles/home.css`
- Modify: `tests/manual/premium-tabletop-3d-card-qa.md`
- Test: `tests/homeHero.test.mjs`
- Test: `tests/manual/premium-tabletop-3d-card-qa.md`

**Purpose:** 以三個共用 Card Object 取代目前硬編碼 Hero cards，重建 Brand → Title → Copy → Hero → CTA 的垂直節奏，保留 Task 8 的文案、原生 CTA 與 accessibility。

**Interfaces:**

- Consumes: `createCardPresentation()`、`[data-home-hero]` container、Task 8 固定文案與 `[data-action="start"]`。
- Produces: `mountHomeHero({container, documentRef, createCard})`，回傳三張 cards、`primaryCard` 與 `destroy()`；front root 設 `data-card-handoff="primary"`，供原 Plan 首頁到牌桌整合辨識同一視覺物件。

**Steps:**

- [ ] **Step 1: 寫首頁 Hero factory 測試**

  斷言 `mountHomeHero()` 呼叫 injected `createCard` 正好三次、三張都傳入 `ariaHidden:true`、標記 `left/right/front` stack position、front 為 `primaryCard`、destroy 清空自己建立的三張卡。

- [ ] **Step 2: 寫失敗與重複掛載測試**

  container 缺失時拋出 `TypeError("Home hero container is required.")`；同一 container 再次掛載時先移除舊 Hero cards，最終仍只有三張。

- [ ] **Step 3: 執行紅燈測試**

  ```powershell
  node --test tests/homeHero.test.mjs
  ```

  預期：`src/ui/homeHero.js` 尚未存在，測試失敗。

- [ ] **Step 4: 簡化首頁 Hero DOM**

  在 `index.html` 保留 `.home-screen__visual` 與一個 `[data-home-hero]` container，移除目前三張 `.home-card-stack__card`、角落與品牌內容的重複 markup；不改標題、三行文案、CTA selector 或 live region。

- [ ] **Step 5: 實作 Hero mount**

  `src/ui/homeHero.js` 使用共用 factory 建立三張完整 Card Back，加入 `data-stack-position="left|right|front"`；不查詢 repository、不綁 CTA、不 import Controller。

- [ ] **Step 6: 在 shell bootstrap 掛載 Hero**

  `src/main.js` 保留 GSAP 版本與 shell required-element 檢查，新增 Hero container lookup 與 `mountHomeHero()` 呼叫；不建立 session、Controller、table 或 gameplay action。

- [ ] **Step 7: 移除 home.css 的重複 Card surface**

  刪除 `.home-card-stack__card`、`.home-card-back__*` 的紙紋、框線、角落、品牌與通用 shadow 規則；首頁卡面全部改由 `styles/card.css` 提供。

- [ ] **Step 8: 實作 stack layout**

  `home.css` 只設定：
  - left：`rotate(-5deg)`、X `-8%` 至 `-10%`、Y `3–5%`、負 Z depth
  - right：`rotate(7deg)`、X `8%` 至 `10%`、Y `4–6%`、中間 Z depth
  - front：`rotate(2deg)`、X/Y `0`、最高 Z depth

  三層用不同 brightness 與 shadow strength，但不改 Card Back material。

- [ ] **Step 9: 實作尺寸與垂直節奏**

  Hero 前卡使用 `clamp(172px, min(64vw, 30dvh), 292px)`；一般手機 gap 固定落在新規格 `8–12 / 16–20 / 18–28 / 20–28px` 範圍，高度低於 `620px` 使用 `4–8 / 10–12 / 10–14 / 12–16px`。

- [ ] **Step 10: 調整文字與 CTA**

  英文副標使用低彩度 Gold、主標與文案使用 Ink；CTA 高度 `52–56px`，低高度為 `48px`，保留 Navy、Gold 雙框語彙、左右 `12–16px` 細線、原生 button 與可見 focus ring。

- [ ] **Step 11: 執行測試與回歸**

  ```powershell
  node --test tests/homeHero.test.mjs tests/cardView.test.mjs
  npm.cmd test
  ```

  預期：Hero factory、Card factory 與既有 Task 1–7 測試全部通過。

**Tests:**

- [ ] Hero 只透過 `createCardPresentation()` 建立卡牌。
- [ ] 三張 Hero cards 都是完整 Card Object 且 `aria-hidden="true"`。
- [ ] `[data-action="start"]` 仍是原生 button，文案逐字不變。
- [ ] `src/main.js` 不 import state、session、Controller 或 repository。
- [ ] `home.css` 不再包含 Card Back texture、雙金框、角落或品牌 surface selectors。

**Browser QA:**

- [ ] `320 × 568`：主標、三行文案、`172–184px` Hero、CTA 與底部 safe area 全部可見，無水平 overflow。
- [ ] `390 × 844`：front card 寬度 `244–260px`，Card Stack 是主要視覺焦點，不出現上下巨大空白。
- [ ] `768 × 1024`：front card 寬度 `280–292px`，維持單欄中央構圖。
- [ ] `1440 × 900`：front card 寬度 `270–292px`，`.screen` 不超過 `960px`，卡片不像大型海報。
- [ ] Keyboard Tab 聚焦「開始對話」，focus 不被 overflow 或 shadow 裁切。
- [ ] Console `0 errors`、`0 warnings`；Task 8 固定文案與 heading hierarchy 保持。
- [ ] 四個 viewport 截圖存為：
  - `tests/manual/screenshots/2026-07-28-premium-home-320x568.png`
  - `tests/manual/screenshots/2026-07-28-premium-home-390x844.png`
  - `tests/manual/screenshots/2026-07-28-premium-home-768x1024.png`
  - `tests/manual/screenshots/2026-07-28-premium-home-1440x900.png`

**Acceptance Criteria:**

- [ ] Hero 是三張完整 Card Back，後兩張不是 outline 或空白 layer。
- [ ] Card Back appearance 只有 `styles/card.css` 一個來源。
- [ ] 首頁 CTA、文案、focus、safe-area 與初始首頁狀態未退化。
- [ ] `primaryCard` 有穩定 handoff marker，但本 Task 不建立首頁到牌桌動畫。
- [ ] 未建立 gameplay table、deck proxy 或 gameplay controls。

---

### Task 4: Reusable Question Face and SVG Difficulty Stars

**Files:**

- Create: `tests/manual/screenshots/2026-07-28-premium-question-face-390x844.png`
- Modify: `src/ui/cardView.js`
- Modify: `styles/card.css`
- Modify: `tests/cardView.test.mjs`
- Modify: `tests/manual/premium-card-visual-fixture.html`
- Modify: `tests/manual/premium-card-visual-fixture.mjs`
- Modify: `tests/manual/premium-tabletop-3d-card-qa.md`
- Test: `tests/cardView.test.mjs`
- Test: `tests/manual/premium-tabletop-3d-card-qa.md`

**Purpose:** 將已驗證的 `Question` 映射到可重用 Question Face，建立兩位數編號、category、問題、Level、五顆 SVG stars、固定引導與品牌符號，不複製 Question schema。

**Interfaces:**

- Consumes: `Question`、`CATEGORY_LABELS`、Task 2 `CardPresentationElements`。
- Produces:
  - `createDifficultyModel(level)`
  - `renderCard(elements, question): void`
  - 固定引導文字「慢慢說，我們在聽。」

**Steps:**

- [ ] **Step 1: 擴充 difficulty model 測試**

  Level 1–5 各測一次，斷言 `active.length === 5`、active 數等於 level、`levelText === "Level N"`、`label === "難度 N，共 5 級"`；0、6、非整數與字串拋出 `RangeError("Level must be an integer from 1 to 5.")`。

- [ ] **Step 2: 寫 Question mapping 測試**

  使用現有合法 Question，斷言 ID `7` 顯示 `07`、category 由 `CATEGORY_LABELS` 映射、question 逐字寫入、Level 與 hidden label 正確、guide 固定、五顆 SVG 的 active class 正確。

- [ ] **Step 3: 寫 presentation failure 測試**

  `question` 不是 object 時拋出 `TypeError("Question is required for card rendering.")`；缺少必要 Card element 時拋出 `TypeError("Card presentation is missing: <field>")`；未知 category 拋出 `RangeError("Unknown question category: <category>")`。UI 不重做題數、字數或 HTML schema 驗證。

- [ ] **Step 4: 執行紅燈測試**

  ```powershell
  node --test tests/cardView.test.mjs
  ```

  預期：difficulty model、Question mapping 或 star contract 尚未完成，測試失敗。

- [ ] **Step 5: 實作五顆 inline SVG stars**

  在 Card factory 建立固定五顆 `viewBox="0 0 24 24"` 原創幾何星形；全部 `aria-hidden="true"`。active 使用 Gold fill，inactive 使用 transparent fill 與 muted Navy stroke；不寫入 Unicode 星形字元。

- [ ] **Step 6: 實作 renderCard**

  依序更新 number、category、question、Level、stars、hidden label 與固定 guide。`renderCard()` 不 fetch、不 mutate Question、不修改 surface orientation、不設定 animation style。

- [ ] **Step 7: 實作 Question Face CSS**

  使用 Question Ivory、`1px` Navy Detail 外框、Ivory Edge 內邊界、左右 `12%` padding；metadata 在頂部，問題區占高度 `38–55%`，serif 問題字級最低 `18px`、行高 `1.55–1.65`，其後依序 divider、Level、stars、guide、brand mark。

- [ ] **Step 8: 擴充 fixture 題庫瀏覽**

  fixture module 只在測試頁透過現有 `loadQuestions()` 取得 repository，使用 `renderCard()` 顯示 `?question=<id>`，並提供前後題 fixture controls。正式 `cardView.js` 仍不 fetch。

- [ ] **Step 9: 執行測試與全題資料回歸**

  ```powershell
  node --test tests/cardView.test.mjs tests/questions.test.mjs
  node --check src/ui/cardView.js
  ```

  預期：五個 level、mapping、failure cases 與原題庫驗證全部通過。

**Tests:**

- [ ] Level 1–5 active stars 分別為 `1,2,3,4,5`，總數恆為 5。
- [ ] 可見 SVG 不依賴 emoji 或字型 glyph。
- [ ] ID 使用兩位數、category 使用既有 mapping、Question object 保持 immutable。
- [ ] `cardView.js` 可 import `CATEGORY_LABELS`，不可 import repository loader、state、session、Controller 或 GSAP。
- [ ] 缺少 UI refs 與非法 level 都 fail fast，錯誤訊息固定。

**Browser QA:**

- [ ] `?state=face&question=7`：Question Face 結構與順序符合新規格，問題是第一視覺焦點。
- [ ] Level 1–5 各顯示一次，五顆星的尺寸、間距、fill／outline 一致。
- [ ] 在 `320 × 568` 依序顯示 20 題，問題、Level、stars、guide 與 brand mark 不裁切、不重疊。
- [ ] Question Ivory 與 Table Light 仍由 Navy 細框、Ivory Edge 與 shadow 清楚分離。
- [ ] Accessibility tree 只提供「難度 N，共 5 級」文字，不逐顆宣告 SVG。
- [ ] 截圖存為 `tests/manual/screenshots/2026-07-28-premium-question-face-390x844.png`。

**Acceptance Criteria:**

- [ ] Question Face 使用共用 Card Object，不建立第二個 card component。
- [ ] 資訊順序為 number/category → question → divider → Level → stars → guide → brand mark。
- [ ] 20 題不改字、不修改 schema、不增加資料欄位。
- [ ] 問題文字可讀、可縮放且不烘焙於 SVG。
- [ ] 未建立 gameplay renderer、controls 或 table screen。

---

### Task 5: Standard 700ms Five-Stage 3D Flip

**Files:**

- Create: `src/animations/cardAnimations.js`
- Create: `tests/helpers/fakeGsap.mjs`
- Create: `tests/cardAnimations.test.mjs`
- Create: `tests/manual/screenshots/2026-07-28-premium-flip-back-390x844.png`
- Create: `tests/manual/screenshots/2026-07-28-premium-flip-edge-390x844.png`
- Create: `tests/manual/screenshots/2026-07-28-premium-flip-face-390x844.png`
- Modify: `styles/card.css`
- Modify: `tests/manual/premium-card-visual-fixture.html`
- Modify: `tests/manual/premium-card-visual-fixture.mjs`
- Modify: `tests/manual/premium-tabletop-3d-card-qa.md`
- Test: `tests/cardAnimations.test.mjs`
- Test: `tests/gameController.test.mjs`
- Test: `tests/manual/premium-tabletop-3d-card-qa.md`

**Purpose:** 實作標準 `700ms` 的 Lift、First Rotation、Edge Moment、Question Face、Settle，維持預渲染 surfaces、真實 Edge、動態 shadow 與 Controller 可等待的 Promise。

**Interfaces:**

- Consumes: 現有 `window.gsap` 3.12.5、`CardPresentationElements`。
- Produces:
  - `flipCard({gsap, elements}): Promise<void>`
  - `applyCardFlipEndState({gsap, elements}): void`

**Steps:**

- [ ] **Step 1: 建立 fake GSAP recorder**

  `tests/helpers/fakeGsap.mjs` 提供 timeline recorder，記錄 labels、target、position、duration、rotation、translateZ、ease、onComplete 與 onInterrupt；允許測試主動觸發 complete 或 interrupt，不嘗試渲染 CSS。

- [ ] **Step 2: 寫五階段 timing 測試**

  斷言：
  - Lift `0–0.11s`
  - First Rotation `0.11–0.30s`，到 `86deg`
  - Edge Moment `0.30–0.38s`，`86 → 94deg`
  - Question Face `0.38–0.61s`，到 `180deg`
  - Settle `0.61–0.70s`，`180 → 182.5 → 180deg`

- [ ] **Step 3: 寫 Promise 與 final-state 測試**

  timeline complete 後 Promise resolve；interrupt 時先套用 final state 再 resolve；`applyCardFlipEndState()` 將 inner 設為 `180deg`、lift 回到桌面、Contact/Floating Shadow 回到 resting、清除暫時 `will-change`。

- [ ] **Step 4: 寫 dependency boundary 測試**

  讀取 `cardAnimations.js` source，斷言不包含 repository、reducer、session、Controller、Question ID 或 state import。

- [ ] **Step 5: 執行紅燈測試**

  ```powershell
  node --test tests/cardAnimations.test.mjs
  ```

  預期：animation module 尚未存在，測試失敗。

- [ ] **Step 6: 實作 Lift 與第一段旋轉**

  `.card-lift` 於 `110ms` 內 `translateZ: 0 → 14–24px`、螢幕上移最多 `4px`、`rotateX` 最多 `-1deg`；`.card-inner` 在 `300ms` 時到 `86deg`，ease 分別使用 `power2.out` 與 `power2.in`。

- [ ] **Step 7: 實作 Edge Moment 與 Question Face**

  `300–380ms` 使用 `power1.inOut` 通過 `86 → 94deg`，保持至少 `60ms` 的 edge-dominant interval；`380–610ms` 使用 `power2.out` 到 `180deg`，不切換 question text、不重建 DOM。

- [ ] **Step 8: 實作 Settle**

  `610–700ms` 依序 `180 → 182.5 → 180deg`，lift、rotateX 與 shadows 同步回穩；不使用 elastic、高強度 back 或顯著 bounce。

- [ ] **Step 9: 同步動態 shadow**

  Lift 時 Contact Shadow 變為卡寬約 `96%`、blur `18–22px`、opacity `0.12–0.15`、Y `14–18px`；Edge Moment 使用 `scaleX 0.68–0.75` 並水平側移 `6–10px`；Settle 回到 Task 2 resting state。Floating Shadow 在 lift 使用約 `0 26px 48px`、Navy 黑 `14–17%`。

- [ ] **Step 10: 管理合成層與 final state**

  開始時只對 lift、inner、兩個 surface 與 Contact Shadow 設暫時 `will-change`；結束後清除，保留 `rotateY(180deg)` 及 resting shadows。

- [ ] **Step 11: 將 fixture 接入既有 Controller lock**

  fixture 建立 test-only `cardBack` LocalGameSession、現有 QuestionRepository 與 `createGameController()`；AnimationContext test double 的 `flipCard` 綁定本 Task raw animation，其他 methods 為 resolved Promise。fixture card click 呼叫既有 `controller.reveal()`，不另建產品 Controller。

- [ ] **Step 12: 執行測試與 Controller 回歸**

  ```powershell
  node --test tests/cardAnimations.test.mjs tests/gameController.test.mjs
  node --check src/animations/cardAnimations.js
  ```

  預期：timing、Promise、final state、dependency boundary 與既有 Controller lock 全部通過。

**Tests:**

- [ ] 五段開始時間、結束時間、角度與 easing 精確符合規格。
- [ ] Edge interval 不短於 `60ms`。
- [ ] complete 與 interrupt 都落在合法 Question Face final state。
- [ ] 問題內容在 flip 前後是同一 DOM node 與同一文字。
- [ ] 既有 Controller 在 pending flip 時忽略第二次 reveal，action lifecycle 不變。

**Browser QA:**

- [ ] `0deg` 只顯示 Card Back。
- [ ] 以 DevTools 慢速播放與 fixture edge capture 確認約 `90deg` 可見 `3–4px` Edge。
- [ ] `180deg` 只顯示 Question Face，文字無鏡像。
- [ ] 翻牌中 Card Back 與 Question Face 不穿透同時可見。
- [ ] Settle 只有 `2.5deg` 細微慣性，沒有明顯 bounce。
- [ ] 快速點擊卡牌 10 次只產生一個 Controller reveal lifecycle 與一條 flip timeline。
- [ ] 截圖／序列證據存為：
  - `tests/manual/screenshots/2026-07-28-premium-flip-back-390x844.png`
  - `tests/manual/screenshots/2026-07-28-premium-flip-edge-390x844.png`
  - `tests/manual/screenshots/2026-07-28-premium-flip-face-390x844.png`

**Acceptance Criteria:**

- [ ] 完整 flip 總長為 `700ms`。
- [ ] Edge Moment 可辨識，Card Object 不像零厚度平面。
- [ ] `flipCard()` 回傳 Promise，沒有 state、Controller 或 DOM text mutation。
- [ ] Controller public contract 與 action lifecycle 未改變。
- [ ] 未實作 enterDeck、shuffleDeck、drawCard、discardCard、gesture 或 table integration。

---

### Task 6: Contact/Floating Shadow System and Independent Tilt

**Files:**

- Create: `src/animations/cardTilt.js`
- Create: `tests/cardTilt.test.mjs`
- Modify: `src/animations/cardAnimations.js`
- Modify: `styles/card.css`
- Modify: `tests/cardAnimations.test.mjs`
- Modify: `tests/manual/premium-card-visual-fixture.mjs`
- Modify: `tests/manual/premium-tabletop-3d-card-qa.md`
- Test: `tests/cardTilt.test.mjs`
- Test: `tests/cardAnimations.test.mjs`
- Test: `tests/manual/premium-tabletop-3d-card-qa.md`

**Purpose:** 固定 resting／lift／edge／settle shadow 狀態，並建立與 flip、drag、GameState 分離的 Subtle Tilt presentation capability。

**Interfaces:**

- Consumes: Task 2 `.card-contact-shadow`、`.card-lift`、`.card-tilt` layers，Task 5 `flipCard()`。
- Produces:

```js
calculateTilt({
  clientX,
  clientY,
  rect
}): {rotateX: number, rotateY: number}

createCardTilt({
  gsap,
  element,
  tiltLayer,
  motionQuery
}): {
  setEnabled: (enabled: boolean) => void,
  reset: () => Promise<void>,
  destroy: () => void
}
```

**Steps:**

- [ ] **Step 1: 寫純 tilt mapping 測試**

  中心點回傳 `{rotateX:0, rotateY:0}`；四個角落結果 clamp 在 `rotateX ±2`、`rotateY ±3`；rect 寬或高不為正數時拋出 `RangeError("Card bounds must be positive.")`。

- [ ] **Step 2: 寫 capability lifecycle 測試**

  驗證 pointermove 只更新 tiltLayer、pointerleave 在 `220–280ms` 使用 `power2.out` 回零、`setEnabled(false)` 立即 reset 並忽略 move、destroy 移除 listeners。

- [ ] **Step 3: 寫 reduced preference 測試**

  `motionQuery.matches === true` 時不綁 pointermove、不產生 rotate、reset 保持 `0/0`。

- [ ] **Step 4: 執行紅燈測試**

  ```powershell
  node --test tests/cardTilt.test.mjs
  ```

  預期：`src/animations/cardTilt.js` 尚未存在，測試失敗。

- [ ] **Step 5: 實作 calculateTilt**

  使用 pointer 相對 rect 中心的 normalized `-1...1` 值，X 位置映射 rotateY，Y 位置反向映射 rotateX，最後 clamp 到規格上限；函式純粹且不讀 DOM。

- [ ] **Step 6: 實作 createCardTilt**

  只在 `element` 綁 pointermove／pointerleave，使用 GSAP quick setter 或單一短 tween 更新 `.card-tilt`；不修改 `.card-inner` flip angle、`.card-root` drag position 或任何 state。

- [ ] **Step 7: 建立動畫互斥控制**

  fixture 在 flip Promise 開始前呼叫 `setEnabled(false)`，完成後才 `setEnabled(true)`；這個 presentation flag 不存入 GameState。destroy 時必須清除 tween 與 listeners。

- [ ] **Step 8: 固定 shadow state table**

  在 `cardAnimations.js` 以 frozen constants 定義 Rest、Lift、Edge、Settle 的 Contact/Floating values；timeline 只在這四組有限狀態間轉換，pointer tilt 不改 shadow blur。

- [ ] **Step 9: 執行測試**

  ```powershell
  node --test tests/cardTilt.test.mjs tests/cardAnimations.test.mjs
  node --check src/animations/cardTilt.js
  ```

  預期：tilt bounds、lifecycle、reduced disable 與 flip shadow state 全部通過。

**Tests:**

- [ ] 所有 pointer 座標都無法超過 `rotateX ±2deg`、`rotateY ±3deg`。
- [ ] disable 與 destroy 後 pointer event 無副作用。
- [ ] tilt 模組不 import state、session、Controller、repository 或 cardAnimations。
- [ ] flip 只使用四組 frozen shadow values，不接受任意 runtime blur。
- [ ] `.card-inner` 與 `.card-tilt` transforms 分層，互不覆寫。

**Browser QA:**

- [ ] 桌面 pointer 移至卡片四角，傾斜幅度克制且不改 Card Back／Question Face 可見性。
- [ ] pointer 離開後 `220–280ms` 平順回正，無 oscillation。
- [ ] resting Contact Shadow 靠近卡底。
- [ ] lift 時 shadow 變大、變柔、opacity 降低且與卡體拉開。
- [ ] Edge Moment 時 shadow 水平收窄並有 `6–10px` 克制側移。
- [ ] Settle 後 Contact/Floating Shadow 同步落桌，不殘留漂浮感。
- [ ] 手機 `hover:none` 不出現自動 tilt；fixture touch scroll 不被非互動 card 阻擋。

**Acceptance Criteria:**

- [ ] Tilt 是獨立 presentation capability，不存在於 GameState 或 Controller。
- [ ] Tilt、flip、未來 drag 使用不同 transform layers。
- [ ] Shadow 有 resting、lift、edge、settle 四個可驗收狀態。
- [ ] 陰影與 grain 不使用逐幀昂貴 filter 或動畫 noise。
- [ ] 未建立 gameplay Pointer Events gesture classifier。

---

### Task 7: Reduced-Motion Flip and Animation Port Binding

**Files:**

- Create: `src/animations/reducedMotion.js`
- Create: `tests/reducedMotion.test.mjs`
- Create: `tests/manual/screenshots/2026-07-28-premium-reduced-question-face-390x844.png`
- Modify: `tests/helpers/fakeGsap.mjs`
- Modify: `tests/manual/premium-card-visual-fixture.mjs`
- Modify: `tests/manual/premium-tabletop-3d-card-qa.md`
- Test: `tests/reducedMotion.test.mjs`
- Test: `tests/gameController.test.mjs`
- Test: `tests/manual/premium-tabletop-3d-card-qa.md`

**Purpose:** 提供 `140ms` reduced-motion flip、關閉 tilt 與大型 spatial transform，並用 card-level binding 證明可直接滿足既有 `AnimationContext.flipCard()` 與 `finishImmediately("flip")`。

**Interfaces:**

- Consumes: `flipCard()`、`applyCardFlipEndState()`、`CardPresentationElements`、`MediaQueryList.matches`。
- Produces:
  - `flipCardReduced({gsap, elements}): Promise<void>`
  - `createCardFlipBinding({gsap, elements, motionQuery, fullFlip, reducedFlip})`

**Steps:**

- [ ] **Step 1: 寫 strategy selection 測試**

  `motionQuery.matches === false` 時 binding 的 no-argument `flipCard()` 呼叫 injected fullFlip；`true` 時呼叫 injected reducedFlip；每次 invocation 都在呼叫當下重新讀取 `matches`，不快取舊值。

- [ ] **Step 2: 寫 `140ms` sequence 測試**

  斷言 `0–60ms` 目前 surface opacity 降至 0、`60ms` 時套用 `180deg` final orientation、`60–140ms` Question Face opacity 回到 1；沒有超過 `2px` lift、沒有 rotate sweep 或 shadow lateral shift。

- [ ] **Step 3: 寫 binding signature 測試**

  `binding.flipCard()` 不接收 Controller 參數且回傳 Promise；`binding.finishImmediately()` 同步呼叫 `applyCardFlipEndState()`；binding object 不包含第二組 enter、shuffle、draw、discard 或 state methods。

- [ ] **Step 4: 寫 Domain equivalence 測試**

  對同一個真實 `GameController` 分別注入 full 與 reduced binding，驗證兩者 action sequence 都是 `REVEAL_STARTED → flipCard → REVEAL_COMPLETED`，最終 status 都為 `cardFront`。

- [ ] **Step 5: 執行紅燈測試**

  ```powershell
  node --test tests/reducedMotion.test.mjs
  ```

  預期：reduced module 與 binding 尚未存在，測試失敗。

- [ ] **Step 6: 實作 reduced flip**

  以 GSAP opacity transition 完成 `60ms` fade out；在完全透明時呼叫 final-state helper；再以 `80ms` fade in Question Face。Contact Shadow 保持 resting，Card lift 不超過 `2px`，不設定 rotateX 或 tilt。

- [ ] **Step 7: 實作 card-level binding**

  `createCardFlipBinding()` capture GSAP 與 Card elements，對 Controller 暴露 no-argument `flipCard()`；media query 判斷只存在 binding／animation layer，Controller 不分支。

- [ ] **Step 8: 關閉 reduced tilt**

  fixture 使用同一 `motionQuery` 建立 Card Tilt 與 Card Flip binding；reduce 成立時 tilt controller 保持 disabled，切換偏好後 reset 至 `0/0`。

- [ ] **Step 9: 執行測試與既有回歸**

  ```powershell
  node --test tests/reducedMotion.test.mjs tests/cardTilt.test.mjs tests/gameController.test.mjs
  npm.cmd test
  ```

  預期：selection、140ms timing、port signature、Domain equivalence 與既有測試全部通過。

**Tests:**

- [ ] Full 與 reduced binding 具有相同 no-argument `flipCard()` Promise contract。
- [ ] Reduced sequence 總長精確為 `140ms`。
- [ ] Reduced 不呼叫 full rotation、tilt、translateZ 或 Edge shadow movement。
- [ ] `finishImmediately()` 直接落在 Question Face `180deg` resting state。
- [ ] Controller、GameState、Question ID 與 action lifecycle 在兩種 motion mode 完全相同。

**Browser QA:**

- [ ] DevTools 模擬 `prefers-reduced-motion: reduce` 後重新載入 fixture。
- [ ] Card 沒有 hover／pointer tilt。
- [ ] 點擊 Card 不播放完整 `700ms` 3D rotation。
- [ ] 約 `140ms` 後 Question Face 正確可見、文字正向、星級正確。
- [ ] Contact Shadow 保持穩定，沒有 lift、側移或大幅 spatial movement。
- [ ] 快速點擊仍只觸發一個既有 Controller reveal lifecycle。
- [ ] 截圖存為 `tests/manual/screenshots/2026-07-28-premium-reduced-question-face-390x844.png`。

**Acceptance Criteria:**

- [ ] Reduced Motion 只改 presentation，不改 Domain flow。
- [ ] Controller 不 import、查詢或判斷 `matchMedia`。
- [ ] `createCardFlipBinding()` 可直接組入原 Locked AnimationContext，不要求 Controller 介面變更。
- [ ] Tilt 在 reduce 模式完全停用。
- [ ] 未建立其他 gameplay reduced animations 的空 stub。

---

### Task 8: Responsive, Cross-Browser, Performance, and Visual QA Gate

**Files:**

- Create: 無
- Modify: `styles/tabletop.css`
- Modify: `styles/card.css`
- Modify: `styles/home.css`
- Modify: `src/animations/cardAnimations.js`
- Modify: `src/animations/cardTilt.js`
- Modify: `src/animations/reducedMotion.js`
- Modify: `tests/tabletopStyles.test.mjs`
- Modify: `tests/cardView.test.mjs`
- Modify: `tests/cardAnimations.test.mjs`
- Modify: `tests/cardTilt.test.mjs`
- Modify: `tests/reducedMotion.test.mjs`
- Modify: `tests/manual/premium-tabletop-3d-card-qa.md`
- Test: `tests/tabletopStyles.test.mjs`
- Test: `tests/cardView.test.mjs`
- Test: `tests/homeHero.test.mjs`
- Test: `tests/cardAnimations.test.mjs`
- Test: `tests/cardTilt.test.mjs`
- Test: `tests/reducedMotion.test.mjs`
- Test: `tests/gameController.test.mjs`
- Test: `tests/manual/premium-tabletop-3d-card-qa.md`
- Test: `tests/manual/screenshots/2026-07-28-premium-tabletop-background-390x844.png`
- Test: `tests/manual/screenshots/2026-07-28-premium-card-back-390x844.png`
- Test: `tests/manual/screenshots/2026-07-28-premium-card-edge-static-390x844.png`
- Test: `tests/manual/screenshots/2026-07-28-premium-question-face-390x844.png`
- Test: `tests/manual/screenshots/2026-07-28-premium-flip-back-390x844.png`
- Test: `tests/manual/screenshots/2026-07-28-premium-flip-edge-390x844.png`
- Test: `tests/manual/screenshots/2026-07-28-premium-flip-face-390x844.png`
- Test: `tests/manual/screenshots/2026-07-28-premium-reduced-question-face-390x844.png`
- Test: `tests/manual/screenshots/2026-07-28-premium-home-320x568.png`
- Test: `tests/manual/screenshots/2026-07-28-premium-home-390x844.png`
- Test: `tests/manual/screenshots/2026-07-28-premium-home-768x1024.png`
- Test: `tests/manual/screenshots/2026-07-28-premium-home-1440x900.png`

**Purpose:** 對四個固定 viewport、桌面瀏覽器、iOS Safari、Android Chrome、reduced-motion、合成層與完整視覺方向進行最終 gate；只修正 presentation CSS／animation 細節，建立回到原 Implementation Plan 的明確交接證據。

**Interfaces:**

- Consumes: Tasks 1–7 完成的 tabletop、Card Object、Hero、Question Face、flip、shadow、tilt、reduced binding 與 fixture。
- Produces: 完整 QA 紀錄、固定命名截圖、瀏覽器／裝置版本、已驗證與裝置未驗證項目、原 Plan handoff 狀態。

**Steps:**

- [ ] **Step 1: 執行完整自動測試**

  ```powershell
  npm.cmd test
  ```

  預期：Task 1–7 既有測試與本計畫新增測試全部 `0 failure`。

- [ ] **Step 2: 執行 syntax 與 dependency boundary checks**

  ```powershell
  node --check src/ui/cardView.js
  node --check src/ui/homeHero.js
  node --check src/animations/cardAnimations.js
  node --check src/animations/cardTilt.js
  node --check src/animations/reducedMotion.js
  rg -n 'document|window|gsap|perspective|rotateY|translateZ' src/state
  rg -n 'gameReducer|localGameSession|questionRepository|GameController' src/animations
  ```

  前五個命令必須 exit `0`；後兩個 boundary scans 必須沒有不合規 import 或 presentation value。

- [ ] **Step 3: 啟動 preview 並驗證資源**

  ```powershell
  npm.cmd run serve
  ```

  開啟首頁與 fixture；確認 HTML、CSS、JS、JSON、SVG、GSAP 全部 `200`，首頁與 fixture Console 都是 `0 errors`、`0 warnings`。

- [ ] **Step 4: 執行首頁四 viewport matrix**

  在 `320 × 568`、`390 × 844`、`768 × 1024`、`1440 × 900` 記錄 Hero 實際寬度、overflow、safe-area、CTA 可見性、文字重疊與 `.screen` 寬度，產出本 Task 列出的四張首頁截圖。

- [ ] **Step 5: 執行 Card visual checkpoints**

  在 `390 × 844` fixture 依序 capture Card Back、Question Face、Edge Moment 與 Reduced Question Face；每張截圖都記錄 URL query、motion preference、瀏覽器版本與 viewport。

- [ ] **Step 6: 驗證 20 題 Question Face**

  在 `320 × 568` 逐題檢查 repository 的 20 題；QA 表記錄每個 ID 的 question、Level、stars、guide、brand mark 是否裁切。任何題目失敗時只調整 Question Face typography／spacing，不改題目文字或 schema。

- [ ] **Step 7: 執行完整與 reduced motion QA**

  Full：確認 `0deg` Card Back、約 `90deg` Edge、`180deg` Question Face、無鏡像、無穿透、Settle 克制、rapid click lock。Reduce：確認無 tilt、無完整 rotation、`140ms` transition、Question Face 正確、Domain lifecycle 相同。

- [ ] **Step 8: 執行桌面瀏覽器矩陣**

  Chrome、Edge、Firefox、Safari 最近兩個主要版本逐一檢查首頁、Card Back、Question Face、Edge、flip、shadow、focus 與 reduced-motion；記錄實際版本與結果。

- [ ] **Step 9: 執行真機 gate**

  iOS Safari 最近兩個主要版本至少一台真機檢查 backface 閃面、Edge 消失、鏡像文字、黑色合成層與 shadow clipping；Android Chrome 最近兩個主要版本至少一台真機檢查 touch、shadow 與流暢度。未取得對應裝置時，該裝置列標記「裝置未驗證」，本 Task 不標記完整通過。

- [ ] **Step 10: 執行效能與 layer gate**

  在 DevTools Layers／Performance 記錄 flip 與 tilt；同時合成圖層不超過 `12`，目標 `60fps`，單幀超過 `50ms` 的比例不高於採樣幀數 `1%`。若超標，依序減少 shadow layers、grain layers、temporary will-change，再完整重測。

- [ ] **Step 11: 驗證 texture 與 asset budget**

  確認沒有新增照片、影片、外部字型、外部 animation library 或大型 raster texture；Table grain 與 Card grain 都是靜態，沒有可辨識 repeating pattern。

- [ ] **Step 12: 完成 handoff 紀錄**

  在 QA 文件記錄本計畫 8 個 Task 狀態、測試數、截圖、瀏覽器、裝置、效能與缺口；明確標示原 Implementation Plan 可從原 Task 9 恢復，並使用下方 Handoff Matrix。

**Tests:**

- [ ] `npm.cmd test` 全部 `0 failure`。
- [ ] 所有新增 ES modules `node --check` 通過。
- [ ] Domain forbidden files hash 與本計畫開始前一致。
- [ ] Card factory、Hero factory、Question mapping、flip timing、tilt bounds、reduced selection 與 Controller lock 都有自動測試。
- [ ] 自動測試不宣稱能驗證材質高級感、Edge 可見性、鏡像、shadow 手感或版面焦點。

**Browser QA:**

- [ ] Background：Card Back 不融入桌面；Question Face 不像桌面上的白色 `div`。
- [ ] Card Back：雙框、四角、品牌、texture、edge 與 shadow 清楚。
- [ ] Question Face：問題是主角，20 題完整，星級跨平台一致。
- [ ] Flip：五階段可辨識，Edge Moment 存在，無鏡像／穿透，Settle 不誇張。
- [ ] Shadow：rest、lift、edge、settle 空間差異可信。
- [ ] Tilt：最大 `±2/±3deg`，停止後回正，不與 flip 衝突。
- [ ] Reduced：無 tilt、無完整 3D、`140ms`、功能與 state lifecycle 相同。
- [ ] `390 × 844`：Card Stack 是首頁主視覺。
- [ ] `320 × 568`：無 overflow，CTA 與 safe-area 完整。
- [ ] `1440 × 900`：Card 不成為巨型海報，內容寬度不超過 `960px`。

**Acceptance Criteria:**

- [ ] 新 Premium Tabletop 3D Card Spec 第 5–25、27 節都有測試或 QA 證據。
- [ ] 首頁與 future gameplay 共用 `createCardPresentation()`、`styles/card.css`、Card Back geometry、texture、border 與 shadow。
- [ ] 所有 Domain files、Question schema、題庫、shuffle、State、Reducer、Store、Session、Controller public contract 未改。
- [ ] Animation Port 可用 `createCardFlipBinding()` 組成，不存在第二個 Controller-facing port。
- [ ] 所有必需截圖已建立並記錄 viewport。
- [ ] iOS 與 Android 真機 gate 有實際證據；缺任一必要裝置時，本 Task 狀態為 BLOCKED。
- [ ] 未建立原 Task 9 的 table screen、deck proxy、gameplay controls 或 DOM lookup。

---

## Original Implementation Plan Handoff Matrix

本視覺子計畫插入原 Task 8 與原 Task 9 之間。完成本計畫後，原 Plan 依下列方式繼續：

| 原 Plan 工作 | 本計畫完成後的處理 |
|---|---|
| Task 8 | 功能、文案、heading、CTA 與 accessibility 結果保留；舊背景與 Hero Visual QA 由本計畫 Tasks 1、3、8 取代 |
| Task 9 | 第一個恢復的 gameplay Task；table screen 使用 `.tabletop-surface`，proxy cards 使用共用 Card Back／geometry classes，不在 `table.css` 重畫 surface |
| Task 10 | Card DOM、Card Back、Question Face、SVG stars 已由本計畫 Tasks 2、4 產出；原工作改為把 `createCardPresentation()` 接入 active-card slot 與 renderer，不建立第二個 `cardView.js` |
| Task 11–12 | 在原 table DOM 存在後繼續；renderer 呼叫本計畫 `renderCard()`，controls 不直接改 presentation transforms |
| Task 13–15 | deck proxy、enter、shuffle、draw、replacement、reset 都使用共用 Card Back geometry；動畫作用在 `.card-root`／`.card-lift`，不覆寫 `.card-inner` flip |
| Task 16 | `flipCard()` 的 700ms 實作由本計畫 Task 5 提供；原工作只做 gameplay AnimationContext integration、iOS gate 與完整流程驗收，不建立第二個 flip timeline |
| Task 17 | discard、springBack、drag 作用在 `.card-root`；不得覆寫 `.card-tilt` 或 `.card-inner` |
| Task 18 | 完整 `createAnimationContext()` 組裝本計畫 `createCardFlipBinding()`；card flip reduced behavior 使用 `140ms`，其他 deck/draw/discard reduced behavior 依原產品規格完成 |
| Task 19–21 | 依原產品流程繼續；gesture、bootstrap、complete/error 不修改 Card presentation contract |
| Task 22 | Table／controls 的 responsive hardening 繼續；首頁與 Card Object 的 breakpoint 以本計畫 Task 8 證據為基準，不建立衝突規則 |
| Task 23 | 鍵盤、focus 與 ARIA 繼續；Question Face stars hidden label 使用本計畫固定文案 |
| Task 24 | 最終全流程 QA 必須同時引用兩份 design specs 與本計畫截圖／真機結果 |

因原 Plan 是依序執行，原 Task 9–24 全部等待本計畫完成；恢復點固定為原 Task 9。

## Requirement Coverage Matrix

| Premium 3D Spec 要求 | 對應 Task |
|---|---|
| Table palette、中央柔光、暗角、≤2% texture、safe-area | 1、8 |
| Card 3:4 geometry、18/16px radius、fluid size | 2、3、8 |
| Card Back 材質、雙金框、四角、品牌、edge、shadow | 2、8 |
| 唯一可重用 Card presentation | 2–4、8 |
| Homepage 3-card Hero、244–260px、垂直節奏、CTA | 3、8 |
| Question Face 固定資訊順序與 20 題 mapping | 4、8 |
| CSS／SVG stars 與無障礙 label | 4、8 |
| Perspective、preserve-3d、translateZ、backface、Edge | 2、5、8 |
| 700ms 五階段 flip 與 182.5deg settle | 5、8 |
| Contact/Floating Shadow 與 Tilt bounds | 5–6、8 |
| 140ms Reduced Motion、無 tilt、Domain flow 相同 | 7、8 |
| Homepage-to-table continuity intent | 3 的 handoff marker、Handoff Matrix |
| 四 viewport、跨瀏覽器、真機、效能、screenshots | 8 |
| Domain architecture 與 Animation Port 不變 | 全部 Tasks、Handoff Matrix |

## Plan Self-Review Result

- Premium Tabletop Background、Card Back、Question Face、3D Object、Flip、Shadow、Tilt、Reduced Motion、Responsive 與 Visual QA 全部有對應 Task。
- 8 個 Task 依「背景 → Card 基礎 → 首頁 → Question → Flip → Shadow/Tilt → Reduced → QA」排序，沒有循環依賴。
- `createCardPresentation`、`CardPresentationElements`、`renderCard`、`flipCard`、`applyCardFlipEndState`、`createCardTilt`、`flipCardReduced`、`createCardFlipBinding` 的名稱與參數在所有 Tasks 一致。
- Homepage 與 gameplay 的 shared boundary 是 `createCardPresentation()` 加 `styles/card.css`；`home.css` 只管理 stack layout。
- Flip 明確包含 `300–380ms`、`86–94deg` 的 Edge Moment。
- Reduced Motion 有自動 selection、`140ms` timing、Domain equivalence 與獨立 Browser QA。
- Background 同時驗證 Card Back 與 Question Face separation。
- 截圖 checkpoints 有固定 viewport、檔名與對應視覺狀態。
- 每個 Task 都有 Files、Purpose、Interfaces、Steps、Tests、Browser QA 與 Acceptance Criteria。
- 未完成佔位標記掃描預期為 0；所有步驟都有實際檔案、函式、數值、命令與結果。
- 本計畫不建立原 Task 9 gameplay DOM，不提前實作 deck、controls、shuffle、draw、discard 或 gesture。
- 本計畫不包含任何版本控制操作。
