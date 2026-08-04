# Premium Tabletop Conversation Cards 視覺與 3D 卡牌設計規格

**專案名稱：** `conversation-card-game`  
**產品名稱：** 我們還沒聊過  
**英文名稱：** Stories We Never Asked  
**規格日期：** 2026-07-28  
**目標版本：** v1 單機手機共用模式  
**狀態：** 正式視覺修訂規格；尚未進入本次修訂的實作  

## 1. 文件目的與優先順序

本文件定義 v1 首頁、牌桌、Card Back、Question Face、3D 卡牌物件、翻牌、陰影與 reduced-motion 的最新視覺及動態基準。

規格優先順序如下：

1. 本文件是視覺、材質、構圖、3D presentation 與相關 motion intent 的最高優先依據。
2. `2026-07-27-conversation-card-game-design.md` 繼續作為產品流程、題庫、領域狀態、操作規則、無障礙與技術架構的依據。
3. `2026-07-27-conversation-card-game-implementation.md` 的既有 Data、State、Session、Controller 與公開函式契約維持不變。
4. 舊文件若對頁面背景、卡牌外觀、首頁 Hero、Question Face 排版或 3D flip 有不同描述，以本文件為準。
5. 後續恢復實作前，Implementation Plan 的相關視覺 Task 必須引用本文件並依第 26 節的覆蓋表調整驗收條件。

本文件不授權實作，也不改變已完成的 Task 1–7。

## 2. Scope 與不變項

### 2.1 本次定義

- 首頁與牌桌共用的暖灰米白霧面桌面
- Card Back 的品牌、材質、邊框、裝飾與立體層次
- Question Face 的資訊層級、材質、星級與閱讀體驗
- 3:4 卡體的 Front Surface、Back Surface 與 Edge / Thickness
- perspective、3D transforms、backface 與 shadow 規則
- 650–750ms 的完整翻牌分段
- 主卡牌的克制 tilt
- 首頁 3 張 Card Back Hero 與 CTA 構圖
- 首頁 Hero 到 gameplay deck 的視覺連續性意圖
- 響應式、無障礙、reduced-motion 與 Visual QA 標準

### 2.2 本次不改變

- Question schema 與 20 題題庫
- `shuffleIds`
- `GameState`
- reducer、selectors 與 store
- `GameSession`、`LocalGameSession`
- `GameController` 公開介面
- `AnimationContext` 公開方法名稱
- 洗牌、抽卡、滑卡、耗盡與重新洗牌的產品規則
- v1 的單機、同手機輪流使用範圍

### 2.3 本次不加入

- 多人房間、QR Code、帳號、登入或網路同步
- 答案輸入、錄音、AI 追問或心理評估
- 音效、震動、粒子特效或主題切換
- 照片、影片、WebGL、Canvas 或大型點陣背景
- 新的 UI framework、動畫 framework 或外部字型
- dashboard、功能卡片、定價、FAQ 或 SaaS landing page 結構

## 3. 正式術語

本文件與後續 UI、CSS、動畫及 QA 一律使用以下名稱：

| 正式名稱 | 定義 |
|---|---|
| **Card Back** | 未翻開時可見的深 Navy 品牌面 |
| **Question Face** | 翻開後可見的暖白問題面 |
| **Card Object** | 包含 Card Back、Question Face 與 Edge / Thickness 的完整 3D 卡體 |
| **Card Stack** | 多張 Card Back 形成的視覺牌堆 |
| **Contact Shadow** | 貼近桌面、表示接觸點的陰影 |
| **Floating Shadow** | 卡牌升起後表現高度與環境遮蔽的柔和陰影 |

既有程式契約中的 `cardBack`、`cardFront`、`.card-back`、`.card-front` 可保留，以避免改動 Domain 或既定 selector；其中 `cardFront` 與 `.card-front` 在視覺語意上對應 Question Face。新文件與使用者可見文案不再使用「卡牌正面」作為正式名稱。

## 4. 核心視覺方向

主題固定為 **Premium Tabletop Conversation Cards**。

必須傳達：

- 精品實體卡牌
- 高級產品攝影感
- 暖色霧面桌面
- 安靜、成熟、有情感
- 可近看察覺的紙張材質
- 克制的空間深度與光線
- 卡牌是畫面主角

必須避免：

- 兒童、卡通或玩具感
- 電競、霓虹或高飽和色
- 大量玻璃擬態、發光與炫光
- 大面積金色漸層或宮廷裝飾
- 純線框 placeholder
- 一般表單、SaaS 或 dashboard 的 UI 語言
- 過度誇張的 3D 旋轉、彈跳或漂浮

設計精神是「傳統高級紙卡的材料感」與「現代極簡 editorial design」的交集。每個裝飾都必須服務品牌、比例或材質，不為填滿空間而存在。

## 5. 色彩與材質基準

### 5.1 核心色票

| 語意 | 基準色 | 用途 |
|---|---|---|
| Table Light | `#E7E1D8` | 桌面主要亮區 |
| Table Mid | `#DDD6CC` | 桌面基底 |
| Table Shadow | `#CFC6BA` | 邊緣暗角與空間深度 |
| Table Highlight | `#EEE9E2` | 中央非常柔和的環境亮區 |
| Card Navy | `#0A2035` | Card Back 主色 |
| Card Navy Deep | `#061522` | Card Back 邊緣、深度與暗部 |
| Navy Detail | `#173B5B` | Question Face 框線與次要深藍 |
| Gold | `#C5A45E` | 金色邊框、啟用星級與短裝飾 |
| Gold Highlight | `#DEC98F` | 金色柔和高光 |
| Question Ivory | `#F7F2E8` | Question Face 卡紙 |
| Ivory Edge | `#EEE5D6` | 紙邊與 Question Face 細微層次 |
| Ink | `#10283E` | 問題與主要深色文字 |
| Muted | `#718092` | 次要資訊；實際使用需符合對比 |

### 5.2 色彩角色

- 首頁與牌桌的頁面背景改用 Table 色系，不再以 `#061522` 或 `#0A2035` 作大面積背景。
- Card Back 維持 Card Navy，靠明度、色溫與陰影從暖色桌面明確分離。
- Question Face 使用 Question Ivory，靠 Navy Detail 細框、紙邊與 Contact Shadow 從 Table Light 分離，不能看起來像沒有厚度的白色 `div`。
- Gold 只用於細框、星級、短分隔線、品牌微字與焦點；單一畫面中的金色面積不得成為主要色塊。
- 文字不可只以降低 opacity 取得層級；次要文字仍須保持可讀對比。

### 5.3 字體

- 中文品牌與問題沿用既有 serif system stack。
- 英文副標、Level、編號、分類、引導文字與 CTA 沿用既有 sans system stack。
- 不新增 Google Fonts、Adobe Fonts、`@font-face` 或其他網路字型。
- Typography 的高級感由字級、字距、行高、對齊與留白建立，不依賴外部字型下載。

## 6. 暖灰米白霧面桌面

### 6.1 光線構成

首頁與牌桌共用同一個暖灰米白桌面世界：

1. 基底使用 Table Mid。
2. 畫面中央建立 Table Light 至 Table Highlight 的柔和亮區，主要落在卡牌舞台附近。
3. 四周使用 Table Shadow 形成極輕微暗角；暗角的視覺不透明度上限為 `6%`。
4. 主光方向固定為畫面左上方，陰影向右下方偏移，首頁與牌桌不可改變光線方向。

亮區不形成明顯圓形光斑，暗角不形成攝影濾鏡邊界。兩者都只用來建立安靜的空間深度。

### 6.2 表面質感

桌面需要可近看察覺的紙纖維或霧面顆粒：

- 紋理局部明暗差上限為 `2%`。
- 紋理尺度不得形成肉眼可辨識的小尺寸 repeating tile。
- 紋理為靜態層，不動畫、不隨 pointer 移動。
- 不能出現木紋、年輪、大理石紋、皮革壓紋或粗顆粒 noise。
- 不使用照片或大型 raster texture。

### 6.3 背景目的

背景只有三個任務：

1. 讓 Card Back 的 Navy 輪廓與金邊清楚可見。
2. 讓 Question Face 的暖白仍有紙卡邊界與投影。
3. 提供產品攝影般的柔和空間，而不與卡牌爭奪焦點。

如果第一眼先注意到桌面紋理而非卡牌，背景即不合格。

## 7. 共用卡體幾何

### 7.1 比例與圓角

- Card Back、Question Face、牌堆代理與首頁 Hero 全部固定 `aspect-ratio: 3 / 4`。
- 標準圓角為 `18px`。
- viewport 寬度低於 `360px` 時圓角為 `16px`。
- Front Surface、Back Surface、Edge 與陰影輪廓必須共用相同外形。

### 7.2 流動尺寸

卡牌尺寸由 viewport 寬度與高度共同限制，不可只依賴 `vw`：

```css
width: clamp(172px, min(64vw, 30dvh), 292px);
aspect-ratio: 3 / 4;
```

這是首頁 Hero 前方卡牌的視覺基準。Gameplay 卡牌可在既有 `330px` 上限內依牌桌空間調整，但仍須同時受 viewport 高度約束。

### 7.3 安全邊界

- 旋轉後的 Card Stack 必須完整落在左右安全區內。
- 所有可見 Card Back 裝飾距卡緣不得小於卡寬的 `4%`。
- Question Face 主要內容左右內距不得小於卡寬的 `12%`。
- 卡牌不得造成頁面水平捲動或將 CTA 推出安全區。

## 8. Card Back

### 8.1 材質

Card Back 是深 Navy 厚紙卡，不是填色矩形：

- 主色使用 Card Navy。
- 邊緣與暗部使用 Card Navy Deep。
- 卡面有非常細緻的短纖維、低對比斜向紙紋與柔和中心亮度差。
- 紋理總局部對比上限為 `3.5%`，不得產生灰塵、刮痕或仿舊效果。
- 卡面可有一層極低 opacity 的固定高光，對應左上主光。

### 8.2 雙層金色邊框

- 外框與內框各為 `1px`。
- 外框距卡緣約 `4%`，內框再向內 `6–8px`。
- 外框使用 Gold Highlight 的柔和版本，內框使用 Gold 的較低 opacity 版本。
- 邊框不可發光，不可使用粗金屬漸層。
- 邊框在四角裝飾處仍需保持完整連續，不可像空白 placeholder 線框。

### 8.3 四角幾何裝飾

- 四角使用同一原創幾何語彙，旋轉鏡像建立對稱。
- 單一角落裝飾的寬高不得超過卡寬的 `14%`。
- 線寬以 `1px` 為基準，最多包含一個小圓點或短折線。
- 裝飾位於雙層框線內，不能接近品牌文字。
- 四角的作用是建立印刷卡牌感，不可發展成花卉、皇冠或繁複古典紋章。

### 8.4 品牌內容層級

由上至下排列：

1. 原創 `conversation-mark.svg` 品牌對話符號，寬度為卡寬的 `22–28%`。
2. 一條寬度約卡寬 `16–20%` 的金色細分隔線。
3. serif 中文名稱「我們還沒聊過」。
4. sans 大寫英文小字「STORIES WE NEVER ASKED」。

中文名稱是 Card Back 的主要文字。英文小字使用較大字距但不得過小到無法辨識。除上述品牌內容外，不加入介紹、規則或額外 slogan。

### 8.5 邊緣與投影

- 靜止時可見 `1–2px` 的 Card Navy Deep 底緣，暗示厚紙層。
- Card Back 必須同時有靠近卡底的 Contact Shadow 與較寬的環境陰影。
- 金色邊框不可取代卡片輪廓；暗色紙邊仍需清楚。

## 9. Question Face

### 9.1 材質與邊界

- 背景使用 Question Ivory，不使用 pure white。
- 卡面有比桌面更細、更均勻的紙張紋理，局部對比上限為 `2%`。
- 外框使用 `1px` Navy Detail，內側可使用 `1px` Ivory Edge 形成印刷留邊。
- Question Face 與桌面相近時，必須由 Navy Detail 細框、紙邊與陰影共同建立分離；不可加粗邊框或使用發光。

### 9.2 固定資訊順序

Question Face 由上至下為：

1. 頂部 metadata：左側兩位數卡片編號，例如 `07`；右側保留既有 category 中文標籤。
2. 主要問題。
3. 短分隔裝飾。
4. 難易度文字 `Level N`。
5. 由 CSS 或 inline SVG 產生的五顆星級。
6. 固定小型引導文字「慢慢說，我們在聽。」
7. 底部品牌對話符號。

卡片編號是 metadata 的主要識別；category 只作既有產品資訊的低調補充，不得與問題競爭。

### 9.3 問題排版

- 問題是 Question Face 的視覺中心。
- 問題區約占卡面高度的 `38–55%`，依文字長度垂直置中。
- 左右內距至少為卡寬的 `12%`。
- 問題使用 Ink 與 serif 字族，行高以 `1.55–1.65` 為範圍。
- 問題字級以 `clamp(1.125rem, 5.2vw, 1.75rem)` 為基準，最小不得低於 `18px`。
- 不用全形裝飾引號、背景色塊、對話泡泡或卡片內的第二層 panel。
- 20 題都必須在 `320 × 568` 的完整牌桌中不裁切。

### 9.4 次要資訊

- 編號使用等寬數字特性或穩定字寬，保持兩位數對齊。
- category、Level、引導文字與品牌符號合計不得搶過問題。
- 分隔裝飾只使用一條短 Navy 或 Gold 細線，不加入圖案組。
- 底部品牌符號設為裝飾，不重複宣告可存取名稱。

## 10. 難易度與星級

### 10.1 資料語意

難易度固定為 Level 1–5；數字越高代表問題越深入。現有 Question `level` 欄位與資料分布不變。

### 10.2 可見形式

| Level | 可見星級結構 |
|---:|---|
| 1 | 1 個實心星、4 個空心星 |
| 2 | 2 個實心星、3 個空心星 |
| 3 | 3 個實心星、2 個空心星 |
| 4 | 4 個實心星、1 個空心星 |
| 5 | 5 個實心星 |

- 不使用 emoji、Unicode 字型星號或平台字型 glyph 作為正式可見星形。
- 星形使用 inline SVG 或 CSS 幾何元件。
- 啟用星使用 Gold；未啟用星使用透明 fill 與低對比 Navy outline。
- 星形只作視覺，設為 `aria-hidden="true"`。
- 同一區域必須同時顯示 `Level N`。
- 螢幕閱讀器文字固定為「難度 N，共 5 級」。

## 11. 3D Card Object

### 11.1 物件結構

Card Object 必須包含：

```text
Card Scene（perspective）
└── Card Object / 現有 .card-inner（preserve-3d）
    ├── Card Back surface
    ├── Question Face surface
    └── Edge / Thickness
Contact Shadow（留在桌面平面，不跟著卡體旋轉）
```

既有 `.card-scene > .card-inner > .card-back + .card-front` 可作為基礎；Edge / Thickness 加入 `.card-inner` 內，不要求更名現有 selector。

### 11.2 厚度

- viewport 寬度低於 `480px` 時，視覺厚度為 `3px`。
- viewport 寬度 `480px` 以上時，視覺厚度為 `4px`。
- 厚度只能表現高級厚紙卡，不得看起來像塑膠磚、盒子或書本。

### 11.3 Edge

- Edge 使用 Ivory Edge 與非常細的深卡紙層次。
- 在約 `90deg` 側面角度時，必須連續可見，不能只靠卡面縮成一條零厚度線。
- Edge 可由四個窄平面或等效的連續 3D band 實作，但輪廓、圓角與兩個 surface 必須一致。
- Edge 不顯示品牌、問題或星級。

### 11.4 Surface 分離

- Card Back 與 Question Face 分別位於厚度中心前後各一半的 `translateZ` 位置。
- Question Face 預先 `rotateY(180deg)`。
- 兩個 surface 都使用 `backface-visibility: hidden` 與 `-webkit-backface-visibility: hidden`。
- 問題內容在翻牌開始前已存在；動畫中點不得替換文字或重建 DOM。

## 12. 3D 空間與光線

### 12.1 Perspective

- Card Scene 的 perspective 基準為 `1100px`。
- 響應式允許範圍為 `900–1400px`。
- perspective origin 固定在 Card Object 中心略上方，避免底部誇張放大。
- 首頁與牌桌使用同一組 perspective 語彙，轉場時不可突然改變深度感。

### 12.2 Transform 規則

- Card Object 使用 `transform-style: preserve-3d`。
- 完整翻牌使用正向 `rotateY(0deg → 180deg)`。
- Lift 以 `translateZ` 為主，允許最多 `4px` 的向上螢幕位移。
- 翻牌的輕微 `rotateX` 不超過 `1deg`，只用於離桌感。
- gameplay 穩定狀態不得留下非預期 inline transform。

### 12.3 表面高光

- Card Back 與 Question Face 可各有一層極低 opacity 的 surface highlight。
- 高光方向與左上主光一致。
- 翻牌時只允許輕微移動或改變 opacity，不使用閃光掃過、亮片或鏡面反射。
- 高光不得降低問題文字對比。

## 13. Flip Motion

### 13.1 總長與語氣

完整 flip 的標準總長為 `700ms`，允許調校範圍為 `650–750ms`。動作需要有重量、慣性與清楚側邊瞬間，不使用明顯 bounce。

### 13.2 五階段時間軸

| 階段 | 時間 | Card Object | Shadow / Light |
|---|---:|---|---|
| A — Lift | `0–110ms` | `translateZ: 0 → 14–24px`，螢幕向上最多 `4px`，`rotateX` 最多 `-1deg` | Contact Shadow 變大、變柔、降低 opacity；Floating Shadow 與卡體拉開 |
| B — First rotation | `110–300ms` | `rotateY: 0 → 86deg` | Shadow 向旋轉方向側移，高光極輕微移動 |
| C — Edge moment | `300–380ms` | `rotateY: 86 → 94deg`，Edge 是主要可見面 | Contact Shadow 水平收窄；Card Back 與 Question Face 都不可穿透 |
| D — Question Face | `380–610ms` | `rotateY: 94 → 180deg` | Question Face 逐漸成為唯一可見 surface，陰影方向平順回正 |
| E — Settle | `610–700ms` | `180 → 182.5 → 180deg`，`translateZ` 與 `rotateX` 回穩 | Contact Shadow 回到卡底，Floating Shadow 回到靜止值 |

### 13.3 Easing

- Lift：`power2.out`
- First rotation：`power2.in`
- Edge moment：`power1.inOut`
- Question Face：`power2.out`
- Settle：`power2.out`

不得使用 `elastic` 或高強度 `back` easing。Settle 的 `2.5deg` 超調是重量感，不是彈跳。

### 13.4 Flip 不變條件

- Card Back 與 Question Face 不會同時可見。
- Question Face 文字不出現鏡像。
- Edge moment 可辨識至少約 `60ms`。
- 翻牌中連續點擊不建立第二條 timeline。
- 問題文字不在 `90deg` 時替換。
- `flipCard()` 仍回傳 Promise，Controller 仍以既有 `REVEAL_STARTED → flipCard → REVEAL_COMPLETED` 協調。
- `finishImmediately("flip")` 必須落在 Question Face 完整可見、`rotateY(180deg)`、陰影回穩的最終狀態。

## 14. Shadow System

### 14.1 Contact Shadow

Contact Shadow 是獨立於旋轉卡體、停留在桌面平面的元素：

| 狀態 | 寬度基準 | Blur | Opacity | Y 偏移 |
|---|---:|---:|---:|---:|
| 落桌 | 卡寬約 `86%` | `10–12px` | 約 `0.20–0.22` | `6–8px` |
| Lift | 卡寬約 `96%` | `18–22px` | 約 `0.12–0.15` | `14–18px` |
| Edge moment | Lift 基礎乘 `scaleX 0.68–0.75` | `18–22px` | 約 `0.12–0.14` | 同 Lift，水平側移 `6–10px` |

陰影色使用帶 Navy 的低飽和深灰，不使用純黑硬邊。

### 14.2 Floating Shadow

- 落桌時環境陰影約為 `0 10px 24px`、Navy 黑 `20–22%`。
- Lift 時約為 `0 26px 48px`、Navy 黑 `14–17%`。
- 陰影變化必須與 Lift、旋轉與 Settle 同步。
- 陰影不可在卡牌已落桌後延遲漂移。

### 14.3 效能

- 拖曳過程不逐幀重算昂貴 blur。
- 可使用有限組預先定義 shadow state，在 timeline 中插值。
- 不使用大型 `filter: drop-shadow()` 疊加、動畫 backdrop blur 或多層發光。

## 15. Subtle Tilt

主 Card Object 可支援克制的空間回應：

- `rotateX` 最大範圍為 `-2deg` 至 `2deg`。
- `rotateY` 相對穩定角度的最大偏移為 `-3deg` 至 `3deg`。
- pointer hover / move、drag interaction 與非常低頻的 idle response 共用同一上限。
- 使用者停止操作後，在 `220–280ms` 內以 `power2.out` 回到穩定角度。
- Tilt 不改變 GameState，不 dispatch action，不影響手勢 threshold。
- 翻牌、抽卡、洗牌、離場或 restart 進行時停用 idle tilt。
- reduced-motion 模式完全移除 tilt。

Tilt 只能讓卡牌像被光線與手指輕觸，不可變成遊樂園式 3D 卡片效果。

## 16. 首頁 Hero Card Stack

### 16.1 組成

首頁 Hero 使用 3 張完整 Card Back：

- 三張都具備 Navy 卡紙、雙層金框、四角裝飾、品牌圖形與紙張材質。
- 最前方 Card Back 顯示完整品牌內容。
- 後方兩張只露出部分，但仍是完整 Card Back，不是 outline、空白矩形或單一 border。
- 三張都固定 `3:4`。

### 16.2 疊放

| 層 | Rotation | X | Y | Z / 深度語意 |
|---|---:|---:|---:|---|
| 後左 | `-5deg` | 約 `-8%` 至 `-10%` | 約 `3–5%` | 最後方，較暗、陰影最短 |
| 後右 | `7deg` | 約 `8%` 至 `10%` | 約 `4–6%` | 中間層，亮度介於兩者 |
| 前方 | `2deg` | `0` | `0` | 最前方，完整材質與最清楚陰影 |

後方卡牌可略降低亮度，但不可透明到像 ghost layer。前後陰影的 blur、偏移與 opacity 必須不同，形成可讀的實體深度。

### 16.3 尺寸

- `390 × 844`：前方 Card Back 寬度目標 `244–260px`，是畫面的主要視覺焦點。
- `320 × 568`：寬度目標 `172–184px`，保持 CTA、文案與安全區完整。
- `768 × 1024`：寬度目標 `280–292px`。
- `1440 × 900`：寬度目標 `270–292px`，不可放大成海報。

## 17. 首頁構圖

### 17.1 固定順序

首頁由上至下：

1. 英文副標 `STORIES WE NEVER ASKED`
2. 中文主標「我們還沒聊過」
3. 三行主文案
4. 3 張 Card Back Hero Card Stack
5. CTA「開始對話」

本版不加入 Hero 與 CTA 之間的額外操作提示，避免擴充固定首頁文案。

### 17.2 垂直節奏

一般手機的間距範圍：

- 英文副標至中文主標：`8–12px`
- 中文主標至三行文案：`16–20px`
- 三行文案至 Hero：`18–28px`
- Hero 至 CTA：`20–28px`

高度低於 `620px` 時：

- 上述間距縮至 `4–8px`、`10–12px`、`10–14px`、`12–16px`。
- 優先縮間距與 Hero 尺寸，不把主標、文案或 CTA 縮成難讀尺寸。

不可出現「文字 → 巨大空白 → 小卡片 → 巨大空白 → CTA」的構圖。Hero 必須占據首頁視覺重量中心。

### 17.3 Typography

- 英文副標使用 Gold 或 Ink 的低彩度版本、全大寫與克制字距。
- 中文主標使用 Ink 與 serif，成為文字層級主角。
- 三行文案使用 Ink 的次要層級，不使用低對比淡灰。
- 所有重要文字存在於 DOM，不使用 pseudo-element 產生。

## 18. 首頁 CTA

CTA 文案固定為「開始對話」。

### 18.1 外觀

- 原生 `button`。
- 標準高度 `52–56px`；低高度 viewport 可縮至 `48px`，永不低於 `44px`。
- 以 Card Navy 實色、`1px` Gold 外框與低 opacity 內框呼應 Card Back。
- 文字使用 Question Ivory。
- 標籤左右可各放一條 `12–16px` 的細金線。
- 圓角比 Card Back 略小，保持卡牌系統感而非表單控制感。
- 不使用大面積漸層、玻璃 blur、發光或膠囊形 SaaS button。

### 18.2 互動

- `hover` 只微調 Navy 明度與 Gold 邊框，不承載必要資訊。
- `active` 只允許最多 `1px` 下壓與非常短的陰影收斂。
- `focus-visible` 在暖桌面上使用 `2px` Navy ring 與 `3px` Table Light offset，清楚且不依賴 Gold 單一色彩。
- CTA 位於 `env(safe-area-inset-bottom)` 上方。
- Enter、Space 與觸控都能啟動相同 intent。

## 19. 首頁到牌桌的視覺連續性

這一節定義後續 motion intent，不在本規格建立實作。

理想流程：

```text
Hero Card Stack
→ 首頁文字與 CTA 淡出
→ 三張 Hero Card 收整為牌堆核心
→ Card Stack 移動到牌桌舞台中心
→ scale、perspective 與 shadow 平順調整
→ 補入其餘視覺代理卡
→ 成為 gameplay deck
→ 進入既有洗牌流程
```

要求：

- Hero deck 不可按 CTA 後瞬間消失，再由另一組卡牌突然出現。
- 視覺上應讓使用者相信是同一副卡牌進入牌桌。
- 如果實作採 DOM handoff，也必須保持單一可操作牌堆語意，不能同時存在兩個可聚焦 deck。
- 首頁狀態下 Hero 是裝飾；牌桌穩定後 gameplay deck 才取得按鈕語意與焦點。
- 這段 continuity 只影響 UI / Animation，不新增 action、不修改 Controller 公開 contract。

## 20. 牌桌視覺

- Table Screen 與首頁使用相同暖灰米白霧面桌面、光向與材質。
- Card Stack 是中央舞台的視覺中心。
- 上方狀態與剩餘張數降低視覺重量，不形成 header bar。
- 底部「下一題」與「重新洗牌」靠近操作區，不形成大型 control panel。
- Question Face 顯示時，周圍 UI 不可使用相同暖白大面積 panel，以免削弱卡牌輪廓。
- 結束與錯誤狀態維持單一焦點，不轉為 dashboard。
- 背景永遠不比 Card Back 紋理或 Question Face 問題更醒目。

## 21. Responsive 規格

| Viewport | Card / Hero 目標 | 版面要求 |
|---|---|---|
| `320 × 568` | Hero 前卡 `172–184px`；Card Object 同時受高度限制 | 主標、三行文案、Hero、CTA 全部可見；無水平 overflow；safe area 完整 |
| `390 × 844` | Hero 前卡 `244–260px` | Card Stack 是第一視覺焦點；留白緊密但安靜；CTA 不貼底 |
| `768 × 1024` | Hero 前卡 `280–292px` | 維持單一中央構圖；不改成多欄；加大環境留白 |
| `1440 × 900` | Hero 前卡 `270–292px` | `.screen` 最大寬度 `960px`；卡牌保持產品尺度，不放大成海報 |

共同規則：

- `aspect-ratio: 3 / 4` 不因 breakpoint 改變。
- 水平安全區至少沿用 `max(20px, env(safe-area-inset-left/right))`。
- 垂直不足時先縮 gap、再縮 Card Object，最後才縮題目字級，且題目不低於 `18px`。
- Card Stack 的旋轉外框與陰影都必須計入 overflow 驗收。
- 桌面版維持單一卡牌焦點，不增加資訊欄或多卡展示。

## 22. Accessibility

- CTA、牌堆、主卡與底部控制維持原生或等價語意及鍵盤操作。
- Card Back 品牌文字若只作裝飾，不加入重複的可存取名稱。
- Question Face 的問題必須是實際 DOM 文字，不能烘焙在 SVG 或背景圖。
- 星級圖形 `aria-hidden="true"`，另提供「難度 N，共 5 級」。
- 3D transforms 不可改變 DOM reading order。
- Flip 完成後才依既有流程公告問題；翻牌每一角度不公告。
- Question Face 顯示時文字保持正向、可選取、可縮放與足夠對比。
- focus ring 不得被 Card Object、overflow 或 shadow 裁切。
- 3D 效果不可成為完成流程的唯一資訊來源。

## 23. Reduced Motion

當 `prefers-reduced-motion: reduce` 成立：

- 完全移除 hover、pointer 與 idle tilt。
- 不播放 `650–750ms` 的完整 3D flip。
- 不呈現大幅 `translateZ`、空間移動、角度 sweep 或 shadow lateral shift。
- Flip 使用標準 `140ms` 簡化流程：
  1. `0–60ms`：目前可見 surface 淡出。
  2. 在 opacity 0 時立即把 Card Object orientation 設為 Question Face 最終角度。
  3. `60–140ms`：Question Face 淡入。
- 簡化 flip 的卡體 lift 不超過 `2px`；Contact Shadow 可維持靜止。
- 首頁到牌桌若需要 continuity，使用短淡出與穩定位置切換，不播放大幅 3D 收整。
- 其他 gameplay 動畫沿用舊規格的 reduced-motion adapter，完整流程與操作鎖不變。
- `REVEAL_STARTED`、`REVEAL_COMPLETED`、Question ID、牌序、焦點與公告語意完全相同。
- `flipCard()` 仍回傳同一 Promise 契約，Controller 不判斷 media query。

Reduced Motion 只改 presentation，絕不改變遊戲規則或資料結果。

## 24. Architecture Boundary

依賴方向維持：

```text
Data
↓
State
↓
Session
↓
Controller
↓
UI
↓
Animation
```

### 24.1 Domain 禁止項

下列資料不得進入 `GameState`、reducer、store 或 session：

- perspective 值
- rotateX、rotateY、translateZ
- 卡片厚度、shadow 或材質
- Card Back / Question Face DOM references
- pointer tilt 與動畫進度
- CSS class 或 GSAP timeline

### 24.2 UI / Animation 責任

- UI 建立 Card Object 的語意 DOM、內容與可存取屬性。
- CSS 建立材質、邊框、厚度、靜止光線與 responsive geometry。
- Animation 實作 flip stages、lift、shadow transition、tilt 與 continuity。
- Controller 只依賴既有 Animation Port，等待 Promise 並 dispatch 既有 action。
- Animation 不查詢 QuestionRepository、不決定題目、不修改 state。
- UI 不直接修改 `remainingIds`、`drawnIds` 或 `currentCardId`。

### 24.3 既有 contract

本規格不新增或改名：

- `enterDeck()`
- `shuffleDeck()`
- `drawCard()`
- `flipCard()`
- `discardCard()`
- `resetDeck()`
- `springBack()`
- `finishImmediately()`

新增的視覺細節應由 `flipCard()` 與其內部 animation helpers 實作，不向 Controller 暴露 stage 或 CSS 數值。

## 25. Rendering 與效能限制

- 穩定畫面仍最多 8 張牌堆代理卡。
- 動畫同時合成圖層仍不得超過 12 個。
- 主要動態使用 `transform` 與 `opacity`。
- `will-change` 只在即將動畫的 Card Object、surface 與必要 shadow 上暫時啟用，完成後清除。
- 紋理保持靜態，不逐幀動畫 noise 或 background position。
- 拖曳不逐幀讀寫 layout，也不逐幀切換高成本 blur。
- Card Back 與 Question Face 內容在翻牌前已存在，翻牌過程不觸發 DOM 重建。
- iOS Safari 必須真機檢查 backface 閃面、Edge 消失、黑色合成層與 shadow clipping。
- 若效能未達標，依序降低 shadow 層數、紋理層數與代理卡合成層；不得移除 Question Face 內容或改動 Domain state。

## 26. 舊規格覆蓋表

| 舊規格位置 | 本規格的處理 |
|---|---|
| 5.1 首頁 | 固定文案與內容順序保留；背景、Hero 卡牌外觀、尺寸與垂直節奏由第 16–18 節取代 |
| 5.2 牌桌 | 三區產品資訊架構保留；桌面背景、卡牌焦點與 UI 視覺重量由第 6、20 節取代 |
| 5.3 卡牌正面資訊順序 | 產品資訊保留；視覺正式名稱改為 Question Face，順序由第 9 節取代，category 置於頂部 metadata |
| 6.1 色彩 | Navy、Gold、Ivory 品牌色保留；首頁與牌桌的大面積深 Navy 背景改為第 5–6 節的 Table 色系 |
| 6.3 卡背 | 由第 8 節完整取代，增加真實材質、雙框、四角、品牌層級、紙邊與陰影 |
| 6.4 卡牌正面 | 由第 9–10 節完整取代；Question Face 使用 Navy 細框、編號、問題、Level、SVG/CSS 星級、引導與品牌符號 |
| 6.5 尺寸 | `3:4` 與 `330px` gameplay 上限保留；Hero 與低高度流動尺寸由第 7、16、21 節補充 |
| 7.6 3D 翻牌 | 由第 11–14 節取代；標準 `700ms`、五階段、3–4px Edge、Lift 與動態陰影 |
| 7.8 Reduced motion | 其他簡化動畫保留；flip 與 tilt 由第 23 節取代 |
| 12.1 效能預算 | 原預算保留，並加入第 25 節的 Card Object、紋理與陰影限制 |
| 13.2、14.1–14.3 視覺驗收 | 功能驗收保留；背景、Card Back、Question Face、Edge、Shadow、Hero 與 reduced-motion 以第 27 節為最新基準 |

沒有列入表中的產品流程、資料、手勢、領域架構、錯誤處理、題庫與多人邊界仍完全沿用舊規格。

## 27. Visual QA 與驗收標準

### 27.1 Background

- 首頁與牌桌呈現暖灰米白霧面桌面。
- Card Back 不會融入背景。
- Question Face 即使色溫接近桌面，仍能靠 Navy 細框、紙邊與陰影辨識。
- 中央亮區、暗角與紋理都不先於卡牌被注意。

### 27.2 Card Back

- 是完整深 Navy 實體卡面，不是 outline rectangle。
- 可辨識雙層金框、四角幾何裝飾、品牌圖形、中文名稱與英文小字。
- 紙張紋理近看可察覺、一般觀看距離不形成 noise。
- Card Navy Deep 紙邊與 shadow 建立厚卡感。
- 整體成熟、極簡，不兒童化、不宮廷化。

### 27.3 Question Face

- Question Ivory 不像 pure white `div`。
- 編號、category、問題、Level、星級、引導文字與品牌符號順序正確。
- 問題是第一視覺焦點。
- 星級跨平台一致，不使用 emoji 或字型 glyph。
- 所有 20 題在 `320 × 568` 可完整閱讀。

### 27.4 3D Card Object

- Front Surface、Back Surface 與 Edge / Thickness 都存在。
- 接近 `90deg` 時能清楚感覺 `3–4px` 紙卡側邊。
- Card Back 與 Question Face 不同時穿透可見。
- Question Face 沒有鏡像文字。
- 翻牌前後圓角與輪廓一致。

### 27.5 Flip

- 可辨識 Lift、First rotation、Edge moment、Question Face 與 Settle。
- 完整動作在 `650–750ms`，標準值 `700ms`。
- Settle 只有細微慣性，不明顯 bounce。
- 連續點擊不建立平行 timeline 或破壞 state。
- `finishImmediately("flip")` 能回到合法穩定畫面。

### 27.6 Shadow

- 落桌時 Contact Shadow 靠近卡底。
- Lift 時 shadow 變大、變柔、降低 opacity，與卡體產生距離。
- Edge moment 時 shadow 有克制的水平收窄與側移。
- Settle 後 shadow 與卡片同步落桌，不殘留漂浮感。

### 27.7 Homepage Hero

- Hero 是 3 張完整 Card Back。
- 前卡完整顯示材質、雙框、圖形、中英文品牌。
- 後兩張具有不同 rotation、X/Y、深度與 shadow。
- `390 × 844` 中 Card Stack 是主要視覺焦點。
- 不出現巨大無目的空白。

### 27.8 Responsive

- `320 × 568` 無水平 overflow，主標、三行文案、Hero 與 CTA 都可見。
- `390 × 844` 構圖平衡且 Card Stack 有足夠存在感。
- `768 × 1024` 保持單一中央焦點。
- `1440 × 900` 內容不超過 `960px`，卡牌不放大成海報。
- 四個 viewport 均維持 `3:4`。

### 27.9 Accessibility

- CTA 為原生 button，觸控區至少 `44px`，Tab focus 可見。
- Question Face 文字可讀、可縮放且不依賴 3D 效果理解。
- 星級有文字替代，裝飾不重複宣告。
- focus ring 不被裁切。

### 27.10 Reduced Motion

- 沒有 tilt 與完整 3D rotation。
- Flip 以 `140ms` 淡出、orientation change、淡入完成。
- Question、焦點、announcement 與 state lifecycle 和完整動畫相同。
- 整個遊戲流程仍可完成。

### 27.11 瀏覽器與裝置

- 桌面 Chrome、Edge、Firefox、Safari 最近兩個主要版本檢查 surface、Edge、shadow 與 focus。
- iOS Safari 最近兩個主要版本至少一台真機檢查 backface、Edge、鏡像與合成層。
- Android Chrome 最近兩個主要版本至少一台真機檢查 touch、shadow 與流暢度。
- 真機未完成時，對應項目必須明確標記為裝置未驗證，不能以桌面模擬取代。

## 28. 可直接轉成實作任務的分解邊界

後續 Implementation Planning 應把本規格拆成可獨立驗收的工作，不得一次混入 Domain 修改：

1. Table 色票、語意 token 與暖桌面背景
2. 共用 Card Back 視覺與首頁 3 卡 Hero
3. 首頁構圖、CTA 與四個 viewport 響應式
4. Question Face DOM、卡號、既有 category、問題、Level 與 SVG/CSS 星級
5. Card Object 的 surfaces、3–4px Edge 與靜止陰影
6. 五階段 `flipCard()` 與 `finishImmediately("flip")`
7. Contact Shadow、Floating Shadow 與 Subtle Tilt
8. reduced-motion adapter
9. 首頁到牌桌 continuity
10. 跨瀏覽器、真機、效能與完整 Visual QA

每一項都只能改 UI、styles、animations 或相關視覺測試；若某一步要求修改 Question schema、GameState、Reducer、Store、Session 或 Controller public contract，該實作方案不符合本規格。

## 29. 規格自我審查

- 未完成標記：0。
- Card Back 與 Question Face 的正式術語已統一；既有內部 `cardFront` 識別只作相容映射。
- 所有 Card Object、Hero 與代理卡比例均固定為 `3:4`。
- 暖色 Table 與深 Navy Card Back 具有明確分離；Question Face 另以 Navy 細框、紙邊與陰影分離。
- Flip 五階段的角度、時間與 shadow 變化連續，總長固定基準為 `700ms`。
- Reduced Motion 有 `140ms` 的明確簡化流程，且不改 state 或遊戲規則。
- Data、State、Session、Controller 與既有公開 contract 均未改變。
- 沒有加入 v1 排除功能、外部資產、額外 framework 或答案保存。
- 第 26 節已明確列出被覆蓋的舊視覺要求，未列項目繼續有效。
- 第 28 節提供可獨立驗收的後續實作邊界，可直接轉成 Implementation Plan 修訂。
