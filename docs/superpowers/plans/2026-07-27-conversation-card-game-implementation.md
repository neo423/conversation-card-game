# Conversation Card Game v1 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use `superpowers:subagent-driven-development` or `superpowers:executing-plans` to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 建立手機優先的單機對話卡牌 Web 遊戲，完成首頁、牌桌、洗牌、抽卡、3D 翻牌、問題顯示、Gesture-first 離場與補位、secondary menu 重新洗牌、牌堆耗盡與錯誤復原。

**Architecture:** 題庫由 repository 載入並驗證；純 reducer/store 與 `LocalGameSession` 管理領域狀態；`GameController` 協調 action 與 Promise 動畫；UI 只渲染 snapshot、綁定 intent；動畫模組只操作 DOM transform/opacity。未來遠端 session 可實作相同 `GameSession` 介面，Controller、卡牌 UI 與動畫不需要重寫。

**Tech Stack:** HTML5、CSS、Vanilla JavaScript ES modules、GSAP 3.12.5、本地 JSON、Node 20+ 內建 `node:test`（僅開發與測試）。

**產品需求唯一來源：** `docs/superpowers/specs/2026-07-27-conversation-card-game-design.md`

**2026-07-29 Gameplay UX 修訂：** Task 9–24 以 Gesture-first + Keyboard-accessible 契約為準；production gameplay 不建立可見 `nextButton`、`reshuffleButton`、Previous／「上一題」或 Flip controls。已完成的 Premium Card、Editorial Tabletop、Gyro Float 與 Reduced Motion presentation contract 不得重寫；Task 9 起直接整合其 shared interfaces。

## Global Constraints

- Runtime 不使用 React、其他 UI framework、其他動畫 framework、後端、登入或資料庫。
- GSAP 固定為 `3.12.5`，從官方 npm package 取得並存放於 `assets/vendor/gsap/gsap.min.js`。
- GSAP 授權文字保存在 `assets/vendor/gsap/LICENSE.txt`，版本、官方來源 URL 與 npm integrity 保存在 `assets/vendor/gsap/SOURCE.txt`。
- `index.html` 先載入本地 `gsap.min.js`，再載入 `src/main.js` ES module；正式執行不依賴 CDN。
- 題庫固定為 `data/questions.json` 的 20 題原創繁體中文內容，Level 1–5 各 4 題。
- 卡牌比例固定為 `aspect-ratio: 3 / 4`。
- 星級以 inline SVG 元件呈現，不使用文字圖示或平台字型符號作為可見星形。
- state 不 import DOM 或 GSAP；animations 不 import 題庫、reducer 或 session；UI 不直接修改 state。
- 同一時間只允許一個主要轉場；動畫期間由 status selector 與 Controller 雙重阻擋衝突 intent。
- 第一版不保存進度；重新整理回到首頁。
- 多人功能僅保留 `GameSession` 介面，不建立房間、網路事件、QR Code 或假後端。
- 不執行版本控制初始化、提交、推送、分支或設定變更。
- 每個 Task 完成後只執行該 Task 所列測試與驗收，再進入下一個 Task。

---

## Planned File Structure

```text
conversation-card-game/
├─ index.html
├─ package.json
├─ assets/
│  ├─ icons/
│  │  └─ conversation-mark.svg
│  └─ vendor/
│     └─ gsap/
│        ├─ gsap.min.js
│        ├─ LICENSE.txt
│        └─ SOURCE.txt
├─ data/
│  └─ questions.json
├─ src/
│  ├─ main.js
│  ├─ data/
│  │  ├─ questionRepository.js
│  │  └─ questionSchema.js
│  ├─ state/
│  │  ├─ shuffle.js
│  │  ├─ gameState.js
│  │  ├─ gameReducer.js
│  │  ├─ gameStore.js
│  │  ├─ localGameSession.js
│  │  └─ selectors.js
│  ├─ controllers/
│  │  └─ gameController.js
│  ├─ animations/
│  │  ├─ animationContext.js
│  │  ├─ deckAnimations.js
│  │  ├─ cardAnimations.js
│  │  ├─ gameplayCardAnimations.js
│  │  └─ reducedMotion.js
│  └─ ui/
│     ├─ dom.js
│     ├─ cardView.js
│     ├─ gameplayCard.js
│     ├─ render.js
│     ├─ controls.js
│     ├─ gestures.js
│     ├─ keyboard.js
│     ├─ secondaryMenu.js
│     └─ announcements.js
├─ styles/
│  ├─ tokens.css
│  ├─ base.css
│  ├─ home.css
│  ├─ table.css
│  ├─ card.css
│  ├─ controls.css
│  ├─ motion.css
│  └─ responsive.css
├─ tests/
│  ├─ helpers/
│  │  ├─ deferred.mjs
│  │  └─ fakeAnimations.mjs
│  ├─ manual/
│  │  └─ v1-browser-qa.md
│  ├─ vendor.test.mjs
│  ├─ questions.test.mjs
│  ├─ shuffle.test.mjs
│  ├─ gameReducer.test.mjs
│  ├─ localGameSession.test.mjs
│  ├─ gameController.test.mjs
│  ├─ cardView.test.mjs
│  ├─ dom.test.mjs
│  ├─ gameplayCard.test.mjs
│  ├─ gameplayCardAnimations.test.mjs
│  ├─ render.test.mjs
│  ├─ controls.test.mjs
│  ├─ keyboard.test.mjs
│  ├─ secondaryMenu.test.mjs
│  ├─ animationContext.test.mjs
│  └─ gestures.test.mjs
├─ tools/
│  └─ dev-server.mjs
└─ docs/
   └─ superpowers/
      ├─ specs/
      │  └─ 2026-07-27-conversation-card-game-design.md
      └─ plans/
         └─ 2026-07-27-conversation-card-game-implementation.md
```

`tools/dev-server.mjs` 只在本機提供靜態檔案，讓 ES modules 與 `fetch("./data/questions.json")` 可接受瀏覽器驗收；它不是產品後端，也不儲存任何資料。

## Locked Cross-Task Contracts

### Domain types

```js
/**
 * @typedef {'memory'|'everyday'|'relationship'|'identity'|'values'|'future'} Category
 * @typedef {{id:number, category:Category, level:1|2|3|4|5, question:string}} Question
 * @typedef {'home'|'deckEntering'|'deckReady'|'shuffling'|'readyToDraw'|
 *   'drawing'|'cardBack'|'flipping'|'cardFront'|'discarding'|'complete'|'error'} GameStatus
 * @typedef {{
 *   status:GameStatus,
 *   remainingIds:number[],
 *   drawnIds:number[],
 *   currentCardId:number|null,
 *   cycle:number,
 *   errorMessage:string|null
 * }} GameState
 */
```

### Action names and payloads

```text
ENTER_TABLE_STARTED
ENTER_TABLE_COMPLETED
SHUFFLE_STARTED
SHUFFLE_COMPLETED { order:number[] }
DRAW_STARTED
DRAW_COMPLETED { cardId:number }
REVEAL_STARTED
REVEAL_COMPLETED
DISCARD_STARTED { direction:'left'|'right', source:'gesture'|'button' }
DISCARD_COMPLETED
RESTART_STARTED
RESTART_COMPLETED { order:number[] }
SESSION_FAILED { message:string }
```

`source:'button'` 是已完成 Domain/Controller 的相容 token；在 Task 9–24 只供鍵盤 Left/Right 這類非 pointer gesture intent 使用，不代表可見 production button。不得因 token 名稱新增 `nextButton`。

### Repository and session interfaces

```js
/**
 * @typedef {{
 *   questions:readonly Question[],
 *   byId:ReadonlyMap<number, Question>,
 *   getById:(id:number)=>Question
 * }} QuestionRepository
 *
 * @typedef {{
 *   getState:()=>Readonly<GameState>,
 *   subscribe:(listener:(state:Readonly<GameState>)=>void)=>()=>void,
 *   dispatch:(action:GameAction)=>Promise<Readonly<GameState>>
 * }} GameSession
 */
```

### Controller interface

```js
/**
 * @typedef {{
 *   enterTable:()=>Promise<void>,
 *   shuffle:()=>Promise<void>,
 *   draw:()=>Promise<void>,
 *   reveal:()=>Promise<void>,
 *   discard:(direction:'left'|'right', source:'gesture'|'button')=>Promise<void>,
 *   restart:()=>Promise<void>
 * }} GameController
 */
```

### Bound animation interface

```js
/**
 * @typedef {{
 *   enterDeck:()=>Promise<void>,
 *   shuffleDeck:()=>Promise<void>,
 *   drawCard:(options?:{replacement?:boolean})=>Promise<void>,
 *   flipCard:()=>Promise<void>,
 *   discardCard:(direction:'left'|'right')=>Promise<void>,
 *   resetDeck:()=>Promise<void>,
 *   springBack:()=>Promise<void>,
 *   setDragTransform:(position:{x:number, rotation:number})=>void,
 *   finishImmediately:(stage:'enter'|'shuffle'|'draw'|'flip'|'discard'|'reset')=>void
 * }} AnimationContext
 */
```

### Gesture result

```js
/**
 * @typedef {'tap'|'left'|'right'|'springBack'|'ignore'} GestureResult
 */
```

All later tasks must use these exact names. A contract change requires updating this section, the producing Task, every consuming Task, and the relevant tests in the same change.

---

### Task 1: Project Shell, Local Preview, and Pinned GSAP

**Files:**

- Create: `index.html`
- Create: `package.json`
- Create: `src/main.js`
- Create: `tools/dev-server.mjs`
- Create: `assets/icons/conversation-mark.svg`
- Create: `assets/vendor/gsap/gsap.min.js`
- Create: `assets/vendor/gsap/LICENSE.txt`
- Create: `assets/vendor/gsap/SOURCE.txt`
- Create: `tests/vendor.test.mjs`
- Create: `tests/manual/v1-browser-qa.md`
- Modify: 無
- Test: `tests/vendor.test.mjs`
- Test: `tests/manual/v1-browser-qa.md`

**Purpose:** 建立無 framework 的靜態入口、可重複的本機預覽方式、原創品牌 SVG，以及固定版本且可追溯的 GSAP runtime。

**Interfaces:**

- Consumes: Node 20+；官方 npm package `gsap@3.12.5`。
- Produces: `window.gsap` 版本 `3.12.5`；`main()` ES module 入口；`node tools/dev-server.mjs --port 4173` 靜態預覽命令。

**Steps:**

- [ ] **Step 1: 建立 package 與 HTML shell**

  建立 `package.json`，設定 `"private": true`、`"type": "module"`、`"test": "node --test"`、`"serve": "node tools/dev-server.mjs --port 4173"`。`index.html` 只放 viewport meta、`#app` loading shell、本地 GSAP classic script 與 `src/main.js` module script。

- [ ] **Step 2: 建立無依賴靜態 server**

  在 `tools/dev-server.mjs` 使用 `node:http`、`node:fs/promises`、`node:path`；只允許解析後仍位於 `process.cwd()` 下的 GET/HEAD 路徑，為 HTML/CSS/JS/JSON/SVG 設定正確 MIME，未知檔案回 404，路徑越界回 403。

- [ ] **Step 3: 從官方 package 取得 GSAP 3.12.5**

  執行：

  ```powershell
  New-Item -ItemType Directory -Force -Path '.tmp\gsap'
  npm pack gsap@3.12.5 --pack-destination '.tmp\gsap'
  tar -xf '.tmp\gsap\gsap-3.12.5.tgz' -C '.tmp\gsap'
  Copy-Item -LiteralPath '.tmp\gsap\package\dist\gsap.min.js' -Destination 'assets\vendor\gsap\gsap.min.js'
  Copy-Item -LiteralPath '.tmp\gsap\package\LICENSE.md' -Destination 'assets\vendor\gsap\LICENSE.txt'
  npm view gsap@3.12.5 dist.integrity
  ```

  將 package 名稱、版本、`https://www.npmjs.com/package/gsap/v/3.12.5`、取得日期與輸出的 integrity 寫入 `SOURCE.txt`。確認 `.tmp\gsap` 的解析路徑位於專案根目錄後，移除該暫存目錄。

- [ ] **Step 4: 建立原創品牌 SVG**

  `conversation-mark.svg` 使用兩條相對對話弧線與中央連結線，固定 `viewBox="0 0 64 64"`、`fill="none"`、`stroke="currentColor"`；不得使用第三方 icon path。

- [ ] **Step 5: 寫入 vendor 自動測試**

  `vendor.test.mjs` 讀取三個 vendor 檔，斷言 GSAP 檔包含 `3.12.5`、license 非空、SOURCE 包含 package URL 與 integrity。先在檔案不存在時執行測試確認失敗，再加入檔案後重跑：

  ```powershell
  node --test tests/vendor.test.mjs
  ```

  預期：所有 vendor assertions 通過。

- [ ] **Step 6: 建立 QA 紀錄模板並驗收 shell**

  `v1-browser-qa.md` 建立裝置、viewport、瀏覽器、日期、結果、證據欄位。執行 `npm run serve`，開啟 `http://localhost:4173`，確認沒有 404、console error，且 `window.gsap.version === "3.12.5"`。

---

### Task 2: CSS Design Tokens and Global Layout Foundation

**Files:**

- Create: `styles/tokens.css`
- Create: `styles/base.css`
- Modify: `index.html`
- Test: `tests/manual/v1-browser-qa.md`

**Purpose:** 鎖定色彩、字體、尺寸、安全區、reset 與全頁基礎版型，讓後續畫面只引用 token。

**Interfaces:**

- Consumes: `index.html` shell；規格第 6 節 token。
- Produces: `--color-navy-950` 至 `--color-muted`、字體與 spacing token；`.app-shell`、`.screen`、`.visually-hidden` 共用 class。

**Steps:**

- [ ] **Step 1: 寫入精確 tokens**

  在 `tokens.css` 定義規格的 9 個色彩 token、serif/sans 字族、`--card-width: min(76vw, 330px)`、`--card-radius: 18px`、`--touch-target: 44px`、陰影與 focus ring token。

- [ ] **Step 2: 建立 reset 與全域規則**

  `base.css` 設定 `box-sizing: border-box`、body margin 0、深藍背景、暖白文字、`min-height: 100dvh`、button 繼承字型；`.visually-hidden` 必須保留可讀性而不占視覺版面。

- [ ] **Step 3: 建立安全區與 screen 容器**

  `.app-shell` 使用 `min-height: 100dvh`；`.screen` 使用左右 `max(20px, env(safe-area-inset-left/right))` 與底部 `max(24px, env(safe-area-inset-bottom))`，隱藏 screen 使用 `[hidden] { display:none !important; }`。

- [ ] **Step 4: 連結 CSS**

  在 `index.html` 依序載入 `tokens.css`、`base.css`，避免後續檔案先於 token。

- [ ] **Step 5: 瀏覽器驗收**

  在 `320 × 568` 與 `1440 × 900` 檢查 body 無非預期水平捲動、背景為 `#061522`、focus ring 對比清楚；將結果寫入 QA 文件。

---

### Task 3: Question Data, Schema Validation, and Repository

**Files:**

- Create: `data/questions.json`
- Create: `src/data/questionSchema.js`
- Create: `src/data/questionRepository.js`
- Create: `tests/questions.test.mjs`
- Modify: 無
- Test: `tests/questions.test.mjs`

**Purpose:** 建立 20 題唯一資料來源、嚴格 schema 驗證與 UI/state 都不直接 fetch 的唯讀 repository。

**Interfaces:**

- Consumes: 規格第 10.3 節 20 題內容；`fetchImpl(url)`。
- Produces: `validateQuestions(input): readonly Question[]`；`loadQuestions(url, fetchImpl): Promise<QuestionRepository>`；`repository.getById(id): Question`。

**Steps:**

- [ ] **Step 1: 先寫 schema 失敗測試**

  測試非陣列、不是 20 筆、重複/非正整數 ID、非法 category、Level 超界、各 Level 非 4 題、空字串、12 字以下、60 字以上與 HTML 字串；預期 `validateQuestions` 拋出含欄位名稱的 `TypeError`。

- [ ] **Step 2: 寫 repository 行為測試**

  以 fake fetch 測試 HTTP 非成功狀態、無效 JSON、成功 lookup、未知 ID。未知 ID 固定拋出 `RangeError("Unknown question id: <id>")`。

- [ ] **Step 3: 執行紅燈測試**

  ```powershell
  node --test tests/questions.test.mjs
  ```

  預期：module 尚未建立而失敗。

- [ ] **Step 4: 實作 schema**

  匯出 `CATEGORIES`、`CATEGORY_LABELS`、`validateQuestions`。文字長度使用 `Array.from(question.trim()).length`；HTML 檢查拒絕 `<` 或 `>`；回傳 frozen question objects 與 frozen array。

- [ ] **Step 5: 實作 repository**

  `loadQuestions("./data/questions.json", fetchImpl = fetch)` 檢查 `response.ok`、解析 JSON、呼叫 schema、建立 `Map`，回傳 frozen repository object；`getById` 不回傳 `undefined`。

- [ ] **Step 6: 寫入核准的 20 題並驗證**

  將規格第 10.3 節逐字轉成 JSON，不改寫題目。執行：

  ```powershell
  node --test tests/questions.test.mjs
  ```

  預期：20 題、唯一 ID、六種 category、Level 分布 `4,4,4,4,4` 全部通過。

---

### Task 4: Deterministic Fisher–Yates Shuffle

**Files:**

- Create: `src/state/shuffle.js`
- Create: `tests/shuffle.test.mjs`
- Modify: 無
- Test: `tests/shuffle.test.mjs`

**Purpose:** 提供不修改輸入、可注入 RNG、可重現且與動畫完全獨立的洗牌函式。

**Interfaces:**

- Consumes: `ids: readonly number[]`；`rng: () => number`，值域 `[0, 1)`。
- Produces: `shuffleIds(ids, rng = Math.random): number[]`。

**Steps:**

- [ ] **Step 1: 寫 shuffle 測試**

  覆蓋空陣列、單一 ID、輸入不被修改、輸出元素完全相同、固定 RNG 產生固定順序、`rng()` 回傳負值或 1 時拋出 `RangeError`。

- [ ] **Step 2: 執行紅燈測試**

  ```powershell
  node --test tests/shuffle.test.mjs
  ```

  預期：找不到 `shuffleIds`。

- [ ] **Step 3: 實作 Fisher–Yates**

  複製輸入後由尾端向前交換，index 計算固定為 `Math.floor(rngValue * (i + 1))`；函式不得 import DOM、GSAP 或題庫。

- [ ] **Step 4: 驗證可重現性**

  使用序列 `[0, 0.5, 0.25, 0.75]` 的 fake RNG 驗證兩次執行結果相同，且原陣列保持原順序。

- [ ] **Step 5: 執行綠燈測試**

  ```powershell
  node --test tests/shuffle.test.mjs
  ```

  預期：全部通過。

---

### Task 5: Game State, Reducer, Invariants, and Selectors

**Files:**

- Create: `src/state/gameState.js`
- Create: `src/state/gameReducer.js`
- Create: `src/state/selectors.js`
- Create: `tests/gameReducer.test.mjs`
- Modify: 無
- Test: `tests/gameReducer.test.mjs`

**Purpose:** 建立唯一領域狀態、固定 action 名稱、純狀態轉移、不變條件與操作權限 selectors。

**Interfaces:**

- Consumes: Locked Cross-Task Contracts 中的 `GameState` 與 `GameAction`。
- Produces: `createInitialState(): GameState`；`gameReducer(state, action): GameState`；`assertGameState(state): void`；`canEnterTable`、`canShuffle`、`canDraw`、`canReveal`、`canDiscard`、`canRestart`、`isInteractionLocked`、`getRemainingCount`。

**Steps:**

- [ ] **Step 1: 寫每個合法轉移的測試**

  覆蓋 `home → deckEntering → deckReady → shuffling → readyToDraw → drawing → cardBack → flipping → cardFront → discarding → cardBack/complete`，並驗證 restart 清除 current/drawn、建立新 remaining、`cycle + 1`。

- [ ] **Step 2: 寫資料不變條件測試**

  斷言 current/remaining/drawn 互斥、ID 不重複、`cardBack`/`cardFront` 必須有 current、`complete` 必須 remaining 空且 current null、非法 `DRAW_COMPLETED.cardId` 不接受。

- [ ] **Step 3: 寫 selectors 測試**

  對 12 種 status 建立表格測試；只有規格允許的 command 回傳 true，五個暫態全部 `isInteractionLocked === true`。

- [ ] **Step 4: 執行紅燈測試**

  ```powershell
  node --test tests/gameReducer.test.mjs
  ```

  預期：state modules 尚未存在而失敗。

- [ ] **Step 5: 實作 state 與 reducer**

  `createInitialState` 回傳 `home`、三個空 ID 欄位、`cycle:0`、`errorMessage:null`。Reducer 對非法狀態/action 回傳原 object；每個合法轉移建立新陣列，不修改輸入。

- [ ] **Step 6: 實作 discard 與 complete**

  `DISCARD_COMPLETED` 先把 current 放入 `drawnIds`；remaining 有值時 pop 下一個成為 current 並進入 `cardBack`，否則 current 設 null 並進入 `complete`。

- [ ] **Step 7: 執行綠燈測試**

  ```powershell
  node --test tests/gameReducer.test.mjs
  ```

  預期：所有轉移、selector 與 invariant 測試通過。

---

### Task 6: Store and LocalGameSession

**Files:**

- Create: `src/state/gameStore.js`
- Create: `src/state/localGameSession.js`
- Create: `tests/localGameSession.test.mjs`
- Modify: 無
- Test: `tests/localGameSession.test.mjs`

**Purpose:** 將純 reducer 包裝成可訂閱 store 與符合未來遠端替換邊界的 Promise-based session。

**Interfaces:**

- Consumes: `gameReducer`、`createInitialState`、`assertGameState`。
- Produces: `createGameStore(reducer, initialState)`；`createLocalGameSession(initialState): GameSession`。

**Steps:**

- [ ] **Step 1: 寫 store 測試**

  驗證 `getState`、dispatch 後通知一次、原 state 未變時不通知、兩個 listener 按註冊順序收到 snapshot、unsubscribe 後不再通知。

- [ ] **Step 2: 寫 session 測試**

  驗證 `dispatch(action)` 回傳 Promise、resolve 值與 `getState()` 相同、未知 action 不通知、listener 無法透過回傳 snapshot 改寫內部陣列。

- [ ] **Step 3: 執行紅燈測試**

  ```powershell
  node --test tests/localGameSession.test.mjs
  ```

  預期：store/session exports 尚未存在。

- [ ] **Step 4: 實作 store**

  Store 在初始與每次 reducer 產生新 state 後執行 `assertGameState`，再 freeze state object 與三個 ID arrays、更新 snapshot、通知 listener；dispatch 本身同步回傳同一個 frozen snapshot。

- [ ] **Step 5: 實作 LocalGameSession**

  Session 將 store dispatch 包成 `Promise.resolve(store.dispatch(action))`，公開方法只包含 `getState`、`subscribe`、`dispatch`，不加入 DOM、animation 或 Local Storage。

- [ ] **Step 6: 執行綠燈測試**

  ```powershell
  node --test tests/localGameSession.test.mjs
  ```

  預期：全部通過。

---

### Task 7: GameController Orchestration and Animation Lock

**Files:**

- Create: `src/controllers/gameController.js`
- Create: `tests/helpers/deferred.mjs`
- Create: `tests/helpers/fakeAnimations.mjs`
- Create: `tests/gameController.test.mjs`
- Modify: 無
- Test: `tests/gameController.test.mjs`

**Purpose:** 以可注入 fake animations 的 Controller 實作完整流程、動畫鎖、重新洗牌與動畫失敗復原，不碰 DOM。

**Interfaces:**

- Consumes: `GameSession`、`QuestionRepository`、`AnimationContext`、`shuffleIds(ids, rng)`、selectors。
- Produces: `createGameController({session, repository, animations, rng}): GameController`。

**Steps:**

- [ ] **Step 1: 建立 deferred 與 fake animations**

  `createDeferred()` 回傳 `{promise, resolve, reject}`。`createFakeAnimations()` 記錄每個方法的呼叫順序，允許指定某一步 pending 或 reject，並提供 `finishImmediately` 呼叫紀錄。

- [ ] **Step 2: 寫完整 controller happy-path 測試**

  驗證 action/animation 次序：

  ```text
  ENTER_TABLE_STARTED → enterDeck → ENTER_TABLE_COMPLETED
  SHUFFLE_STARTED → shuffleDeck → SHUFFLE_COMPLETED
  DRAW_STARTED → drawCard → DRAW_COMPLETED
  REVEAL_STARTED → flipCard → REVEAL_COMPLETED
  DISCARD_STARTED → discardCard → drawCard({replacement:true}) → DISCARD_COMPLETED
  ```

- [ ] **Step 3: 寫鎖與非法 intent 測試**

  讓 `shuffleDeck` Promise pending，在尚未 resolve 時再次呼叫 `shuffle()`、`draw()`、`restart()`；斷言不增加 action 或 animation 呼叫。卡背呼叫 discard、卡面呼叫 reveal 也必須無副作用。

- [ ] **Step 4: 寫 restart、complete 與失敗復原測試**

  有 current 時順序為 `RESTART_STARTED → resetDeck → shuffleDeck → RESTART_COMPLETED`；無 current 時略過 reset。動畫 reject 時呼叫 `finishImmediately(stage)` 後仍 dispatch completion action。不可復原的 session 錯誤 dispatch `SESSION_FAILED`。

- [ ] **Step 5: 執行紅燈測試**

  ```powershell
  node --test tests/gameController.test.mjs
  ```

  預期：Controller 尚未存在。

- [ ] **Step 6: 實作 Controller**

  每個公開 method 先讀 snapshot 與 selector。Shuffle/restart 使用 `repository.questions.map(q => q.id)` 和 injected RNG。Draw 取 `remainingIds.at(-1)`；discard 尚有剩餘牌時先完成離場與補位動畫，再 dispatch `DISCARD_COMPLETED`。

- [ ] **Step 7: 執行綠燈測試**

  ```powershell
  node --test tests/gameController.test.mjs
  ```

  預期：次序、鎖、complete、restart 與 recovery 全部通過。

---

### Task 8: Branded Home Screen

**Files:**

- Create: `styles/home.css`
- Modify: `index.html`
- Modify: `styles/base.css`
- Test: `tests/manual/v1-browser-qa.md`

**Purpose:** 完成指定品牌文案、安靜高級的首頁層級、靜態疊牌視覺與安全區 CTA，不顯示牌桌操作。

**Interfaces:**

- Consumes: design tokens；`assets/icons/conversation-mark.svg`。
- Produces: `[data-screen="home"]`、`[data-action="start"]`；首頁固定文案與裝飾節點。

**Steps:**

- [ ] **Step 1: 寫入語意 HTML**

  首頁依序放英文副標、`h1` 中文名稱、三行主文案、`aria-hidden="true"` 靜態疊牌、`button` CTA。文案逐字使用規格第 5.1 節。

- [ ] **Step 2: 實作首頁排版**

  在 `index.html` 的 `base.css` 後載入 `home.css`。使用單欄 grid，CTA 位於安全區上方；中文標題用 serif、CTA 用 sans；桌面內容寬度不超過 `960px`。

- [ ] **Step 3: 實作靜態疊牌**

  使用 3 個 3:4 CSS card layers，角度固定 `-5deg/2deg/7deg`，深海軍藍、1px 金線、中央顯示原創 conversation mark；不加入照片、閃粉或發光金邊。

- [ ] **Step 4: 驗收首頁**

  在 `320 × 568`、`390 × 844`、`1440 × 900` 確認 CTA 不被安全區裁切、沒有次要導覽、牌桌 hidden、指定文案沒有換字；記錄 viewport 截圖與結果。

---

### Task 9: Production Gameplay Table Shell and Interaction Mounts

**Files:**

- Create: `src/ui/dom.js`
- Create: `styles/table.css`
- Create: `styles/controls.css`
- Create: `tests/dom.test.mjs`
- Modify: `index.html`
- Test: `tests/dom.test.mjs`
- Test: `tests/manual/v1-browser-qa.md`

**Purpose:** 建立 Gesture-first production 牌桌 shell、共享卡牌的掛載點、最多 8 張無題目 ID 的牌堆代理、discard/future secondary-action hooks、低干擾進度與穩定 DOM references；本 Task 不建立可見 navigation controls，也不綁定互動。

**Interfaces:**

- Consumes: `index.html` home screen、既有 `styles/tabletop.css` 與 shared Card Back class contract。
- Produces: `getDom(documentRef = document): DomElements`；`DomElements` 固定含 `homeScreen`、`tableScreen`、`startButton`、`deckButton`、`deckMount`、`stackCards[8]`、`activeCardMount`、`discardRegion`、`progressText`、`statusText`、`interactionHint`、`interactionDescription`、`secondaryMenuMount`、`liveRegion`、`completePanel`、`errorPanel`。

**Steps:**

- [ ] **Step 1: 先寫 DOM contract 測試**

  驗證上述 `DomElements` 全部存在、`stackCards` 正好 8 張且皆 `aria-hidden="true"`、`interactionDescription` 可被 active card 引用、production DOM 不含 `[data-action="next"]`、`[data-action="reshuffle"]`、previous、flip、gyro 或 reduced-motion controls；缺少 selector 時 `getDom` 拋出精確錯誤。

- [ ] **Step 2: 執行紅燈測試**

  ```powershell
  node --test tests/dom.test.mjs
  ```

  預期：新的 table DOM contract 尚未建立，至少一項結構斷言失敗。

- [ ] **Step 3: 建立牌桌語意結構**

  `index.html` 新增 hidden table screen：header 內含品牌、`progressText`、`statusText` 與 future `secondaryMenuMount`；中央 stage 內含可聚焦 deck button、8 張 `aria-hidden` proxy cards、`activeCardMount`、`discardRegion`、complete/error panels；stage 後提供 visual `interactionHint`、screen-reader `interactionDescription` 與 polite live region。Secondary menu mount 在本 Task 是空容器，不建立 menu item。

- [ ] **Step 4: 建立 DOM lookup**

  `getDom` 逐一查找必要 selector；缺少任何節點時拋出 `Error("Missing required element: <selector>")`，不得在其他模組重複 querySelector。

- [ ] **Step 5: 實作 table layout**

  在 `index.html` 依序載入 `table.css`、`controls.css`。`table.css` 使用 `100dvh` grid；中央 stage 設 `overflow: visible` 但 screen 阻止頁面捲動；8 張 proxy 只控制 stack positioning，最終位置分布在 `x:-4...4px`、`y:0...10px`、rotation `-2...2deg`。卡紙、金框、texture 與 3:4 geometry 必須引用 shared Card presentation，不得在 `table.css` 或 `controls.css` 重畫。

- [ ] **Step 6: 實作提示與 future hooks 樣式**

  `controls.css` 只處理 interaction hint、focus-visible 共用規則與 `secondaryMenuMount` 的佈局預留；不得建立 toolbar、button row 或可見「下一題／重新洗牌」樣式。Future `•••` trigger 的 44px target 與 menu styling 留給 Task 21。

- [ ] **Step 7: 執行測試與瀏覽器驗收**

  執行 `node --test tests/dom.test.mjs`；再以 development-only query/fixture 顯示 table shell，確認代理卡正好 8 張且不含 question ID、stage 不產生水平捲動、進度與提示不形成 toolbar、production 只有 deck 是此 Task 新增的可聚焦 gameplay control。驗收後恢復首頁為初始 screen。

---

### Task 10: Gameplay Active Card Mount Using Shared Premium Presentation

**Files:**

- Create: `src/ui/gameplayCard.js`
- Create: `tests/gameplayCard.test.mjs`
- Modify: `src/ui/dom.js`
- Test: `tests/gameplayCard.test.mjs`
- Test: `tests/manual/v1-browser-qa.md`

**Purpose:** 將 Premium Task 2/4 已完成的 `createCardPresentation()` 與 `renderCard()` 掛載為唯一 production active card；沿用 shared 3:4、Card Back、Question Face、Edge、Shadow 與 SVG stars，不建立第二套 gameplay card。

**Interfaces:**

- Consumes: `activeCardMount`、`createCardPresentation({documentRef, ariaHidden:false})`、`renderCard(cardElements, question)`。
- Produces: `mountGameplayCard({container, documentRef = document, createCard = createCardPresentation}): Readonly<CardPresentationElements>`；回傳既有 shared elements（`root`、`contactShadow`、`liftLayer`、`floatLayer`、`tiltLayer`、`inner`、`back`、`questionFace`、`edges` 與 Question Face content refs）。

**Steps:**

- [ ] **Step 1: 先寫 shared mount contract 測試**

  驗證 `activeCardMount` 內正好一個 `.card-root`，完整 hierarchy 為 `.card-lift > .card-float > .card-tilt > .card-inner`，Card Back／Question Face／edges 共用同一 root；重複 mount 不得 duplicate active card；production active card 不使用 `aria-hidden`。

- [ ] **Step 2: 執行紅燈測試**

  ```powershell
  node --test tests/gameplayCard.test.mjs
  ```

  預期：`gameplayCard.js` 尚未存在。

- [ ] **Step 3: 實作最小 mount adapter**

  Adapter 只建立一次 shared Card presentation 並 append 到 `activeCardMount`；不複製 `cardView.js` 的 SVG、Card Back、Question Face 或 style；不加 listener、question cache、動畫或 Controller dependency。

- [ ] **Step 4: 驗證 Question mapping reuse**

  使用現有 `renderCard(elements, question)` 更新短題、長題與 Level 1/3/5；驗證 ID formatting、category、safe `textContent`、SVG active/inactive count 與 difficulty accessible label 均沿用 Premium tests，不在 adapter 另建 mapping。

- [ ] **Step 5: 驗證靜態 orientation 與 presentation 邊界**

  Card Back 初始可見、Question Face 不穿透；fixture 可用既有靜態 orientation 顯示 Question Face。不得修改 `styles/card.css`、啟動 Flip/Gyro/Idle Float 或新增 CSS transform owner。

- [ ] **Step 6: 執行測試與 production regression**

  ```powershell
  node --test tests/gameplayCard.test.mjs tests/cardView.test.mjs
  ```

  再用 20 題逐一呼叫 `renderCard`，在 `320 × 568` 確認無問題文字溢出；首頁仍使用三張 decorative shared Card Back 且無 gameplay focus/runtime。

---

### Task 11: State-to-UI Renderer and Live Announcements

**Files:**

- Create: `src/ui/render.js`
- Create: `src/ui/announcements.js`
- Create: `tests/render.test.mjs`
- Modify: `src/main.js`
- Test: `tests/render.test.mjs`

**Purpose:** 把 snapshot 轉為可測試 view model，再由單一 renderer 更新文字、hidden、interactive-surface ARIA 與 shared card content，不設定動畫 transform或建立 visible navigation controls。

**Interfaces:**

- Consumes: `GameState`、`QuestionRepository`、`DomElements`、`CardPresentationElements`、`renderCard`、selectors。
- Produces: `deriveViewModel(state, repository): ViewModel`；`createRenderer({elements, cardElements, repository, renderCard, announcer}): {render(state):void}`；`createAnnouncer(liveRegion): {announce(state, previousState):void}`。

**Steps:**

- [ ] **Step 1: 寫 view model 表格測試**

  對每個 status 斷言 screen、提示文案、`progressText`（格式 `已完成數 / 20`）、deck/active-card `aria-disabled`、active card label/description、secondary menu availability、complete/error visibility。測試明確斷言 ViewModel 不含 `nextButton` 或 `reshuffleButton` state；`deckReady` 提示「點一下洗牌」，`readyToDraw` 提示「再點一下，抽一張」。

- [ ] **Step 2: 寫公告測試**

  穩定狀態只公告四句規格文案；重複 render 同一 status 不再公告；`cardFront` 依 current question level 產生「問題已顯示，難度 N，共 5 級。」

- [ ] **Step 3: 執行紅燈測試**

  ```powershell
  node --test tests/render.test.mjs
  ```

  預期：renderer exports 尚未存在。

- [ ] **Step 4: 實作 pure view model**

  `deriveViewModel` 不讀 DOM；`drawing` 以 `remainingIds.at(-1)` 預先取得即將抽出的題目，`cardBack`/`cardFront` 使用 `currentCardId`。未知題目 ID 轉成 error view model。Card Back 暴露 Reveal instruction；Question Face 暴露 Swipe/Drag 與 Left/Right instruction；secondary menu 只在非動畫中的牌桌穩定狀態可用。

- [ ] **Step 5: 實作 renderer 與 announcer**

  Renderer 只改 textContent、hidden、disabled、aria-disabled、aria-label、aria-describedby、data-status 與必要 card content；不得寫 `style.transform`、不得建立 GSAP timeline，也不得產生 button row。

- [ ] **Step 6: 連接暫時的 render bootstrap 並測試**

  `main.js` 在 DOMContentLoaded 後取得 DOM；目前只渲染 initial home state。執行：

  ```powershell
  node --test tests/render.test.mjs
  ```

  預期：全部通過，首頁仍是唯一可見 screen。

---

### Task 12: Entry and Deck Intent Binding

**Files:**

- Create: `src/ui/controls.js`
- Create: `tests/controls.test.mjs`
- Modify: 無
- Test: `tests/controls.test.mjs`

**Purpose:** 只把首頁 CTA 與牌堆的 click intent 單向送入 Controller；Reveal、Swipe/Drag、keyboard discard 與 secondary menu 分別由 Tasks 19、23、21 擁有，避免所有 interaction 塞進本 Task。

**Interfaces:**

- Consumes: `startButton`、`deckButton`、`GameController`、`GameSession`。
- Produces: `bindEntryAndDeckControls({elements, controller, session}): () => void`。

**Steps:**

- [ ] **Step 1: 建立 fake element 測試**

  使用 Node `EventTarget` fake elements，驗證 start 只呼叫 `enterTable()`、deck 依狀態呼叫 `shuffle()` 或 `draw()`；active card、discard 與 restart 不在本 binding；cleanup 後 click 不再呼叫。

- [ ] **Step 2: 驗證牌堆狀態路由**

  `deckReady` click 呼叫 `shuffle()`；`readyToDraw` click 呼叫 `draw()`；其他 status 不呼叫。Handler 不呼叫 session.dispatch，也不查找或建立 `nextButton`／`reshuffleButton`。

- [ ] **Step 3: 驗證責任邊界**

  測試 start/deck 以外的 controller methods 呼叫數維持 0；production source 不含 `[data-action="next"]`、`[data-action="reshuffle"]` 或隱藏 QA fallback button。

- [ ] **Step 4: 執行紅燈測試**

  ```powershell
  node --test tests/controls.test.mjs
  ```

  預期：controls module 尚未存在。

- [ ] **Step 5: 實作與重跑**

  對 async controller call 使用 `void method()` 並讓 Controller 統一處理錯誤。執行測試，預期全部通過。

---

### Task 13: GSAP Deck Entrance Animation

**Files:**

- Create: `src/animations/deckAnimations.js`
- Create: `styles/motion.css`
- Modify: `index.html`
- Modify: `tests/manual/v1-browser-qa.md`
- Test: `tests/manual/v1-browser-qa.md`

**Purpose:** 以獨立 Promise function 實作 8 張代理卡的 0.9 秒進場與穩定落桌位置。

**Interfaces:**

- Consumes: `{gsap, stackCards}`。
- Produces: `enterDeck({gsap, stackCards}): Promise<void>`。

**Steps:**

- [ ] **Step 1: 建立 Promise wrapper**

  在 `index.html` 的 `controls.css` 後載入 `motion.css`。Timeline `onComplete` resolve、`onInterrupt` resolve 到最終狀態；輸入不是 8 張時拋出 `RangeError("enterDeck requires 8 stack cards")`。

- [ ] **Step 2: 實作精確進場**

  起點 `y:48`、opacity 0；stagger `0.045s`；總長 `0.9s`；最終 x/y/rotation 使用固定陣列；主要 ease `power3.out`，頂卡 `back.out(1.15)`。

- [ ] **Step 3: 管理合成層**

  開始前設 `will-change: transform, opacity`；完成後清除 will-change 與暫時 opacity，保留穩定 stack transform。

- [ ] **Step 4: 瀏覽器驗收**

  在 QA 文件記錄：8 張依序從下方進場、沒有瞬移、結束後形成疊牌、動畫中點擊不會重播、完成後 proxy 數仍為 8。

---

### Task 14: Physical Two-Pass Shuffle Animation

**Files:**

- Create: 無
- Modify: `src/animations/deckAnimations.js`
- Modify: `tests/manual/v1-browser-qa.md`
- Test: `tests/manual/v1-browser-qa.md`

**Purpose:** 實作可辨識的展開、左右分組、第一次交錯、回收、第二次交錯與疊回中央，不使用 random shake。

**Interfaces:**

- Consumes: `{gsap, stackCards}`。
- Produces: `shuffleDeck({gsap, stackCards}): Promise<void>`。

**Steps:**

- [ ] **Step 1: 定義固定 shuffle offsets**

  奇偶 index 分左右組；第一次目標 x `-52/52px`、rotation `-4/4deg`；第二次交換方向並使用 x `44/-44px`；交錯順序固定 `[0,1,2,3,4,5,6,7]`。

- [ ] **Step 2: 建立 3.2 秒 timeline**

  段落時間固定為 `0.35 + 0.4 + 0.65 + 0.3 + 1.1 + 0.4` 秒；交錯 stagger `0.055s`；每次交錯更新 z-index，回收保留 `0...8px` 垂直錯位。

- [ ] **Step 3: 實作結束清理**

  最後一段將 proxy 回到 Task 9 穩定位置，頂卡產生 `2px` 回彈；清除暫時 xPercent、opacity、will-change 與臨時 z-index。

- [ ] **Step 4: 人工檢查階段**

  以 0.5 倍 DevTools playback 檢查六階段順序，逐項勾選 QA；任何階段不可由單純抖動代替。

- [ ] **Step 5: 檢查操作鎖**

  洗牌進行中連點牌堆 10 次，確認只有一條 timeline、沒有額外抽卡；完成後重新形成中央牌堆並進入可抽卡狀態。

---

### Task 15: Draw, Replacement, and Reset-to-Deck Animations

**Files:**

- Create: 無
- Modify: `src/animations/deckAnimations.js`
- Modify: `tests/manual/v1-browser-qa.md`
- Test: `tests/manual/v1-browser-qa.md`

**Purpose:** 完成首張抽卡、成功 discard 後的補位，以及 secondary menu 觸發重新洗牌前將目前卡牌縮回牌堆的獨立動畫。

**Interfaces:**

- Consumes: `{gsap, stackCards, activeCardRoot, replacement?:boolean}`，其中 `activeCardRoot === CardPresentationElements.root`。
- Produces: `drawCard({gsap, stackCards, activeCardRoot, replacement=false}): Promise<void>`；`resetDeck({gsap, stackCards, activeCardRoot}): Promise<void>`。

**Steps:**

- [ ] **Step 1: 實作首張抽卡**

  active card 先以卡背存在；`0.16s` 上浮 `12px`，再往舞台中央偏下 `26px` 並放大至閱讀尺寸；總長 `0.75s`、ease `power3.out`。

- [ ] **Step 2: 實作牌堆後退**

  抽卡同時讓 stack group 後退 `10px`、scale `0.96`；不得變更 remainingIds 或 currentCardId。

- [ ] **Step 3: 實作 replacement**

  `replacement:true` 使用相同路徑、總長 `0.62s`。補位開始時 active card 已恢復卡背角度 0，結束後才允許點擊翻面。

- [ ] **Step 4: 實作 reset**

  目前卡牌存在時以 `0.3s` 縮回牌堆中央、opacity 0；完成後清除 active card transforms，讓後續 shuffle 從穩定 deck 起點開始。

- [ ] **Step 5: 人工驗收**

  檢查首抽先上浮再移動、問題沒有提前顯示、剩餘牌堆後退；有效 Swipe／Pointer Drag／Left/Right Arrow 一定先離場再補位；secondary menu 重新洗牌不會留下畫面外 active card。

---

### Task 16: Premium 3D Flip Integration and Regression

**Files:**

- Create: `src/animations/gameplayCardAnimations.js`
- Create: `tests/gameplayCardAnimations.test.mjs`
- Modify: `tests/manual/v1-browser-qa.md`
- Test: `tests/gameplayCardAnimations.test.mjs`
- Test: `tests/cardAnimations.test.mjs`
- Test: `tests/manual/v1-browser-qa.md`

**Purpose:** 為已 PASS 的 Premium 700ms five-stage `flipCard()` 建立可供後續 `AnimationContext` 消費的 gameplay adapter，驗證 shared card hierarchy、單一執行與最終 orientation；不得重寫 Card Back、Question Face、Flip timeline、Gyro Float 或 Reduced Motion。

**Interfaces:**

- Consumes: 既有 `flipCard({gsap, elements}): Promise<void>`、`applyCardFlipEndState({gsap,elements})`、`CardPresentationElements`。
- Produces: `bindGameplayCardFlip({gsap, elements, flip = flipCard, applyEndState = applyCardFlipEndState}): {flipCard():Promise<void>, finishImmediately():void}`。

**Steps:**

- [ ] **Step 1: 先寫 integration contract 測試**

  驗證 adapter 傳入同一組 shared elements、進行中重複呼叫只共用單一 in-flight Promise、完成後可再次執行、`finishImmediately()` 落在 Premium end state、`.card-inner` 為 `180deg`；production 不新增 Flip button。

- [ ] **Step 2: 執行 focused 紅燈／回歸測試**

  ```powershell
  node --test tests/gameplayCardAnimations.test.mjs tests/cardAnimations.test.mjs
  ```

  預期：`gameplayCardAnimations.js` 尚未存在；既有 Premium raw animation tests 仍通過。

- [ ] **Step 3: 實作最小 binding**

  Adapter capture `gsap` 與 `CardPresentationElements`，`flipCard()` 直接委派既有 Premium function；`finishImmediately()` 使用既有 end-state helper。不得修改 `.card-root > .card-lift > .card-float > .card-tilt > .card-inner` transform ownership。Task 18 再把此 adapter 放入完整 `AnimationContext`。

- [ ] **Step 4: 瀏覽器驗收**

  Chrome/Firefox/Safari 檢查既有 five-stage Lift → First Rotation → Edge Moment → Reveal → Settle、正反面不會同時可見、無鏡像文字、翻牌中連點 10 次只執行一次、完成後問題仍是抽卡前預先渲染內容。

- [ ] **Step 5: iOS 真機 gate**

  在 iOS Safari 最近兩個主要版本至少一台真機檢查閃面、鏡像、黑色合成層與 transform 殘留；未完成真機檢查時 QA 必須標記為「裝置待驗證」，不得標記通過。

---

### Task 17: Directional Discard and Spring-Back Animations

**Files:**

- Create: 無
- Modify: `src/animations/cardAnimations.js`
- Modify: `tests/manual/v1-browser-qa.md`
- Test: `tests/manual/v1-browser-qa.md`

**Purpose:** 實作 Gesture/Keyboard 共用的左右離場，以及 Pointer Drag 未達門檻的彈性回正；不存在可見「下一題」按鈕專用分支。

**Interfaces:**

- Consumes: `{gsap, activeCardRoot, stackRoot, direction}`，其中 `activeCardRoot === CardPresentationElements.root`。
- Produces: `discardCard({gsap, activeCardRoot, stackRoot, direction}): Promise<void>`；`springBack({gsap, activeCardRoot}): Promise<void>`；`setDragTransform({gsap, activeCardRoot, x, rotation}): void`。

**Steps:**

- [ ] **Step 1: 實作拖曳 transform setter**

  使用 `gsap.quickSetter` 或 requestAnimationFrame 合併更新 x 與 rotation；拖曳過程不得讀 layout、改陰影或改 state。

- [ ] **Step 2: 實作 discard**

  目標 x 為 `window.innerWidth * 1.2` 乘方向正負，rotation 為右 `10deg`、左 `-10deg`，總長 `0.45s`、ease `power2.in`；同時讓牌堆 scale 從 `0.96` 回到 1。

- [ ] **Step 3: 實作 spring back**

  以 `back.out(1.4)` 在 `0.32s` 回到 x 0、rotation 0；完成後清除 inline drag transform。

- [ ] **Step 4: 驗收離場順序**

  左右方向各執行 10 次，確認 Gesture 與 Arrow key 傳入相同 direction 時使用相同動畫、卡牌完全離開 viewport、旋轉方向一致；下一張不會在上一張離場前出現。

- [ ] **Step 5: 驗收回彈**

  卡背拖曳後必定回正；卡面未達 threshold 回正；回彈後再次點擊仍能正確執行。

---

### Task 18: Reduced-Motion Adapter and Bound Animation Context

**Files:**

- Create: `src/animations/animationContext.js`
- Create: `tests/animationContext.test.mjs`
- Modify: `styles/motion.css`
- Modify: `src/animations/reducedMotion.js`
- Test: `tests/animationContext.test.mjs`
- Test: `tests/manual/v1-browser-qa.md`

**Purpose:** 將 deck/discard 完整與簡化動畫，連同已 PASS 的 Premium standard/reduced Card Flip，包成相同 `AnimationContext`，讓 Controller 不分支判斷媒體查詢；不得重寫 Premium 140ms reduced flip 或 Gyro suspension contract。

**Interfaces:**

- Consumes: `window.gsap`、`DomElements`、`CardPresentationElements`、`MediaQueryList`、Tasks 13–17 raw animation functions、Task 16 `bindGameplayCardFlip`、既有 `flipCardReduced` 與 `createCardFlipBinding`。
- Produces: `createAnimationContext({gsap, elements, motionQuery}): AnimationContext`；`createReducedMotionAnimations({gsap, elements}): AnimationContext`。

**Steps:**

- [ ] **Step 1: 寫 adapter 選擇測試**

  fake `motionQuery.matches` 為 false 時 methods 呼叫 full functions；true 時呼叫 reduced functions；兩者公開方法名稱必須與 Locked Contract 完全相同。

- [ ] **Step 2: 寫 finishImmediately 測試**

  每個 stage 都設定唯一最終 transform，斷言 enter/shuffle 回穩定 stack、draw 回閱讀位置、flip 到 180deg、discard 隱藏 active card、reset 回 deck。

- [ ] **Step 3: 實作 reduced animations**

  enter 為 `120ms` 淡入；shuffle 為兩組各 `8px` 水平位移與 `150ms` 淡入淡出，總長 ≤ `450ms`；draw/discard/reset 使用 ≤`150ms` 淡入淡出。Card flip 必須委派既有 Premium `flipCardReduced` 的 140ms fade/switch/fade path，不新增第二套 reduced flip。

- [ ] **Step 4: 實作 bound context**

  Context 在建立時 capture elements 與 GSAP，method 只接 Controller 需要的 options；`setDragTransform` 在 reduced mode 仍允許小幅跟手，但最大視覺位移限制為 `24px`。

- [ ] **Step 5: 執行自動測試**

  ```powershell
  node --test tests/animationContext.test.mjs
  ```

  預期：adapter、公開 methods、最終 transform 全部通過。

- [ ] **Step 6: 瀏覽器 reduced-motion 驗收**

  DevTools 模擬 reduce：完整流程 status 次序不變、沒有大幅 3D/離場、洗牌 ≤ 450ms、操作鎖仍有效；記錄影片或連續截圖證據。

---

### Task 19: Card Pointer Reveal and Gesture System

**Files:**

- Create: `src/ui/gestures.js`
- Create: `tests/gestures.test.mjs`
- Modify: `styles/card.css`
- Test: `tests/gestures.test.mjs`
- Test: `tests/manual/v1-browser-qa.md`

**Purpose:** 以 Pointer Events 實作正式 Card interaction surface：Card Back 的 Tap/Click Reveal、Question Face 的 Touch Swipe／desktop Pointer Drag discard、未達門檻 spring back 與衝突 intent ignore。

**Interfaces:**

- Consumes: `GameSession`、`GameController`、`AnimationContext`、`CardPresentationElements.root`，以及同一張 production active Card 使用、公開 `suspend(reason)`／`resume(reason)` 的既有 `CardMotionRuntime`。
- Produces: `classifyGesture(input): GestureResult`；`bindCardGestures({element, session, controller, animations, motion}): () => void`；不建立 visible controls。`motion` 必須是合法 object，且 `motion.suspend`、`motion.resume` 必須是 function；不得以 DOM element 或 boolean 代替 runtime。

**Steps:**

- [ ] **Step 1: 寫 pure classifier 測試**

  覆蓋移動 `<10px` 為 tap；`abs(dx) > 1.2 * abs(dy)` 才是水平意圖；位移 `>= cardWidth*0.25` 或速度 `>=0.5px/ms` 才左右 discard；Card Back tap 為 reveal，Card Back 即使達門檻仍 springBack；Question Face tap 不 discard；垂直意圖為 ignore。

- [ ] **Step 2: 寫 bind 行為測試**

  pointerdown 記錄座標/時間並 setPointerCapture；Card Back 只追蹤 tap tolerance，Question Face 合法 Drag session 只呼叫一次 `motion.suspend("drag")`，pointermove 不重複 suspend 且只呼叫 `setDragTransform`；pointerup 依狀態與分類呼叫 `reveal()`、`discard(direction,"gesture")` 或 `springBack()`；pointercancel 固定 springBack。覆蓋 motion dependency validation、pending discard 不提前 resume、rejection/cancel/lost capture/unbind 的 finally cleanup、resume idempotency、第二 pointer、late event 與 nested suspension reason safety。

- [ ] **Step 3: 執行紅燈測試**

  ```powershell
  node --test tests/gestures.test.mjs
  ```

  預期：gestures module 尚未存在。

- [ ] **Step 4: 實作 classifier 與 binding**

  Rotation 計算限制在 `-8...8deg`；只有 `cardFront` 寫入 drag transform，`cardBack` 不啟動 discard；cleanup 移除全部 pointer listeners。Question Face 合法 Drag 開始時對注入的既有 runtime 呼叫 `motion.suspend("drag")`，每個 gesture session 最多一次；未達門檻時等待 `animations.springBack()` 完成或失敗，達門檻時等待 `controller.discard(direction,"gesture")` 完成或失敗，兩者都在可靠的 finally cleanup 中最多一次呼叫 `motion.resume("drag")`。cancel、lost capture、unbind、element 失效、pointer capture／drag transform／spring-back／discard 失敗都必須清理 active pointer、temporary class 與 Drag presentation，保留原始 Error 語意且允許下一次 gesture。不呼叫 `suspend("flip")`，不清除 `"flip"` 或其他 reason，不改 GameState。

- [ ] **Step 5: 設定觸控 CSS**

  active card 使用 `touch-action:none`、`user-select:none`、`cursor:grab/grabbing`；只阻止 active card 的預設手勢，不改首頁。

- [ ] **Step 6: 執行測試與實機驗收**

  自動測試全通過後，在觸控與滑鼠各驗證左右 discard、threshold 回彈、快速 flick、Card Back 禁止略過、Tap/Click Reveal；確認 production 畫面沒有 Next、Previous、Flip、Gyro 或 Reduced controls。

**Acceptance Criteria:**

- [ ] `bindCardGestures({element, session, controller, animations, motion})` 驗證五個 dependency contract，回傳可重複呼叫且 idempotent 的 unbind function。
- [ ] Card Back Tap 只發出一次 Reveal intent，不呼叫 `motion.suspend("drag")` 或手動擁有 `"flip"` reason；Question Face Drag 每個 session 只 suspend 一次。
- [ ] 未達門檻時 spring-back settle 後才 resume；達門檻時 Controller discard Promise settle 後才 resume，pending 期間保持 suspended。
- [ ] discard、spring-back、setDragTransform、pointer capture 或 motion failure，以及 cancel、lost capture、unbind，都不殘留 active gesture 或 `"drag"` reason；repeated cleanup 不重複 resume。
- [ ] Task 19 只移除自己的 `"drag"` reason，不建立 runtime、suspension Set、scheduler、sensor、visibility/orientation listener 或 motionQuery owner。
- [ ] Pointer move 只經由 `AnimationContext.setDragTransform()` 寫 active Card Root；Standard／Reduced presentation 都由既有 AnimationContext 與 Card Motion runtime 決定。
- [ ] Production 仍只有一張 active shared Card、八張 deck proxies，且無 visible gameplay navigation／debug controls。

---

### Task 20: Application Bootstrap and Pointer Interaction Integration

**Files:**

- Create: 無
- Modify: `src/main.js`
- Modify: `src/ui/controls.js`
- Modify: `src/ui/render.js`
- Modify: `index.html`
- Modify: `tests/gameController.test.mjs`
- Test: `tests/gameController.test.mjs`
- Test: `tests/manual/v1-browser-qa.md`

**Purpose:** 組裝 repository、session、renderer、animations、Controller、entry/deck binding 與 card gestures，完成不重新載入的首頁到 Gesture-first 牌局流程。

**Interfaces:**

- Consumes: Tasks 3–19 所有公開 factories；同一張 production active Card 的唯一 `CardMotionRuntime` instance 必須同時提供給 `createAnimationContext()` 的 motion integration 與 `bindCardGestures({motion})`。
- Produces: `main({documentRef = document, fetchImpl = fetch, gsap = window.gsap} = {}): Promise<() => void>`；cleanup function 解除 listener 與 media query。

**Steps:**

- [ ] **Step 1: 建立 bootstrap 順序**

  先 `getDom`、`mountGameplayCard`、`createLocalGameSession(createInitialState())`、載入 questions、建立 renderer/announcer；再為唯一 active Card 建立一次 Card Motion runtime，將同一 instance 注入 `createAnimationContext()` 與 `bindCardGestures({motion})`，接著建立 Controller、entry/deck binding，最後 subscribe renderer 並 render initial snapshot。不得為 Gestures 建立第二個 runtime、sensor source、scheduler 或 visibility listener。

- [ ] **Step 2: 整合首頁進場**

  Start click 呼叫 `controller.enterTable()`；`ENTER_TABLE_STARTED` 隱藏首頁、顯示牌桌並鎖操作；`enterDeck` 完成後 `deckReady` 聚焦牌堆。

- [ ] **Step 3: 整合牌堆與卡牌**

  牌堆依 status 路由 shuffle/draw；抽卡前 renderer 以 top ID 預先填入 shared Card Back/Question Face，動畫完成後 state 成為 cardBack；active card 的 Tap/Click 或 Swipe/Drag 只呼叫 Controller，不直接 dispatch。

- [ ] **Step 4: 整合 discard 與 replacement**

  Question Face 左右 Swipe／Pointer Drag 先執行離場；有 remaining 時執行 replacement draw，最後 dispatch completion 並聚焦新卡；無 remaining 時顯示 complete。Keyboard Left/Right 的 binding 留給 Task 23，但使用相同 Controller/animation flow。

- [ ] **Step 5: 整合 restart**

  穩定牌桌狀態可 restart；有 current 先 reset，完整 shuffle 後回 `readyToDraw`，cycle 增加且 20 題重新入牌堆。

- [ ] **Step 6: 加入 bootstrap failure path**

  GSAP 不是 3.12.5、題庫載入失敗或 schema 失敗時 dispatch `SESSION_FAILED`，renderer 顯示固定錯誤文案；不得只寫 console error。

- [ ] **Step 7: 執行測試與流程 smoke test**

  ```powershell
  npm test
  npm run serve
  ```

  瀏覽器依序完成首頁 → 洗牌 → 抽卡 → Tap/Click Flip → Swipe/Drag → 新卡。Restart 的 production 入口留給 Task 21 secondary menu；本 Task 只以 Controller integration test 驗證 restart flow。Console 無未捕捉錯誤，production DOM 無 visible navigation button row。

**Acceptance Criteria:**

- [ ] production composition 只建立一個 active Card Motion runtime，AnimationContext 與 Card Gesture binding 收到同一個 instance。
- [ ] sensor source、scheduler 與 visibility lifecycle owner 各只有一份；Home decorative Cards 不取得 motion runtime。
- [ ] main cleanup 解除 gesture／controls／subscription 並只 destroy 同一 motion runtime 一次，late events 不再寫 presentation。

---

### Task 21: Exhausted Deck, Secondary Menu, and Recoverable Error UI

**Files:**

- Create: `src/ui/secondaryMenu.js`
- Create: `tests/secondaryMenu.test.mjs`
- Modify: `index.html`
- Modify: `src/ui/dom.js`
- Modify: `src/ui/render.js`
- Modify: `src/main.js`
- Modify: `styles/table.css`
- Modify: `styles/controls.css`
- Modify: `tests/render.test.mjs`
- Modify: `tests/manual/v1-browser-qa.md`
- Test: `tests/secondaryMenu.test.mjs`
- Test: `tests/render.test.mjs`
- Test: `tests/manual/v1-browser-qa.md`

**Purpose:** 完成第 20 張離場後的結束畫面、低干擾 `•••` secondary menu 與題庫/初始化錯誤的可理解復原路徑；重新洗牌保留為 menu item，不建立常駐主 Gameplay button。

**Interfaces:**

- Consumes: `complete`、`error` GameStatus。
- Produces: `bindSecondaryMenu({elements, session, controller}): () => void`；`DomElements` 新增 `secondaryMenuTrigger`、`secondaryMenu`、`reshuffleMenuItem`、`reloadButton`；menu trigger 使用 `[data-action="secondary-menu"]`，重新洗牌 item 使用 `[data-action="menu-reshuffle"]`，error reload 使用 `[data-action="reload"]`。

**Steps:**

- [ ] **Step 1: 先寫 secondary menu 與 renderer 測試**

  驗證 trigger 的 accessible name 為「更多選項」、開啟後只有已定義的 v1「重新洗牌」menu item；選取時只呼叫 `controller.restart()`；動畫鎖期間不可開啟或選取；Escape 關閉並歸還焦點；outside click 關閉；cleanup 移除 listeners。`complete` 顯示「這一輪，我們聊完了。」與「想再聊一次，可以從更多選項重新洗牌。」、隱藏 active card、聚焦 secondary menu trigger；`error` 顯示固定錯誤文案與 reload button。

- [ ] **Step 2: 執行紅燈測試**

  ```powershell
  node --test tests/secondaryMenu.test.mjs tests/render.test.mjs
  ```

  預期：secondary menu module 與新 DOM references 尚未存在。

- [ ] **Step 3: 實作 secondary menu**

  在 Task 9 的 `secondaryMenuMount` 內建立原生 `button` trigger（可見文字／符號 `•••`、`aria-label="更多選項"`、`aria-haspopup="menu"`、`aria-expanded`）與 hidden menu。v1 只建立「重新洗牌」item；「重新開始」與「回首頁」保留為此模組的未來產品位置，但在沒有已核准 Controller API 前不得建立 disabled、空 action 或 placeholder item。

- [ ] **Step 4: 實作 complete panel**

  第 20 張完整離場後才顯示，不自動重洗、不回首頁；剩餘數顯示 0，牌堆不可點擊。

- [ ] **Step 5: 實作 error panel**

  顯示「題目暫時無法載入，請重新整理頁面。」與「重新整理」；隱藏遊戲操作，保留品牌標題。

- [ ] **Step 6: 整合控制與焦點**

  Complete 將焦點移到 secondary menu trigger；使用者開啟 menu 後再聚焦「重新洗牌」。Error 的 reload 是唯一 recovery action，panel 出現後聚焦 reload。Production 不建立 `[data-action="reshuffle"]` 或 `reshuffleButton`。

- [ ] **Step 7: 執行測試與人工驗收**

  ```powershell
  node --test tests/secondaryMenu.test.mjs tests/render.test.mjs
  ```

  以 20 題完整跑完確認不重複且進 complete；用 pointer 與 keyboard 從 `•••` 開啟 menu 並重新洗牌；再把 JSON URL 暫時改成不存在路徑確認 error，驗收後還原正確 URL。確認 menu 關閉時不形成 toolbar 或搶走卡牌視覺焦點。

---

### Task 22: Responsive Layout and 320 × 568 Hardening

**Files:**

- Create: `styles/responsive.css`
- Modify: `index.html`
- Modify: `styles/home.css`
- Modify: `styles/table.css`
- Modify: `styles/card.css`
- Modify: `styles/controls.css`
- Modify: `tests/manual/v1-browser-qa.md`
- Test: `tests/manual/v1-browser-qa.md`

**Purpose:** 確保手機優先、最小 viewport 不裁切、桌面維持單一卡牌焦點，且 20 題都能完整閱讀。

**Interfaces:**

- Consumes: 既有 CSS tokens 與固定 DOM。
- Produces: `320–479px`、`480–899px`、`900px+` media rules，以及高度 `<620px` compact rules。

**Steps:**

- [ ] **Step 1: 建立三段 viewport 規則**

  在 `index.html` 最後載入 `responsive.css`。320–479 單欄；480–899 增加留白但 card max 330px；900+ container max 960px 且不改多欄。

- [ ] **Step 2: 建立低高度 compact 規則**

  `@media (max-height:619px)` 先縮 header/stage/hint gap，再把 card width 限制為 `min(68vw, 38vh * 0.75)`；問題字級不得低於 18px。

- [ ] **Step 3: 建立小寬度圓角與安全區規則**

  `<360px` card radius 16px；提示區保留 `max(24px, env(safe-area-inset-bottom))`，secondary menu 不得被 top/right safe area 裁切；左右安全區不覆蓋 card。

- [ ] **Step 4: 逐題矩陣驗收**

  在 `320 × 568`、`390 × 844`、`768 × 1024`、`1440 × 900` 顯示每一題，記錄 80 個 viewport/question 組合；任何 question、Level、進度、提示與 secondary menu trigger 不得裁切或重疊，且沒有 horizontal overflow。

- [ ] **Step 5: 驗收桌面與旋轉**

  桌面保持單一卡牌、container ≤ 960px；手機切換直向/橫向後 card、提示與 secondary menu 回到正確位置，不保留拖曳 transform。

---

### Task 23: Keyboard, Focus, and Accessibility Completion

**Files:**

- Create: `src/ui/keyboard.js`
- Create: `tests/keyboard.test.mjs`
- Modify: `src/main.js`
- Modify: `src/ui/gestures.js`
- Modify: `src/ui/secondaryMenu.js`
- Modify: `src/ui/render.js`
- Modify: `styles/base.css`
- Modify: `styles/controls.css`
- Modify: `tests/render.test.mjs`
- Modify: `tests/manual/v1-browser-qa.md`
- Test: `tests/keyboard.test.mjs`
- Test: `tests/render.test.mjs`
- Test: `tests/manual/v1-browser-qa.md`

**Purpose:** 讓 Card 本身成為正式 keyboard-accessible interactive surface，完成 Reveal/discard 鍵盤等價操作、精確焦點移動、ARIA label/description/live region、secondary menu keyboard 行為與 44px targets。

**Interfaces:**

- Consumes: Controller、renderer、DomElements。
- Produces: `bindCardKeyboard({element, session, controller}): () => void`；active card semantic/label contract；穩定狀態焦點規則。

**Steps:**

- [ ] **Step 1: 擴充 keyboard 測試**

  Deck 原生 button 的 Enter/Space 等同 click；Card Back Enter/Space 呼叫 `reveal()`；Question Face ArrowLeft/ArrowRight 分別呼叫 `discard("left"|"right","button")`；`"button"` 在此只是既有 Controller 的 keyboard compatibility token。Question Face Enter/Space、Card Back arrows 與其他 key 不觸發。

- [ ] **Step 2: 實作焦點轉移**

  `deckReady`/`readyToDraw` 聚焦 deck；`cardBack` 與 replacement 後聚焦 active card；`complete` 聚焦 secondary menu trigger；`error` 聚焦 reload。只在 status 變更時移動，不在每次 render 搶焦點；Question Face discard 開始後不把焦點留在離場 DOM。

- [ ] **Step 3: 完成 ARIA**

  Deck/card 在暫態設 `aria-disabled=true`；active card root 使用 `tabindex="0"`、`role="button"` 與動態 `aria-keyshortcuts`：Card Back 為 `Enter Space`，label「翻開對話卡牌」；Question Face 為 `ArrowLeft ArrowRight`，label 包含問題與「使用左右方向鍵前往下一張」。兩面皆以 `aria-describedby` 指向可讀的 gesture/keyboard instructions。星級 hidden label 使用「難度 N，共 5 級」；裝飾 proxy 與 SVG 設 aria-hidden。

- [ ] **Step 4: 完成 focus 與 target CSS**

  `:focus-visible` 使用 2px 金色實線與 3px 深藍 offset；deck、active card 與 secondary menu trigger/item 至少 44×44px；disabled 仍有可讀 label。不得建立隱藏 Next/Previous/Flip button 作為 fallback。

- [ ] **Step 5: 執行測試**

  ```powershell
  node --test tests/keyboard.test.mjs tests/render.test.mjs tests/secondaryMenu.test.mjs
  ```

  預期：鍵盤路由、焦點 view model 與公告去重全部通過。

- [ ] **Step 6: 人工無障礙驗收**

  只用鍵盤完成一輪前兩題：Enter/Space Reveal、Left/Right discard；再以 `•••` menu 執行 restart。使用瀏覽器 accessibility tree 確認名稱/角色/狀態/description/keyshortcuts；live region 每個穩定狀態只公告一次且不公告拖曳像素。

---

### Task 24: Full Flow Regression, Cross-Browser QA, and Performance Gate

**Files:**

- Create: 無
- Modify: `tests/manual/v1-browser-qa.md`
- Test: `tests/vendor.test.mjs`
- Test: `tests/questions.test.mjs`
- Test: `tests/shuffle.test.mjs`
- Test: `tests/gameReducer.test.mjs`
- Test: `tests/localGameSession.test.mjs`
- Test: `tests/gameController.test.mjs`
- Test: `tests/cardView.test.mjs`
- Test: `tests/dom.test.mjs`
- Test: `tests/gameplayCard.test.mjs`
- Test: `tests/gameplayCardAnimations.test.mjs`
- Test: `tests/render.test.mjs`
- Test: `tests/controls.test.mjs`
- Test: `tests/keyboard.test.mjs`
- Test: `tests/secondaryMenu.test.mjs`
- Test: `tests/animationContext.test.mjs`
- Test: `tests/gestures.test.mjs`
- Test: `tests/manual/v1-browser-qa.md`

**Purpose:** 用自動測試、完整流程、跨瀏覽器、真機與效能證據確認 v1 全部需求，並記錄硬體無法取得時的明確缺口。

**Interfaces:**

- Consumes: 完整應用與全部測試。
- Produces: 全部自動測試輸出；`tests/manual/v1-browser-qa.md` 的逐裝置 QA 記錄與未驗證項目。

**Steps:**

- [ ] **Step 1: 執行全部自動測試**

  ```powershell
  npm test
  ```

  預期：vendor、20 題 schema、shuffle、reducer、session、Controller、shared/gameplay card、DOM contract、render、entry/deck controls、keyboard、secondary menu、animation adapter、gesture 全部 0 failure。

- [ ] **Step 2: 執行完整牌局回歸**

  從重新整理開始，完成首頁 → enter → shuffle → draw → 以 Touch Swipe／desktop Pointer Drag 與 keyboard arrows 覆蓋 20 次 reveal/discard → complete → `•••` secondary menu restart → 新一輪 draw。記錄 20 個 unique ID、complete 狀態與 restart 後 cycle；production 畫面全程不得出現 Next/Previous/Flip/Reshuffle 常駐 control。

- [ ] **Step 3: 執行動畫 QA**

  確認牌堆進場無瞬移；洗牌六階段與兩次交錯可辨識；動畫鎖阻擋連點；Premium flip 無雙面/鏡像；Gesture/Keyboard discard 都先離場再補位；reduced-motion 使用已核准簡化動畫。

- [ ] **Step 4: 執行瀏覽器矩陣**

  桌面 Chrome、Edge、Safari、Firefox 最近兩個主要版本；iOS Safari 與 Android Chrome 最近兩個主要版本。每個環境記錄版本、裝置、流程結果與截圖/影片檔名。

- [ ] **Step 5: 執行效能量測**

  在 iPhone 12、Pixel 6 或更高效能實機錄製 shuffle、flip、drag、discard；目標 60fps，單幀 >50ms 比例 ≤1%，同時合成圖層 ≤12。未達標時只減少 proxy 或陰影，再重測。

- [ ] **Step 6: 檢查資產預算與邊界**

  執行以下 read-only checks：

  ```powershell
  rg -n 'document|window|gsap' src/state
  rg -n 'questionRepository|gameReducer|localGameSession' src/animations
  rg -n 'remainingIds\s*=|drawnIds\s*=|currentCardId\s*=' src/ui
  rg -n 'data-action="(next|reshuffle|previous|flip|gyro|reduced)"|nextButton|reshuffleButton' index.html src styles
  rg -n 'premium-card-visual-fixture|tests/manual' index.html src styles
  node -e "const fs=require('fs'),p=require('path'),z=require('zlib');const roots=['index.html','styles','src','data','assets/icons'];let n=0;const walk=x=>{const s=fs.statSync(x);if(s.isDirectory())for(const f of fs.readdirSync(x))walk(p.join(x,f));else n+=z.gzipSync(fs.readFileSync(x)).length};for(const r of roots)walk(r);console.log(n)"
  ```

  前五個 `rg` 預期無 production 違規輸出；gzip byte count 必須小於 `184320`。另外由 DOM 與 DevTools layers 確認 stable proxy ≤8、動畫合成層 ≤12，並確認專案沒有照片或影片資產。QA fixture controls 只能存在 `tests/manual/**`。

- [ ] **Step 7: 記錄最終結果**

  在 `tests/manual/v1-browser-qa.md` 填入實際 command、通過數、瀏覽器/裝置、未驗證項目與風險。只有自動測試與可取得裝置驗收都有證據時，才將對應項目標記完成。

---

## Requirement Coverage Matrix

| 設計規格需求 | 對應 Task |
|---|---|
| 無框架 HTML/CSS/Vanilla JS 與本地 GSAP | 1–2 |
| GSAP 3.12.5、local vendor、license/reference | 1 |
| 本地 20 題 JSON 與 schema | 3 |
| Fisher–Yates、同輪不重複 | 4–7 |
| State/reducer/store/session 分離 | 5–7 |
| 未來 RemoteGameSession 邊界 | 6–7 |
| 首頁與指定文案 | 8 |
| Gesture-first 牌桌 shell、mounts 與 8 張代理卡 | 9 |
| Gameplay reuse Premium shared Card Back/Question Face/3:4/SVG 星級 | 10 |
| UI render、進度、interaction instructions 與 ARIA 公告 | 11 |
| 首頁 CTA 與牌堆 intent binding | 12 |
| 牌堆進場 | 13 |
| 實體兩次交錯洗牌 | 14 |
| 抽卡、discard 後補位、secondary menu 重新洗牌收回 | 15 |
| 已核准 Premium 700ms five-stage 3D Flip gameplay integration | 16 |
| Gesture/Keyboard 共用左右離場與回彈 | 17 |
| 已核准 Premium reduced-motion 與 AnimationContext integration | 18 |
| Card Back Tap/Click Reveal、Question Face Pointer Events、threshold、速度 | 19 |
| 完整 Controller/UI/animation 整合 | 20 |
| 牌堆耗盡、`•••` secondary menu 重新洗牌與錯誤狀態 | 21 |
| 320×568 與桌面響應式 | 22 |
| Card Back Enter/Space、Question Face Left/Right、焦點、ARIA、44px target | 23 |
| 全流程、跨瀏覽器、真機、效能、scope QA | 24 |
| Production 不顯示 Next/Previous/Flip/Reshuffle/Gyro/Reduced controls | 9、11、12、19、21、23、24 |

## Plan Self-Review Result

- 18 個設計規格章節均能在 Requirement Coverage Matrix 找到實作或驗收 Task。
- 24 個 Task 各自有明確輸入、輸出、檔案與測試；動畫已拆為進場、洗牌、抽卡/重置、翻牌、離場/回彈與 reduced adapter。
- Cross-Task Contracts 中的 `GameState`、action、session、Controller、AnimationContext 與 GestureResult 名稱在所有 Task 保持一致。
- `source:'button'` 僅保留為 keyboard compatibility token；Task 9–24 沒有依此建立可見 Next button。
- Reveal、Pointer Gesture、Controller binding、Keyboard 與 Secondary Menu 分別由 Tasks 19、20、23、21 擁有，Task 9 不提前塞入 interaction。
- 重新洗牌能力保留於 `•••` secondary menu；production 無常駐 Next/Reshuffle/Previous/Flip controls，QA controls 僅能存在 `tests/manual/**`。
- 已 PASS 的 Premium Card、Editorial Tabletop、Gyro Float 與 Reduced Motion 由 Tasks 9–24 reuse/integrate，不重建第二套 presentation 或 animation API。
- 核心純 JavaScript 測試覆蓋 schema、shuffle、draw、current、discard、exhausted、restart、reducer、session、Controller lock 與 gesture thresholds。
- 動畫驗收不只檢查函式存在，包含分段順序、瞬移、最終疊牌、雙面/鏡像、連點鎖、reduced-motion、iOS Safari 與 frame-time gate。
- 計畫沒有加入多人房間、QR Code、帳號、登入、收藏、錄音、AI、後端、資料庫、商城、付費、答案保存、PWA、分享或 analytics。
- 計畫不包含任何版本控制操作。
- `state`、`animations`、`ui` 只透過明確介面協作；動畫不決定牌序，UI 不直接 dispatch action sequence。
