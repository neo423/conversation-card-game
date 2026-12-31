# Cloudflare Pages Release Artifact Allowlist

**日期：** 2026-08-04
**狀態：** Build preparation 已完成；**尚未新增 remote、尚未連接 Cloudflare、尚未部署**
**部署方式：** Cloudflare Pages 執行 `npm run build:release`，Build output directory 設為 `dist`
**可執行契約：** `tools/build-release.mjs`、`tests/buildRelease.test.mjs`、`tests/releaseArtifact.test.mjs`

> **2026-08-05 更新（Cloudflare build preparation）：** production allowlist 已集中由
> `tools/build-release.mjs` 管理；builder 會清空並重建 `dist/`、拒絕非白名單內容，
> 並在產物中驗證 HTML、CSS、JavaScript 與 manifest 的本機引用。

---

## 1. 必須上線的檔案與資料夾

| 路徑 | 類型 | 為何必須 |
|---|---|---|
| `index.html` | 檔案 | 唯一進入點 |
| `manifest.webmanifest` | 檔案 | 由 `index.html` 以 `rel="manifest"` 載入；`start_url`／`scope` 為相對路徑，於子路徑正確解析 |
| `LICENSE.md` | 檔案 | 第一方 All Rights Reserved 條款，須隨作品散布 |
| `NOTICE.md` | 檔案 | 第三方聲明，須隨其所描述的程式碼散布 |
| `_headers` | 檔案 | Cloudflare Pages 的回應標頭設定（禁止外站以 iframe 嵌入）；部署時讀取，不會對外提供 |
| `styles/` | 目錄（9 個 CSS） | 全部由 `index.html` 直接載入 |
| `src/` | 目錄（28 個 JS 模組） | ES module 圖從 `src/main.js` 展開，全部可達 |
| `data/` | 目錄 | 執行期唯一的資料請求 `./data/questions.json` |
| `assets/icons/` | 目錄 | favicon 與卡背圖騰遮罩（`card.css` 以 `url()` 引用） |
| `assets/vendor/gsap/` | 目錄 | GSAP 3.12.5 runtime；**`LICENSE.txt` 與 `SOURCE.txt` 必須一併上線**，授權通知須隨其所描述的程式碼散布 |

實際檔案數與大小由每次 `npm run build:release` 的輸出回報，不在文件中固定一個容易過期的數字。

### `.md` 進入 artifact 是否安全

安全。Cloudflare Pages 會將 `dist/` 當成靜態產物原樣提供，不經過 Jekyll，
因此 `LICENSE.md` 與 `NOTICE.md` 會保留原路徑，不會被轉成 `.html`、也不會消失。
這同時也是 `.nojekyll` 不需要的原因。它們的用途是隨作品散布授權，不是網站導覽頁。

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
`tools/build-release.mjs` 的 `ARTIFACT_ALLOWLIST` 與對應 build/release tests，形成明示的變更閘門。

`README.md` **刻意不上線**：它是倉庫文件，不是網站內容，並由測試斷言其不在
allowlist 內。

---

## 2. 必須排除的檔案與資料夾

| 路徑 | 大小 | 排除理由 |
|---|---:|---|
| `tests/` | **11 MB** | 測試、fixture、63 張 QA 截圖（9.5 MB）、內部 QA 紀錄 |
| `docs/` | **2.3 MB** | 設計規格、實作計畫、gap 分析、`docs/references/` 參考設計圖（1.8 MB） |
| `tools/` | — | 開發伺服器、圖示工具與 release builder；Cloudflare 執行 builder，但不發布它 |
| `package.json` | — | 開發中繼資料，執行期不需要 |
| `.gitignore`、`.github/` | — | 版本控制與 CI 設定 |
| 任何 dotfile | — | 預設排除 |

`ARTIFACT_DENYLIST` 已將上述內部根目錄與中繼資料編碼為 builder 契約，並額外逐一驗證具代表性的 QA 紀錄、截圖、參考圖、gap 分析與 dev server 確實不可部署。

---

## 3. Cloudflare Pages build 設定

| Cloudflare Pages 欄位 | 設定值 |
|---|---|
| Build command | `npm run build:release` |
| Build output directory | `dist` |

`dist/` 由 builder 依 allowlist 重建，已加入 `.gitignore`，永不進入版本控制。

實際流程：

```text
1. Cloudflare Pages 取得 repository checkout
2. 執行 npm run build:release
3. npm test 完整通過
4. tools/build-release.mjs 依 allowlist 重建 dist/
5. builder 驗證檔案集合與所有本機引用
6. Cloudflare Pages 僅發布 dist/
```

### `.nojekyll` 的判定

**不需要建立。** Cloudflare Pages 直接提供 `dist/` 靜態內容，不經過 Jekyll；`.nojekyll` 對此部署方式沒有作用，因此刻意不建立。

---

## 4. 如何驗證 staging 目錄乾淨

部署前對 `dist/` 執行四道檢查：

| # | 檢查 | 判定 |
|---|---|---|
| 1 | `dist/` 只可來自 allowlist：四個明示檔案與五個遞迴目錄 | 出現非白名單內容即失敗 |
| 2 | `dist/` 內不得存在 `tests`、`docs`、`tools`、`README.md`、套件中繼資料、任何 dotfile | 命中即失敗 |
| 3 | Markdown 只允許明示的 `LICENSE.md` 與 `NOTICE.md` | 其他 `.md` 命中即失敗 |
| 4 | HTML、CSS、JavaScript 與 manifest 的每個本機引用都必須留在產物內且實際存在 | 遠端、根絕對、逸出或缺檔即失敗 |

allowlist 是唯一來源；測試直接 import builder 的定義，避免文件、測試與實作各自維護一份而漂移。

### 已完成的實測驗證

每次 build 都會重新建立產物；成功時 CLI 回報檔案數、bytes 與已驗證引用數。
失敗時 builder 會移除半成品 `dist/`，Cloudflare build 因非零 exit code 停止。

---

## 5. 部署前的測試與資源檢查

### 5.1 自動化（本機與 Cloudflare build 執行）

```bash
npm run build:release
```

此命令先執行完整 `npm test`，再建立並驗證 `dist/`。release tests 已將以下規則變成永久防線：

1. 每個 allowlist 路徑實際存在
2. allowlist 與 denylist 永不重疊（含五個具名內部檔案）
3. `index.html` 的每個 `href`／`src` 都是 `./` 相對、指向 allowlist 內、且檔案存在
4. 從 `src/main.js` 展開的整個模組圖都在 allowlist 內，且不 import `tests/`／`tools/`
5. 執行期 JSON 資料請求在 allowlist 內
6. **路徑安全**：所有引用對任意子路徑 probe 解析後都不逸出部署根；production 不得有根絕對路徑
7. production 不載入任何遠端來源（CSS 無 `@import`／`https:`，模組僅允許 SVG namespace 常數）
8. `theme-color` 必須等於 `--color-page` 解析出的實際色值
9. 中性 metadata 齊備（`lang`、`charset`、`viewport`、`color-scheme`、description 長度與非佔位）
10. 在 URL 確定前不得出現 canonical／`og:url`／`og:image`，且必須留有 `RELEASE PENDING` 標記
11. 品牌相依的 metadata 刻意缺席，且不得混入任何虛構品牌字樣

### 5.2 部署後（線上手動）

正式網址可用後仍須驗證站點根、所有 runtime asset、manifest 與題庫皆為 200，
並完成一次首頁 → 牌桌 → 洗牌 → 抽牌 → 翻牌 → 離場的 smoke test。
本文件只準備 build，不代表已連接或部署 Cloudflare。

---

## 6. `404.html` 的必要性評估

**結論：第一版不需要，建議延後。**

| 判準 | 評估 |
|---|---|
| 深層路由 | **不存在** —— 無 client-side routing、無 History API |
| 應用內部產生的 404 | **不可能** —— 所有引用都在 allowlist 內且有測試把關 |
| 使用者可能誤入的路徑 | 僅有手動輸入或外部連結錯誤 |
| Cloudflare Pages 預設 404 | 功能正常，只是無品牌感 |
| 客製 404 的成本 | 需要品牌視覺才有意義，而品牌名稱尚未定案 |
| 風險 | 若做成自動導回首頁，會**遮蔽**資源遺失的真實錯誤 |

→ 待品牌定案後，若仍想要品牌化的錯誤頁再補；**不列為上線阻擋項**。

---

## 7. 本輪確認的風險清單

| 風險 | 狀態 |
|---|---|
| 正式站點根與自訂網域行為尚未驗證 | **待部署後 smoke test**；本輪不連接 Cloudflare |
| 大小寫敏感 | 代管環境與本機 Windows 行為不同；由 builder 逐一驗證引用與實際檔案把關 |
| 測試截圖／內部文件外洩 | **已由 allowlist 結構性排除**，且有測試強制 |
| 遠端相依 | 已驗證為零 |
| GSAP 授權 | 授權檔已列入必須上線清單；**條款確認仍待你決定** |

---

## 8. 本輪未做的事

本輪只準備可重建的 `dist/` release artifact。沒有建立 workflow、repository 或 remote，
沒有 push，沒有連接或部署 Cloudflare，也沒有建立 Service Worker、`robots.txt`、
`sitemap.xml`、`.nojekyll` 或 `404.html`。
