# GitHub Pages 部署 Allowlist 方案

**日期：** 2026-08-04
**狀態：** 方案，**未建立 workflow、未執行 Git 操作、未部署**
**部署方式：** GitHub Actions artifact（`main` 保留完整原始碼，workflow 只打包 production allowlist）
**可執行契約：** `tests/releaseArtifact.test.mjs`（24 項，隨 `npm test` 執行）

> **2026-08-04 更新（Release Preparation 第二批）：** allowlist 已加入
> `manifest.webmanifest`、`LICENSE.md`、`NOTICE.md`。詳見第 1 節與第 6 節。

---

## 1. 必須上線的檔案與資料夾

| 路徑 | 類型 | 為何必須 |
|---|---|---|
| `index.html` | 檔案 | 唯一進入點 |
| `manifest.webmanifest` | 檔案 | 由 `index.html` 以 `rel="manifest"` 載入；`start_url`／`scope` 為相對路徑，於子路徑正確解析 |
| `LICENSE.md` | 檔案 | 第一方 All Rights Reserved 條款，須隨作品散布 |
| `NOTICE.md` | 檔案 | 第三方聲明，須隨其所描述的程式碼散布 |
| `styles/` | 目錄（9 個 CSS） | 全部由 `index.html` 直接載入 |
| `src/` | 目錄（28 個 JS 模組） | ES module 圖從 `src/main.js` 展開，全部可達 |
| `data/` | 目錄 | 執行期唯一的資料請求 `./data/questions.json` |
| `assets/icons/` | 目錄 | favicon 與卡背圖騰遮罩（`card.css` 以 `url()` 引用） |
| `assets/vendor/gsap/` | 目錄 | GSAP 3.12.5 runtime；**`LICENSE.txt` 與 `SOURCE.txt` 必須一併上線**，授權通知須隨其所描述的程式碼散布 |

**staging 實測大小：348 KB**（原倉庫 13 MB）。子路徑鏡像實測載入 46 個資源、
0 個失敗、0 個逸出 `/conversation-card-game/`。

### `.md` 進入 artifact 是否安全

安全，因為採用的是 **Actions artifact** 而非傳統分支發布。`upload-pages-artifact`
上傳的內容會原樣提供，不經過 Jekyll，因此 `LICENSE.md` 與 `NOTICE.md` 會保留
原路徑，不會被轉成 `.html`、也不會消失。這同時也是 `.nojekyll` 不需要的原因。
瀏覽器會下載而非渲染這兩個檔案，可以接受——它們的用途是隨作品散布授權，不是
供線上閱讀。

### App Icon（2026-08-05 完成，allowlist 未變更）

`assets/icons/` 已是遞迴 allowlist 項目，因此新增的 `app-icon.svg`、
`favicon.ico`、`icon-192.png`、`icon-512.png`、`icon-maskable-512.png`、
`apple-touch-icon.png` **自動上線，不需修改 allowlist**。

反面風險是任何誤放進該目錄的檔案也會無聲部署，因此
`tests/appIcons.test.mjs` 補了一道守門：`assets/icons/` 內每個檔案都必須列冊，
出現未列冊檔案即失敗。

### 未來階段會加入 allowlist 的項目

`robots.txt`、`assets/social/og-image.png`（**`assets/social/` 是新目錄，
不在現有 allowlist 內，必須明示加入**）。加入時必須同步更新
`tests/releaseArtifact.test.mjs` 的 `ARTIFACT_ALLOWLIST`，形成明示的變更閘門。

`README.md` **刻意不上線**：它是倉庫文件，不是網站內容，並由測試斷言其不在
allowlist 內。

---

## 2. 必須排除的檔案與資料夾

| 路徑 | 大小 | 排除理由 |
|---|---:|---|
| `tests/` | **11 MB** | 測試、fixture、63 張 QA 截圖（9.5 MB）、內部 QA 紀錄 |
| `docs/` | **2.3 MB** | 設計規格、實作計畫、gap 分析、`docs/references/` 參考設計圖（1.8 MB） |
| `tools/` | 4 KB | 開發用靜態伺服器，非產品 |
| `package.json` | — | 開發中繼資料，執行期不需要 |
| `.gitignore`、`.github/` | — | 版本控制與 CI 設定 |
| 任何 dotfile | — | 預設排除 |

`ARTIFACT_DENYLIST` 已將前六項編碼為測試，並額外逐一驗證五個具代表性的內部檔案（含 QA 紀錄、截圖、參考圖、gap 分析、dev server）確實不可部署。

---

## 3. Workflow 應上傳哪個 staging 目錄

**`dist/`** —— 由 workflow 依 allowlist 組建，已加入 `.gitignore`，永不進入版本控制。

概念流程（**本輪不建立實際 workflow**）：

```text
1. checkout
2. setup-node
3. npm test                     ← 442 項，含 allowlist 契約
4. 依 allowlist 複製到 dist/
5. 驗證 dist/（見第 4 節）
6. actions/upload-pages-artifact  path: dist/
7. actions/deploy-pages
```

### `.nojekyll` 的判定

**不需要建立。** `actions/upload-pages-artifact` + `actions/deploy-pages` 會直接把 artifact 當靜態內容服務，**完全不經過 Jekyll**。`.nojekyll` 只在傳統的「從分支發布」模式才有意義。本專案採 Actions artifact 部署，因此刻意不建立此檔。

---

## 4. 如何驗證 staging 目錄乾淨

部署前對 `dist/` 執行四道檢查：

| # | 檢查 | 判定 |
|---|---|---|
| 1 | `dist/` 頂層項目必須恰為 `index.html`、`assets`、`data`、`src`、`styles` | 出現其他項目即失敗 |
| 2 | `dist/` 內不得存在 `tests`、`docs`、`tools`、`package.json`、任何 dotfile | 命中即失敗 |
| 3 | `dist/` 內不得有 `.md` 檔（GSAP 的 `.txt` 授權除外） | 命中即失敗，可攔截誤入的內部文件 |
| 4 | `dist/` 總大小應在 **1 MB** 以內（目前 440 KB） | 超出代表有大型素材誤入，需人工確認 |

檢查 3 的設計理由：內部 QA 與規格全部是 Markdown，用副檔名把關比逐檔比對更不容易漏。

### 已完成的實測驗證

本輪已在 scratchpad 建立子路徑鏡像並用真實 HTTP 伺服器驗證：

- 依 allowlist 複製後，`tests`／`docs`／`tools`／`package.json` **皆不存在**於 staging。
- 以 `/conversation-card-game/` 子路徑服務時，7 個代表性生產資源**全部 200**。
- 4 個排除路徑**全部 404**。
- 瀏覽器實跑：進場 → 洗牌 → 抽卡 → 鍵盤翻面 → 方向鍵離場全部通過，進度 `1 / 20`，**45 個資源零失敗、零逸出子路徑**。

---

## 5. 部署前的測試與資源檢查

### 5.1 自動化（CI 內執行）

```bash
npm test        # 442 項，含 11 項 allowlist 與子路徑契約
```

`tests/releaseArtifact.test.mjs` 已將以下規則變成永久防線：

1. 每個 allowlist 路徑實際存在
2. allowlist 與 denylist 永不重疊（含五個具名內部檔案）
3. `index.html` 的每個 `href`／`src` 都是 `./` 相對、指向 allowlist 內、且檔案存在
4. 從 `src/main.js` 展開的整個模組圖都在 allowlist 內，且不 import `tests/`／`tools/`
5. 執行期 JSON 資料請求在 allowlist 內
6. **子路徑安全**：所有引用對 `https://example.github.io/conversation-card-game/` 解析後都不逸出子路徑；production 不得有根絕對路徑
7. production 不載入任何遠端來源（CSS 無 `@import`／`https:`，模組僅允許 SVG namespace 常數）
8. `theme-color` 必須等於 `--color-page` 解析出的實際色值
9. 中性 metadata 齊備（`lang`、`charset`、`viewport`、`color-scheme`、description 長度與非佔位）
10. 在 URL 確定前不得出現 canonical／`og:url`／`og:image`，且必須留有 `RELEASE PENDING` 標記
11. 品牌相依的 metadata 刻意缺席，且不得混入任何虛構品牌字樣

### 5.2 部署後（線上手動）

見 Release Gap Analysis 第 13 節。其中**最高風險的一項**由本輪實測確認，必須列為 MUST：

> **無結尾斜線的 URL 必須實測。** 實測證明：以 `/conversation-card-game`（無斜線）載入時，**12 個生產資源全部 404、應用完全無法啟動**（`runtimeStatus` 停在 `loading`），因為 `./` 會相對於網域根解析。GitHub Pages 通常會 301 補上斜線，但這是整個部署最單點的依賴，上線後必須親自驗證一次。

---

## 6. `404.html` 的必要性評估

**結論：第一版不需要，建議延後。**

| 判準 | 評估 |
|---|---|
| 深層路由 | **不存在** —— 無 client-side routing、無 History API |
| 應用內部產生的 404 | **不可能** —— 所有引用都在 allowlist 內且有測試把關 |
| 使用者可能誤入的路徑 | 僅有手動輸入或外部連結錯誤 |
| GitHub 預設 404 | 功能正常，只是無品牌感 |
| 客製 404 的成本 | 需要品牌視覺才有意義，而品牌名稱尚未定案 |
| 風險 | 若做成自動導回首頁，會**遮蔽**資源遺失的真實錯誤 |

→ 待品牌定案後，若仍想要品牌化的錯誤頁再補；**不列為上線阻擋項**。

---

## 7. 本輪確認的風險清單

| 風險 | 狀態 |
|---|---|
| 無結尾斜線導致全站失效 | **已量化**（12 個資源 404），依賴 Pages 301，上線必測 |
| `/favicon.ico` 404 | **已確認會發生**，待 R-3 補圖示解決；目前僅 console 噪音 |
| 大小寫敏感 | Pages 為 Linux，本機 Windows 不敏感；由測試逐一比對 `href`／`src` 與實際檔案存在性把關 |
| 測試截圖／內部文件外洩 | **已由 allowlist 結構性排除**，且有測試強制 |
| 遠端相依 | 已驗證為零 |
| GSAP 授權 | 授權檔已列入必須上線清單；**條款確認仍待你決定** |

---

## 8. 本輪未做的事

未建立 workflow、未建立 `dist/`、未執行 `git init`／`commit`／`push`、未建立 GitHub Repository、未啟用 Pages、未建立 `LICENSE`／`NOTICE`／`COPYRIGHT`、未建立 App icon、未加入 Footer、未加入 Service Worker、未建立 `robots.txt`、未建立 `sitemap.xml`、未建立 `.nojekyll`、未建立 `404.html`。
