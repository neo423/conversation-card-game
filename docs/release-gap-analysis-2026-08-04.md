# Release Gap Analysis — GitHub Pages Web App 發布準備

**日期：** 2026-08-04
**狀態：** 分析與計畫，**未修改任何 production 檔案、未執行任何 Git 操作、未部署**
**目標：** 將專案整理為可對外分享與遊玩的 Web App，部署至 GitHub Pages
**授權方向：** All Rights Reserved（非開源），Repository 可公開展示

---

## 0. 現況盤點（實測）

### 0.1 完全不存在的發布檔案

`README.md`、`LICENSE`、`NOTICE`、`COPYRIGHT`、`.gitignore`、`.nojekyll`、`robots.txt`、`sitemap.xml`、`manifest`、`CNAME` —— **全部缺席**。

### 0.2 `index.html` `<head>` 現況

僅有 `charset`、`viewport`、`theme-color`、`title`、一個 SVG `icon`。
**缺少**：`description`、`canonical`、Open Graph、Twitter Card、`apple-touch-icon`、`manifest`、`robots`。

### 0.3 路徑相容性 —— 良好

- 所有資源皆為 `./` 相對路徑，**無任何絕對路徑**（實測 grep 結果為空）。
- `fetch("./data/questions.json")` 相對於文件 URL 解析，於 `/repo/` 子路徑下會正確解析為 `/repo/data/questions.json`。
- **無 client-side routing**：無 `pushState`、`replaceState`、`location.hash`、`popstate`。
- **無任何 storage 或 service worker**：無 `localStorage`、`sessionStorage`、`indexedDB`、`serviceWorker`。
- 執行期**唯一**的網路請求是 `data/questions.json`，無任何外部網域請求。

→ **GitHub Pages 子路徑相容性沒有結構性風險。**

### 0.4 第三方授權 —— 這是最重要的發現

`assets/vendor/gsap/gsap.min.js` 是 **GSAP 3.12.5**，其 `LICENSE.txt` 明載：

> Copyright (c) 2008-2023, GreenSock. All rights reserved.
> Standard "no charge" license: https://gsap.com/standard-license

**這代表：不能對整個 Repository 宣告 All Rights Reserved。** 倉庫內含第三方程式碼，其著作權屬於 GreenSock。這直接決定了第 6 項（NOTICE 是否需要分開建立）的答案：**需要**。

### 0.5 倉庫體積

| 目錄 | 大小 |
|---|---:|
| `tests/` | **11 MB**（其中 `tests/manual/screenshots/` 63 個檔案、9.5 MB） |
| `docs/` | 2.3 MB（含 1.8 MB 的參考設計圖） |
| `src/` | 262 KB |
| `assets/` | 78 KB |
| `styles/` | 76 KB |
| `data/` | 4 KB |
| **合計** | **約 13 MB** |

實際上線只需要 `index.html` + `assets/` + `data/` + `src/` + `styles/`，約 **420 KB**。若讓 Pages 直接服務倉庫根目錄，會一併發布 12.6 MB 的測試截圖與內部文件。

### 0.6 已發現的小瑕疵

`<meta name="theme-color" content="#DDD6CC">` 是**舊值**。UX Polish B 階段已將 `--color-table-base` 改為 `#E6DACA`，此 meta 未同步，會讓行動瀏覽器的工具列顏色與頁面不一致。

---

## 1. Git Repository 初始化需求

專案**從未執行過任何 Git 操作**（無 `.git`）。需要：

| 項目 | 內容 |
|---|---|
| `git init` | 預設分支建議 `main` |
| `.gitignore` | 目前無 `node_modules`（零相依），但仍需忽略 `.tmp/`、`.DS_Store`、`Thumbs.db`、編輯器目錄、以及 GSAP 取得步驟可能留下的暫存 |
| 首次 commit | 建議一次完整提交，訊息說明這是既有專案的首次版本控制納管 |
| 分支策略 | 見第 2 節：是否需要 `gh-pages` 分支取決於部署方式 |

**風險：** 首次 commit 會把 12.6 MB 的截圖與內部 QA 文件一併納入版本歷史，且**歷史無法輕易移除**。建議在 `git init` 之前先決定第 2 節的取捨。

---

## 2. GitHub Pages 部署方式與路徑相容性

### 三種可行方式

| 方式 | 上線 URL | 優點 | 缺點 |
|---|---|---|---|
| **A. 根目錄部署**（`main` / `root`） | `user.github.io/repo/` | 零設定、無建置 | 一併發布 12.6 MB 測試截圖與內部文件 |
| **B. `gh-pages` 分支** | 同上 | 上線內容乾淨（只放 6 個必要目錄） | 需手動或用 workflow 同步，多一道程序 |
| **C. `/docs` 資料夾部署** | 同上 | GitHub 原生支援 | **與現有 `docs/`（設計規格）名稱衝突**，需搬移既有文件 → 不建議 |

**建議：先用 A 上線驗證，確認無誤後再視情況轉 B。** 理由：目前沒有建置流程，A 的失敗面最小；測試截圖雖然佔空間，但不影響網站功能與載入速度（不會被 `index.html` 引用）。若在意倉庫對外觀感，再切換 B。

### 路徑相容性結論

- 專案全用 `./` 相對路徑 → **在 `user.github.io/repo/` 子路徑下可正常運作**，不需要 base 標籤或建置期路徑改寫。
- **唯一要注意**：若使用者輸入 `user.github.io/repo`（**無結尾斜線**），相對路徑會相對於網域根解析而全數失效。GitHub Pages 通常會自動 301 導向補上斜線，但仍應列入驗收清單實測。

### `.nojekyll`

Pages 預設會跑 Jekyll。本專案沒有底線開頭的檔案，理論上無害，但仍建議加入 `.nojekyll` 空檔以**完全跳過 Jekyll 處理**，避免未來新增 `_` 開頭檔案時出現無法解釋的 404。

---

## 3. 相對路徑、資源載入與重新整理後的 404 風險

| 風險 | 評估 | 處理 |
|---|---|---|
| 深層路由重新整理 404 | **不存在** —— 單頁應用、無 client-side routing、無 History API | 無需 SPA fallback |
| 重新整理遺失進度 | **設計如此**：規格明訂「第一版不保存進度；重新整理回到首頁」 | 於 README 說明，非缺陷 |
| 缺少結尾斜線 | 低（Pages 會導向） | 列入驗收清單實測 |
| 使用者手動輸入不存在路徑 | 會看到 GitHub 預設 404 頁 | 建議加 `404.html` 導回應用首頁，成本極低 |
| 大小寫敏感 | Pages 為 Linux，**大小寫敏感**；本機 Windows 不敏感 | 驗收時逐一比對實際檔名與引用字串 |
| MIME / ES module | Pages 正確提供 `text/javascript`，`type="module"` 可用 | 驗收確認 |
| `data/questions.json` 快取 | Pages 有 CDN 快取，更新題庫後可能延遲 | 於發布文件說明 |

---

## 4. README.md

**用途：** 倉庫門面與唯一的對外說明。建議結構：

1. 專案名稱與一句話定位（**需品牌名稱**）
2. 線上遊玩連結（**需 Repository 名稱**）
3. 這是什麼、怎麼玩（點牌堆洗牌 → 再點抽牌 → 點卡片翻面 → 左右滑動下一張 → `•••` 重新洗牌）
4. 無障礙說明（完整鍵盤操作、reduced-motion 支援）
5. 技術說明（無框架、無後端、無追蹤、無 Cookie、唯一相依為本地 GSAP）
6. 本機執行方式（`npm run serve` → `http://127.0.0.1:4173/`）
7. 測試方式（`npm test`，目前 431 項）
8. **已知限制與待驗證項目**（見第 14 節）
9. 授權聲明與第三方元件說明（指向 `LICENSE` 與 `NOTICE`）

---

## 5. All Rights Reserved 授權文件

**檔名建議 `LICENSE`**（GitHub 會自動辨識並顯示於側欄）。

必須明確涵蓋你指定的四點：

- 著作權保留全部權利
- 允許公開瀏覽與遊玩
- **未經書面同意，不得複製、修改、重新發布或商業使用**
- 明確排除開源授權（非 MIT、非 Apache、非 GPL）

**關鍵限縮條款**：必須寫明本授權**僅適用於本專案的第一方程式碼、設計與題庫內容**，第三方元件依其各自授權（見 `NOTICE`）。少了這一句，授權聲明會與倉庫內的 GSAP 產生法律矛盾。

**待你提供：** 著作權人名稱（品牌或個人），以及是否標示年份。

---

## 6. NOTICE／COPYRIGHT 是否需要分開建立

**需要 `NOTICE`，不需要另建 `COPYRIGHT`。**

| 檔案 | 是否建立 | 理由 |
|---|---|---|
| `LICENSE` | **是** | 第一方 All Rights Reserved 條款 |
| `NOTICE` | **是** | 列出 GSAP 3.12.5 為 GreenSock 著作權、依 GreenSock Standard License 使用，並指向 `assets/vendor/gsap/LICENSE.txt` 與 `SOURCE.txt` |
| `COPYRIGHT` | **否** | 內容會與 `LICENSE` 重複；著作權聲明放在 `LICENSE` 抬頭即可，多一個檔案只會增加不一致風險 |

**需要你確認的授權事項：** GSAP 3.12.5 的隨附通知指向 GreenSock Standard License。GSAP 在 2024 年（Webflow 收購後）改為全面免費含商用，但本專案內嵌的是 3.12.5 版當時的通知。**在公開倉庫中散布該檔案前，建議你確認一次現行條款**。這是我不應代為判斷的法律事項。

---

## 7. 網站 Footer 版權資訊

目前 production HTML **完全沒有 footer 或版權字樣**。

**建議：極簡單行 footer**，僅在首頁底部、`•••` 之外，內容為著作權行。

**但有三個限制必須遵守**：

1. 首頁目前在 390 × 844 **剛好**填滿一屏（文件高度 844）。加入 footer 會破壞這個好不容易達成的結果。
2. 現有測試鎖定首頁只有一個可聚焦控制項、一個 `h1`、裝飾元素皆 `aria-hidden`。
3. 底部已有裝飾性捲動指示（`.home-scroll-hint`），位置會衝突。

**建議做法：** 將版權行做成**絕對定位、極小字級、低對比**的裝飾層，與 scroll hint 併排或取代它；或**只放在 README 與 LICENSE，網站不放 footer**。後者對目前的視覺完成度衝擊最小。**這是需要你決定的取捨。**

---

## 8. favicon、Apple Touch Icon

現況：只有一個 SVG favicon。

| 項目 | 現況 | 需求 |
|---|---|---|
| SVG favicon | ✅ 已有 | 保留 |
| `favicon.ico` | ❌ | 舊版瀏覽器與部分爬蟲仍會請求 `/favicon.ico`，缺少會產生 404 |
| `apple-touch-icon.png`（180×180） | ❌ | **iOS 加入主畫面必需**，缺少會顯示網頁截圖縮圖 |
| PWA 圖示 192／512 PNG | ❌ | manifest 需要 |
| maskable icon | ❌ | Android 自適應圖示 |

**素材來源：** 現有 `assets/icons/conversation-mark.svg` 是線條圖，直接縮成 192px 以下會過細。**建議另做深藍底＋金色圖騰的實心版本**作為 app icon —— 這需要產出新圖檔，屬於素材工作，且**圖示中若含品牌字樣則需品牌名稱**。

---

## 9. Web App manifest

建議建立 `site.webmanifest`，欄位包括 `name`、`short_name`、`description`、`start_url`、`scope`、`display`、`background_color`、`theme_color`、`icons`、`lang`、`dir`、`orientation`。

**兩個技術重點：**

1. `start_url` 與 `scope` 在 Pages 子路徑下必須用**相對值**（`"./"`），寫成 `"/"` 會指向網域根而失效。
2. `theme_color` 與 `background_color` 應同步為現行調色盤（`#E6DACA` 系），並**一併修正 `index.html` 那個過時的 `#DDD6CC`**。

**需品牌名稱：** `name`、`short_name`。

---

## 10. Open Graph 與社群分享圖片

現況：**完全沒有**。分享到 LINE／Facebook／Discord 只會顯示裸連結。

需要：`og:title`、`og:description`、`og:type`、`og:url`、`og:image`（含 `:width`／`:height`／`:alt`）、`og:locale`、`og:site_name`、`twitter:card`（`summary_large_image`）。

**分享圖片**：建議 1200 × 630 PNG。

⚠️ **`og:image` 必須是絕對 URL**，這是唯一一處**無法**使用相對路徑的地方 —— 需要最終的 Pages URL 才能填寫。這使 OG 成為**部署後才能完成**的項目。

**需品牌名稱：** `og:site_name` 與分享圖上的文字。

---

## 11. SEO：title、description、canonical、robots.txt、sitemap.xml

| 項目 | 現況 | 建議 |
|---|---|---|
| `<title>` | ✅ 已有且良好 | 保留 |
| `lang="zh-Hant"` | ✅ 正確 | 保留 |
| `description` | ❌ | 新增（約 80–120 字，繁中） |
| `canonical` | ❌ | 新增，**需最終 URL** |
| `robots.txt` | ❌ | 新增；先決定是否允許索引 |
| `sitemap.xml` | ❌ | 單頁網站效益極低，**可省略**；若要加則需最終 URL |
| 結構化資料 | ❌ | 選配，可延後 |

**需要你決定：這個網站要不要被搜尋引擎索引？** 若只想私下分享，`robots.txt` 應寫 `Disallow: /`，且不必做 sitemap。這會改變第 10、11 節的作法。

---

## 12. PWA 是否適合目前版本

**建議：只做 manifest，暫緩完整 PWA（不加 service worker）。**

| 面向 | 評估 |
|---|---|
| 離線需求 | **低** —— 唯一的資料請求是 20 題的本地 JSON，且進度本來就不保存 |
| 加入主畫面價值 | 中 —— 有 manifest ＋ apple-touch-icon 即可達成，不需 service worker |
| Service worker 風險 | **高** —— 會引入快取失效問題，且**與專案「不新增 runtime owner」的架構原則直接衝突**（該原則有自動化測試強制執行） |
| 安裝後的退出路徑 | `display: standalone` 會移除瀏覽器 UI，遊戲情境可接受 |

→ **第一版：manifest（純中繼資料）＋ iOS icon meta。Service worker 明確延後**，待有離線需求再評估。

---

## 13. GitHub Pages 發布前的測試與驗收清單

**發布前（本機）**

1. `npm test` 全綠（目前 431 項）
2. 19 筆受保護檔案 hash 稽核通過
3. 全專案 `node --check`
4. 確認 production 無任何遠端請求、無外部字型
5. 確認新增的 meta／manifest 未破壞既有測試
6. 檔名大小寫與引用字串逐一比對

**發布後（線上）**

7. 於 `user.github.io/repo/` 開啟，四個視口（320／390／768／1440）皆正常
8. **無結尾斜線** `user.github.io/repo` 亦可正常載入
9. Console 零錯誤、Network 零 404（特別注意 `/favicon.ico`）
10. `data/questions.json` 正確載入、20 題可完整跑完
11. 完整流程：進場 → 洗牌 → 抽卡 → 翻面 → 左右離場 → 補位 → complete → 重新洗牌
12. 鍵盤完整一輪、200% zoom、reduced-motion
13. 重新整理回到首頁（符合設計）
14. 分享連結至 LINE／Facebook，確認 OG 預覽
15. 行動裝置「加入主畫面」圖示與名稱正確
16. Lighthouse 檢查（效能／無障礙／最佳實務／SEO）

---

## 14. ASSET PENDING 與 PENDING 項目應如何揭露

**原則：在 README 中誠實揭露，不在網站 UI 上揭露。** 使用者玩遊戲時不需要看到內部 QA 狀態。

建議 README 設「已知限制」段落，涵蓋：

| 項目 | 建議措辭方向 |
|---|---|
| 正式背景素材 | 目前使用 CSS 繪製的背景；正式攝影素材尚未整合，視覺與最終設計稿仍有差距 |
| 跨瀏覽器 | 已在 Chromium 完整驗證；Firefox、Safari、Edge 尚未逐項驗證 |
| 真機 | iOS 與 Android 真機手感與 60fps 效能尚未認證 |
| 進度不保存 | 明確說明為設計決定，非缺陷 |
| Question Face 縮放 | **不需寫進 README** —— 屬內部技術債，且目前無任何已知缺陷，已記錄於 QA 文件 |

**不要**在 README 使用 `ASSET PENDING`／`PENDING` 這類內部術語，改用一般使用者能理解的說法。

---

## 15. 哪些需要品牌名稱，哪些可用中性占位

### 必須有品牌名稱才能定案

| 項目 | 用途 |
|---|---|
| `LICENSE` 著作權人 | 法律主體 |
| `NOTICE` 著作權人 | 同上 |
| manifest `name`／`short_name` | 主畫面顯示名稱 |
| `og:site_name` | 社群分享來源 |
| README 標題與署名 | 倉庫門面 |
| Footer 版權行（若採用） | 網站可見 |
| App icon 若含字樣 | 圖檔製作 |

### 可先用中性占位、不影響上線

| 項目 | 占位策略 |
|---|---|
| `<title>` | **已定案**「我們還沒聊過 \| Stories We Never Asked」，不需改 |
| `description` | 以產品功能描述撰寫，不含品牌名 |
| `theme_color`／`background_color` | 取自現行調色盤 |
| `.gitignore`、`.nojekyll`、`404.html` | 與品牌無關 |
| `robots.txt` | 與品牌無關 |
| favicon／app icon | 可先用現有 conversation mark 的實心版本，不含字樣 |

### 必須先有最終 URL 才能完成

`og:url`、`og:image`、`canonical`、`sitemap.xml` —— **這四項只能在確定 Repository 名稱與 Pages URL 後填寫**，因此天然屬於後段階段。

---

## 16. 建議的 Release 階段拆分

| 階段 | 內容 | 需要品牌名？ | 需要 URL？ | 需你核准 |
|---|---|---|---|---|
| **R-1 倉庫衛生** | `.gitignore`、`.nojekyll`、`404.html`、修正過時的 `theme-color` | 否 | 否 | 一般核准 |
| **R-2 授權文件** | `LICENSE`、`NOTICE` | **是** | 否 | **需你提供著作權人＋確認 GSAP 條款** |
| **R-3 圖示與 manifest** | favicon.ico、apple-touch-icon、192／512／maskable、`site.webmanifest` | **是**（manifest 名稱） | 否 | **需你確認圖示設計方向** |
| **R-4 SEO 基礎** | `description`、`robots.txt`、iOS meta | 否 | 否 | **需你決定是否允許索引** |
| **R-5 README** | 完整說明與已知限制 | **是** | 部分 | 一般核准 |
| **R-6 Git 初始化** | `git init`、首次 commit | 否 | 否 | **需明確核准（Git 操作）** |
| **R-7 建立 GitHub Repo 並推送** | 遠端建立與 push | 否 | 否 | **需明確核准（對外發布）** |
| **R-8 啟用 Pages 並驗收** | 設定 Pages、跑第 13 節線上清單 | 否 | 否 | **需明確核准** |
| **R-9 OG 與 canonical 補完** | 取得最終 URL 後填入、製作 1200×630 分享圖 | **是** | **是** | 一般核准 |

---

## 17. 預計新增與修改的檔案

### 新增

| 檔案 | 用途 | 階段 |
|---|---|---|
| `.gitignore` | 排除暫存與系統檔 | R-1 |
| `.nojekyll` | 跳過 Jekyll 處理 | R-1 |
| `404.html` | 導回應用首頁 | R-1 |
| `LICENSE` | All Rights Reserved 條款（含第三方限縮句） | R-2 |
| `NOTICE` | GSAP 3.12.5 第三方歸屬 | R-2 |
| `assets/icons/favicon.ico` | 舊版瀏覽器與 `/favicon.ico` 請求 | R-3 |
| `assets/icons/apple-touch-icon.png`（180） | iOS 主畫面 | R-3 |
| `assets/icons/icon-192.png`、`icon-512.png`、`icon-maskable-512.png` | manifest 圖示 | R-3 |
| `site.webmanifest` | Web App 中繼資料 | R-3 |
| `robots.txt` | 索引政策 | R-4 |
| `README.md` | 倉庫門面 | R-5 |
| `assets/social/og-image.png`（1200×630） | 社群分享圖 | R-9 |

### 修改

| 檔案 | 修改內容 | 階段 |
|---|---|---|
| `index.html` | 修正 `theme-color`；新增 `description`、`apple-touch-icon`、`manifest`、iOS meta、OG／Twitter、`canonical` | R-1／R-3／R-4／R-9 |
| `styles/home.css`（若採用 footer） | 版權行樣式 | 待你決定第 7 節 |
| `tests/*.test.mjs` | 新增 head／manifest／授權檔案的契約測試；`index.html` 既有 head 斷言可能需更新 | 各階段 |
| `tests/manual/v1-browser-qa.md` | 發布驗收紀錄 | R-8 |

**`index.html` 屬於有測試契約保護的檔案**（`environment.test.mjs`、`tabletopStyles.test.mjs` 皆斷言樣式表載入順序），新增 meta 不影響順序，但每次修改後仍須跑完整回歸。

---

## 18. GitHub Pages 可能遇到的風險

| 風險 | 機率 | 影響 | 緩解 |
|---|---|---|---|
| 大小寫不符導致 404 | 中 | 高（資源載不到） | 發布前逐一比對；線上 Network 檢查 |
| `/favicon.ico` 404 | **高** | 低（僅 console 噪音） | R-3 補上 |
| 無結尾斜線導致相對路徑失效 | 低 | 高 | 驗收實測；Pages 通常會導向 |
| 12.6 MB 測試截圖被公開發布 | **確定會發生**（方式 A） | 低（不影響功能） | 接受，或改用方式 B |
| 內部 QA 文件公開可見 | **確定會發生** | 低—中（含內部術語與未驗證項目） | 發布前檢視 `docs/` 與 `tests/manual/` 的措辭 |
| Pages CDN 快取延遲 | 中 | 低 | 發布文件說明；必要時改檔名 |
| GSAP 授權疑慮 | 低 | **高（法律）** | R-2 前由你確認條款 |
| OG 圖片未先產出 | 中 | 中（分享無預覽） | R-9 明確列為部署後工作 |
| 新增 meta 破壞既有測試 | 中 | 低 | 每階段跑完整回歸 |

---

## 19. 需要你明確核准的操作

1. **`git init` 與首次 commit**（R-6）
2. **建立 GitHub Repository 並 push**（R-7）—— 這是不可逆的對外發布
3. **啟用 GitHub Pages**（R-8）
4. **著作權人名稱**（R-2 的前置條件）
5. **GSAP 3.12.5 授權條款確認**（R-2 的前置條件，法律判斷）
6. **是否允許搜尋引擎索引**（R-4）
7. **網站是否要有 footer 版權行**（第 7 節的視覺取捨）
8. **Pages 部署方式 A 或 B**（是否接受公開測試截圖）
9. **App icon 設計方向**（線條版縮小或另做實心版）

---

## 20. 建議執行順序

**第一批（不需品牌名稱、不需 URL、不碰 Git）**
R-1 倉庫衛生 → R-4 SEO 基礎（除 canonical）

**第二批（需你提供資訊）**
R-2 授權文件 → R-3 圖示與 manifest → R-5 README

**第三批（需你明確核准，且不可逆）**
R-6 Git 初始化 → R-7 建立遠端並推送 → R-8 啟用 Pages 並線上驗收

**第四批（部署後）**
R-9 OG／canonical 補完與分享圖

**建議先做第一批**：它完全不需要品牌名稱、不需要最終 URL、不涉及任何 Git 或對外操作，卻能把最容易遺漏的技術面（`.nojekyll`、`404.html`、過時的 `theme-color`、`robots.txt`）先補齊，同時不會產生任何不可逆後果。

---

## 21. 本輪未做的事

未修改任何 production 檔案；未執行 `git init`、`commit`、`push`；未建立 GitHub Repository；未部署；未產出任何圖示或分享圖；未替品牌命名。

---

# 執行紀錄

## 21.5 產品狀態基線（發布內容確認）

送上線的產品在第一批與第二批之間新增了一項遊戲體驗功能，發布內容以此為準：

- **Deck depletion 已完成。** 牌堆固定維持 **8 個 proxy DOM**，可見深度依
  `remainingIds` 由 **8 層動態降至 0 層**；DOM 拓撲仍維持 **3 / 8 / 1**；
  **restart 立即恢復完整 8 層**；標準模式為 **320ms opacity 過場**，
  **reduced-motion 直接收斂**。
- **測試基線 466 / 466**（`431` → `442` R-1／R-4 → `453` deck depletion →
  `466` R-2／R-3／R-5）。
- **19 個受保護檔案 hash 全部未變。**

完整量測證據見 `tests/manual/v1-browser-qa.md`。`README.md` 已將此功能寫入
對外的功能特色說明。

## 22. Release Preparation 第一批（R-1、R-4）— 已完成 2026-08-04

`.gitignore` 建立；`theme-color` 修正為 `#E6DACA`；子路徑相容性以實際伺服的
鏡像證明；allowlist 編碼為可執行契約。

兩項判定與原分析不同，理由記錄如下：

| 項目 | 原分析 | 實際決定 | 理由 |
|---|---|---|---|
| `404.html` | 列為 R-1 項目 | **不建立** | 單頁應用、無 client-side routing，任何深層路徑都不是有效狀態；加了只會把 404 偽裝成正常頁面 |
| `.nojekyll` | 列為 R-1 項目 | **不建立** | Actions artifact 發布不經過 Jekyll；沒有 `_` 開頭的目錄需要保護 |

## 23. Release Preparation 第二批（R-2、R-3、R-5）— 已完成 2026-08-04

新增 `LICENSE.md`、`NOTICE.md`、`manifest.webmanifest`、`README.md`；
`index.html` 加入 `robots` 與 `rel="manifest"`，並移除 `RELEASE PENDING` 註解。

### 23.1 已定案的決策

| 項目 | 決定 |
|---|---|
| 著作權人 | Gary（品牌名稱仍未定案，任何文件都不得填入品牌名） |
| 第一方授權 | All Rights Reserved，倉庫仍可公開展示 |
| 網站／App 名稱 | 我們還沒聊過（英文副標 Stories We Never Asked 放在 description，不放在 `name`） |
| GSAP | 保留 `LICENSE.txt` 與 `SOURCE.txt`，`NOTICE.md` 明列為第三方，本輪不升級或替換 |
| Footer | 不加入，以維持 390 × 844 首頁一屏構圖 |
| 索引政策 | Release Candidate 期間 `noindex, nofollow`；v1.0 前再決定 |
| PWA | 只建立 manifest，不建立 Service Worker |
| `display` | `standalone` |
| `theme_color` / `background_color` | 皆為 `#E6DACA` |
| manifest `icons` | **整個成員省略**，不指向任何不存在的檔案 |

### 23.2 從 `index.html` 移出的 RELEASE PENDING 項目

依決策第 11 點，原本寫在 production HTML 註解裡的待辦已全數移到此處。
`tests/releaseArtifact.test.mjs` 同時斷言 HTML 內不得再出現
`RELEASE PENDING`／`TODO`／`FIXME`，且本節必須逐項記錄，避免無聲遺漏。

| 待辦項目 | 阻擋原因 | 解除條件 |
|---|---|---|
| `canonical` | 需要絕對網址 | 正式 GitHub Pages URL 確定 |
| `og:url` | 需要絕對網址 | 同上 |
| `og:image` | 需要絕對網址與 1200 × 630 圖檔 | 同上，且分享圖產出 |
| `sitemap.xml` | 索引政策未定，且目前 `noindex` 下無意義 | 索引政策確定 |
| `og:site_name` | 需要最終品牌名稱 | 品牌命名 |
| `twitter:card` | 相依於 `og:image` | 分享圖產出 |
| ~~`apple-touch-icon` 與 manifest `icons`~~ | — | **已於 2026-08-05 完成，見第 24 節** |
| `robots.txt` | 索引政策未定 | 索引政策確定 |

**目前 production 內沒有任何假網址、佔位網址或佔位圖片路徑。**

### 23.3 App Icon 規格與檔案需求（本輪只定規格，不產圖）

視覺方向：**深藍底、金色對話／愛心圖騰、不放品牌文字**，與現有
`assets/icons/conversation-mark.svg` 的圖騰語言一致。

| 檔案 | 尺寸 | 用途 | 備註 |
|---|---|---|---|
| `assets/icons/icon-192.png` | 192 × 192 | manifest `icons` | `purpose: "any"` |
| `assets/icons/icon-512.png` | 512 × 512 | manifest `icons`、啟動畫面 | `purpose: "any"` |
| `assets/icons/icon-maskable-512.png` | 512 × 512 | Android 自適應圖示 | `purpose: "maskable"`，圖騰須落在中央 80% 安全區內 |
| `assets/icons/apple-touch-icon.png` | 180 × 180 | iOS 主畫面 | 不透明背景，iOS 不套用圓角以外的遮罩 |
| `assets/icons/favicon.ico` | 16／32／48 | 舊版瀏覽器分頁 | 現有 SVG favicon 已涵蓋新版瀏覽器 |

圖檔完成後需同步更新：`manifest.webmanifest` 新增 `icons`、`index.html` 新增
`apple-touch-icon`、allowlist 與 `tests/releaseArtifact.test.mjs`。測試已具備
「manifest 不得指向不存在的檔案」的守門，圖檔缺失會直接讓測試失敗。

### 23.4 正式部署前仍缺少的項目

| 項目 | 需要誰決定 |
|---|---|
| 品牌名稱 | 你 |
| 四張正式背景素材 | 你（ASSET PENDING） |
| ~~App icon 圖檔~~ | **已完成，見第 24 節** |
| 社群分享圖 `og-image.png` | 規格見 `docs/app-icon-spec-2026-08-04.md` 第 4 節；需要正式 URL 才有意義 |
| 正式部署 URL | 建立 GitHub Repository 後確定 |
| 索引政策 | v1.0 發布前決定 |
| R-6 `git init` 與首次 commit | **需你明確核准** |
| R-7 建立 GitHub Repository 與 push | **需你明確核准** |
| R-8 GitHub Actions workflow 與啟用 Pages | **需你明確核准** |
| R-9 canonical／OG 補完 | 相依於部署 URL |
| 跨瀏覽器與實機認證 | 環境限制，尚未執行 |

## 24. App Icon — 已完成 2026-08-05

依核准的 App Icon 設計規格圖製作並整合。完整設計規格、判定紀錄與實測結果見
`docs/app-icon-spec-2026-08-04.md`。

- 圖騰「對話心」：深藍 `#0A2035` 滿版底、金色 `#C5A45E` 實心愛心、內部負空間
  形成對話框；無文字、無品牌名。
- 產出 `app-icon.svg`（母版）、`favicon.ico`（16／32／48）、`icon-192.png`、
  `icon-512.png`、`icon-maskable-512.png`、`apple-touch-icon.png`。
- 全部由 `tools/build-icons.mjs` 產生（純 Node、零相依、不上線）。
- `manifest.webmanifest` 新增 3 筆 `icons`；`index.html` 更新 favicon 並新增
  `apple-touch-icon`。allowlist 未變更（`assets/icons` 本就遞迴涵蓋）。
- `assets/icons/conversation-mark.svg` 未修改，並已釘選 SHA-256。
- 測試基線 **466 → 481**。

**尚未完成：** 社群分享圖 `assets/social/og-image.png`（需要正式 URL 才有意義，
且 `assets/social/` 屆時必須明示加入 allowlist）。
