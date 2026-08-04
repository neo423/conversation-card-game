# conversation-card-game 產品與技術設計規格

**專案名稱：** `conversation-card-game`  
**產品名稱：** 我們還沒聊過  
**英文副標：** Stories We Never Asked  
**規格日期：** 2026-07-27  
**目標版本：** v1 單機手機共用模式  
**狀態：** 已核准；2026-07-29 修訂為 Gesture-first 正式 Gameplay 契約

## 1. 文件目的

本文件定義第一版產品範圍、互動流程、視覺方向、動畫行為、資料格式、狀態邊界、程式模組與驗收標準。實作者應能依本文件建立第一版，而不需要自行補決定核心產品行為。

第一版的核心價值是讓同一空間內的使用者輪流使用一支手機，以接近實體卡牌的節奏進行對話。產品不是測驗、計分或文字輸入工具；「回答」發生在線下對話中，網站不記錄答案。

## 2. 成功定義

第一版完成時必須符合以下結果：

1. 使用者先看到完整品牌首頁，只有點擊「開始對話」後才進入牌桌。
2. 牌桌依序提供牌堆進場、實體感洗牌、抽卡、3D 翻面、口頭回答，再以左右滑動或拖曳讓目前卡牌離場並補入下一張。
3. 題目在一次牌局內不重複；20 題用完後顯示本輪結束狀態。
4. 主要流程採 Gesture-first：卡背以 Tap/Click 翻面，問題面以 Swipe/Pointer Drag 離場；桌面鍵盤以 Enter/Space 與 Left/Right 提供完整等價操作，不顯示常駐的「下一題」或「重新洗牌」按鈕。
5. 手機直向是主要體驗；桌面瀏覽器維持單一卡牌焦點，內容容器最大寬度為 `960px`。
6. 題庫、領域狀態、動畫與 DOM 操作各自獨立。
7. 未來可用遠端 session 取代本機 session，而不需重寫畫面渲染、手勢或卡牌動畫。

## 3. 版本範圍

### 3.1 v1 包含

- 品牌首頁
- 單機牌桌
- 本地 JSON 題庫，共 20 題原創示範題
- 一支裝置輪流使用
- 牌堆進場、洗牌、抽卡、翻牌、滑走與補位動畫
- Tap/Click、左右 Swipe 與 Pointer Drag
- Card Back 的 Enter/Space 翻面，以及 Question Face 的 Left/Right 離場
- 低干擾 `•••` secondary menu 中的「重新洗牌」能力
- 牌堆耗盡狀態
- 基本鍵盤操作、焦點樣式與 reduced-motion 支援
- 手機優先響應式版面

### 3.2 v1 明確不包含

- 多人連線與同步
- QR Code 房間
- 帳號與登入
- 收藏
- 錄音
- AI 追問
- 後端
- 資料庫
- 商城
- 付費功能
- 答案文字輸入、保存或分析
- 計分、勝負、倒數計時與排行榜
- 題庫管理後台
- 離線安裝、PWA 與推播
- 社群分享與分析追蹤

以上項目不得以「先埋空介面」的方式加入第一版。唯一保留的是 session/state 介面邊界，供未來多人模式替換資料來源。

## 4. 使用情境與核心流程

### 4.1 主要使用情境

兩人或多人坐在同一空間，共用一支手機。當卡牌正面顯示問題後，由目前拿著手機的人或團體決定誰回答。網站不指定玩家身份，也不要求輸入回答。

### 4.2 完整流程

```text
首頁
→ 點擊「開始對話」
→ 牌桌淡入、牌堆進場
→ 點擊牌堆開始洗牌
→ 洗牌完成
→ 再次點擊牌堆抽一張
→ 抽出的卡牌以卡背朝上移到閱讀位置
→ 點擊卡牌進行 3D 翻面
→ 顯示星級、Level、分類與問題
→ 使用者口頭回答
→ 左右 Swipe／Pointer Drag 滑走卡牌；鍵盤可按 Left／Right
→ 下一張從牌堆補到閱讀位置
→ 點擊卡牌翻面並繼續
```

第一張需要使用者先點擊牌堆抽取；之後目前卡牌完成離場後，下一張自動補位到閱讀位置，仍保持 Card Back 朝上，等待使用者以 Tap/Click 或 Enter/Space 主動翻面。這個規則避免每題都要再次點擊牌堆，也保留翻牌儀式感。

### 4.3 點擊牌堆的語意

牌堆依目前狀態執行唯一動作：

| 狀態 | 點擊牌堆結果 |
|---|---|
| 尚未洗牌 | 開始洗牌 |
| 已洗牌、尚未抽第一張 | 抽第一張 |
| 已有目前卡牌 | 不執行動作；閱讀位置的卡牌是主要操作目標 |
| 洗牌或轉場中 | 不執行重複動作 |
| 題庫已用完 | 不執行動作；顯示本輪結束狀態，並保留 `•••` secondary menu |

牌堆必須透過按鈕語意、輕微呼吸提示與輔助文字，讓初次使用者知道下一步。提示文案依狀態為「點一下洗牌」、「再點一下，抽一張」。

### 4.4 Gesture-first 離場與下一張行為

- 只有 Question Face 可完成離場；Card Back 必須先透過 Tap/Click 或 Enter/Space Reveal。
- Touch 使用 Swipe left/right；桌面使用 Pointer Drag left/right；鍵盤使用 Left/Right Arrow。
- 正式 Gameplay 不顯示「下一題」、Previous／「上一題」或 Flip 控制按鈕，也不以隱藏 QA button 充當無障礙替代路徑。
- 卡牌完成離場後，該題移入 `drawnIds`，下一張自動由牌堆補位並保持卡背朝上。
- 如果沒有剩餘卡牌，轉入本輪結束狀態。

### 4.5 左右滑動行為

- Question Face 可水平拖動；Card Back 的主要 pointer intent 是 Tap/Click Reveal，任何超過 tap tolerance 的位移都不得略過題目，並回到 neutral。
- 水平位移達卡牌寬度的 25%，或水平速度達 `0.5 px/ms`，即可完成離場。
- 水平意圖成立條件為 `abs(deltaX) > 1.2 × abs(deltaY)`。
- 位移未達門檻時，以彈性動畫回到中央。
- 左滑向左離場，右滑向右離場；兩者在資料狀態上都代表完成目前題目並補入下一張。
- 移動少於 `10px` 視為點擊，可觸發翻牌，不得誤判為滑動。

### 4.6 Secondary actions 與「重新洗牌」

- 正式 Gameplay 不顯示常駐「重新洗牌」按鈕；牌桌只保留低干擾 `•••` secondary menu trigger。
- Secondary menu 負責承載「重新洗牌」，並預留「重新開始」與「回首頁」的產品位置；v1 未定義 Controller 能力的項目不得以無作用選項提前加入。
- 「重新洗牌」只在牌桌穩定狀態可用；動畫進行中停用或關閉 menu，避免狀態競爭。
- 選取「重新洗牌」後清除本輪的 `remainingIds`、`drawnIds` 與 `currentCardId`，將全部 20 題重新建立為新牌堆。
- 如果畫面上有目前卡牌，先以 `0.3s` 縮回牌堆，再開始完整洗牌動畫。
- 重新洗牌後題目可再次出現，但同一個新牌局內仍不可重複。

### 4.7 牌堆耗盡

第 20 張卡牌離場後：

- 牌桌中央顯示「這一輪，我們聊完了。」
- 次文案顯示「想再聊一次，可以重新洗牌。」
- `•••` secondary menu 仍可開啟並選取「重新洗牌」；不新增常駐主要按鈕。
- 不自動重啟，不自動回首頁。

## 5. 資訊架構與畫面

### 5.1 首頁

首頁只包含品牌、情緒文案、主要 CTA 與低調的卡牌視覺暗示，不加入功能選單或次要導覽。

固定文案：

```text
我們還沒聊過
Stories We Never Asked

有些故事，
我們認識了一輩子，
卻從來沒有問過。

開始對話
```

手機直向版面由上至下：

1. 上方留白與小型英文副標
2. 中文遊戲名稱
3. 三行主文案
4. 一組靜態疊牌品牌圖形
5. 底部主要 CTA

CTA 必須保持在安全區上方，使用 `padding-bottom: max(24px, env(safe-area-inset-bottom))`。

### 5.2 牌桌

牌桌分成下列穩定區域：

1. **上方資訊區：** 品牌小字、低干擾進度（例如 `11 / 20`）、目前操作提示與 `•••` secondary menu trigger。
2. **中央卡牌舞台：** 牌堆、active card、discard region 與結束狀態共用同一舞台，動畫可超出卡牌尺寸但不得造成頁面捲動。
3. **輔助提示區：** 只顯示簡短手勢／鍵盤提示與 accessible description，不建立 toolbar 或常駐 navigation button row。

手機直向不顯示瀏覽器頁面捲動；主要內容以 `100dvh` 配合安全區配置。當 viewport 高度小於 `620px` 時縮小垂直間距與卡牌寬度，不裁切問題文字、提示或 secondary menu trigger。

### 5.3 卡牌正面資訊順序

1. 上方：分類中文標籤
2. 星級：實心星與空心星，共五顆
3. Level 標籤，例如 `Level 3`
4. 中央：問題文字
5. 下方：低調的品牌抽象符號

星級必須同時提供圖形與文字，不可只靠顏色傳達難度。螢幕閱讀器標籤格式為「難度 3，共 5 級」。

## 6. 視覺設計系統

### 6.1 色彩

| Token | 色碼 | 用途 |
|---|---|---|
| `--color-navy-950` | `#061522` | 頁面最深背景 |
| `--color-navy-900` | `#0A2035` | 牌桌與卡背主色 |
| `--color-navy-700` | `#173B5B` | 次要深藍與邊界 |
| `--color-gold-500` | `#C5A45E` | 金色線條、星級、焦點 |
| `--color-gold-300` | `#DEC98F` | 柔和高光 |
| `--color-ivory-100` | `#F7F2E8` | 卡面與主要暖白 |
| `--color-ivory-200` | `#EEE5D6` | 暖白邊界 |
| `--color-ink` | `#10283E` | 卡面主要文字 |
| `--color-muted` | `#718092` | 次要文字 |

金色只用於細線、星級、短文字與焦點，不作大面積漸層。背景可使用非常低對比的徑向漸層，但不得出現閃粉、寶石或繁複宮廷紋樣。

### 6.2 字體

- 中文優先：`"Noto Serif TC", "Songti TC", "PMingLiU", serif`
- 英文與操作文字：`"Inter", "Noto Sans TC", system-ui, sans-serif`
- 第一版不依賴自建字型檔；可用系統字型回退，避免字型下載阻塞首屏。
- 問題文字使用襯線體，手機字級 `clamp(1.25rem, 5.2vw, 1.75rem)`，行高 `1.65`。
- 按鈕與狀態提示使用無襯線體，最小可讀字級 `14px`。

### 6.3 卡背

- 比例固定為 `3:4`。
- 深海軍藍底，外框為雙層 `1px` 金色細線。
- 中央圖形由兩個相對的對話弧線與一條連結線構成，使用原創 SVG。
- 卡背允許極低對比的線性紋理，但透明度不得超過 `8%`。
- 圓角使用 `18px`；viewport 寬度低於 `360px` 時使用 `16px`。
- 陰影以深色環境陰影為主，不使用發光金邊。

### 6.4 卡牌正面

- 暖白底與深藍文字。
- 外框使用單層細金線與暖白內邊界。
- 問題區至少保留卡面寬度 `12%` 的左右內距。
- 卡面頂部資訊不得搶過問題文字；分類、星級與 Level 合計不超過卡面高度的 `22%`。
- 問題超過三行時縮小字級，但不得低於 `18px`；20 題題庫須在 `320px` 寬 viewport 完整顯示。

### 6.5 尺寸與響應式

卡牌 CSS 尺寸：

```css
width: min(76vw, 330px);
aspect-ratio: 3 / 4;
```

- `320–479px`：單欄手機版面，卡寬上限受 viewport 高度共同限制。
- `480–899px`：加大周圍留白，卡寬上限仍為 `330px`。
- `900px` 以上：內容容器最大寬度 `960px`；牌桌中央保持單一卡牌焦點，不改成多欄。

觸控目標最小尺寸為 `44 × 44px`。

## 7. 動畫系統

### 7.1 動畫原則

- 使用 GSAP 3.12.5，於實作時以固定版本的本地 vendor 檔載入，避免 runtime CDN 依賴。
- 所有動畫透過 `animations/` 模組執行，UI 模組不得直接建立 GSAP timeline。
- 主要動畫只改變 `transform` 與 `opacity`；只有翻牌中點可切換一次預先定義的陰影，拖曳期間不得動畫陰影。
- 同一時間只允許一個主要轉場。Controller 在動畫 Promise 完成前鎖定衝突操作。
- 動畫結束必須清除暫時的 inline transform、`will-change` 與代理卡片。
- 動畫模組不得決定抽到哪一題，也不得直接修改領域 state。

### 7.2 牌堆代理層

題庫有 20 張牌，但畫面不建立 20 個持續存在的複雜卡面。牌堆使用最多 8 張視覺代理卡形成厚度與洗牌效果；目前卡牌則使用獨立的真實卡牌 DOM。

代理卡只負責視覺，不持有題目 ID。這可避免動畫層與題目資料綁定，也減少手機上的 DOM 與合成圖層數。

### 7.3 牌堆進場

預設總長 `0.9s`：

1. 8 張代理卡從舞台下方 `48px`、透明度 0 進場。
2. 每張延遲 `0.045s`，形成有重量的連續落桌感。
3. 最終位置落在 `x: -4px...4px`、`y: 0px...10px`、`rotation: -2deg...2deg`。
4. 使用 `power3.out`，最後一張以 `back.out(1.15)` 回彈。

### 7.4 洗牌

完整洗牌預設總長 `3.2s`，不得以隨機抖動代替：

1. **展開（0.35s）：** 8 張代理卡向上與左右展開，露出層次。
2. **第一次分組（0.4s）：** 奇數代理卡移到左側 `-52px`，偶數代理卡移到右側 `52px`，兩組各帶 `±4deg` 旋轉。
3. **第一次交錯（0.65s）：** 左右卡片以每張 `0.055s` 的 stagger 交替進中央，途中先略過中心再回收，並更新 z-order。
4. **回收（0.3s）：** 兩組壓回中央，代理卡保留 `0px...8px` 的垂直錯位。
5. **第二次分組與交錯（1.1s）：** 左右方向互換，以相同節奏再交錯一次，左右位置改為 `±44px`。
6. **疊回中央（0.4s）：** 所有代理卡回到穩定疊牌位置，最上層落下時帶 `2px` 的重量回彈。

分組與回收使用 `power2.inOut`，落桌使用 `power3.out`。動畫的細微差異來自預先定義的位移陣列，不使用每次完全隨機的旋轉，以確保可重現與容易測試。

### 7.5 抽卡

第一張抽卡預設總長 `0.75s`：

1. 最上層卡背上浮 `12px`，時間 `0.16s`。
2. 卡牌往玩家方向，也就是舞台中央偏下 `26px`，同時放大到閱讀尺寸。
3. 牌堆整體後退 `10px` 並縮小到 `0.96`，營造景深。
4. 卡牌以 `power3.out` 停在閱讀位置，保持卡背朝上。

後續補位使用相同路徑但總長縮短為 `0.62s`。

### 7.6 3D 翻牌

DOM 結構必須為：

```text
.card-scene          perspective
└── .card-inner      preserve-3d、rotateY
    ├── .card-back   backface hidden
    └── .card-front  backface hidden、預先 rotateY(180deg)
```

翻面總長 `0.65s`，`.card-inner` 從 `rotateY(0deg)` 到 `rotateY(180deg)`。在約 50% 角度時交換陰影方向，使卡牌有厚度感。動畫期間不替換問題文字；正面內容在翻牌前已存在 DOM 中。

### 7.7 下一張離場

- 手勢方向決定 `x` 為 viewport 寬度的 `±1.2` 倍。
- 離場旋轉為 `±10deg`，預設總長 `0.45s`，使用 `power2.in`。
- Left/Right Arrow 分別使用與左／右手勢相同的離場方向；不存在可見「下一題」按鈕的固定方向分支。
- 離場開始時，牌堆由 `scale: 0.96` 回到 `1`；離場完成後再執行補位動畫。
- 卡牌離場完成後才更新可見的目前題目，避免直接換字。

### 7.8 Reduced motion

當 `prefers-reduced-motion: reduce` 成立：

- 牌堆進場改為 `120ms` 淡入。
- 洗牌改為兩組卡片各一次 `8px` 水平位移與 `150ms` 淡入淡出，總長不超過 `450ms`。
- 抽卡、翻牌與離場改為 `150ms` 交叉淡入淡出，不執行大幅移動或 3D 旋轉。
- 狀態順序、操作鎖與資料結果必須和完整動畫相同。

## 8. 技術架構

### 8.1 採用方案

採用「純 reducer/store + session 介面 + controller 協調 + 被動 UI render + Promise 動畫」：

```text
JSON question data
        ↓
QuestionRepository
        ↓
LocalGameSession ── getState / subscribe / dispatch
        ↓
GameController ──── 協調 state transition 與動畫 Promise
      ↙     ↘
UI / gestures   Animation modules
```

未來多人版只需提供遵守相同公開介面的 `RemoteGameSession`。UI 與手勢只呼叫 Controller 的公開命令；Controller 只依賴 session snapshot、action dispatch 與動畫 Promise，不直接依賴本機陣列、WebSocket 或房間資料。

### 8.2 評估過的替代方案

#### 方案 A：純 reducer/store 與 session 介面（採用）

優點：

- 狀態轉移可用純函式測試。
- state 不持有 DOM 或 GSAP timeline。
- session 介面可由本機或遠端實作。
- 第一版只需一個 reducer、一個 store 與一個 session adapter，不引入額外事件匯流排。

代價：

- 比單一腳本多一些模組與事件名稱。
- Controller 必須明確處理動畫完成與錯誤復原。

#### 方案 B：單一 `Game` class 管理狀態、畫面與動畫

優點是初期檔案少、開發快速。缺點是多人同步時必須拆解 class，且動畫 callback 容易直接改資料，因此不採用。

#### 方案 C：完整事件匯流排與插件式架構

優點是擴充性高。缺點是第一版只有單一流程，會增加追蹤事件與除錯成本，屬於不必要複雜度，因此不採用。

### 8.3 Session 與 Controller 公開介面

Controller 只可透過以下介面存取牌局。`dispatch` 回傳 Promise，讓未來遠端 session 可等待伺服器確認；第一版 LocalGameSession 立即 resolve：

```js
/**
 * @typedef {Object} GameSession
 * @property {() => Readonly<GameState>} getState
 * @property {(listener: (state: Readonly<GameState>) => void) => () => void} subscribe
 * @property {(action: GameAction) => Promise<Readonly<GameState>>} dispatch
 */
```

UI 與手勢只可呼叫以下 Controller 介面：

```js
/**
 * @typedef {Object} GameController
 * @property {() => Promise<void>} enterTable
 * @property {() => Promise<void>} shuffle
 * @property {() => Promise<void>} draw
 * @property {() => Promise<void>} reveal
 * @property {(direction: 'left'|'right', source: 'gesture'|'button') => Promise<void>} discard
 * @property {() => Promise<void>} restart
 */
```

既有 `source: 'button'` 是已完成 Domain/Controller 的相容 token；在本修訂後只代表鍵盤等非 pointer gesture 的離場 intent，不代表或授權任何可見「下一題」按鈕。UI 不得據此建立 production navigation control。

第一版的 `LocalGameSession` 在瀏覽器記憶體中運作，不使用 Local Storage。未來的 `RemoteGameSession` 可把 action 送到房間伺服器並接收 snapshot；Controller 與 UI 的公開介面保持相同。

第一版 action 名稱固定為：

```text
ENTER_TABLE_STARTED / ENTER_TABLE_COMPLETED
SHUFFLE_STARTED / SHUFFLE_COMPLETED { order }
DRAW_STARTED / DRAW_COMPLETED { cardId }
REVEAL_STARTED / REVEAL_COMPLETED
DISCARD_STARTED { direction, source } / DISCARD_COMPLETED
RESTART_STARTED / RESTART_COMPLETED { order }
SESSION_FAILED { message }
```

### 8.4 State 模型

```js
/**
 * @typedef {'home'|'deckEntering'|'deckReady'|'shuffling'|'readyToDraw'|
 *   'drawing'|'cardBack'|'flipping'|'cardFront'|'discarding'|'complete'|'error'} GameStatus
 *
 * @typedef {Object} GameState
 * @property {GameStatus} status
 * @property {number[]} remainingIds
 * @property {number[]} drawnIds
 * @property {number|null} currentCardId
 * @property {number} cycle
 * @property {string|null} errorMessage
 */
```

規則：

- `remainingIds` 與 `drawnIds` 不得有重複 ID。
- `currentCardId` 不得同時出現在上述兩個陣列。
- `cardBack` 與 `cardFront` 都必須有 `currentCardId`。
- `complete` 必須同時滿足 `remainingIds.length === 0` 與 `currentCardId === null`。
- `cycle` 每次重新洗牌加 1，供未來遠端同步辨識牌局世代。
- state 不包含 DOM reference、GSAP instance、pixel position、drag distance 或 CSS class。

### 8.5 狀態轉移

| 目前狀態 | 命令 | 下一穩定狀態 |
|---|---|---|
| `home` | `enterTable` | `deckReady` |
| `deckReady` | `shuffle` | `readyToDraw` |
| `readyToDraw` | `draw` | `cardBack` |
| `cardBack` | `reveal` | `cardFront` |
| `cardFront` | `discard` 且尚有牌 | `cardBack` |
| `cardFront` | `discard` 且無牌 | `complete` |
| 任一非動畫中牌桌狀態 | `restart` | `readyToDraw` |

`deckEntering`、`shuffling`、`drawing`、`flipping` 與 `discarding` 是可觀察的互動鎖狀態，但不包含動畫細節。每個命令先轉入暫態，等待動畫完成後才進入下一穩定狀態。

### 8.6 洗牌演算法

- 使用 Fisher–Yates。
- 隨機來源以 `rng` 函式注入，production 預設使用 `Math.random`，測試傳入固定序列。
- 洗牌結果只由 state/session 層產生；動畫不改變順序。
- 抽牌使用 `remainingIds.pop()`，一次移除一個 ID。
- 同一輪內不得把 `drawnIds` 放回 `remainingIds`。

### 8.7 Controller 協調順序

以翻牌為例：

1. UI 呼叫 `controller.reveal()`。
2. Controller 檢查 selector `canReveal(state)`。
3. Controller dispatch `REVEAL_STARTED`，Session 將狀態改為 `flipping`。
4. UI render 更新 active card 的 `aria-disabled`、label 與輔助提示，但不替換卡面 DOM。
5. Controller 等待 `animations.flipCard()` 完成。
6. Controller dispatch `REVEAL_COMPLETED`，Session 將狀態改為 `cardFront`。
7. UI 公告問題已顯示並恢復允許的操作。

任何 UI handler 都不得自行依序呼叫多個 reducer action；跨 state 與動畫的流程只能由 Controller 執行。

### 8.8 動畫錯誤復原

- 每個動畫函式回傳 Promise。
- 動畫建立或執行失敗時，Controller 呼叫該動畫的 `finishImmediately()`，把元素放到該流程的最終視覺位置，再完成對應 state transition。
- 題庫載入或驗證失敗時進入 `error` 狀態，顯示「題目暫時無法載入，請重新整理頁面。」與「重新整理」按鈕。
- 重複點擊、動畫鎖期間的命令與不合法狀態命令直接忽略，不顯示錯誤 toast。

## 9. 建議檔案與資料夾結構

本階段只建立本規格檔；以下結構在規格核准後才建立：

```text
conversation-card-game/
├─ index.html
├─ assets/
│  ├─ icons/
│  │  └─ conversation-mark.svg
│  └─ vendor/
│     └─ gsap/
│        ├─ gsap.min.js
│        └─ LICENSE.txt
├─ data/
│  └─ questions.json
├─ src/
│  ├─ main.js
│  ├─ data/
│  │  ├─ questionRepository.js
│  │  └─ questionSchema.js
│  ├─ state/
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
│  │  └─ reducedMotion.js
│  └─ ui/
│     ├─ dom.js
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
│  ├─ questions.test.mjs
│  ├─ gameReducer.test.mjs
│  ├─ localGameSession.test.mjs
│  └─ gestures.test.mjs
└─ docs/
   └─ superpowers/
      ├─ specs/
      │  └─ 2026-07-27-conversation-card-game-design.md
      └─ plans/
```

各區責任：

- `data/`：純 JSON 題庫。
- `src/data/`：載入與驗證題庫，不知道牌局順序或 DOM。
- `src/state/`：牌局資料、純 reducer、selectors 與 session；不引用 GSAP 或 DOM。
- `src/controllers/`：把使用者 intent、state transition 與動畫 Promise 排成正確順序。
- `src/animations/`：只負責視覺轉場，輸入為 DOM element 與動畫參數。
- `src/ui/`：查找 DOM、掛載 shared card、渲染文字與操作狀態、分別綁定 entry/deck、pointer gesture、keyboard 與 secondary menu intent，並發布無障礙公告。
- `styles/`：依視覺責任拆分，避免單一巨型 CSS。
- `tests/`：使用 Node 內建 test runner 測試不依賴 DOM 的邏輯；手勢判定函式維持純函式。

## 10. 題庫規格

### 10.1 JSON schema

每題格式：

```json
{
  "id": 1,
  "category": "memory",
  "level": 1,
  "question": "最近有哪一個小瞬間，讓你忽然覺得今天很好？"
}
```

驗證規則：

- 根節點為陣列，第一版剛好 20 筆。
- `id` 為正整數且唯一。
- `category` 必須是下列六種之一：`memory`、`everyday`、`relationship`、`identity`、`values`、`future`。
- `level` 必須為 1 至 5 的整數，每個 level 剛好 4 題。
- `question` 為去除前後空白後仍非空的繁體中文文字，長度 12 至 60 個 Unicode 字元。
- 問題不得包含 HTML。
- 題庫載入後建立唯讀 lookup；UI 不直接 fetch JSON。

分類顯示名稱：

| category | 顯示名稱 |
|---|---|
| `memory` | 回憶 |
| `everyday` | 日常 |
| `relationship` | 關係 |
| `identity` | 自我 |
| `values` | 選擇 |
| `future` | 未來 |

### 10.2 星級格式

| level | 視覺文字 |
|---|---|
| 1 | `★☆☆☆☆ Level 1` |
| 2 | `★★☆☆☆ Level 2` |
| 3 | `★★★☆☆ Level 3` |
| 4 | `★★★★☆ Level 4` |
| 5 | `★★★★★ Level 5` |

### 10.3 第一版 20 題原創示範內容

以下題目為本專案原創示範，不從既有實體卡牌商品複製：

| id | category | level | question |
|---:|---|---:|---|
| 1 | everyday | 1 | 最近有哪一個小瞬間，讓你忽然覺得今天很好？ |
| 2 | memory | 1 | 小時候的你，最期待一天中的哪個時刻？ |
| 3 | relationship | 1 | 我做過哪件小事，曾經讓你覺得被放在心上？ |
| 4 | future | 1 | 如果明天多出一個完全空白的下午，你想怎麼度過？ |
| 5 | everyday | 2 | 最近有什麼習慣，正在悄悄改變你的生活？ |
| 6 | memory | 2 | 哪一種氣味，總能立刻把你帶回某段回憶？ |
| 7 | identity | 2 | 別人通常最先看見你的哪一面？那是真正的你嗎？ |
| 8 | relationship | 2 | 你希望身邊的人更常用什麼方式關心你？ |
| 9 | memory | 3 | 有哪一次告別，讓你後來更懂得珍惜相聚？ |
| 10 | identity | 3 | 你曾經努力成為哪種人，後來卻改變了想法？ |
| 11 | values | 3 | 當安心和冒險只能選一個時，你通常會怎麼選？ |
| 12 | relationship | 3 | 有什麼話你很少說出口，卻希望重要的人能明白？ |
| 13 | identity | 4 | 你身上哪個看似堅強的部分，其實最需要被理解？ |
| 14 | values | 4 | 你曾為了守住什麼，而願意承受別人的不認同？ |
| 15 | relationship | 4 | 我們之間有哪個時刻，曾讓你重新認識我？ |
| 16 | future | 4 | 如果不用證明自己，你會把接下來一年留給什麼？ |
| 17 | memory | 5 | 哪一段往事至今仍影響你接受愛或信任人的方式？ |
| 18 | identity | 5 | 你最害怕別人真正了解你的哪個部分？為什麼？ |
| 19 | values | 5 | 如果必須放下一個長久相信的答案，你最難放下什麼？ |
| 20 | future | 5 | 當你想像人生走到很遠以後，最希望我們沒有錯過什麼？ |

## 11. UI 與操作規則

### 11.1 DOM render 邊界

- `render(state)` 只更新文字、屬性、可見性、disabled 與 ARIA 狀態。
- render 不設定動畫中的 transform。
- 問題卡 DOM 在抽卡時一次建立正反兩面，翻牌時不重建。
- 洗牌代理卡由動畫 context 建立並回收，不進入題庫 render loop。

### 11.2 操作防護

- 所有操作在 handler 端與 session 端各驗證一次允許狀態。
- 動畫中牌堆、active card 與 secondary menu trigger 依元素語意設定 `disabled` 或 `aria-disabled="true"`。
- 不使用長按、雙擊或只有手勢才能完成的功能；Reveal 與 discard/next 均有鍵盤等價路徑。
- 目前卡牌設定 `touch-action: none`；牌桌垂直頁面不捲動，手勢只追蹤主動卡牌。

### 11.3 鍵盤與焦點

- 首頁 CTA、牌堆、active card 與 `•••` secondary menu trigger 都能以 Tab 聚焦；裝飾牌與 QA fixture controls 不進 production tab order。
- Enter/Space 對牌堆等同點擊；Card Back 上的 Enter/Space 等同 Reveal。
- Question Face 上的 Left/Right Arrow 分別對應左右離場並補入下一張；不使用隱藏按鈕提供此 fallback。
- Active card 是正式 interactive surface，使用 `tabindex="0"` 與可辨識的互動角色；`aria-label` 隨 Card Back／Question Face 狀態切換，`aria-describedby` 指向包含鍵盤操作說明的文字。
- 焦點外框使用 `2px` 金色實線與 `3px` 深藍 offset。
- 畫面轉入牌桌後焦點移到牌堆；新卡補位後焦點移到 active card；本輪結束後焦點移到 `•••` secondary menu trigger。

### 11.4 輔助公告

設置一個 `aria-live="polite"` 區域，只公告關鍵狀態：

- 「牌堆已洗好，可以抽一張。」
- 「已抽出卡牌，點擊翻面。」
- 「問題已顯示，難度 3，共 5 級。」
- 「本輪題目已全部完成。」

拖曳中的像素位移、每張代理卡移動與裝飾圖形不公告。

## 12. 效能與相容性

### 12.1 效能預算

- 穩定畫面中的牌堆代理卡不超過 8 張。
- 動畫期間的同時合成圖層不超過 12 個。
- 首次載入的自有 HTML、CSS、JS、JSON 與 SVG 合計目標小於 `180 KB` gzip；不含 GSAP vendor。
- 不載入照片、影片或大型點陣背景。
- 拖曳透過 `requestAnimationFrame` 或 GSAP quick setter 合併更新，不在每個 pointer event 讀寫 layout。
- 完整動畫在 iPhone 12、Pixel 6 或效能更高的實機上以 60fps 為目標，單幀超過 `50ms` 的比例不得高於採樣幀數的 `1%`；若未達標，優先減少代理卡與陰影，不縮短狀態鎖。

### 12.2 支援環境

驗收範圍：

- iOS Safari 最近兩個主要版本
- Android Chrome 最近兩個主要版本
- 桌面 Chrome、Edge、Safari、Firefox 最近兩個主要版本
- 直向 viewport 最小 `320 × 568`
- 桌面 viewport 驗收尺寸 `1440 × 900`

不承諾 Internet Explorer 或禁用 JavaScript 的功能體驗。

## 13. 測試策略

### 13.1 自動測試

使用 Node 內建 `node:test` 與 `assert`，不引入測試框架。

題庫測試：

- 剛好 20 題
- ID 唯一且為正整數
- category 合法
- level 1–5 各 4 題
- question 長度與禁止 HTML 規則

Reducer/session 測試：

- 合法狀態轉移
- 非法命令不改變 state
- 固定 RNG 可重現牌序
- 同一輪 20 次抽卡不重複
- current、remaining、drawn 三者互斥
- 最後一張離場後進入 `complete`
- restart 清空歷史、增加 cycle 並建立新順序
- 動畫 Promise 尚未完成時拒絕重複命令
- 動畫失敗時仍落在正確穩定狀態

手勢純函式測試：

- 小於 10px 判定為 tap
- 水平意圖比例判定
- 位移與速度任一達門檻即可離場
- 未達門檻回彈
- 方向判定正確

### 13.2 手動與視覺驗收

至少在 `320 × 568`、`390 × 844`、`768 × 1024`、`1440 × 900` 驗收：

- 首頁文案、CTA 與安全區
- 20 題均不溢出卡面
- 洗牌完整呈現兩次分組與交錯
- 快速連點不會抽出多張牌
- 翻牌中再次 Tap/Click、按 Enter/Space 或輸入方向鍵都不會直接換字
- Touch Swipe、桌面 Pointer Drag 與 Question Face 上的 Left/Right Arrow 都能完成離場與補位
- 滑動未達門檻會回彈
- `•••` secondary menu 的「重新洗牌」在有卡與結束狀態下都正確，且不出現常駐 reshuffle control
- reduced-motion 流程完整且無大幅 3D 動畫
- 鍵盤可依狀態聚焦「牌堆 → active card → `•••` secondary menu trigger」；Card Back 的 Enter/Space 與 Question Face 的 Left/Right 可完成主要流程，且每次穩定狀態只發布一次第 11.4 節對應的 aria-live 公告
- 切到背景分頁再返回後不會卡在半張牌狀態

## 14. 驗收標準

### 14.1 首頁

- 頁面顯示指定中英文名稱、三行文案與「開始對話」。
- 未點擊 CTA 前不顯示可操作牌桌。
- CTA 進入牌桌後不重新載入頁面。

### 14.2 牌桌與資料

- 進場後顯示帶 3:4 卡牌比例的疊牌。
- 點擊語意完全符合第 4.3 節。
- 每輪題目不重複，20 題結束後顯示結束狀態。
- 題目顯示正確分類、星級與 Level。
- 重洗後所有 20 題重新進入牌堆。

### 14.3 動畫

- 洗牌可辨認出展開、分組、交錯、回收、第二次交錯與疊回中央。
- 抽卡不是直接顯示問題；必須先出現卡背。
- 翻牌使用單一卡體的 3D rotateY，正反面沒有鏡像穿透。
- 任何有效 Swipe、Pointer Drag 或 Left/Right Arrow intent 都一定先讓目前卡牌離場，再補入下一張。
- 動畫層不決定或修改題目順序。

### 14.4 架構

- data、state、animations、ui 分屬不同資料夾。
- state 模組不 import DOM 或 GSAP。
- animation 模組不 import 題庫或 reducer。
- UI 不直接修改 `remainingIds`、`drawnIds` 或 `currentCardId`。
- 所有跨 state/animation 流程由 Controller 協調。
- LocalGameSession 符合第 8.3 節介面。

## 15. 實作順序建議

規格核准後，另行撰寫逐步實作計畫。建議里程碑順序如下：

1. 靜態基礎、視覺 tokens、首頁與牌桌骨架
2. 題庫 schema、載入與驗證
3. 純 reducer/store、selectors 與 LocalGameSession
4. Controller 與無動畫的完整功能流程
5. 卡牌 DOM、正反面與 3D 翻牌
6. 牌堆進場、洗牌、抽卡、離場與補位
7. 手勢、鍵盤、輔助公告與 reduced-motion
8. 響應式、效能與跨瀏覽器驗收

每個里程碑均應先以測試或明確可觀察的失敗案例開始，再完成最小實作與驗證。未經規格確認，不建立上述程式檔。

## 16. 已解決的產品決策

為避免實作時出現兩種解讀，本規格已固定以下行為：

- 「回答」是線下口頭行為，產品不提供輸入欄位。
- 首張由點擊牌堆抽取；後續由上一張離場後自動補位。
- 新卡一律先顯示 Card Back，必須以 Tap/Click 或 Enter/Space Reveal。
- Card Back 的 pointer 位移不會完成 discard，避免未看題目就略過。
- Question Face 以左右 Swipe／Pointer Drag 或 Left/Right Arrow 離場；正式 Gameplay 不顯示「下一題」、Previous／「上一題」或 Flip control。
- 左滑與右滑在資料上沒有不同含義。
- 「重新洗牌」保留於 `•••` secondary menu，代表以全部 20 題開始新一輪，不保留上一輪抽取歷史。
- 牌堆用視覺代理層呈現，不建立 20 張長駐的實體 DOM 卡。
- 第一版不保存進度；重新整理頁面回到首頁並建立新牌局。
- 多人預留只存在 session/state 邊界，不建立房間、網路事件或假後端。

## 17. 實作前風險與處理方式

### 17.1 動畫手感需要真機調校

時間、位移與 easing 已具體定義，但「重量感」仍受螢幕尺寸、觸控延遲與裝置效能影響。完成動畫後必須以至少一台 iPhone 與一台 Android 實機調整；桌面模擬器不足以確認最終手感。

### 17.2 小螢幕與較長問題

`320 × 568` 同時容納卡牌、問題、操作提示與 safe area 的空間有限。20 題已設定長度上限，但仍需逐題視覺驗收；優先縮小垂直留白，再縮問題字級，且不得低於 `18px`。

### 17.3 iOS Safari 3D 與手勢差異

Safari 對 `backface-visibility`、合成層與 touch 行為可能與 Chromium 不同。實作時需在真機檢查閃面、鏡像文字、拖曳後殘留 transform 與頁面回彈。

### 17.4 GSAP vendor 與授權紀錄

實作時應從官方發行來源取得指定版本，保留授權檔與版本資訊，不從不明 CDN 複製。此動作只加入專案內的 runtime vendor 檔，不修改系統設定。

### 17.5 未來多人同步的語意

Session 介面已預留替換點，但未定義房主、回合、斷線重連、衝突解決與伺服器權威，因為它們不屬於第一版。未來開始多人版本時必須另外建立產品與技術規格，不可直接把 WebSocket 寫入 LocalGameSession。

## 18. 規格自我審查結論

- 文件沒有未完成標記或待填欄位。
- 首頁、牌桌、題庫、狀態、動畫與 UI 的責任一致，沒有互相矛盾的流程。
- 「回答」的產品含義、首張與後續抽卡方式、Gesture-first 離場、鍵盤 fallback、secondary menu 重新洗牌與耗盡行為均已明確。
- 第一版範圍聚焦於單機卡牌體驗；遠端多人只保留 session 介面，未加入假實作。
- 無障礙、reduced-motion、題庫驗證與錯誤復原屬於核心可用性與穩定性，不視為額外產品功能。
- 需要真機確認的動畫手感與 Safari 差異已列為驗收風險，不以文件推測取代實測。
