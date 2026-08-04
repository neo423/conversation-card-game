# Home and Gameplay Table Editorial Visual Redesign

中文名稱：首頁與遊戲桌面精品視覺改版  
文件日期：2026-08-02  
文件狀態：待使用者視覺核准  
適用階段：Task 20 完成後、Task 21 開始前  

## 1. 文件目的與優先級

本文件定義首頁與正式遊戲桌面的最新視覺方向。目標是在不改變既有遊戲流程、Premium Card、Gesture-first 操作、Gyro Float 與 Reduced Motion 契約的前提下，將目前可玩但偏平面的畫面提升為具有品牌一致性、商品攝影感與真實空間層次的完整體驗。

本文件採用已核准的「C 加強版混合設計」：

- 背景、環境光影與桌面使用高品質 responsive environment asset 搭配 CSS presentation layers。
- 中央卡牌仍使用現有 HTML／CSS Premium Card DOM。
- 所有品牌文字、提示、進度與 CTA 保持真實 DOM。
- 不把首頁或遊戲畫面做成一張含文字、卡牌與按鈕的平面圖片。

視覺規格優先級如下：

1. 本文件取代舊規格中關於首頁構圖、遊戲桌面構圖、背景環境、Gameplay Header、Hint Region 與 Home-to-Table screen transition 的視覺描述。
2. `2026-07-28-premium-tabletop-3d-card-design.md` 仍是 Card Back、Question Face、Card Edge、Shadow、3D Flip 與 Reduced Flip 的正式來源。
3. `2026-07-28-gyro-float-system-design.md` 仍是 `.card-float`、`.card-tilt`、sensor、idle float、permission、lifecycle 與 motion arbitration 的正式來源。
4. `2026-07-27-conversation-card-game-design.md` 仍是產品流程、資料、狀態、Session、Controller 與 Gesture-first 遊戲契約的正式來源。
5. 本文件不直接修改既有 Implementation Plan；實作分工需在本文件核准後另行建立或修訂。

## 2. 已確認的 Production 基線

目前 production 已具備以下固定結構與責任：

- Home Screen：真實品牌文字、原生 Start CTA、3 張 shared decorative Hero Cards。
- Gameplay Table：`deckMount`、8 張 presentation-only deck proxies、`activeCardMount`、1 張 shared active Premium Card、`discardRegion`、`progressText`、`interactionDescription`、`interactionHint`、`statusText`、`secondaryMenuMount`、complete／error／live regions。
- Renderer：唯一的 Home／Table visibility、狀態文案、進度、Card face 與 panel presentation owner。
- Controller：透過 Session 與 frozen Animation Context public interface 協調流程，不直接操作 DOM。
- Animation Context：維持 `enterDeck`、`shuffleDeck`、`drawCard`、`flipCard`、`discardCard`、`resetDeck`、`springBack`、`setDragTransform`、`finishImmediately` 九方法契約。
- Card hierarchy：

```text
.card-root
├── .card-contact-shadow
└── .card-lift
    └── .card-float
        └── .card-tilt
            └── .card-inner
                ├── .card-back
                ├── .card-question-face
                └── card edges
```

- Home Hero Cards 保持 `aria-hidden`、無 Gesture、無 Gyro、無 Pointer Tilt runtime、無 Tab stop。
- Gameplay active card 是唯一取得正式 Card Motion 與 Gesture binding 的卡牌。
- `main.js` 維持單一 composition root、WeakMap bootstrap 與 idempotent cleanup。

本次視覺改版只能在上述基線上增補 presentation，不得建立第二套狀態、文案、卡牌或 motion owner。

## 3. 必須解決的現況問題

本改版需同時解決以下九項問題：

1. Deck-ready／Shuffle 狀態的牌堆視覺中心過高，與 Header 間距不足。
2. `interactionHint` 貼近牌底與 Shadow，容易被遮蔽或失去可讀性。
3. 遊戲畫面下半部只有平面米色留白，缺少完成度與場景支撐。
4. 現有背景缺少植物投影、窗光、桌面弧面與商品攝影的非對稱層次。
5. Home 與 Gameplay 雖共用色系，仍像兩個不同頁面，缺少同一場景的連續性。
6. 390px 寬度下完整英文 Gameplay wordmark 會折成兩行。
7. Active Card 抽出後，Deck、Active Card、Hint 與背景光區的視覺層級不夠清楚。
8. 現有功能已完整可玩，視覺改版不得讓 CSS layout 與 GSAP transient transform 競爭。
9. Task 9–20 的 DOM mounts、Renderer、Controller、Gesture、Motion 與 cleanup contracts 必須保持相容。

## 4. 視覺語言

### 4.1 核心關鍵詞

- Editorial Tabletop
- Premium conversation cards
- Warm ivory paper
- Morning window light
- Soft botanical shadow
- Navy and muted gold
- Quiet luxury
- Physical printed cards
- Warm family conversation
- Refined but not ceremonial
- Minimal, not empty
- Emotional, not sentimental
- High-end product photography
- Real paper texture
- Soft contact shadow

### 4.2 禁止方向

- SaaS dashboard、toolbar-first 或 quiz navigation UI
- Casino、Gacha、Tinder 式互動暗示
- Neon、Glassmorphism、大量 glow、particle effects
- Cartoon、Wedding invitation、過度儀式感
- 過量金色、繁複花紋、厚重擬物裝飾
- 明顯木紋、大理石、皮革、水泥或粗粒噪點
- 把中文、品牌、卡牌、CTA、Progress 或 icon 烘焙進背景圖

### 4.3 視覺層級

Home 的固定視覺優先順序：

1. 中文主標「我們還沒聊過」
2. 三張 shared Hero Cards
3. Start CTA
4. 品牌文案
5. 三項品牌價值
6. 環境光影

Gameplay 的固定視覺優先順序：

1. 當前可操作物件：Deck 或 Active Card
2. Question Face 的問題文字
3. 當前 Hint Region
4. Progress
5. Header 品牌標記
6. 環境光影

背景不得因明暗、顆粒或植物影子而高於卡牌與文字。

## 5. 共用 Editorial Environment

### 5.1 場景內容

Home 與 Gameplay 必須共用同一個 persistent environment layer。它呈現：

- 暖象牙白、低飽和的霧面紙質底板。
- 從左上或左側進入的柔和 morning window light。
- 左側延伸至中段、邊界模糊的 botanical shadow。
- 下半部可辨識但不搶戲的弧形桌面／平台。
- 靠近卡牌展示區的極淡暖金反射。
- 不規則、低頻率、接近商品攝影背景板的色溫差。

桌面弧線不得像舞台、拱門或明顯幾何裝飾。它應在第一眼補足下半部空間，第二眼才被察覺。

### 5.2 Layer stack

由後至前的固定順序：

1. CSS fallback base：tabletop semantic tokens 與既有低成本 gradients。
2. Responsive environment image：紙張、窗光、植物影子、桌面弧面與大尺度環境陰影。
3. CSS ambient-card pool：展示區的低對比偏灰／偏冷環境色差，避免暖白 Question Face 融入背景。
4. CSS warm reflection：靠近桌面弧面與卡片下方的極淡暖金反射。
5. CSS micro-motion layers：只在 no-preference 下改變植物影子、光線與反射的 transform／opacity。
6. 真實 Home／Gameplay DOM content。

所有環境層必須：

- `pointer-events: none`
- `aria-hidden="true"` 或等價 presentation semantics
- 不建立 Tab stop
- 不遮擋 Gesture、Deck button、Active Card、CTA 或 secondary mount
- 不使用 `background-attachment: fixed`
- 不使用大型 runtime blur、Canvas、WebGL、影片或 per-frame JavaScript

### 5.3 色彩與 separation

環境以既有 Editorial Tabletop tokens 為基礎，允許新增 environment semantic tokens，但不得改寫 Navy／Gold／Question Face 的語意：

- Base：暖灰米色，約 `#D8D0C5` 色域。
- Light：柔和象牙光，約 `#E6DFD5` 色域。
- Warm Mid：低飽和米褐，約 `#D4CBC0` 色域。
- Shadow：低對比暖灰，約 `#C8BEB1` 色域。
- Cool separation accent：灰綠／冷灰，約 `#BFC0BA` 色域。

驗收時需同時成立：

- Navy Card Back 在最深背景區仍有可辨識外緣與 Contact Shadow。
- Warm Question Face 與中央 ambient pool 之間具有明度或色溫差，不像白色 div 貼在白底上。
- 深藍品牌文字與背景維持可讀對比。
- Gold 只作細節，不作大面積文字或背景。

## 6. 正式背景素材契約

### 6.1 必要檔案

後續實作需產出以下四個 environment assets；本文件不建立素材：

```text
assets/backgrounds/editorial-tabletop-portrait.avif
assets/backgrounds/editorial-tabletop-portrait.webp
assets/backgrounds/editorial-tabletop-landscape.avif
assets/backgrounds/editorial-tabletop-landscape.webp
```

AVIF 為優先傳輸格式，WebP 為相容 fallback。若瀏覽器無法載入任一格式，CSS fallback base 必須仍可呈現完整且可讀的暖灰桌面。

### 6.2 Portrait asset

- 畫布：1536 × 2048，3:4。
- 最小可接受解析度：1200 × 1600。
- 主要使用範圍：viewport 寬度小於 768px。
- Focal area：水平 22%–78%、垂直 12%–82%。
- Card-safe zone：水平 16%–84%、垂直 18%–78%。
- Text-safe zone：水平 12%–88%、垂直 4%–35%。
- 植物影子主要落於左側 0%–32%，可柔和延伸至 48%，不得以高對比穿過主標或 Question Face。
- 桌面弧線落於垂直 62%–82%，不得切過 CTA 文字或 Hint Region。
- 基準 `object-position`／`background-position`：`50% 50%`。

### 6.3 Landscape asset

- 畫布：2560 × 1600，16:10。
- 最小可接受解析度：1920 × 1200。
- 主要使用範圍：viewport 寬度至少 768px。
- Focal area：水平 24%–76%、垂直 10%–84%。
- 960px content-safe zone 位於畫面中央，內部不得有高對比植物邊緣或窗框線。
- 植物影子集中於左側 0%–30%，右側保留低對比空間以容納 Progress 與 secondary mount。
- 桌面弧線落於垂直 58%–82%，在 1440 × 900 裁切後仍需連續且不可變形。
- 基準 `object-position`／`background-position`：`50% 46%`。

### 6.4 素材內容限制

素材只允許包含：

- 暖米白紙張／霧面底板
- 模糊植物投影
- 柔和窗光
- 弧形桌面／平台
- 大尺度環境陰影
- 低對比暖金反射

素材不得包含：

- 文字、Logo、品牌圖騰
- 卡牌、Card shadow、牌堆、Question Face
- CTA、Progress、icon、menu trigger
- 細小可辨識纖維、明顯污點、攝影器材或具象窗框

### 6.5 壓縮與載入

- Portrait AVIF 目標上限 260 KB；Portrait WebP 目標上限 380 KB。
- Landscape AVIF 目標上限 360 KB；Landscape WebP 目標上限 520 KB。
- 素材需保留足以避免大面積 banding 的色階，不以過度壓縮換取較小檔案。
- 使用 `<picture>`／`source` 或等價 responsive selection，避免手機下載 Landscape 檔案。
- Presentation image 使用空 `alt`、`aria-hidden="true"`、`decoding="async"`。
- 僅 preload 當前 media query 命中的格式／尺寸，不同時 preload Portrait 與 Landscape。
- Home 首屏素材可使用高優先下載；非命中素材不得阻塞首次互動。
- 圖片載入前與失敗時保留 CSS fallback，內容不得閃成 pure white。

## 7. Home：完整品牌封面

### 7.1 DOM 順序與語意

Home 核心內容依序為：

1. 小型金色品牌圖騰，裝飾性 `aria-hidden`。
2. 小標「我們從未聊過的故事」。
3. 唯一 `h1`「我們還沒聊過」。
4. 三行品牌文案：

   ```text
   有些故事，
   我們認識了一輩子，
   卻從來沒有問過。
   ```

5. 三張 shared decorative Hero Cards。
6. 原生 Start button「開始對話」。
7. 三項低權重品牌價值。

所有文字均為真實 DOM。英文 `Stories We Never Asked` 可保留在 document metadata、Card Back 與 accessibility product naming，不再作 Home 頂部第一行的大型可見 wordmark。

### 7.2 Home layout

- Mobile-first、內容置中，首頁允許自然垂直捲動。
- 最小高度使用 dynamic viewport 與 safe-area，不以固定 `100vh` 裁切 CTA。
- 品牌區最大閱讀寬度 28rem。
- 品牌圖騰至小標 10–12px；小標至主標 12–16px；主標至文案 16–20px。
- 文案至 Hero 的視覺間距 18–28px，依短螢幕收斂。
- Hero 至 CTA 24–32px。
- CTA 至品牌價值 32–44px。
- 不以 `minmax(1fr)` 製造文字、Hero 與 CTA 之間的大段空白。

### 7.3 Hero Deck

沿用現有三張 `createCardPresentation()` 產生的 shared decorative Cards：

- Front Card：輕微右旋，標準約 `+2deg`，不可超過 `+3deg`。
- Rear-left：標準約 `-4deg`，水平外露 5%–7%，垂直下移 1%–2%。
- Rear-right：標準約 `+4deg`，水平外露 5%–7%，垂直下移 2%–3%。
- 三張卡保持 3:4、完整 Card Back、Card Edge 與各自 z-order。
- 增強層次只能由 stack positioning、shared shadow tokens 與 Hero wrapper 的低對比 reflection 完成；不得在 `home.css` 重畫 Card Back。
- Hero wrapper 可有一個極淡金色反射，最大 opacity 4%，不可遮住金框或製造 holographic 效果。
- 不搬用 production active Card，不新增 Question Face，不綁 Gesture，不建立 Gyro／Pointer Tilt／Card Motion runtime。

No-preference 下允許單一 CSS-only Hero idle：

- `translateY` 總振幅不超過 1.5px。
- `rotateZ` 總振幅不超過 0.18deg。
- 週期 16–20 秒，使用不對稱 keyframe，避免 loading loop 感。
- 只作用於 Hero stack presentation wrapper，不改寫任何 Card transform layer。
- Reduced Motion 下完全停用並回到穩定角度。

### 7.4 Start CTA

- 元素維持真正 `button[data-action="start"]`，Start binding owner 不變。
- 文字固定「開始對話」。
- 深 Navy 表面、Muted Gold 文字、1px 外框加低對比內框。
- Mobile 寬度使用 `clamp()`，實際落於 viewport 的 72%–84%，最大 20rem。
- Desktop 寬度 17–20rem，不拉成全欄。
- 最小高度 52px，短螢幕不得低於 48px。
- Hover 只改變邊框與表面明度，位移不超過 1px。
- Active 只下沉 1px 並降低 shadow，不使用 scale bounce。
- `focus-visible` 外圈至少 2px，與背景保持清楚對比。
- 不使用 glow、gradient sweep 或永久 shimmer。

### 7.5 三項品牌價值

固定內容：

| 項目 | 輔助文字 | 圖示方向 |
|---|---|---|
| 促進理解 | 聽見那些還沒說出口的想法。 | 兩條相向的對話線 |
| 啟發對話 | 從一個問題，走進更深的交流。 | 開啟的對話框／細線星芒 |
| 珍藏回憶 | 把熟悉的人，再認識一次。 | 紙頁／記憶節點 |

規則：

- Icon 為小型 inline SVG 或既有 icon strategy，單色 Muted Gold，`aria-hidden="true"`。
- 主文字使用深 Navy；輔助文字使用可讀的 muted ink。
- 390px 可維持三欄，每欄 icon、主文字、單行或雙行輔助文字。
- 320px 仍優先三欄，但允許輔助文字自然成兩至三行；若因此壓縮至不可讀，改為單欄並讓頁面捲動。
- 不為塞進首屏而把主文字縮小至 13px 以下或輔助文字縮小至 11px 以下。

## 8. Gameplay：同一個 Editorial Tabletop

### 8.1 整體構圖

Gameplay 延續與 Home 相同的 persistent environment layer，僅降低品牌文字與裝飾密度。核心排列為：

1. Safe-area Header
2. Card work area：Deck／Active Card
3. Hint Region
4. 仍可見的桌面弧面、環境光與留白

Gameplay 核心區在 320 × 568 至 1440 × 900 不依賴頁面捲動。若瀏覽器 UI 導致可用高度短於規格矩陣，優先縮小 card width、收斂 Header／Hint 間距，不裁切 Active Card 或 Hint。

### 8.2 Header

移除容易折行的完整 `STORIES WE NEVER ASKED` 可見 wordmark，改為單行精簡品牌：

- 左側：18–22px `conversation-mark.svg` 加短標「還沒聊過」。
- 中間：彈性空間，不放操作。
- 右側：`progressText` 與既有 `secondaryMenuMount`。

Header 規格：

- 單行，不允許品牌文字或 Progress 折行。
- 390px 與 320px 均顯示圖騰加短標；不以自動省略隱藏 Progress。
- 左、右兩組最小間距 16px。
- 高度 44–52px，不含 safe-area inset。
- Mobile inline padding 16–20px；Desktop 對齊 960px content shell。
- `secondaryMenuMount` 保留 44 × 44px layout slot；Task 21 前保持空白，不建立 trigger、文字或 menu action。
- 品牌圖騰為裝飾，不新增 Tab stop。
- Header 與 Deck Card top edge 的視覺空隙在 390 × 844 不低於 56px；320 × 568 不低於 32px。

### 8.3 Card work area 與 stage anchor

`game-table__stage` 仍承載既有 `deckMount`、`activeCardMount`、`discardRegion`、complete／error panels。允許增加不具產品語意的 presentation wrapper，但不得更名、刪除或複製既有 mounts。

Deck-ready／Shuffle 狀態：

- 390 × 844：Deck 視覺中心落於 viewport 高度 44%–46%，驗收基準 45%。
- 320 × 568：Deck 視覺中心落於 43%–46%，優先保留 Header 與 Hint。
- 768 × 1024：Deck 視覺中心落於 43%–46%。
- 1440 × 900：Deck 視覺中心落於 45%–48%，保持 960px shell 內的 editorial composition。
- Safe-area 變動不得使 Deck top edge 靠近 Header 低於前述間距。

定位方法必須使用 layout grid、block sizing、padding 與 stage anchor custom properties；不得在穩定狀態對 `deckMount`、`.card-root`、`.card-lift`、`.card-float`、`.card-tilt` 或 `.card-inner` 新增補償 transform。

### 8.4 Active Card hierarchy

抽牌後的固定層級：

- Deck proxies 退至後景，沿用 Task 15 的 `-10px` retreat 與 `0.96` scale transient choreography。
- Active Card 保持最高 card z-order，沿用 Task 15 的 `26px` stable visual endpoint。
- 不以 CSS 抵消 `26px`，也不改寫 draw animation durations。
- 對 question statuses，Hint flow gap 需額外增加約 22–28px，以吸收 Active Card 的 transient endpoint；不得讓卡片因 transform 視覺下移後覆蓋 Hint。
- Card Back／Question Face 共用同一 ambient pool；Question Face 周圍的冷灰差異需比 Card Back 狀態稍清楚，但不得以狀態切換重載背景圖。
- Deck、Active Card 與 Hint 的層級主要由 z-order、既有 Shadow、stage spacing 與背景光區完成，不重寫 Card Shadow system。

### 8.5 Layout position 與 animation transform 的所有權

| 層級 | 穩定位置 owner | transient owner | 禁止事項 |
|---|---|---|---|
| Header／Hint | Table CSS layout | Screen transition opacity only | GSAP 位移排版 |
| Deck mount | Stage CSS layout | Existing Deck／Discard animations | CSS transform 補償 |
| Deck proxies | Shared stage origin | `deckAnimations.js` | 持久 transform override |
| Active Card root | Active mount + stage layout | Draw／Discard／Drag | 用 margin 模擬 drag |
| Lift | Card presentation | Flip／motion gate | Gameplay layout 位移 |
| Float | Card Motion | Gyro／Idle | Screen transition transform |
| Tilt | Card Motion | Pointer／Gyro X/Y | Flip rotation |
| Inner | Card presentation | Flip 0／180deg | Layout、drag、screen motion |

任何後續實作若需要對同一 transform property 指派第二個 owner，應停止並回報架構衝突。

## 9. 正式 Hint Region

### 9.1 既有文案 owner

Hint Region 必須沿用 Renderer 的：

- `statusText`
- `interactionDescription`
- `interactionHint`

不得在 HTML、CSS pseudo-element、Screen Transition 或 Animation module 再 hardcode 第二套狀態文案。示意文案僅用於視覺驗收，production 顯示仍以 Renderer 現有 copy contract 為準。

### 9.2 Presentation

- 位於 Deck／Active Card 視覺邊界下方 24–32px。
- Question statuses 因既有 Active Card `26px` endpoint，layout flow gap 使用 48–58px，最終視覺距離仍需落在 24–32px。
- Mobile 最小高度 56px；Tablet／Desktop 最小高度 64px。
- 最大文字寬度 28rem，置中。
- 主提示為深 Navy、14–15px、行高 1.55。
- 可在文字上方使用 28–40px 淡金細線與中央小菱形，皆為 CSS／SVG 裝飾並 `aria-hidden`。
- 不使用 pill、toast、玻璃面板或按鈕造型。
- Shadow 最深邊界與 Hint text 至少保留 16px 視覺空隙。
- 狀態切換只允許 120–180ms opacity transition，不使用打字動畫或上下跳動。

### 9.3 重複提示規則

- `interactionHint` 是 idle／actionable 狀態的主要可見提示。
- `statusText` 是 locked／in-progress 狀態的主要可見提示。
- 同一狀態不可同時顯示兩個語意等價句子。
- `interactionDescription` 維持 accessibility 說明；若內容與可見提示相近，不再額外顯示成第二行 production copy。
- complete／error 仍由既有 panels 與 live region 表達，不由 Hint Region 重複宣告。

## 10. Home-to-Table Matched-transition Illusion

### 10.1 目標

Start 後讓使用者感覺同一組牌與同一張桌面自然進入遊戲，但不搬移、複製或轉交 Home Card DOM。Home 仍有 3 張 decorative Cards；Gameplay 仍有 8 張 proxies 與 1 張 active Card。

### 10.2 標準 motion sequence

總體採 screen-level matched illusion，時序以 GSAP timeline labels 與 Promise completion 組合，不使用猜測性 `setTimeout`：

1. `0–80ms`：Start CTA 使用 CSS active response，Controller 開始 `enterTable()`。
2. `0–220ms`：Home 主標、文案、品牌價值與 CTA 依同一組 screen transition labels 淡出；總 stagger 不超過 80ms。
3. `40–280ms`：Home Hero wrapper 縮至 `0.96–0.98`、上移 10–16px、opacity 降至 0。
4. `160–360ms`：Gameplay Deck 在接近 Hero 的視覺位置與尺度由 opacity 0 淡入；與 Hero 同時清楚可見的時間不得超過 160ms。
5. `240ms`：啟動既有 900ms `enterDeck()` choreography，不修改八張 proxy 的 stagger、end transforms 或 Promise contract。
6. `280–520ms`：精簡 Header、Progress 與 Hint Region 依序淡入。
7. 約 `1140ms`：既有 `enterDeck()` 完成，Controller dispatch completion；Renderer 收束為 Table-only，Home hidden。
8. 既有 `main.js` 在 `deckEntering → deckReady` 後將焦點移至 Deck button，行為不變。

### 10.3 Ownership

| 責任 | 唯一 owner | 規則 |
|---|---|---|
| `ENTER_TABLE_STARTED／COMPLETED` | Controller + Session | 不新增 presentation state action |
| Home／Table stable visibility | Renderer | `main.js` 不手動設定 `hidden` |
| `deckEntering` 的短暫雙畫面可繪製狀態 | Renderer presentation mapping | 只延伸內部 presentation，不改 Renderer public API |
| Screen-level opacity／wrapper movement | 新的 screen transition presentation module | 不操作 Card internal layers |
| 8-proxy entrance | 既有 `enterDeck()` | 不改 Task 13 choreography |
| Controller-facing Promise | `AnimationContext.enterDeck()` | public method 名稱與九方法介面不變 |

後續實作方式固定為：在 `AnimationContext.enterDeck()` 內部組合 screen transition 與既有 raw `enterDeck()`，而不是讓 Controller、Renderer、`main.js` 各自啟動 timeline。`getDom()` 可提供既有 screen／wrapper refs；Animation Context public interface 不新增方法。

### 10.4 Visibility 與 accessibility

`deckEntering` 期間允許 Home 與 Table 同時存在於 render tree 以完成交叉淡化，但 accessibility tree 同一時間只保留一個主要 screen：

- Home 在 screen transition 完成前維持可讀，Gameplay transition content 暫時 `aria-hidden`。
- Deck entrance 可見但不在完成前取得焦點或允許操作。
- `deckReady` 後 Renderer hidden Home、解除 Table 的 transition-only `aria-hidden`，沿用既有 Deck focus 行為。
- 轉場 wrapper 使用 `pointer-events: none` 阻止重複 pointer activation；Controller lock 仍是 domain 層的真正防線。

實作不得建立 Hero Card clone、Gameplay Card clone、canvas snapshot 或整頁白色 flash。

### 10.5 Reduced Motion

Reduced Motion 下：

- 不執行 Hero matched movement、scale、stagger 或環境位移。
- Home 在 0–70ms 淡出；Table 在 60–140ms 淡入。
- 使用既有 reduced `enterDeck` path，與 screen fade 可重疊；總視覺過渡目標不超過 220ms。
- State、Controller dispatch、Renderer ownership、focus 與 Card DOM 數量保持相同。
- 不新增第二個 `matchMedia` JavaScript owner；沿用既有 Animation Context 的 motion preference source，環境 CSS 由 media query 自行停止。

## 11. 背景微動畫

### 11.1 No-preference

所有 motion 只作用於 shared environment presentation layer，優先 CSS animation：

| Layer | 週期 | 最大變化 | 規則 |
|---|---:|---:|---|
| Botanical shadow | 18s | X 4px、Y 3px、rotation 0.25deg | 模糊邊界，不形成明顯擺動 |
| Window light | 16s | opacity ±1.5% | 不改變文字區對比等級 |
| Warm reflection | 20s | opacity ±2%、X 2px | 不掃過 Card 表面 |

- 各週期相異，使用非對稱 keyframes，避免規律 loading 感。
- 背景 asset 本身不 pan、不 zoom、不套大面積 filter blur。
- 不使用 GSAP ticker、RAF、sensor 或 Card Motion runtime。
- 不設定 persistent `will-change`；只有瀏覽器能自然合成的 transform／opacity 層參與動畫。

### 11.2 Reduced Motion

`prefers-reduced-motion: reduce` 時：

- Botanical shadow、window light、warm reflection 與 Home Hero CSS idle 全部 `animation: none`。
- 保留靜態 environment composition、Card separation 與可讀對比。
- 不影響既有 Card Flip、Gyro Float 與 Animation Context 的 preference owner。

## 12. Responsive matrix

### 12.1 320 × 568

- Home 可捲動；主標、文案、Hero、CTA 不互相重疊。
- Hero 主卡沿用既有約 196px 寬，三張卡完整位於 viewport。
- CTA 完整可見，寬度約 80%–84%，不被 bottom safe-area 裁切。
- 品牌價值可落在首屏後方，不縮小成不可讀文字。
- Gameplay Header 使用圖騰加「還沒聊過」、Progress 與空 secondary slot，維持單行。
- Deck／Active Card 使用既有最小尺寸邏輯，任何 card surface 不裁切。
- Deck center 約 43%–46% viewport height，Header-to-card top gap 至少 32px。
- Hint 最小高度 56px，完整可見；Gameplay 核心不依賴捲動。
- 若高度不足，優先減少非必要 top／bottom padding，不改 GSAP stable endpoints。

### 12.2 390 × 844

此尺寸為主要設計與截圖基準：

- Home Hero 主卡約 240px；三張卡與主標比例平衡。
- CTA 清楚，品牌價值不搶主視覺。
- Gameplay Header 單行，所有項目不重疊。
- Deck center 驗收目標 45% viewport height。
- Header-to-card top gap 至少 56px。
- Hint 距 Deck／Active Card 視覺邊界 24–32px。
- Active Card、Deck 與 Hint 有明確前中後景，不因 Shadow 混在一起。
- environment 的植物影子停留左側，桌面弧線補足下半部。

### 12.3 768 × 1024

- Card 最大維持既有 300 × 400px，不因空間增加而無限制放大。
- Content shell 使用更多留白，Header、Stage、Hint 仍在同一中軸。
- Home Hero 可放大至既有 330px 上限，不超過合理實體卡展示尺度。
- 品牌價值維持三欄，輔助文字不超過兩行。
- environment 切換 Landscape asset，光影與弧線連續且無接縫。

### 12.4 1440 × 900

- 主內容最大寬度 960px；Card 維持 300 × 400px。
- Home 採中央 editorial composition，品牌價值在下方形成穩定水平基座。
- Gameplay Deck center 約 45%–48% viewport height。
- Header 左右對齊 960px shell，不延伸到整個螢幕邊緣。
- 桌面弧線、botanical shadow 與 warm reflection 填補空間，但不形成大型裝飾海報。
- Background 以裁切顯示，不拉伸變形、不暴露 repeating seam 或壓縮 banding。

### 12.5 共通門檻

- `document.scrollWidth <= viewport width`
- Card `aspect-ratio: 3 / 4`
- 所有 safe-area padding 生效
- Home 允許自然捲動；Gameplay 核心不依賴捲動
- 200% zoom 時可到達所有 Home 文字與 CTA；Gameplay 不遮蔽進度、Hint、complete／error content
- 背景影像裁切不得讓高對比植物影子落在 Question text 上

## 13. Accessibility

### 13.1 Home

- 主標使用唯一 `h1`，小標與品牌價值使用正確文字元素。
- Start CTA 維持原生 button 與既有 binding。
- 3 張 Hero Cards、品牌 line icons 與 environment layers 保持 `aria-hidden`。
- 背景影像使用空 `alt`，不重複宣讀視覺描述。
- 所有重要文案皆為真實 DOM，不使用 pseudo-element content。
- Focus ring、Navy text 與 Muted text 需在最亮 environment crop 上仍達 WCAG AA 一般文字對比。

### 13.2 Gameplay

- Deck button semantics、Progress label、Hint／Status、live region、complete／error panels 全部保留。
- `secondaryMenuMount` 只保留空間，不提前建立 Task 21 controls。
- Active Card 的現有 Gesture semantics 不被背景或 overlay 攔截。
- 不在本規格提前加入後續 Active Card keyboard binding。
- Header icon 不可成為焦點。
- Screen transition 不產生兩個同時可操作的 screen，也不改變 DOM reading order。

### 13.3 Motion

- Reduced Motion 停止環境與 matched movement，只保留短 fade。
- Motion preference 不改變任何資訊、卡牌內容、進度、焦點目標或 State flow。

## 14. Performance

- Background 使用 AVIF 優先、WebP fallback、CSS color／gradient 最終 fallback。
- 不使用 PNG／JPEG 大型 texture 作主背景，不下載 bitmap noise tile。
- 不使用 Canvas、WebGL、影片背景、`backdrop-filter` 或第三方 motion library。
- 不新增 UI framework 或外部字型。
- Environment motion 為少量 CSS transform／opacity，不建立第二個 RAF loop 或 GSAP ticker。
- Home 3 Cards 不取得 Gyro、Pointer Tilt、Idle Float 或任何 sensor listener。
- Gameplay active Card 仍最多一個 scheduler；背景不加入 scheduler。
- Animation 期間才允許局部 `will-change`，完成後清除。
- Environment presentation nodes 在 Home／Table 切換時不重建、不重解碼、不重複下載。
- 圖片尺寸與壓縮遵守第 6 節預算；網路失敗不影響開始遊戲與 Gesture。
- 所有 decorative layers `pointer-events: none`，避免 hit testing 競爭。

## 15. Architecture 保護

### 15.1 不可變更的 production contracts

- Questions、Question schema、Repository
- GameState、Reducer、Selectors、Store、Session semantics
- GameController public contract 與 action lifecycle
- Gesture thresholds、pointer capture 與 spring-back semantics
- Shuffle duration 與 Task 13–18 animation choreography
- 700ms Flip、Reduced 140ms Flip、Discard、Reset contracts
- Gyro calibration、motion limits、suspend／resume 與 lifecycle
- Animation Context frozen nine-method interface
- `getDom()` 的既有 stable mounts
- Renderer 作為唯一 state-to-UI 與 stable visibility owner
- `main.js` 單一 composition root、WeakMap bootstrap、cleanup／destroy
- 3 Hero Cards、8 deck proxies、1 active Card

### 15.2 允許的 presentation extension

- 新增一個 persistent decorative environment wrapper／`picture`。
- 新增 Home 品牌圖騰、價值內容與純 presentation wrappers。
- 將 Gameplay 完整 wordmark 縮為圖騰加短標。
- 在不更名既有 selectors 的前提下增加 Header、Stage、Hint layout wrappers。
- 在 Renderer 內部擴充 `deckEntering` 的 transient screen presentation mapping，但不改其 public API 或文案 owner。
- 在 `AnimationContext.enterDeck()` 內部組合 screen transition module，仍對 Controller 暴露同一個 Promise-based method。
- 新增 environment semantic tokens、responsive CSS 與 CSS-only micro-motion。

### 15.3 必須停止的衝突

後續實作若發現必須修改 Controller／State、搬移 Card DOM、複製 Premium Card、改寫 raw `enterDeck()`、改變 Gesture threshold、增加第二個 motion preference owner，或讓 `main.js` 接管 visibility，應停止該 Task 並回報，而不是自行擴張 scope。

## 16. 客觀視覺驗收

### 16.1 Homepage

- 第一眼具備暖紙張、窗光、植物影子、桌面弧面與精品實體卡牌氛圍。
- 主標、Hero、CTA 的視覺順序清楚。
- 三項品牌價值可讀但不搶焦點。
- 無 baked-in text、無 duplicate Card Back CSS、無 motion runtime。
- 320／390／768／1440 均無水平 overflow。
- 200% zoom 仍可到達 CTA 與品牌價值。

### 16.2 Gameplay

- 390 × 844 Deck center 落於 viewport 高度 44%–46%，不貼近 Header。
- 390px Header 單行；320px 仍不折行、不重疊。
- Hint 全程完整可見，距卡片視覺邊界 24–32px。
- 下半部有桌面弧面與光影，不像未完成空白頁。
- Deck、Active Card、Hint、Progress 的層級清楚。
- Card Back 與 Question Face 均與 environment 分離。
- Question Face 最長合法題目仍可讀，背景不干擾文字。
- Background／overlay 不攔截 Tap、Drag、Swipe 或 Pointer。
- Shuffle、Draw、Flip、Discard、Next、Spring Back 與 Gyro 完整正常。

### 16.3 Transition

- Home 與 Table 看起來屬於同一場景。
- 無整頁閃白、Card size jump 或 layout flash。
- Home Deck 與 Gameplay Deck 同時清楚可見不超過 160ms。
- 不建立 clone、不搬 DOM、不綁 Hero Gesture。
- 既有 900ms `enterDeck()` end state、Promise 與 Controller lock 不變。
- Reduced Motion 使用不超過 220ms 的短 fade，無 matched movement。
- Start listener、Renderer visibility 與 Animation Context 各只有一個 owner。

### 16.4 Environment

- 植物影子像自然柔焦投影，不像 wallpaper 或具體圖案。
- 桌面弧線可察覺但不具舞台感。
- 背景 texture 不呈現重複接縫、噪點、moiré 或 banding。
- Micro-motion 需盯看才被察覺，不影響 Card 可讀性。
- Reduced Motion 下完全靜止。

## 17. Browser／Visual QA matrix

後續實作至少需驗證：

| 場景 | 320×568 | 390×844 | 768×1024 | 1440×900 |
|---|---:|---:|---:|---:|
| Home 完整畫面 | 必須 | 必須 | 必須 | 必須 |
| Deck ready | 必須 | 必須 | 必須 | 必須 |
| Shuffling | 抽查 | 必須 | 抽查 | 必須 |
| Active Card Back | 必須 | 必須 | 必須 | 必須 |
| Question Face | 必須 | 必須 | 必須 | 必須 |
| Hint／Progress | 必須 | 必須 | 必須 | 必須 |
| Home-to-Table | 必須 | 必須 | 抽查 | 必須 |
| Reduced Motion | 必須 | 必須 | 抽查 | 必須 |

Canonical screenshots 至少包含：Home 320／390／1440、Deck-ready 390／1440、Question Face 390、Hint 390、Transition start／overlap／final、Reduced final。

Browser console 必須為 0 errors／0 warnings；所有 selected background assets、CSS、SVG 與 JS 必須 HTTP 200；圖片 fallback 需以故意阻擋 asset 的方式驗證。

## 18. 不包含範圍

本文件不包含：

- Task 21 Secondary Menu implementation
- 後續 Active Card keyboard implementation
- 新的 visible gameplay controls
- Question rewrite、題庫擴充或新 game mode
- Multiplayer、登入、後端或資料庫
- Sound design、music、haptics
- Particle effects、new Card gameplay animation
- Controller、State、Session 或 Domain changes
- Gesture threshold、Shuffle／Flip／Discard choreography changes
- Release Device Certification
- 背景素材的本輪生成或匯出

## 19. 後續 Implementation Phase 建議

本節只提供核准後的切分方向，不在本輪建立 Implementation Plan：

1. **Environment asset integration and CSS fallback**：建立 asset nodes、AVIF／WebP selection、fallback、layering 與 loading contract。
2. **Homepage editorial content and layout**：品牌區、CTA、三項價值、scroll／safe-area 與 typography。
3. **Hero Deck composition**：只調整 shared Cards 的 stack positioning、wrapper reflection、CSS-only idle 與 Reduced Motion。
4. **Gameplay Header and stage positioning**：精簡 Header、960px shell、Deck anchor、Active Card flow gap。
5. **Hint Region presentation**：沿用 Renderer nodes，完成 spacing、hierarchy、duplicate-copy presentation 與 opacity transition。
6. **Matched-transition illusion**：明確測試 Renderer transient visibility、screen transition module、Animation Context composition 與 raw `enterDeck()` regression。
7. **Environment micro-motion and Reduced Motion**：CSS-only motion、runtime preference、no-ticker／no-pointer regression。
8. **Responsive matrix**：320／390／768／1440 layout、zoom、safe-area 與 asset crop。
9. **Production regression and Browser QA**：完整 Gesture-first flow、animation、accessibility、network、performance 與 canonical screenshots。

每階段必須可單獨驗收，不得把 environment、Home、Gameplay layout、transition 與 regression 全塞入單一 Task。

## 20. 規格自我檢查結果

- 文件沒有未決標記或延後處理語句；尺寸、時序、owner、素材與驗收均有明確契約。
- Task 9–20 的 mounts、single active Card、Renderer、Controls、Animations、Gestures 與 Composition contracts 均保留。
- 沒有要求修改 Controller、State、Session 或 Domain。
- Hero Cards 明確無 JavaScript Card Motion runtime；僅允許 Reduced Motion 可停用的微幅 CSS presentation。
- Renderer 是 stable visibility 唯一 owner；`main.js` 不手動 hidden。
- Screen transition、Controller operation、Renderer visibility 與 raw `enterDeck()` 的責任與時序已拆開。
- Background asset 明確禁止文字、卡牌、Logo、CTA、icon 與 Progress。
- Reduced Motion 沿用既有 preference source，不新增 JavaScript owner。
- 390px Header 改為圖騰加短標，明確禁止折行。
- Deck anchor 與 Hint gap 有 viewport、px 與 transform ownership 驗收數值。
- 文件可直接轉成分階段實作 Task 與 screenshot checkpoints。

## 21. 核准條件

本文件核准後，下一步僅能先建立對應 Implementation Plan。未取得使用者對該 Plan 的核准前，不開始環境素材整合、Home／Gameplay DOM 或 CSS 修改，也不開始 Task 21。
