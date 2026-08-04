# App Icon 設計規格與技術方案

**日期：** 2026-08-04
**狀態：** 規格與方案，**未修改 production、未產生任何圖檔、未執行 Git 操作**
**視覺方向（已確認）：** 深藍實心底、金色對話氣泡／愛心圖騰、無文字、不使用未定案品牌名

---

## 0. 現況盤點（實測）

### 0.1 `assets/icons/` 只有一個檔案

`conversation-mark.svg`，441 bytes，`viewBox="0 0 64 64"`，**描邊繪製**
（`fill="none"`、`stroke="currentColor"`、`stroke-width="2"`），內容為兩個互扣的
對話框加一條連接線。

它同時被**四處**使用：

| 位置 | 用途 |
|---|---|
| `index.html:26` | `rel="icon"` favicon |
| `index.html:180` | 牌桌頁首 `<img>` 標記 |
| `styles/card.css:243,245` | 卡背品牌標記（CSS `mask`，金色 `#C5A45E`） |
| `styles/card.css:527,529` | Question Face 標記（CSS `mask`，深藍 54% 不透明度） |

**兩處是 CSS mask，只吃 alpha 通道。** 這代表任何對此 SVG 幾何的修改都會直接改變
卡背與 Question Face 的渲染結果——而 `conversation-mark.svg` **不在** 19 個受保護
檔案清單內，`styles/card.css` 才在。也就是說，改動這個 SVG 會造成
**hash 稽核抓不到的視覺回歸**。

> **結論一：`conversation-mark.svg` 一個位元組都不動**，並為它新增獨立的 hash 釘選測試。

### 0.2 首頁品牌標記是另一個、且更貼近指定方向的圖形

`.home-brand__mark`（`index.html:64–77`，`viewBox="0 0 72 58"`）：
**一顆愛心，內含一個對話框，中心一個圓點**——正是你指定的「對話氣泡／愛心」語彙。
同樣是描邊（`stroke-width: 2.1`、`--color-gold-500`）。

幾何量測（以愛心外框為基準）：

| 元素 | 座標範圍 | 佔愛心寬度 |
|---|---|---|
| 愛心 | x 10–62、y 11.5–53 | 52 × 41.5（比例 1.253） |
| 對話框 | x 22.5–49.5、y 19–40 | 27（**51.9%**） |
| 兩側留白 | 各 12.5 | **各 24.0%** |

### 0.3 描邊圖形在小尺寸必然失效——這是決定性的數字

`stroke-width: 2` 在 `viewBox 64` 中，渲染到 N px 的實際筆畫寬度為 `2N/64`：

| 輸出尺寸 | 實際筆畫 | 判定 |
|---:|---:|---|
| **16px** | **0.500px** | **次像素，反鋸齒後糊成灰影，形狀消失** |
| **32px** | **1.000px** | 剛好一像素，脆弱、易斷 |
| 48px | 1.500px | 勉強 |
| 180px | 5.625px | 良好 |
| 512px | 16.000px | 良好 |

首頁標記（`viewBox 72`、`stroke-width 2.1`）在 16px 為 **0.467px**，同樣失效。

> **結論二：兩個現有標記都無法直接用於 App Icon。** 概念可以完全沿用，
> **繪製必須從描邊改為實心填色 + 負空間**。

### 0.4 色彩與對比（實算）

| 前景 | 背景 | 對比 |
|---|---|---:|
| `#C5A45E` gold-500 | `#0A2035` navy-900 | **6.96 : 1** |
| `#C5A45E` gold-500 | `#061522` navy-950 | 7.77 : 1 |
| `#DEC98F` gold-300 | `#0A2035` navy-900 | **10.12 : 1** |
| `#DEC98F` gold-300 | `#061522` navy-950 | 11.30 : 1 |
| `#C5A45E` gold-500 | `#173B5B` navy-700 | 4.88 : 1 |

小尺寸的瓶頸是**筆畫寬度**而非對比——gold-500 在 navy-900 上已有 6.96:1，遠高於
4.5:1 門檻。

### 0.5 `assets/icons/` 已在 allowlist 內（遞迴）

`ARTIFACT_ALLOWLIST.directories` 含 `assets/icons`，且為遞迴比對。

> **結論三：新增圖示檔案不需要修改 allowlist，會自動上線。**
> 但反過來說，任何誤放進 `assets/icons/` 的檔案也會**無聲部署**。需要補一道
> 「目錄內每個檔案都必須被 production 引用或明列」的守門測試。

---

## 1. 圖形構成

**「對話心」—— 一顆實心金色愛心，內部以負空間切出一個對話框。**

這是把 `.home-brand__mark` 的既有概念（愛心在外、對話框在內）原樣保留，只把
**描邊換成實心＋挖空**。圖底關係、比例、語意都與首頁一致，因此 App Icon、首頁
品牌標記、卡背金色標記會讀成同一套語彙。

構成規則：

1. **一個外輪廓**：愛心，單一封閉路徑，無描邊。
2. **一個負空間**：對話框（圓角矩形＋左下小尾巴），從愛心中挖除，露出深藍底。
3. **沒有第三個元素。** 首頁標記的中心圓點捨棄——在 48px 以下它會與對話框邊緣
   併成一團。
4. **沒有邊框、沒有內框線、沒有漸層。** 卡背的雙層金色細框（`1px`）在圖示尺度就是
   你要避免的「過細線條」，明確排除。
5. **底色滿版不透明**，四邊無透明像素。

比例沿用 0.2 的量測：對話框寬 = 愛心寬 × **51.9%**，兩側留白各 **24.0%**，
愛心高 = 愛心寬 × **0.798**。

### 為何不用「對話框在外、愛心在內」

反轉圖底會讓外輪廓變成矩形，在 iOS 圓角遮罩下與底板貼合、失去識別性；愛心作為
外輪廓在任何遮罩下都保有可辨識的剪影。

---

## 2. 安全區與 maskable safe zone

**Maskable 規範：** 安全區是以畫布中心為圓心、直徑為畫布 **80%** 的圓。
512 畫布 → 半徑 **204.8px**。此圓內的內容保證不被任何平台遮罩裁掉。

| 輸出 | 標記寬 | 佔畫布 | 標記高 | 外接半徑 | 安全區 | 餘裕 |
|---|---:|---:|---:|---:|---:|---:|
| `icon-512.png`（any） | 320 | 62.5% | 255 | 204.8 | — | 邊距 96 / 128 |
| `icon-maskable-512.png` | **264** | 51.6% | 211 | **169.0** | 204.8 | **35.8px（17.5%）** |
| `icon-192.png`（any） | 120 | 62.5% | 96 | — | — | 邊距 36 / 48 |
| `apple-touch-icon.png` | 112 | 62.2% | 89 | — | — | 邊距 34 / 45.5 |

**iOS：** 系統套用約 22.4% 的連續圓角遮罩，**不裁切中央**。我方提供正方形不透明
圖，不自行加圓角（自行加會與系統遮罩疊出雙層圓角）。標記外接框角落位於
(34, 45.5)–(146, 134.5)，遠離圓角區。

**小尺寸採光學放大：** 畫布越小，標記相對越大，否則會顯得縮在中間。

| 畫布 | 標記寬 | 佔畫布 |
|---:|---:|---:|
| 48 | 34 | 70.8% |
| 32 | 24 | 75.0% |
| 16 | 13 | 81.3% |

---

## 3. 背景與金色色碼

| 角色 | 色碼 | 對應 token | 理由 |
|---|---|---|---|
| 底板 | **`#0A2035`** | `--color-navy-900` / `--color-card-back` | 與卡背底色完全相同 |
| 圖騰 | **`#C5A45E`** | `--color-gold-500` | 與卡背金色標記完全相同，6.96:1 |
| 16px 例外 | `#DEC98F` | `--color-gold-300` | **僅在** 16px 實際光柵化後判定過暗時啟用（10.12:1）。ICO 支援逐尺寸獨立影像，此替換不影響其他尺寸 |

**平底、無漸層。** 卡背的頂部受光漸層是 3.5% 不透明度的 ivory，在圖示尺度下不可見，
只會增加檔案複雜度。明確排除。

色碼不得手寫進圖檔而與 token 脫鉤——第 8 節的測試會從 `styles/tokens.css` 讀出
token 值並比對圖檔內的色碼。

---

## 4. 各尺寸輸出需求

| 檔案 | 尺寸 | 格式 | manifest `purpose` | 用途 |
|---|---:|---|---|---|
| `assets/icons/app-icon.svg` | 向量 | SVG | — | 現代瀏覽器 favicon（`type="image/svg+xml"`）**與所有點陣輸出的唯一母版** |
| `assets/icons/favicon.ico` | 16／32／48 | ICO（32-bit BGRA） | — | 舊版瀏覽器分頁與書籤 |
| `assets/icons/icon-192.png` | 192 × 192 | PNG | `any` | Android 主畫面、manifest |
| `assets/icons/icon-512.png` | 512 × 512 | PNG | `any` | manifest、啟動畫面 |
| `assets/icons/icon-maskable-512.png` | 512 × 512 | PNG | `maskable` | Android 自適應圖示 |
| `assets/icons/apple-touch-icon.png` | 180 × 180 | PNG | — | iOS 主畫面 |

共同要求：**sRGB、不透明、無 alpha 邊緣、無內嵌 metadata**。
PNG 使用 8-bit truecolor；全部由母版以 **4× 超取樣**光柵化後降采樣，確保邊緣乾淨。

### 可選：社群分享圖（本輪只列規格，不產出、不填 `og:image`）

`assets/social/og-image.png`，1200 × 630，深藍底，標記寬約 150px，
作品名「我們還沒聊過」以襯線體約 64px ivory，副標 Stories We Never Asked
約 28px 金色。內容限制在中央 1128 × 558 安全區內（各家裁切不同）。

**注意：** `assets/social/` 是**新目錄**，不在現有 allowlist 內，屆時必須明示加入。

---

## 5. favicon 在 16px／32px 的簡化策略

三階簡化。每一階的觸發點由實際特徵尺寸決定，不是主觀判斷。

| 階 | 適用 | 內容 | 最小特徵 |
|---|---|---|---|
| **A 完整** | ≥ 48px | 實心愛心 ＋ 對話框負空間 ＋ 尾巴 | 48px 時尾巴 3.9 × 3.3px、兩側留白 8.2px |
| **B 去尾** | 32px | 實心愛心 ＋ 對話框負空間，**移除尾巴** | 對話框寬 12.5px、兩側留白 5.8px |
| **C 剪影** | 16px | **實心愛心，完全不挖空** | 愛心寬 13px |

依據：

- **32px 移除尾巴**，因為尾巴此時只有 2.8 × 2.3px，反鋸齒後會變成貼在對話框角落的
  一顆模糊像素，讀起來像瑕疵而非造型。
- **16px 移除整個負空間**，因為對話框僅 6.75px 寬、與愛心邊緣的留白約 3.1px，
  而愛心自身的雙圓弧凹口在此尺寸只有約 2px。同時保留兩者會讓 13px 的圖形出現
  四個 2–3px 的細節，整體糊成一塊。**單一實心愛心在 16px 仍然完全可辨識**，
  且與 Tier A 的剪影一致，不會讓人覺得換了圖。

ICO 內三張影像各自獨立繪製（不是同一張縮放），這正是 ICO 格式的用途。

---

## 6. 能否沿用現有 SVG 圖騰

| 資產 | 沿用判定 |
|---|---|
| `assets/icons/conversation-mark.svg` | **不沿用，且不修改。** 描邊式（16px → 0.5px 筆畫）；且被兩處 CSS `mask` 使用，任何改動都會改變卡背與 Question Face，而它不在受保護清單內，hash 稽核抓不到 |
| `.home-brand__mark`（首頁內嵌 SVG） | **沿用概念與比例，重繪造型。** 愛心含對話框的圖底關係、51.9% 對話框寬、24.0% 兩側留白、0.798 高寬比全部保留；描邊改為實心＋負空間 |

換句話說：**需要重新繪製，但不是重新設計。** 新母版是既有首頁標記的實心版本，
不是另一個圖形。這也讓首頁（描邊、金色）與 App Icon（實心、金色）維持刻意的
層級差異——首頁是輕盈的線條標記，圖示是需要在 16px 存活的實心印記。

---

## 7. 預計新增與修改的檔案

### 新增（6 個資產 ＋ 1 個工具）

| 檔案 | 說明 |
|---|---|
| `assets/icons/app-icon.svg` | 母版，含滿版深藍底板與實心金色圖騰，**不使用 `currentColor`** |
| `assets/icons/favicon.ico` | 16／32／48 三張獨立影像 |
| `assets/icons/icon-192.png` | |
| `assets/icons/icon-512.png` | |
| `assets/icons/icon-maskable-512.png` | |
| `assets/icons/apple-touch-icon.png` | |
| `tools/build-icons.mjs` | 由母版光柵化產出上述點陣檔（**在 denylist 內，永不上線**） |

### 修改

| 檔案 | 變更 |
|---|---|
| `manifest.webmanifest` | 新增 `icons` 陣列（3 筆） |
| `index.html` | `rel="icon"` 由 `conversation-mark.svg` 改為 `favicon.ico` ＋ `app-icon.svg`；新增 `apple-touch-icon` |
| `tests/releaseArtifact.test.mjs` | 新增第 8 節的契約 |
| `docs/deployment-allowlist-2026-08-04.md` | 圖示由「未來加入」移至已完成 |
| `docs/release-gap-analysis-2026-08-04.md` | §23.2 移除已完成的圖示項目 |
| `tests/manual/v1-browser-qa.md` | QA 紀錄 |

### 不修改

`assets/icons/conversation-mark.svg`、19 個受保護檔案、任何 `styles/*.css`、
任何 `src/**`。**圖示工作完全不觸碰執行期程式。**

### allowlist

**不需要修改。** `assets/icons` 已遞迴涵蓋（見 0.5）。

---

## 8. manifest、index.html、allowlist 與測試如何更新

### manifest.webmanifest

```json
"icons": [
  { "src": "./assets/icons/icon-192.png", "sizes": "192x192",
    "type": "image/png", "purpose": "any" },
  { "src": "./assets/icons/icon-512.png", "sizes": "512x512",
    "type": "image/png", "purpose": "any" },
  { "src": "./assets/icons/icon-maskable-512.png", "sizes": "512x512",
    "type": "image/png", "purpose": "maskable" }
]
```

其餘欄位一律不動。**加入 `icons` 後 manifest 才具備可安裝性**，但仍不建立
Service Worker——本專案沒有離線需求，此決策不變。

### index.html

```html
<link rel="icon" href="./assets/icons/favicon.ico" sizes="32x32" />
<link rel="icon" href="./assets/icons/app-icon.svg" type="image/svg+xml" />
<link rel="apple-touch-icon" href="./assets/icons/apple-touch-icon.png" />
```

順序刻意如此：理解 SVG 的瀏覽器會取後者，舊瀏覽器落回 ICO。全部維持文件相對
路徑，子路徑部署不受影響。

### 測試（新增 9 項契約）

| # | 契約 | 擋住什麼 |
|---|---|---|
| 1 | manifest 每筆 icon 的 `src` 存在、在 allowlist 內、具備 `sizes`／`type`／`purpose` | 指向不存在的圖檔（**現有守門，屆時由略過轉為實測**） |
| 2 | 恰好一筆 `maskable`，且為 512 | 漏掉或重複宣告自適應圖示 |
| 3 | `index.html` 三個 icon 連結齊備，且每個 href 實際存在 | 宣告與檔案脫節 |
| 4 | **解析 PNG IHDR**，實際像素尺寸須等於 manifest 宣告的 `sizes` | 匯出尺寸錯誤卻標成正確（純 Node，無相依） |
| 5 | **解析 ICO 目錄**，須含 16／32／48 三個項目 | ICO 只塞一張而假裝多尺寸 |
| 6 | `app-icon.svg` 含滿版不透明底板，且**不含 `currentColor`** | 圖示顏色被外部繼承而在不同情境變色 |
| 7 | `app-icon.svg` 的底板與圖騰色碼須等於 `tokens.css` 的 `--color-navy-900` 與 `--color-gold-500` | 圖示色彩與品牌 token 漂移 |
| 8 | **`conversation-mark.svg` 的 SHA-256 釘選** | 0.1 指出的無聲卡背回歸 |
| 9 | `assets/icons/` 內每個檔案都必須被 production 引用或明列 | 0.5 指出的誤放檔案無聲部署 |

---

## 9. 需要你決定的一件事：點陣檔由誰產出

母版 SVG 我可以直接撰寫——它是純文字、可審閱、可 diff、可版本控制。
**但 PNG 與 ICO 需要光柵化器，而本專案零相依、無建置步驟。**

本機實測可用工具：

| 工具 | 狀態 |
|---|---|
| ImageMagick／Inkscape／rsvg-convert | 皆未安裝 |
| Python 3.11 ＋ Pillow 12.2 | 可用，但 Pillow **無法讀 SVG**（缺 cairosvg） |
| Node 24 | 可用 |

兩條路：

**A（建議）— 純 Node 離線產生器 `tools/build-icons.mjs`。**
解析母版 SVG 的路徑資料 → 攤平貝茲曲線 → 4× 超取樣掃描線填色 → 以內建 `zlib`
編碼 PNG → 打包 ICO。**零新增相依、單一工具鏈、完全決定性**，且母版是唯一
幾何來源，不會有兩份幾何各自漂移的風險。工具放在 `tools/`（已在 denylist），
產物提交進倉庫，執行期完全不需要它。約 150–200 行。

**B — 你以設計工具從母版匯出**，再放進 `assets/icons/`。
你對造型有完全的手工控制權，但每次調整都要重跑手動流程，且第 4／5 項測試會變成
唯一的把關（這也正是它們存在的理由）。

無論選哪條，**我都不會產生任何臨時佔位圖示**——測試第 1 項會讓缺檔直接失敗，
不會有「看起來完成了其實指向空檔」的狀態。

---

## 10. 提案階段未做的事

未修改任何 production 檔案；未產生任何圖檔或佔位圖；未修改 `manifest.webmanifest`
與 `index.html`；未執行 `git init`、`commit`、`push`；未建立 Repository、workflow
或部署；未填入 `og:image`。測試基線維持 **466 / 466**，19 個受保護檔案 hash 全未變。

---

# 執行紀錄 — 2026-08-05

方案經核准，並收到最終視覺基準圖。以下記錄實作結果與過程中的判定。

## 11. 產出方式：路線 A

採用 `tools/build-icons.mjs`，純 Node、零相依：貝茲攤平 → 8× 垂直超取樣掃描線填色
（水平方向為解析覆蓋率）→ 以內建 `zlib` 編碼 PNG → 打包 ICO。

**與原提案的一項調整：** 提案寫「母版 SVG 是唯一幾何來源，光柵化器解析它」。
實作改為**產生器持有幾何，同時輸出 SVG 母版與所有點陣檔**。

理由是負空間的填色規則：若由產生器解析母版的 `d` 並依子路徑重組層級（Tier B 去尾、
Tier C 去對話框），奇偶與非零環繞規則在「本體與尾巴重疊處」都會把洞重新填成金色。
由產生器參數化地建構輪廓，Tier B／C 只是 `withTail=false` 與 `bubble=null`，
不需要任何布林運算，也不會有兩份幾何。母版 SVG 因此是產出物，而非輸入。

## 12. 基準圖中的兩處數值不一致與判定

| 項目 | 基準圖標註 | 採用 | 理由 |
|---|---|---|---|
| 愛心高寬比 | 尺寸線 `280.0 (54.7%)` 對 `320.0 (62.5%)` → **0.875**；但文字說明寫 `0.798` | **0.875** | 尺寸線是明確的工程標註，且與圖中實際繪製的愛心一致。`0.798` 是提案階段的舊值被帶進說明文字 |
| maskable 邊線餘裕 | `約 35.8px (17.5%)` | **實測 60.1px (29.3%)** | 圖上的 35.8px 是以 0.798 比例的外接矩形半對角線估算。實際愛心的外接框四角是空的，真正的最遠著墨半徑遠低於半對角線 |

另外，幾何圖上方的 `266.0 (51.9%)` 標註**判讀為 maskable 版本的圖騰寬度**
（264px）以虛線內構線呈現，而非對話框寬度——因為圖中同時有虛線圓（安全區）作為
內構線，且 266 ≈ 264；若解為對話框寬則會是愛心寬的 83%，與圖中實際繪製的比例
不符。對話框幾何因此依基準圖的**實際繪製**設定，未由標註推導。

**已依基準圖的尺寸線與繪製結果製作，未重新設計、未改變圖騰概念。**

## 13. 實測結果

### 幾何（由 PNG 逐像素解碼量測，非由產生器自報）

| 檔案 | 圖騰外框 | 規格寬 | 比例 | 置中 | 最遠著墨半徑 / 安全區 |
|---|---|---:|---:|---|---|
| `icon-512.png` | **320 × 280** | 320 | 0.875 | 左右 96 / 96、上下 116 / 116 | 175.4 / 204.8 |
| `icon-maskable-512.png` | **264 × 232** | 264 | 0.879 | 左右 124 / 124、上下 140 / 140 | **144.7 / 204.8（餘裕 29.3%）** |
| `icon-192.png` | **120 × 106** | 120 | 0.883 | 左右 36 / 36、上下 43 / 43 | 65.9 / 76.8 |
| `apple-touch-icon.png` | **112 × 98** | 112 | 0.875 | 左右 34 / 34、上下 41 / 41 | 61.5 / 72.0 |

`icon-512.png`（`any`）的最遠著墨半徑 175.4px 同樣落在 204.8px 安全區內，
因此即使被平台套用遮罩也不會裁到圖騰。

### 檔案

| 檔案 | 大小 | 格式實測 |
|---|---:|---|
| `app-icon.svg` | 774 B | `viewBox 0 0 512 512`，滿版 `<rect>` 底板，單一 `fill-rule="evenodd"` 路徑 |
| `icon-512.png` | 8,174 B | 512 × 512、8-bit、colour type **2（truecolour，無 alpha 通道）**、非交錯、無 `tRNS` |
| `icon-maskable-512.png` | 7,033 B | 同上 |
| `icon-192.png` | 2,837 B | 同上 |
| `apple-touch-icon.png` | 2,688 B | 同上 |
| `favicon.ico` | 15,086 B | 三格 16 / 32 / 48，皆 32-bit BGRA，alpha 全 255 |

PNG 採 colour type 2 是刻意的：該格式**在結構上就無法帶 alpha 通道**，
「不透明、無透明邊緣」因此由檔案格式保證，而不是靠繪製時記得填滿。

### 小尺寸簡化（實測著墨佔比）

三格是各自獨立繪製的，不是同一張縮放——16px 的著墨佔比明顯高於 32px，因為
Tier C 沒有挖空。此差異已寫成測試斷言，若哪天有人改成單張縮放會立刻失敗。

### 母版與點陣一致性

於瀏覽器將 `app-icon.svg` 與 `icon-512.png` 各自繪入 512 canvas 後逐像素比對：

- 平均每通道差 **0.062**
- 差異超過反鋸齒門檻的像素 **1,152 / 262,144（0.439%）**，全部位於邊緣
- 取樣色值：底板 `rgb(10,32,53)` = `#0A2035`、圖騰 `rgb(197,164,94)` = `#C5A45E`，**完全相符**

## 14. 整合結果

`manifest.webmanifest` 新增 3 筆 `icons`；`index.html` 的 `rel="icon"` 由
`conversation-mark.svg` 改為 `favicon.ico` ＋ `app-icon.svg`，並新增
`apple-touch-icon`。

`assets/icons/conversation-mark.svg` **一個位元組都沒有改動**，四處使用全部維持
原狀（卡背與 Question Face 的 CSS mask、牌桌頁首 `<img>`）；它不再是 favicon，
但仍是 in-app 標記。

### 測試

新增 `tests/appIcons.test.mjs`，15 項；`tests/releaseArtifact.test.mjs` 移除
`apple-touch-icon` 的「必須不存在」斷言（已完成）。基線 **466 → 481**。

測試刻意**自行解碼檔案**而非相信 manifest 的標示：PNG 解 IHDR 與 IDAT、
ICO 解目錄與 BGRA 像素、SVG 解路徑座標。此外釘選 `conversation-mark.svg` 的
SHA-256，並斷言 `assets/icons/` 內不得有未列冊的檔案（該目錄遞迴上線）。

### Browser QA

於倉庫根目錄與 `/conversation-card-game/` 子路徑鏡像兩處驗證：六個圖示全部
HTTP 200 且 MIME 正確、瀏覽器解碼尺寸全部相符、manifest 的三個 icon 相對
manifest URL 解析後全部落在子路徑內、46 個資源 0 失敗 0 逸出。

子路徑鏡像上重跑完整二十題：層數序列
`8,8,7,7,6,6,6,5,5,4,4,4,3,3,2,2,2,1,1,0` 與先前完全一致，`complete` 為 0，
卡背仍由 `conversation-mark.svg` 遮罩，零可聚焦 proxy，無水平溢出。

### 順帶修正

`tools/dev-server.mjs` 補上 `.ico` 與 `.png` 的 MIME 型別（原本落到
`application/octet-stream`）。開發用檔案，在 denylist 內，不影響上線。

## 15. 本輪仍未做的事

未執行 `git init`、`commit`、`push`；未建立 GitHub Repository、workflow 或部署；
未加入 Footer；未建立 Service Worker；未填入 `og:image`、`canonical` 或任何網址；
未產生社群分享圖。
