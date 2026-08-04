# Premium Tabletop 3D Card QA

## Task 1 — Premium Tabletop Tokens and Background Foundation

**日期：** 2026-07-28  
**狀態：** PASS  
**預覽：** `http://localhost:4173`  
**瀏覽器：** Codex In-app Browser；桌面截圖另以本機 Edge `150.0.4078.99` 產出  
**範圍：** Table tokens、暖灰米白桌面、light page foundation、過渡期首頁文字對比

## Automated Verification

| 驗證 | 結果 |
|---|---|
| TDD RED：`node --test tests/tabletopStyles.test.mjs` | PASS；功能實作前 5/5 預期失敗 |
| TDD GREEN：`node --test tests/tabletopStyles.test.mjs` | PASS；5/5 |
| 完整回歸：`npm.cmd test` | PASS；63/63、0 failure |
| Syntax：`node --check tests/tabletopStyles.test.mjs` | PASS |
| Tabletop dependency / motion scan | PASS；無外部 URL、raster、video、keyframes、grain position animation |
| Domain hash gate | PASS；題庫、Data、State、Store、Session、Controller 共 10 檔 SHA-256 與 Task 開始前一致 |

## HTTP and Runtime

下列資源均為 HTTP `200`：

- `/`
- `/styles/tokens.css`
- `/styles/base.css`
- `/styles/tabletop.css`
- `/styles/home.css`
- `/assets/icons/conversation-mark.svg`
- `/assets/vendor/gsap/gsap.min.js`
- `/src/main.js`

Browser runtime：

- 頁面標題為「我們還沒聊過 | Stories We Never Asked」。
- DOM 含一個 Level 1 heading 與原生「開始對話」button。
- `data-runtime-status="ready"`。
- GSAP 版本為 `3.12.5`。
- Console：`0 errors`、`0 warnings`。
- 無 framework error overlay 或空白頁。

## Responsive Matrix

| Viewport | Horizontal overflow | `.screen` 寬度 | Hero stack 寬度 | CTA bottom | 結果 |
|---|---:|---:|---:|---:|---|
| `320 × 568` | 無 | `320px` | `176px` | `544px` | 主標、三行文案、Hero、CTA 與 24px 底部安全區完整可見 |
| `390 × 844` | 無 | `390px` | `296.39px` | `820px` | 桌面、文字、Hero 與 CTA 清楚，內容不重疊 |
| `768 × 1024` | 無 | `768px` | `330px` | `1000px` | 單欄中央構圖正常，內容完整 |
| `1440 × 900` | 無 | `960px` | `330px` | `876px` | `.screen` 正確限寬與置中，桌面滿版且無材質接縫 |

四個 viewport 的 `documentElement.scrollWidth` 均等於 viewport 寬度；頁面高度均等於 viewport 高度。

## Portrait Hero Responsive Revision

**日期：** 2026-07-28  
**範圍：** Premium Task 1 驗收後的窄版 Hero stack 尺寸／定位修正；下列 portrait 數據取代上方原始 Task 1 matrix 的 `320 × 568` 與 `390 × 844` 現況。

### RED Baseline

- `390 × 844`：stack 容器寬 `296.39px`；三張 transformed cards 的可見 union 為 `-5.03px` 至 `408.05px`，左右均超出 viewport。
- `320 × 568`：stack 容器寬 `176px`，低於修訂後的 `190–200px` 目標。

### GREEN Responsive Matrix

| Viewport | Stack 寬度 | 可見 union 左／右安全距離 | 3:4 | CTA | Horizontal overflow |
|---|---:|---:|---:|---:|---:|
| `320 × 568` | `195.95px` | `39.14px`／`37.69px` | PASS | 完整可見 | 無 |
| `390 × 844` | `240px` | `46.99px`／`45.19px` | PASS | 完整可見 | 無 |

- portrait stack 寬度使用 `min(62vw, calc(46dvh * 0.75), 240px)`，同時受 viewport 寬度與高度限制。
- 後左／後右卡在 portrait 使用 `-6%`／`6%` 水平位移與 `-4deg`／`4deg` 旋轉。
- `768 × 1024` 與 `1440 × 900` stack 寬度維持 `330px`；桌面規則未縮小。
- Browser Console 維持 `0 errors`、`0 warnings`；CTA 鍵盤 focus-visible 維持 `2px` Navy outline 與 `3px` offset。
- 完整回歸 `npm.cmd test`：`63/63` PASS。

### Revision Screenshots

- `tests/manual/screenshots/2026-07-28-premium-tabletop-portrait-revision-320x568.jpg`
- `tests/manual/screenshots/2026-07-28-premium-tabletop-portrait-revision-390x844.jpg`

## Visual Checkpoints

### Background

- Table Mid `#DDD6CC` 為基底。
- Table Light／Table Highlight 的中央橢圓亮區柔和，沒有白色 spotlight 圓斑。
- Table Shadow 的邊緣暗角使用最高 `6%` 疊色，未形成黑邊或濾鏡感。
- 兩層大尺度靜態 CSS 纖維為 `320 × 288px` 與 `384 × 352px`，局部 alpha 為 `1.2%` 與 `0.7%`。
- `390 × 844` 第一眼不會先看到顆粒；`1440 × 900` 未看到 repeating tile、banding 或接縫。
- 現有 Navy Hero 與暖桌面具有明確明度、色溫與陰影分離。

### Foreground Contrast

- 中文主標、英文副標與三行文案皆解析為 Ink `rgb(16, 40, 62)`。
- CTA 維持 Card Navy `rgb(10, 32, 53)` 與 Question Ivory `rgb(247, 242, 232)`。
- 以鍵盤對 CTA 觸發 Space 後，焦點留在原生 button；focus-visible 為 `2px` Card Navy outline、`3px` offset。
- 互動後 `data-runtime-status` 仍為 `ready`，未提前接入 Controller 或牌桌流程。

## Screenshot Evidence

- `tests/manual/screenshots/2026-07-28-premium-tabletop-background-390x844.png`
- `tests/manual/screenshots/2026-07-28-premium-tabletop-background-1440x900.png`

第二張 `1440 × 900` 截圖是本次執行要求追加的桌面證據；Premium Task 1 原 Files 清單只列出 `390 × 844`。

IAB 用於 DOM、Console、互動與四個 viewport metrics。其一般 screenshot API 在
`1440 × 900` 只輸出中央 `1248 × 900`，而明確 `1440 × 900` clip 輸出空白；
因此桌面截圖使用系統既有 Edge headless fallback，不安裝 dependency。兩張最終檔
皆以 PNG signature 與 IHDR 驗證為實際 `390 × 844`、`1440 × 900`。

## Task 1 Scope Gate (Historical)

- 未建立 `styles/card.css` 或 `createCardPresentation()`。
- 未建立 Card Edge、Question Face、3D perspective、flip、shadow animation、tilt 或 reduced-motion flip。
- 未修改題庫、Data、State、Store、Session、Controller 或 GSAP vendor。
- 未建立牌桌、gameplay deck、controls 或 Controller wiring。
- 未執行 Premium Task 2。
- 未執行原 Implementation Plan Task 9。

## Task 2 — Reusable 3D Card Structure and Card Back

**日期：** 2026-07-28  
**狀態：** PASS  
**預覽：** `http://localhost:4173/tests/manual/premium-card-visual-fixture.html`  
**瀏覽器：** Codex In-app Browser  
**範圍：** 共用 Card DOM、3D transform layers、Card Back、Question Face mounting surface、四邊 Edge、靜止 shadow 與三態 fixture

### Automated Verification

| 驗證 | 結果 |
|---|---|
| TDD RED：`node --test tests/cardView.test.mjs` | PASS；production module 不存在時按預期 `ERR_MODULE_NOT_FOUND` |
| Stylesheet mutation RED | PASS；移除 `card.css` link 時載入順序測試按預期失敗 |
| TDD GREEN：`node --test tests/cardView.test.mjs` | PASS；7/7 |
| 完整回歸：`npm.cmd test` | PASS；70/70、0 failure |
| Syntax：`cardView.js`、fixture module、fake DOM、test | PASS |
| Import boundary | PASS；Card View 無 State、Controller、Repository、Session 或 GSAP dependency |
| Domain hash gate | PASS；題庫、Data、State、Store、Session、Controller 共 10 檔 SHA-256 與 Task 開始前一致 |

### Locked DOM Contract

```text
.card-root
├── .card-contact-shadow
└── .card-lift
    └── .card-tilt
        └── .card-inner
            ├── .card-surface.card-back
            ├── .card-surface.card-front.card-question-face
            ├── .card-edge.card-edge--top
            ├── .card-edge.card-edge--right
            ├── .card-edge.card-edge--bottom
            └── .card-edge.card-edge--left
```

- `.card-root` 固定 `3:4` 並提供 `1100px` perspective。
- `.card-lift`、`.card-tilt`、`.card-inner` 分別保留 lift、tilt、flip transform ownership。
- Card Back 與 Question Face 在建立時已同時存在；兩者皆使用標準及 WebKit backface hidden。
- Question Face 預先 `rotateY(180deg)`，目前只提供未填入 Question 的 mounting surface。
- viewport 小於 `480px` 使用 `3px` thickness；`480px` 以上使用 `4px`。

### Visual Fidelity Ledger

| 檢查點 | 原首頁方向 | Task 2 render | 結果 |
|---|---|---|---|
| Navy cardstock | 深 Navy、低對比紙紋 | Card Navy／Deep、中央深度與兩層低 alpha 纖維光差 | PASS |
| Gold frames | 單層主要輪廓 | `4%` 外框加 `7px` 內框，兩者皆 `1px` | PASS |
| Corner language | 克制折線與點 | 四個同源 inline SVG 幾何角飾，寬 `12.5%` | PASS |
| Brand hierarchy | 中文品牌、英文 secondary | mark 占卡寬 `25.7%`、中文 `18.33px`、英文大寫微字 | PASS |
| Physical depth | 多層 box-shadow | Dark paper bottom edge、3px static Edge、Contact/Floating Shadow | PASS |
| Table separation | 暖桌面對 Navy 卡背 | 輪廓、色溫與 shadow 明確分離 | PASS |

### Browser QA

| Viewport／State | 實測 | 結果 |
|---|---|---|
| `390 × 844`／back | Card `257.39 × 343.19px`、比例 `0.75`、mark `25.7%` | Card Back、雙框、四角、品牌、紙邊與 shadow 清楚 |
| `390 × 844`／edge | Edge 可見寬約 `2.69–3.40px`；fixture-only 移除 resting floating shadow | 90° 不會零厚度消失 |
| `390 × 844`／face | Question Face mounting surface 單獨可見 | 無鏡像 Card Back、無 surface 穿透 |
| `320 × 568`／back | Card `211.19 × 281.58px`、比例 `0.75` | 無 horizontal overflow、fixture controls 完整 |
| `320 × 568`／edge | Edge 可見寬約 `2.74–3.32px` | 無 horizontal overflow |
| 首頁 regression | `390` stack `240px`；`320` stack `195.95px` | Task 1 portrait revision、CTA 與 runtime ready 未退化 |

Console：`0 errors`、`0 warnings`。

下列資源均為 HTTP `200`：

- `/`
- `/styles/tokens.css`
- `/styles/base.css`
- `/styles/tabletop.css`
- `/styles/card.css`
- `/styles/home.css`
- `/src/ui/cardView.js`
- `/tests/manual/premium-card-visual-fixture.html?state=back`
- `/tests/manual/premium-card-visual-fixture.mjs`
- `/assets/icons/conversation-mark.svg`
- `/assets/vendor/gsap/gsap.min.js`

### Screenshot Evidence

- `tests/manual/screenshots/2026-07-28-premium-card-back-390x844.png`
- `tests/manual/screenshots/2026-07-28-premium-card-edge-static-390x844.png`

Card Back 與已通過的
`tests/manual/screenshots/2026-07-28-premium-tabletop-portrait-revision-390x844.jpg`
在同一 QA pass 使用 `view_image` 比較；Task 2 保留原本 Navy／Gold／Ivory 語言，
並將 brand mark、雙框、角飾、厚度與靜止陰影集中為共用 presentation。

### Task 2 Scope Gate

- 未建立 `src/ui/homeHero.js`、`tests/homeHero.test.mjs` 或 Task 3 首頁共用卡牌掛載。
- 未修改 `src/main.js` 或 `styles/home.css`。
- 未實作 Question data mapping、SVG difficulty stars 或 Task 4 Question Face 內容。
- 未實作 flip timeline、動態 shadow、tilt 或 reduced-motion binding。
- 未建立牌桌、gameplay controls、Controller wiring 或原 Implementation Plan Task 9。

## Task 3 — Homepage Hero Revision Using Shared Card Presentation

**日期：** 2026-07-28  
**狀態：** PASS  
**預覽：** `http://localhost:4173`  
**瀏覽器：** Codex In-app Browser；截圖使用 IAB portrait capture 與本機 Edge `150.0.4078.99` desktop fallback  
**範圍：** 共用 Card factory 首頁掛載、舊 Hero markup／surface CSS 移除、靜態三卡 stack layout、responsive 與 accessibility regression

### TDD and Automated Verification

| 驗證 | 結果 |
|---|---|
| TDD RED：`node --test tests/homeHero.test.mjs` | PASS；production module 不存在時按預期 `ERR_MODULE_NOT_FOUND` |
| Focused GREEN：`node --test tests/homeHero.test.mjs tests/cardView.test.mjs` | PASS；14/14 |
| 完整回歸：`npm.cmd test` | PASS；77/77、0 failure |
| Syntax：`homeHero.js`、`main.js`、`homeHero.test.mjs` | PASS |
| Presentation boundary | PASS；`homeHero.js` 不含 repository、State、Session、Controller、GSAP 或 gameplay action |
| Shared source gate | PASS；`home.css` 不含舊 `.home-card-stack__card`／`.home-card-back__*`，Card Back appearance 只由 `card.css` 提供 |
| Domain hash gate | PASS；題庫、Data、State、Store、Session、Controller 共 10 檔與 Task 開始前 SHA-256 一致 |

### Hero Mount Contract

`mountHomeHero({container, documentRef, createCard})`：

- 透過 injected `createCard()` 正好建立三個完整 Card Object。
- 每張都傳入 `ariaHidden: true`，依序標記
  `data-stack-position="left|right|front"`。
- front Card 為 `primaryCard`，root 額外標記
  `data-card-handoff="primary"`。
- 同一 container 重複掛載會先移除舊三卡；`destroy()` 只清理自己仍擁有的 active mount。
- factory 不綁 CTA、不查詢 Question Repository、不建立 gameplay flow。

首頁 shell 只保留一個空的
`<div class="home-card-stack" data-home-hero></div>` mount；原本硬編碼的
三張 Card、角落、logo 與品牌內容 markup 已移除。`src/main.js` 在驗證 GSAP
`3.12.5` 與必要 shell 元素後執行 presentation mount。

### Responsive Matrix

| Viewport | Stack base | 可見 union 左／右安全距離 | CTA | Horizontal overflow | 結果 |
|---|---:|---:|---|---:|---|
| `320 × 568` | `195.95 × 261.27px` | `39.14px`／`37.69px` | `48px` 高、完整可見 | 無 | 主標、文案、三張 shared Cards 與 CTA 不重疊 |
| `390 × 844` | `240 × 320px` | `46.99px`／`45.19px` | `54px` 高、完整可見 | 無 | Card Stack 是主要視覺；三卡完整且仍像疊牌 |
| `768 × 1024` | `330 × 440px` | 充足 | `54px` 高、完整可見 | 無 | 單欄中央精品展示 |
| `1440 × 900` | `330 × 440px` | 充足 | `54px` 高、完整可見 | 無 | `.screen` 為 `960px`，Card 未放大成海報 |

本次使用已核准的 portrait revision：`390px` 以 `240px` 為前卡 base，
`320px` 為 `195.95px`；`768px` 以上維持 `330px`。這些數值取代子計畫
Task 3 文字中較舊的 `244–260 / 172–184 / 270–292px` viewport 目標。

Stack positioning：

- left：`translate(-6%, 3%) rotate(-4deg) scale(0.965)`、z-index 1。
- right：`translate(6%, 3.5%) rotate(4deg) scale(0.978)`、z-index 2。
- front：`rotate(2deg)`、z-index 3。
- 各 Card 保留 shared `card.css` 的 `3:4`、3–4px Edge、Card Back texture、
  Gold borders、corner SVG、brand hierarchy 與 basic shadow。

### Accessibility, Console, and Network

- Hero 外層與三個 Card roots 為裝飾性 `aria-hidden="true"`，沒有 button、
  `tabindex` 或事件。
- CTA 保持唯一原生 `button[data-action="start"]`，文案逐字為「開始對話」。
- CTA focus 呈現 `2px` Navy solid outline 與 `3px` offset，沒有被 stack 或
  overflow 裁切。
- Heading hierarchy 保持唯一 `h1`「我們還沒聊過」。
- Browser Console：`0 errors`、`0 warnings`。
- `/`、五個 CSS、`main.js`、`homeHero.js`、`cardView.js`、品牌 SVG 與
  GSAP vendor 共 11 個資源皆 HTTP `200`。

### Screenshot Evidence

- `tests/manual/screenshots/2026-07-28-premium-home-320x568.png`
- `tests/manual/screenshots/2026-07-28-premium-home-390x844.png`
- `tests/manual/screenshots/2026-07-28-premium-home-768x1024.png`
- `tests/manual/screenshots/2026-07-28-premium-home-1440x900.png`

四檔皆驗證為真正 PNG，尺寸分別為 `320 × 568`、`390 × 844`、
`768 × 1024` 與 `1440 × 900`。IAB 用於 DOM、Console、interaction 與
viewport metrics；因 IAB `1440px` screenshot 輸出空白，desktop 圖使用本機
Edge headless fallback。Edge 在小於 `500px` 的 layout viewport 有最小寬度限制，
portrait 圖改用已通過 IAB metrics 的畫面資料轉成 PNG。

### Task 3 Scope Gate

- 未修改 `styles/card.css` 或 `src/ui/cardView.js`。
- 未實作 Question mapping、stars 或 Premium Task 4。
- 未實作 flip、dynamic shadow、tilt、reduced motion 或任何 GSAP animation。
- 未建立 Controller wiring、gameplay table、deck proxy、controls、手勢或舊
  Implementation Plan Task 9 檔案。

## Task 4 — Reusable Question Face and SVG Difficulty Stars

**日期：** 2026-07-28  
**狀態：** PASS  
**預覽：**
`http://localhost:4173/tests/manual/premium-card-visual-fixture.html?state=face&question=11`  
**瀏覽器：** Codex In-app Browser  
**範圍：** 共用 Question Face、Question mapping、五顆 inline SVG
Difficulty Stars、repository-backed fixture 與 responsive Visual QA

### TDD and Automated Verification

| 驗證 | 結果 |
|---|---|
| TDD RED：`node --test tests/cardView.test.mjs` | PASS；實作前 5/14 通過、9/14 預期失敗，缺少 difficulty model、mapping、SVG stars 與 CSS contract |
| Focused GREEN：`node --test tests/cardView.test.mjs tests/questions.test.mjs` | PASS；26/26 |
| 完整回歸：`npm.cmd test` | PASS；84/84、0 failure |
| Syntax：`cardView.js`、fixture module、test | PASS |
| Presentation boundary | PASS；正式 Card View 只 import `CATEGORY_LABELS`，無 repository loader、State、Session、Controller、GSAP、DOM event 或 `innerHTML` |
| Domain hash gate | PASS；題庫、Data、State、Store、Session、Controller 共 10 檔 SHA-256 與 Task 開始前一致 |

實際瀏覽器初驗揭露 `HTMLCollection` 不支援 `.entries()`；production
迭代改為 `Array.from(children).entries()` 後，focused suite 維持
14/14，並以全新分頁重驗 Console 為空。

### Public Presentation Contract

- `createDifficultyModel(level)`：
  - 接受整數 `1–5`。
  - 回傳 frozen `{ active, levelText, label }`；`active` 固定五格且亦為
    frozen。
  - 非法 level 固定拋出
    `RangeError("Level must be an integer from 1 to 5.")`。
- `renderCard(elements, question): void`：
  - 依序寫入兩位數 ID、`CATEGORY_LABELS` 中文 category、Question、
    `Level N`、五星狀態、`難度 N，共 5 級` 與
    `慢慢說，我們在聽。`。
  - 僅使用 `textContent`；不 fetch、不 mutate Question、不改 orientation
    或 animation style。
  - 不完整 presentation ref、無 Question、未知 category 與非法 level
    均以計畫鎖定訊息 fail fast。

Question Face 沿用 Task 2 同一 `.card-root`、lift、tilt、inner、Edge 與
shadow。DOM 固定順序為：

```text
.card-question-face
├── .card-question-face__metadata
│   ├── .card-question-face__number
│   └── .card-question-face__category
├── .card-question-face__question
├── .card-question-face__divider
├── .card-question-face__difficulty
│   ├── .card-question-face__level
│   ├── .card-question-face__stars
│   │   └── 5 × inline svg
│   └── .card-question-face__level-label.visually-hidden
├── .card-question-face__guide
└── .card-question-face__brand-mark
```

### Visual System

- Surface 使用 semantic `--color-question-face` 暖白，不使用 pure white
  作為主表面。
- 外框為 `1px` Navy，內框為低 alpha Navy 加克制 Ivory inset；
  Question Face 維持 Task 2 的 3:4、radius、3–4px Edge 與 physical
  shadow。
- 兩層低 alpha 線性材質與中央柔光直接繪於 surface，不新增圖片或外部
  dependency。
- content 使用 `8% 12% 7%` padding；metadata 在上，Question 佔彈性中央
  主區，difficulty、guide 與低調 brand mark 收於下方。
- Question 使用 system serif、`clamp(1.125rem, 5.2vw, 1.42rem)`、
  `1.6` 行高、自然換行與平衡排版；沒有資料內硬編 `<br>`。
- 每張 Card 預先建立正好五個 `viewBox="0 0 24 24"` 原創 path SVG。
  active 為 Gold fill/stroke；inactive 為 transparent fill 與 muted Navy
  outline；沒有 Emoji 或 Unicode 星號。
- 五個視覺 SVG 均 `aria-hidden="true"`／`focusable="false"`；可讀難度由
  hidden label 提供。

### Browser QA

| Viewport／內容 | 實測 | 結果 |
|---|---|---|
| `390 × 844`／Level 1 | `01`、日常、1 active／4 inactive | 暖白厚卡、Navy 框與桌面 separation 清楚 |
| `390 × 844`／Level 3 | `11`、選擇、3 active／2 inactive | Question 為視覺中心，Number、stars、guide、mark 層級克制 |
| `390 × 844`／Level 5 | `20`、未來、5 active／0 inactive | 星數清楚且不呈現卡通／Emoji 質感 |
| `320 × 568`／全 20 題 | Card `249.59 × 332.78px`；20/20 ordering、inside、star count 與 level mapping 通過 | Question、face、document overflow 均為 `0` |
| `320 × 568`／53 字長題 | `18px`、`28.8px` 行高，Question 區 `192.78px` 高 | Question、face 與 document overflow 均為 `0`，未縮成極小字 |
| fixture back／edge／face | `0deg` hit Card Back、`90deg` 僅 Edge、`180deg` hit Question Face | 三態無 surface 穿透 |
| 首頁 `320／390／1440` | 三個 shared roots、三個 Card Backs；中心 hit Card Back | Question Face 未穿透，CTA 完整，水平 overflow 為 `0` |

fixture 只在測試頁使用既有 `loadQuestions()`；`?question=<id>` 可遍歷
repository 的 20 題，前後題 controls 保留當前 Question Face state。
`?sample=long` 只覆寫當次顯示文字作 53 字 layout stress sample，不建立
第二份題庫、不修改 repository。

全新瀏覽器分頁實測：

- Console：`0 errors`、`0 warnings`。
- `/`、fixture HTML／module、五個 CSS、Card／Home UI module、Question
  schema／repository、`questions.json`、品牌 SVG 與 GSAP vendor 共 15
  個資源皆 HTTP `200`。

### Screenshot Evidence

- Level 1：
  `tests/manual/screenshots/2026-07-28-premium-question-face-level-1-390x844.png`
- Level 3（Task 4 canonical）：
  `tests/manual/screenshots/2026-07-28-premium-question-face-390x844.png`
- Level 5：
  `tests/manual/screenshots/2026-07-28-premium-question-face-level-5-390x844.png`

三檔皆驗證為真正 PNG，尺寸均為 `390 × 844`。Level 3 與 Task 2
Card Back 截圖在同一 visual comparison pass 檢查：兩面共用物理比例、
paper edge、radius 與 shadow，Question Face 沒有退化成一般網站白色 div。

### Task 4 Scope Gate

- 未修改 `questions.json`、Question schema／repository、Shuffle、
  GameState、Reducer、Selectors、Store、Session 或 Controller。
- 未修改 `index.html`、`main.js`、`homeHero.js` 或 `home.css`。
- 未實作 GSAP flip、Lift、Edge Moment、Settle、動態 shadow、tilt 或
  reduced-motion binding。
- 未建立牌桌、gameplay renderer／controls、Controller wiring 或手勢。
- 未執行 Premium Task 5。
- 未執行原 Implementation Plan Task 9。

## Task 5 — Standard 700ms Five-Stage 3D Flip

**日期：** 2026-07-28  
**狀態：** PASS  
**主要 URL：**
`http://localhost:4173/tests/manual/premium-card-visual-fixture.html?state=flip&question=11`  
**慢速 Edge QA：** 同 URL 加上 `&speed=0.15`  
**瀏覽器：** Codex In-app Browser  
**Viewport：** `390 × 844`

### TDD 與自動驗證

| 檢查 | 結果 |
|---|---|
| 初始 RED：`node --test tests/cardAnimations.test.mjs` | 預期 `ERR_MODULE_NOT_FOUND`，因 production module 尚不存在 |
| 五階段 focused GREEN | 7/7 PASS |
| Controller regression 合併執行 | 17/17 PASS |
| Edge floating-shadow regression RED | 6/7 PASS；缺少 Edge 階段 shadow 收斂 |
| Edge floating-shadow regression GREEN | 7/7 PASS |
| `node --check` | animation、fake GSAP、fixture module 與 test 全部 PASS |

`tests/helpers/fakeGsap.mjs` 記錄 labels、target、position、duration、
transform、ease、complete 與 interrupt，並可讀取 final presentation
state；不嘗試以 unit test 取代 Browser 3D 視覺驗收。

### Public Animation Contract

- `flipCard({gsap, elements}): Promise<void>`
- `applyCardFlipEndState({gsap, elements}): void`

兩個函式只接收 injected GSAP 與 `CardPresentationElements`；animation
module 無 import，不讀 document、window、QuestionRepository、State、
Session 或 Controller，也不重建 Question DOM。

### Five-Stage Timeline

| Stage | 時間 | 動作 | Ease |
|---|---:|---|---|
| A — Lift | `0–110ms` | lift `y:-4px`、`z:20px`、`rotateX:-1deg`；Contact Shadow 放大、變柔 | `power2.out` |
| B — First Rotation | `110–300ms` | `.card-inner` 到 `86deg` | `power2.in` |
| C — Edge Moment | `300–380ms` | `86 → 94deg`；Contact Shadow `scaleX:0.72`、`x:8px` | `power1.inOut` |
| D — Question Face | `380–610ms` | `94 → 180deg` | `power2.out` |
| E — Settle | `610–700ms` | `180 → 182.5 → 180deg`；lift 與 shadows 回穩 | `power2.out` |

First Rotation 後段先把未旋轉的 Floating Shadow 收斂至透明，Reveal
時再平順恢復，避免 Edge Moment 留下完整矩形幽靈陰影。Contact Shadow
在 Edge Moment 仍維持高度、收窄與側移資訊。

### Promise、Interrupt 與互斥

- timeline complete 先套用 final-state helper，再 resolve Promise。
- timeline interrupt 使用同一 helper，落在 `rotateY(180deg)`、lift 歸零、
  resting Contact/Floating Shadow 並清除暫時 `will-change`。
- fixture 使用既有 `GameController.reveal()`；raw animation 沒有建立第二套
  gameplay lock。
- Browser 連點 10 次實測只產生 1 次 raw flip invocation，最終狀態為
  `cardFront`。
- 自動測試亦在 pending timeline 中呼叫 10 次 reveal，確認只建立一條
  timeline。

### Browser Visual QA

| Checkpoint | 實測 |
|---|---|
| Start | `0deg`，只見 Card Back |
| Lift | `.card-lift` 為 `y:-4px`、`z:20px`、`rotateX:-1deg` |
| Edge Moment | 約 `92.8deg`；3–4px Edge 清楚，Floating Shadow 透明，無 focus ring／幽靈外框 |
| Final | `180deg`；只見 Level 3 Question Face，文字正向 |
| Card geometry | Start／Final 均為 `257.39 × 343.19px`，無尺寸變化 |
| Contact Shadow final | `width:86%`、`blur(11px)`、`opacity:1`、`y:7px` |
| Backface | Card Back 與 Question Face 均為 `backface-visibility:hidden` |
| Overflow | `0px` |
| Console | `0 errors`、`0 warnings` |

慢速 capture 曾揭露 fixture 的全域 focus ring 在 Edge 畫面形成矩形外框；
確認來源為 `:focus-visible` 而非 surface 穿透後，只在 test-only fixture
的可翻牌 `cardBack` 狀態保留 ring。鍵盤啟動前仍有 focus 識別，動畫與
完成狀態不顯示誤導性的卡框。

### Regression

- 首頁 `390 × 844`：3 張 shared Card Back、CTA 與既有排版完整，
  horizontal overflow `0`。
- Card Back／Question Face 的 surface、文字、stars、texture 與 border
  未修改。
- Editorial Tabletop 保持 static，未加入背景動畫。
- Controller public contract 與 action lifecycle 未改變。

### Screenshot Evidence

- Start：
  `tests/manual/screenshots/2026-07-28-premium-flip-back-390x844.png`
- Edge Moment：
  `tests/manual/screenshots/2026-07-28-premium-flip-edge-390x844.png`
- Final Question Face：
  `tests/manual/screenshots/2026-07-28-premium-flip-face-390x844.png`

三檔皆為真正 PNG，尺寸均為 `390 × 844`。

### Task 5 Scope Gate

- 未修改 Question data／schema／repository、Shuffle、GameState、Reducer、
  Selectors、Store、Session 或 Controller。
- 未建立 Card Tilt、Reduced Motion 或 Animation Port binding。
- 未建立 gameplay table、deck proxy、controls、draw、discard、gesture
  或正式 input binding。
- 未執行 Premium Task 6、Premium Task 7 或原 Implementation Plan
  Task 9。

## Task 6 — Contact/Floating Shadow System and Independent Tilt

**日期：** 2026-07-28  
**狀態：** PASS  
**主要 URL：**
`http://localhost:4173/tests/manual/premium-card-visual-fixture.html?state=back&question=11`  
**Flip／Floating URL：**
`http://localhost:4173/tests/manual/premium-card-visual-fixture.html?state=flip&question=11&speed=0.1`  
**瀏覽器：** Codex In-app Browser、Microsoft Edge
`150.0.4078.99` headless CDP  
**Viewport：** `390 × 844`、`1440 × 900`

### TDD 與自動驗證

| 驗證 | 結果 |
|---|---|
| Tilt RED：`node --test tests/cardTilt.test.mjs` | 預期 `ERR_MODULE_NOT_FOUND`；production module 尚不存在 |
| Tilt focused GREEN | `10/10` PASS |
| Tilt + Flip focused GREEN | `18/18` PASS |
| Shadow state RED | 完整 Lift state 缺少 `x`、`scaleX`、`scaleY`，測試正確失敗 |
| Shadow state GREEN | resting／lift／edge／settle 只使用四組 frozen values |
| GSAP alpha regression RED | CSS Color 4 百分比 alpha 與鎖定 `rgba()` 契約不符，`2/8` 預期失敗 |
| GSAP alpha regression GREEN | 中途 Floating Shadow 保持 `rgba(..., 0.16 / 0.11)` |
| 完整回歸：`npm.cmd test` | `102/102` PASS、0 failure |
| Syntax | Tilt、Flip、fixture 與兩個 focused test modules 全部 PASS |
| Dependency boundary | Tilt 無 Data／State／Session／Controller／Flip import；Domain 無 presentation reference |
| Domain hash gate | 題庫、Data、State、Store、Session、Controller 共 10 檔 SHA-256 與 Task 開始前一致 |

Visual QA 曾穩定重現 GSAP 在 Edge 對
`rgb(6 21 34 / 16%)` 進行 `boxShadow` 中途插值時短暫輸出不透明
`rgb(6, 21, 34)`。動畫 frozen values 改用等價的 legacy
`rgba(6, 21, 34, 0.16)` 後，中途 computed style 與截圖都保留正確
alpha；timing、offset、blur 與 Card 視覺未改。

### Public Tilt Contract

- `calculateTilt({clientX, clientY, rect})`
  - rect 中心回傳 `{rotateX:0, rotateY:0}`。
  - X 映射 `rotateY`，Y 反向映射 `rotateX`。
  - 所有座標 clamp 在 `rotateX ±2deg`、`rotateY ±3deg`。
  - 非正 width／height 固定拋出
    `RangeError("Card bounds must be positive.")`。
- `createCardTilt({gsap, element, tiltLayer, motionQuery})`
  - 回傳 `setEnabled(enabled)`、`reset()` 與 `destroy()`。
  - pointermove 使用 `120ms`、`power2.out`、`overwrite:true` 的單一
    GSAP tween。
  - pointerleave 使用 `250ms`、`power2.out` 回正。
  - disable 立即 kill tween 並回 `0/0`；destroy 同時移除兩個 listeners。
  - touch pointer 不驅動 Tilt；`motionQuery.matches === true` 時不綁
    listeners。

### Transform 與 Shadow Architecture

```text
.card-root              stack／future drag positioning
├── .card-contact-shadow tabletop plane
└── .card-lift          Y／Z lift + Floating Shadow
    └── .card-tilt      rotateX ±2deg／rotateY ±3deg
        └── .card-inner flip 0deg／180deg
```

- Contact Shadow 不在 `.card-inner` 內，因此不跟著 flip rotateY。
- Tilt controller 只持有 `.card-tilt`，不查詢或修改 inner、lift、shadow、
  root 或 GameState。
- fixture 在 raw flip 前 `setEnabled(false)`，Promise settle 後才
  `setEnabled(true)`；presentation lock 不寫入 Domain。
- pointer tilt 不改 shadow blur，Flip timeline 只在 frozen
  resting／lift／edge／settle states 之間插值。

Shadow states：

| 狀態 | Contact Shadow | Floating Shadow |
|---|---|---|
| Resting | `86%`、`blur(11px)`、Y `7px`、`scaleY 0.68` | `0 10px 24px / 21%` + `0 3px 5px / 12%` |
| Lift | `96%`、`blur(20px)`、effective alpha 約 `14%`、Y `16px` | `0 26px 48px / 16%` + `0 8px 14px / 11%` |
| Edge | Lift 基礎、`scaleX 0.72`、X `8px` | 暫時透明，避免完整矩形幽靈 |
| Settle | 回 Resting 的完整 values | 與 Contact Shadow 同步落桌 |

### Browser QA

| Checkpoint | 實測 |
|---|---|
| Mobile resting `390 × 844` | Card `257.39 × 343.19px`；Contact `86% / 11px / 7px`；overflow `0` |
| Mobile media | `hover:none = true`、`pointer:coarse = true`；無 touch Tilt、CSS 無 `touch-action:none` |
| Desktop upper-left | `rotateX +1.91deg`、`rotateY -2.82deg` |
| Desktop lower-right | `rotateX -1.91deg`、`rotateY +2.82deg` |
| Pointer leave | `125ms` 尚在平順回正；`250ms` tween 完成，`active tween = 0`、Tilt `0/0` |
| Flip start | Tilt 由非零角度立即 neutral；Controller status `flipping`、raw invocation `1` |
| Floating／Lift | `y -3.83px`、`z 19.14px`、`rotateX -0.96deg`；Contact `blur 19.61px`、Y `15.61px` |
| Flip final + Tilt | inner 保持 `rotateY(180deg)`；Tilt 可再次獨立更新，Question Face 正向 |
| Homepage `390 × 844` | 3 張 decorative shared Cards、CTA「開始對話」、overflow `0` |
| Homepage `1440 × 900` | `.screen = 960px`、3 張 Cards、overflow `0` |
| Console | 最新 fixture `0 errors`、`0 warnings`，無 framework overlay |
| HTTP assets | 首頁、fixture、五個 CSS、UI／animation modules、JSON、SVG 與 GSAP 共 16 個 URL 全部 `200` |

In-app Browser 用於真實 pointer、flip 互斥、DOM 與 Console；其目前無
viewport resize capability，因此固定尺寸截圖與 exact metrics 使用本機 Edge
CDP。兩者皆載入同一個 `http://localhost:4173` preview。

### Screenshot Evidence

- Resting `390 × 844`：
  `tests/manual/screenshots/2026-07-28-premium-task6-resting-390x844.png`
- Tilt `1440 × 900`：
  `tests/manual/screenshots/2026-07-28-premium-task6-tilt-1440x900.png`
- Floating `390 × 844`：
  `tests/manual/screenshots/2026-07-28-premium-task6-floating-390x844.png`
- Homepage regression `390 × 844`：
  `tests/manual/screenshots/2026-07-28-premium-task6-home-regression-390x844.png`
- Homepage regression `1440 × 900`：
  `tests/manual/screenshots/2026-07-28-premium-task6-home-regression-1440x900.png`

五檔皆為真正 PNG，尺寸與檔名標示一致。

### Task 6 Scope Gate

- 未修改 `cardView.js`、Card Back、Question Face、stars、tabletop、
  homepage layout、Question data／schema／repository、Shuffle、
  GameState、Reducer、Selectors、Store、Session 或 Controller。
- 未建立 Reduced Motion flip／binding、正式 gameplay scene、牌堆、
  swipe、discard、下一張或 gesture classifier。
- 未執行 Premium Task 7、Premium Task 8 或原 Implementation Plan
  Task 9。

## Gyro Float Task 6 — Motion-aware Flip Wrapper and Progressive Start Gate

**日期：** 2026-07-29  
**狀態：** PASS  
**Motion-aware Flip URL：**
`http://localhost:4173/tests/manual/premium-card-visual-fixture.html?state=flip&question=11&motion=gyro-tilt`  
**Slow Edge QA URL：**
`http://localhost:4173/tests/manual/premium-card-visual-fixture.html?state=flip&question=11&motion=gyro-tilt&speed=0.1`  
**Start Gate URL pattern：**
`http://localhost:4173/tests/manual/premium-card-visual-fixture.html?state=back&question=11&access={scenario}`

### TDD 與自動驗證

| 驗證 | 結果 |
|---|---|
| Integration RED | `node --test tests/cardMotionIntegration.test.mjs` 以預期 `ERR_MODULE_NOT_FOUND` 失敗；兩個 gate production modules 尚不存在 |
| Task 6 focused GREEN | `17/17` PASS |
| Flip／Gyro／Tilt／Controller combined regression | `75/75` PASS |
| Full regression：`npm.cmd test` | `195/195` PASS、0 failure |
| Raw Flip | fake timeline 維持精確 `0.7s`、原 five-stage labels 與 final `rotateY(180deg)` |
| Syntax | `cardMotionGate.js`、`startMotionGate.js`、fixture module 與 integration test 全部 PASS |
| Dependency boundary | 兩個 gate 無 Controller、Domain、DOM query、GSAP 或 Card transform coupling |
| HTTP | Homepage、fixture、新舊animation/UI modules、五個CSS、GSAP、SVG與JSON共17個URL全部`200` |
| Browser Console | Motion fixture、Start Gate scenarios與Homepage最新檢查均為0 errors／0 warnings |

### Public Contracts

`withSuspendedCardMotion({motion, reason, operation})`：

1. 等待 `motion.suspend(reason)` Promise 完成。
2. 只呼叫一次 injected raw operation。
3. operation settle 後在 `finally` 啟動 `motion.resume(reason)`。
4. 不等待 resume 的 `260ms` ramp 才完成 wrapper。
5. operation rejection 保留原 Error identity；resume cleanup 不覆寫它。
6. 只移除自身 reason，既有 `drag` 等 suspension reason 保留。

`createMotionAccessGate({requestAccess, onAccess, start})`：

- `run()` 依序執行 `requestAccess → onAccess → start()`。
- `start()` 保持無參數；permission capability 只交給
  `onAccess(frozenResult)`，不改 Controller/start contract。
- request reject 或非法 result 正規化為 frozen
  `{status:"error", sensorAllowed:false}`，仍然呼叫 `start()`。
- 第一個 `run()` Promise 由 gate session 內快取；concurrent 與後續
  repeated calls 不重複 prompt、`onAccess` 或 `start`。
- `start()` 自身的 rejection 保留給 caller，不被誤判為 permission failure。

### Motion-aware Flip Browser QA

| Checkpoint | 實測 |
|---|---|
| Start | synthetic Gyro mode 為 `gyro-idle`；Tilt `rotateX -1.35deg / rotateY +2.1deg`、Float Y `-1.971px`、Z `0.5426px`、rotateZ `0.437118deg` |
| Neutral before raw Flip | request 到 raw Flip start `128.1ms` wall measurement；Float、Tilt、Shadow Parallax 均為 neutral |
| Raw Flip duration | raw start 到 settle `702.2ms` wall measurement；locked nominal duration仍為 `700ms` |
| Edge Moment | slow fixture量得 inner `rotateY(88.31deg)`；Float與Tilt identity、Card ratio `0.75`、兩面 `backface-visibility:hidden` |
| Final | Controller為 `cardFront`、inner為 `rotateY(180deg)`；Question Face正向，無水平overflow |
| Resume | wrapper settle後phase為`resuming`；既有 `260ms power2.out` runtime ramp恢復 Gyro／Idle／Parallax |
| Rapid input | 同一Card同時觸發10次 click，fixture raw Flip count仍為`1`，final只到`180deg` |

Motion neutral只歸零`.card-float`、`.card-tilt`與additive shadow
parallax；raw Flip仍自行操作`.card-lift`、`.card-inner`與Task 6 frozen
Contact/Floating Shadow states，兩者沒有互相關閉。

### Progressive Start Gate Browser QA

development-only fixture由`Run Start Gate`按鈕的click handler直接呼叫
`gate.run()`；production adapter沒有在module import、page load或Hero mount
時執行。

| Scenario | Access result | Sensor allowed | Start |
|---|---|---:|---|
| `granted` | `granted` | true | ready |
| `denied` | `denied` | false | ready |
| `unsupported` | `unsupported` | false | ready |
| `insecure` | `insecure` | false | ready |
| rejected request | `error` | false | ready |
| `reduced` | `reduced` | false | ready |
| current browser production path | `reduced` | false | ready；未出現permission prompt |

Denied scenario以3個concurrent clicks驗證仍只有同一gate flow。所有scenario
皆無水平overflow，沒有技術錯誤頁或新增正式permission UI。

### Premium Task 7 Handoff

Premium Task 7維持既有Animation Port；composition root只需注入：

```js
const motionAwareFullFlip = (options) =>
  withSuspendedCardMotion({
    motion: gyroFloat,
    reason: "flip",
    operation: () => flipCard(options),
  });

createCardFlipBinding({
  gsap,
  elements,
  motionQuery,
  fullFlip: motionAwareFullFlip,
  reducedFlip,
});
```

`createCardFlipBinding()`仍對Controller提供no-argument `flipCard()`與既有
`finishImmediately("flip")`；沒有第二套AnimationContext method。

### Homepage 與 Scope Gate

- Homepage仍為三張decorative shared Cards、一個
  `button[data-action="start"]`與原Editorial Tabletop；沒有motion fixture
  dataset、permission button、sensor toggle或Gyro listener bootstrap。
- `main.js`、`index.html`、首頁CSS、Card Back、Question Face、Card CSS、
  raw `cardAnimations.js`、`cardTilt.js`、`cardGyroFloat.js`、Controller與
  Domain均未修改。
- 本輪開始記錄的18個Domain／raw Flip／Card／Homepage protected SHA-256
  全部MATCH。`cardGyroFloat.js`另以Task 5 ownership、Task 6 Files清單與
  pre-Task-6 LastWriteTime驗證未觸碰；目前SHA-256為
  `D5BC3C73A833D5D27B95957607E02D2D5C2E9B9C428FFAF93CA9EDD13463C770`。
- fixture controls只存在`tests/manual/**`，沒有table、deck、drag、swipe、
  discard或舊Task 9 gameplay。
- 未執行Gyro Task 7、Premium Task 7、Premium Task 8或原Task 9。

## Gyro Float Task 7 — Implementation QA and Cross-platform Device Certification Gate

**日期：** 2026-07-29  
**Implementation：** PASS  
**Cross-platform Device Certification：** PENDING  
**規則：** 缺少 iPhone Safari 或 Android Chrome 任一真機證據時，
Certification 保持 PENDING；不得以桌面模擬取代真機，亦不因此把已通過
automated／browser／performance／scope gates 的 Implementation 標為
BLOCKED。

### RED → GREEN QA Gate

- RED：先加入全部未勾選的 iPhone Safari、Android Chrome、Desktop、
  Reduced Motion、visibility、orientation、permission、performance、
  scope 與 hash matrix；五個 canonical evidence 檔均不存在。
- GREEN：完成所有不依賴指定真機的 automated、syntax、browser、
  performance、scope、hash、responsive 與 visual gates；iPhone Safari
  與 Android Chrome 維持 PENDING，不偽造真機 PASS。

| Gate | 實際證據 | 結果 |
|---|---|---|
| Full automated | `npm.cmd test`：195/195、0 failure／skipped／todo | PASS |
| Gyro Motion | 17/17 | PASS |
| Orientation Source | 27/27 | PASS |
| Gyro Float runtime | 30/30 | PASS |
| Motion integration | 17/17 | PASS |
| Raw Flip + Pointer Tilt | 18/18 | PASS |
| Card／Home／Controller | 33/33 | PASS |
| Node syntax | 42 個 `.js/.mjs`，0 failure | PASS |
| Browser Console | Codex In-app Browser 0 errors／warnings | PASS |
| Network | Homepage、fixture、CSS、JS、JSON、SVG、GSAP 共 19/19 HTTP 200 | PASS |
| Desktop Chrome | `150.0.7871.182`；Homepage／fixture JS runtime 載入成功 | PASS |
| Desktop Edge | `150.0.4078.105`；Homepage／fixture JS runtime 載入成功 | PASS |
| Reduced Motion | Gate=`reduced`、sensor=false、Float/Tilt neutral、Face可讀 | PASS |
| Scope／dependency | 無 fixture→production import、Canvas、WebGL、新dependency | PASS |
| Protected hash | 10/10 與 Task 開始前一致 | PASS |
| iPhone Safari | 無 HTTPS 真機證據 | PENDING |
| Android Chrome | 無 HTTPS 真機證據 | PENDING |

### Final Architecture and Ownership

```text
.card-root                       positioning / perspective
├── .card-contact-shadow         tabletop-plane shadow
└── .card-lift                   intentional lift / Flip lift
    └── .card-float              Idle Y/Z + combined rotateZ
        └── .card-tilt           Pointer / Gyro rotateX/Y
            └── .card-inner      Flip rotateY 0/180deg
```

- `cardView.js`實際 append順序為
  `inner → tilt → float → lift → root`；Contact Shadow是root的獨立 sibling。
- `cardGyroFloat.js`只寫Float、Tilt與additive shadow variables；不寫Root、
  Lift或Inner。
- `cardTilt.js`只寫Tilt；`cardAnimations.js`只以Inner完成Flip並由Lift處理
  intentional lift。Transform ownership未漂移。

### Motion Bounds and Sensor Math

| Output | 驗證限制 |
|---|---:|
| Gyro rotateX | `±2deg` |
| Gyro rotateY | `±3deg` |
| Gyro rotateZ | `±0.45deg` |
| Idle translateY | `±2px` |
| Idle translateZ | `±1.25px` |
| Idle rotateZ | `±0.12deg` |
| Combined rotateZ | `±0.6deg` |
| Shadow parallax X | `±1.5px` |
| Shadow parallax Y | `±0.75px` |

pure model focused tests重新驗證：

- 第一筆合法sample建立neutral baseline。
- relative beta／gamma與`0/90/180/270` screen axes mapping。
- `1.25deg`連續soft dead zone。
- `180ms` time-based exponential low-pass；單步`deltaMs`最多`50ms`。
- alpha shortest-angle正確處理`359 ↔ 0`，gain為`0.015`。
- alpha invalid／unavailable／anomaly只停Gyro Z，X/Y保持可用。
- 極端正負sample仍被hard clamp；所有snapshot finite且frozen。

### Permission, Modes, Arbitration, and Suspension

Browser development fixture逐一執行：

| Scenario | Status | Sensor | Start |
|---|---|---:|---|
| granted | granted | true | ready |
| denied | denied | false | ready |
| not-required | not-required | true | ready |
| unsupported | unsupported | false | ready |
| insecure | insecure | false | ready |
| error | error | false | ready |
| reduced | reduced | false | ready |

- 所有permission結果都不阻擋start；Homepage沒有新增Gyro或permission
  button。
- `stable`、`pointer-idle`、`gyro-idle`、`idle-only`四種mode table為
  30/30 runtime tests的一部分。
- Pointer／Gyro在任一mode只有一個Tilt writer。
- `suspend("flip")`約120ms回neutral；最後reason才允許約260ms resume。
- `flip + drag`巢狀reason中，移除flip後drag仍保持suspension。

### Motion-aware Flip

`390 × 844` slow fixture實測：

1. synthetic Gyro開始時Float／Tilt／Parallax為非neutral。
2. raw Flip前Float與Tilt均為identity。
3. canonical Edge capture的Inner matrix相當於約`93.46deg`；
   Float／Tilt維持identity，Card為`257.39 × 343.19px`、ratio `0.75`，
   兩面`backface-visibility:hidden`。
4. `speed=0.1`的raw wall duration為`7010ms`，等價standard path約
   `701ms`；最終Inner為`180deg`、Controller為`cardFront`。
5. wrapper與raw settle差約`0.1ms`，沒有等待260ms resume才完成；
   resume後Float／Tilt／Parallax平滑恢復。
6. Task 6與focused regression均確認快速連點只建立一條raw timeline。

### Lifecycle and Reduced Motion

- hidden：production Orientation Source emit `status:hidden`、detach sensor
  與timeout；compositor停止scheduler、neutralize Float／Tilt／Parallax，
  不改Inner的`180deg`。
- visible：emit `visibility-resume`、reset model、等待第一筆合法sample建立
  新baseline，再以260ms恢復；不重用hidden前角度。
- orientation change：同樣recalibrate，第一筆sample neutral。
- sensor timeout：切`idle-only`；sensor resume重新baseline。
- repeated hidden／visible維持單一scheduler；destroy後late event無write。
- `prefers-reduced-motion: reduce` browser實測Float與Tilt identity、
  `sensorAllowed=false`、Question Face保持可讀。

### Performance Audit

- 100個sensor samples只更新model target，仍只有一個scheduler callback，
  不建立GSAP timeline或sample tween。
- active tick只使用`gsap.set()`；程式掃描確認tick沒有`querySelector`、
  `getBoundingClientRect`、Canvas或WebGL。
- `gsap.to()`只用於120ms suspend與260ms resume transition，不在sensor
  handler或每frame建立。
- 10秒`1440 × 900` synthetic active-card檢查前後皆為84個DOM nodes；
  Card `270 × 360px`、Float／Tilt／Parallax、mode與overflow全部一致。
- hidden、reduced、disabled、destroyed均有停止scheduler的focused tests。
- Homepage bootstrap tests與實際DOM都確認三張decorative Cards沒有motion
  runtime或永久loop。

### Responsive, Browser, and Homepage Regression

| Viewport | 驗證結果 |
|---|---|
| `320 × 568` | Homepage三張Card；CTA `496–544px`完整可見；fixture Card `249.59 × 332.78px`；overflow 0 |
| `390 × 844` | Homepage三張Card、CTA `766–820px`、Back／Face／motion／Flip清楚；overflow 0 |
| `768 × 1024` | Homepage三張Card；fixture Card `270 × 360px`；overflow 0 |
| `1440 × 900` | `.screen`置中且寬`960px`；Homepage三張Card；fixture Card `270 × 360px`；overflow 0 |

Homepage仍保留`STORIES WE NEVER ASKED`、「我們還沒聊過」、三行文案、
三張shared Card、「開始對話」與Editorial Tabletop。正式頁面只有既有CTA，
沒有Card Back／Edge／Question Face／Flip／上一題／下一題／Gyro toggle；
上述controls只存在`tests/manual/**`。

### Production, Fixture, Scope, and Hash Gate

- production source對`tests/manual/**`、fixture或screenshots的imports為0。
- `package.json`未新增dependency；GSAP仍是本地`3.12.5`。
- 沒有新增table、drag、swipe、discard、gameplay、Reduced Flip binding、
  Canvas、WebGL或第三方Gyro library。
- Questions、Shuffle、GameState、Reducer、Store、Session與Controller
  semantics未修改。

Protected SHA-256：

```text
0B9D63B50016DA7E51EC44617883FCD325F06007B52B22191D789D76E100727D  data/questions.json
6E4725599F69BBF9E81B9E79EE5483D8DB3E6B8CF61E25A00704D68D31BE5251  src/data/questionSchema.js
51C9DD4C4741CFE3973396FE84056AD298E1CCE4F1C2CFF8271C5B75E8540081  src/data/questionRepository.js
2CDBBFF6231D90E78CCFA516E1CD7A6C1A03F7DD38C1F958F7E15EFDD47CED85  src/state/shuffle.js
2CACD3A20D5E7A113C756F833E1D9A90771C9A00FBDD37CE14EF80D06C2398A2  src/state/gameState.js
52CDB0896A739D1FC7A49082692EC72A1C601F1675A4674F16E266635311307B  src/state/gameReducer.js
0A89FE6903024C75C41CEF6D132BB857699A8CD48638BACB9D9EC3EA8D6FCD11  src/state/selectors.js
C31DDCA6E7F62AD8910523B16A622779069EB5FEC279D8E6673950ED7C7B6B2C  src/state/gameStore.js
5E36148CEA4630F42B921B7CAA7AF3D143A515A474C39EF587B4D667C0759C76  src/state/localGameSession.js
7C1F87B5694FC8B53B50A43E02BE25883EAAEC0A299BE4E7FD1A0F5B8AAEB897  src/controllers/gameController.js
```

### Canonical 390 × 844 Evidence

- [x] `tests/manual/screenshots/2026-07-28-premium-gyro-neutral-390x844.png`
- [x] `tests/manual/screenshots/2026-07-28-premium-gyro-left-390x844.png`
- [x] `tests/manual/screenshots/2026-07-28-premium-gyro-right-390x844.png`
- [x] `tests/manual/screenshots/2026-07-28-premium-gyro-flip-edge-390x844.png`
- [x] `tests/manual/screenshots/2026-07-28-premium-gyro-final-390x844.png`

五檔均為真正PNG signature `89 50 4E 47 0D 0A 1A 0A`，尺寸均為
`390 × 844`。Browser API原始截圖bytes為JPEG；只在這五個canonical
evidence檔進行PNG格式轉存，畫面內容與尺寸未更動。

### Cross-platform Device Certification

- iPhone Safari：PENDING。尚缺HTTPS真機的granted／denied、自然持握、
  X/Y/Z、clamp、dead zone、Flip、orientation、visibility與Reduced
  Motion證據。
- Android Chrome：PENDING。尚缺HTTPS真機的valid sample、
  no-static-request／no-sample fallback、自然持握、X/Y/Z、Flip、
  orientation與visibility證據。
- `Cross-platform Device Certification: PASS`只有兩支真機matrix都完成
  才能更新；正式release／Final QA仍須等待該狀態。

### Task 7 Scope Gate

- Gyro Float Implementation：PASS。
- Cross-platform Device Certification：PENDING。
- 未執行Premium Task 7、Premium Task 8或原conversation-card-game
  Task 9。
- 未執行Git init、branch、commit、push或worktree。

## Premium Task 7 — Reduced-Motion Flip and Animation Port Binding

**日期：** 2026-07-29  
**Implementation：** PASS  
**Cross-platform Device Certification：** PENDING  
**標準路徑：**
`http://localhost:4173/tests/manual/premium-card-visual-fixture.html?state=flip&question=11&motion-preference=standard`  
**Reduced 路徑：**
`http://localhost:4173/tests/manual/premium-card-visual-fixture.html?state=flip&question=11&motion-preference=reduced`

### TDD 與 Automated Verification

| Gate | 結果 |
|---|---|
| RED | `node --test tests/reducedMotion.test.mjs` 以 `ERR_MODULE_NOT_FOUND` 證明 production module 尚未存在 |
| Task 7 focused | `tests/reducedMotion.test.mjs` 18/18 PASS |
| Reduced／Tilt／Controller | 38/38 PASS |
| Animation／Gyro／Controller regression | 137/137 PASS |
| Full regression | `npm.cmd test` 213/213 PASS，0 failure／skipped／todo |
| Syntax | `reducedMotion.js`、fixture、fake GSAP 與相關 JS/MJS 全部 PASS |

Automated contracts：

- 每次呼叫 `flipCard()` 都即時讀取 `motionQuery.matches`，標準與 reduced
  preference 可在兩次操作間切換。
- 兩條策略共用 Controller 的 `REVEAL_STARTED → flipCard() →
  REVEAL_COMPLETED` lifecycle；reduced path 不建立第二套 Domain action。
- active operation 期間的重複呼叫共用同一個 Promise，不會建立平行
  timeline。
- `finishImmediately()` 同步殺掉 binding 所有 Card tween、套用唯一合法
  Question Face end state，並讓 active Promise settle。
- card-level binding 只公開 `flipCard` 與 `finishImmediately`；fixture 證明
  它可組入既有九方法 `AnimationContext`，不新增空的 production
  animation stubs。

### Reduced-Motion Timeline

| 階段 | 時間 | 視覺與狀態 |
|---|---:|---|
| Fade out | `0–60ms` | Card Back surface opacity `1 → 0` |
| Invisible orientation switch | `60ms` | `.card-inner` 直接設為 `rotateY(180deg)`；Question Face opacity仍為0 |
| Fade in | `60–140ms` | Question Face surface opacity `0 → 1` |
| Final state | `140ms` | 兩個surface opacity回1，依 `backface-visibility:hidden` 只顯示Question Face |

Reduced path 不執行大角度 3D sweep、Lift、Tilt、Idle Float、Gyro、
Shadow Parallax或floating shadow；GameState與Controller流程與標準路徑
完全相同。

### Browser QA — 390 × 844

| Checkpoint | 實測 |
|---|---|
| Standard neutralization | Flip request到raw animation start `124ms` |
| Standard raw Flip | `703ms`，最終 `.card-inner = rotateY(180deg)` |
| Standard Motion resume | wrapper phase為`resuming`，Float／Tilt重新取得既有Gyro／Idle presentation |
| Reduced duration | fixture timestamp實測 `142.1ms` |
| Reduced final | Controller狀態`cardFront`、Question Face清楚、無鏡像／穿透 |
| Reduced spatial layers | Lift、Float、Tilt皆identity；Contact Shadow維持resting值 |
| Layout | Card `257.39 × 343.19px`；viewport horizontal overflow `0` |
| Console | Standard、Reduced、Homepage均0 errors／0 warnings |

### Homepage Regression

- `390 × 844` 保持3張 `aria-hidden="true"` shared decorative Card Back。
- `button[data-action="start"]` 仍為原生按鈕，文案維持「開始對話」。
- Editorial Tabletop、首頁文字、Hero與CTA未修改；horizontal overflow為0。
- Homepage沒有建立Gyro runtime、Reduced fixture dataset或正式gameplay
  binding。

### Screenshot Evidence

- [x] `tests/manual/screenshots/2026-07-28-premium-reduced-question-face-390x844.png`

檔案為真正PNG signature `89 50 4E 47 0D 0A 1A 0A`，尺寸為
`390 × 844`，顯示Reduced Motion完成後的Level 3 Question Face。

### Scope Gate

- Premium Task 7 Implementation：PASS。
- Gyro Float Implementation：PASS。
- Cross-platform Device Certification：PENDING；不阻擋本Task
  Implementation PASS，正式release／Final QA前仍須iPhone Safari與
  Android Chrome真機都PASS。
- 未建立Premium Task 8的最終整合、正式Gameplay Scene、Deck、Drag、
  Swipe、Discard或原conversation-card-game Task 9功能。
- 未修改Question schema、questions.json、shuffle、GameState、Reducer、
  Store、Session或GameController public contract。
- 未執行Git init、branch、commit、push或worktree。

## Premium Task 8 — Responsive, Cross-Browser, Performance, and Visual QA Gate

**日期：** 2026-07-29  
**Premium Task 8：** PASS  
**Premium Card Implementation：** PASS  
**Gyro Float Implementation：** PASS  
**Cross-platform Device Certification：** PENDING  

本次依最新核准規則判定：automated、browser、performance、accessibility
與visual gates通過時，Premium Task 8與Premium Card Implementation可
標記PASS；缺iPhone Safari或Android Chrome真機證據時，Release Device
Certification維持PENDING，不把Implementation誤標為BLOCKED。

### Final Architecture Audit

```text
.card-root                       positioning / perspective
├── .card-contact-shadow         tabletop-plane contact shadow
└── .card-lift                   intentional / Flip lift
    └── .card-float              Idle Y/Z + combined rotateZ
        └── .card-tilt           Pointer / Gyro rotateX/Y
            └── .card-inner      Flip rotateY 0/180deg
                ├── .card-back
                ├── .card-question-face
                └── 4 × .card-edge
```

- DOM逐層parent audit全部MATCH；每張Card只有一個Shadow、Lift、Float、
  Tilt、Inner、Back與Question Face，以及四個Edge。
- `.card-root` perspective=`1100px`、aspect-ratio=`3 / 4`；
  `.card-inner` preserve-3d。
- Card Back與Question Face均為
  `backface-visibility:hidden`及`-webkit-backface-visibility:hidden`。
- State沒有browser／GSAP／presentation token；Animations沒有Reducer、
  Session、Repository或GameController import。

### Automated, Syntax, and Boundary Gates

| Gate | 結果 |
|---|---|
| Full regression | `npm.cmd test`：213/213 PASS，0 failed／skipped／todo |
| Production syntax | Card UI、Home、Flip、Tilt、Gyro、Orientation、Reduced、Controller共11個module全部`node --check` PASS |
| Production fixture scan | `index.html`、`src/**`、`styles/**`、`package.json`沒有`tests/manual`或fixture global import |
| Asset/dependency | package無額外dependency；GSAP仍為本地3.12.5 |
| Static asset budget | assets內沒有raster、video或外部font；texture為CSS／SVG且static |
| Forbidden render tech | 無Canvas、WebGL、backdrop-filter、animated grain或background attachment fixed |

### Responsive Homepage Matrix

| Viewport | Front Card CSS width | `.screen` | CTA | Horizontal overflow |
|---|---:|---:|---|---:|
| `320 × 568` | `195.953px` | `320px` | `280 × 48px`，bottom `544px` | `0` |
| `390 × 844` | `240px` | `390px` | `296 × 54px`，bottom `820px` | `0` |
| `768 × 1024` | `330px` | `768px` | `296 × 54px`，bottom `1000px` | `0` |
| `1440 × 900` | `330px` | `960px` | `296 × 54px`，bottom `876px` | `0` |

- 四個viewport均保留英文副標、中文主標、三行文案、三張shared Card
  Back與「開始對話」。
- 三張Hero Card均`aria-hidden="true"`、無tabindex、Float/Tilt identity；
  Homepage沒有motion fixture或scheduler。
- Production首頁只有一個button「開始對話」；不存在Card Back、Edge、
  Question Face、Flip、上一題、下一題、Gyro或Reduced controls。

### Card Back and Question Face

| Checkpoint | 結果 |
|---|---|
| Shared Card geometry | `257.39 × 343.19px`，ratio `0.75`，overflow `0` |
| Card Back | Navy `rgb(10,32,53)`、雙金框、四角、品牌、英文副標、texture、4 edges與rest shadow可見 |
| Question Face | Warm Ivory `rgb(247,242,232)`、Number、Category、Question、Divider、Level、5 SVG Stars、Guide、Brand Mark與Navy border完整 |
| Stars | Level 1／3／5與20題mapping一致；5個SVG均`aria-hidden=true`，文字label為「難度 n，共 5 級」 |
| 20題matrix | `20/20` PASS；Level 1–5各4題，全部content inside且順序無重疊 |
| Long sample | 53字、320px context、18px／28.8px line-height；無scroll overflow且Question與Divider不重疊 |

### Standard and Reduced Motion

Standard motion-aware path：

- Chrome：neutral `126.9ms`、raw Flip `702.1ms`。
- Edge：neutral `125.6ms`、raw Flip `702.5ms`。
- `0deg → 86.07deg Edge capture → 180deg`；Edge capture時Float與Tilt
  identity、Lift `y=-4px / z=20px`，Card尺寸保持不變。
- backface均hidden，沒有鏡像／穿透；final opacity `[1,1]`，
  Controller為`cardFront`。
- 10次平行rapid click只建立1次fixture Flip，最後仍為180deg。

Reduced path：

- Live media query `no-preference → reduce`不reload時，Chrome／Edge下一次
  operation均選擇`reduced`；`reduce → no-preference`下一次均選擇
  `standard`。
- Warm browser實測Chrome `146.4ms`、Edge `145.8ms`；Unit contract固定
  `60ms fade-out + 80ms fade-in`。
- Cold reduced page的Lift／Float／Tilt均identity、Contact Shadow維持rest
  state；無90deg sweep、Edge Moment、Gyro、Idle Float或Parallax。
- Question、ARIA、DOM children、Card geometry與standard path一致；
  final opacity `[1,1]`。

### Gyro and Lifecycle Regression

- Bounds維持：X `±2deg`、Y `±3deg`、Gyro Z `±0.45deg`、
  Idle Y `±2px`、Idle Z `±1.25px`、Idle Z rotation `±0.12deg`、
  combined Z `±0.6deg`、Shadow X `±1.5px`、Shadow Y `±0.75px`。
- Pointer／Gyro保持單一Tilt writer；Gyro Z與Idle Z只由Float layer輸出。
- Hidden會停止scheduler並neutralize；Visible與orientation change等待新
  baseline；timeout轉Idle fallback；recovery重新校準；destroy後無late
  writes。
- 本Task不新增或擴充Gyro功能。

### Cross-Browser and Safari Static Audit

| Browser | Version | Result |
|---|---|---|
| Google Chrome | `150.0.7871.182` | Homepage、Back、Face、Edge、Standard、Reduced、runtime preference、focus、console、network PASS |
| Microsoft Edge | `150.0.4078.105` | Homepage、Back、Face、Edge、Standard、Reduced、runtime preference、focus、console、network PASS |
| Mozilla Firefox | system `152.0.6` | Playwright所需Juggler transport不受system build支援，因此未宣稱browser QA |
| Desktop Safari | Windows環境不可用 | 未驗證 |

iOS static contract：

- Card surface具`-webkit-backface-visibility:hidden`。
- Inner與3D layers具`-webkit-transform-style:preserve-3d`。
- Static audit不能替代iPhone Safari真機的閃面、Edge、鏡像或compositor
  certification。

### Performance and Stability

| Gate | Evidence |
|---|---|
| Chrome drawing layers | `11`；CDP總layer records `18`，其中7層為non-drawing scaffolds |
| Warm measured frames | 3次Flip、147幀；平均約`16.68ms` |
| Long frames | `>50ms = 0/147`，比例`0%` |
| Maximum measured frame | `16.8ms` |
| Long Task observer | `0` |
| DOM stability | 10秒前後均`84` nodes、Card subtree均`49` nodes |

Headless compositor首輪warm-up曾出現單一非Long Task frame gap；正式gate先
執行一次warm-up，再採三次穩定樣本。Production code沒有performance
observer或QA RAF；這些量測只存在臨時測試頁。

Static／automated evidence另外確認：

- Homepage沒有motion runtime，三張decorative Cards沒有scheduler。
- Active Card只有一個scheduler callback；sensor events只更新target。
- Tick沒有querySelector、layout read或timeline creation。
- Hidden、Reduced、Disable與Destroy都停止scheduler。
- Tabletop與Card texture均static，不使用大型raster dependency。

### Accessibility and Fixture Boundary

- Chrome／Edge以Tab第一個focus落在原生CTA；focus outline為
  `2px solid`。
- Hero cards為純裝飾且不進Tab；Question Face stars只提供單一可讀
  difficulty label。
- Question使用`textContent`；Reduced Motion不移除資訊或改DOM order。
- 所有Card Back／Edge／Question／Flip／Previous／Next／Synthetic
  Gyro／Reduced controls只存在`tests/manual/**`。
- Production沒有fixture import或controls。Fixture補上既有
  `conversation-mark.svg` favicon後，已消除可重現的
  `/favicon.ico` 404；此修正不進入production。

### Canonical Screenshot Evidence

- [x] `tests/manual/screenshots/2026-07-28-premium-tabletop-background-390x844.png`
- [x] `tests/manual/screenshots/2026-07-28-premium-card-back-390x844.png`
- [x] `tests/manual/screenshots/2026-07-28-premium-card-edge-static-390x844.png`
- [x] `tests/manual/screenshots/2026-07-28-premium-question-face-390x844.png`
- [x] `tests/manual/screenshots/2026-07-28-premium-flip-back-390x844.png`
- [x] `tests/manual/screenshots/2026-07-28-premium-flip-edge-390x844.png`
- [x] `tests/manual/screenshots/2026-07-28-premium-flip-face-390x844.png`
- [x] `tests/manual/screenshots/2026-07-28-premium-reduced-question-face-390x844.png`
- [x] `tests/manual/screenshots/2026-07-28-premium-home-320x568.png`
- [x] `tests/manual/screenshots/2026-07-28-premium-home-390x844.png`
- [x] `tests/manual/screenshots/2026-07-28-premium-home-768x1024.png`
- [x] `tests/manual/screenshots/2026-07-28-premium-home-1440x900.png`

12檔均為真正PNG signature `89 50 4E 47 0D 0A 1A 0A`，尺寸與檔名
viewport全部一致。

### Device Certification and Handoff

- iPhone Safari：PENDING；尚缺HTTPS真機的Card backface／Edge／mirror、
  Gyro permission、orientation、visibility與Reduced Motion證據。
- Android Chrome：PENDING；尚缺HTTPS真機的touch、Gyro sample／fallback、
  orientation、visibility、shadow與流暢度證據。
- 正式release／Final QA前，兩個真機matrix都必須PASS，才能更新為
  `Cross-platform Device Certification: PASS`與`Release Certified`。
- Premium Tasks 1–8：PASS。
- Premium Card Implementation：PASS。
- 原conversation-card-game Implementation Plan恢復點仍為原Task 9；
  本Task沒有執行或建立Task 9任何Gameplay工作。
- 未執行Git init、branch、commit、push或worktree。
