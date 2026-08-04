# 牌堆耗盡視覺回饋 —— 實作方案

**日期：** 2026-08-04
**狀態：** 方案，**未修改任何 production 檔案**
**目標：** 每完成一題後，後方牌堆的視覺厚度隨剩餘題數逐步減少

---

## 1. 現有 proxy card 的擁有者與更新流程

### 1.1 DOM 擁有者

8 張 proxy 是 **`index.html` 的靜態標記**，位於 `.game-table__deck-button` 之內，每張帶 `data-deck-proxy`、`aria-hidden="true"` 與四個 inline 自訂屬性：

| DOM index | `--stack-order` | `--stack-y` | 內容 |
|---:|---:|---:|---|
| 0 | 1 | 10px | 空卡背（最深） |
| 1–6 | 2–7 | 9→2px | 空卡背 |
| **7** | **8** | **0px** | **完整卡背藝術**（四角、金環、圖騰、品牌字） |

→ **要減少厚度必須從 DOM index 0（最深）往上收，才能保住第 7 張帶藝術的頂牌。**

### 1.2 目前誰在寫這些節點

| 擁有者 | 寫入內容 | 時機 |
|---|---|---|
| `src/ui/dom.js` | `getDom()` 蒐集成 `elements.stackCards`（固定 8 個） | 啟動一次 |
| `src/animations/deckAnimations.js` | GSAP **inline** transform／opacity／willChange／zIndex | `enterDeck`／`shuffleDeck`／`drawCard`／`resetDeck` |
| `styles/table.css` | `.table-deck__proxy` 的 stable transform（讀 inline 自訂屬性） | 靜態 |
| `src/ui/render.js` | **目前完全不碰個別 proxy**，只寫 `deckMount.hidden` 與 deck button 狀態 | 每次 render |

### 1.3 三個硬性限制（實測確認）

1. **`deckAnimations` 要求恰好 8 張** —— `enterDeck` 與 `shuffleDeck` 在非 8 張時丟 `RangeError`，且測試明確驗證 7 張與 9 張會拋錯。**DOM 必須維持 8 張。**
2. **GSAP 會 `clearProps: "transform,opacity,willChange"`** 清掉 proxy 的 inline 樣式（`applyStableStack`／`applyStableShuffleStack`）。→ **厚度控制絕對不能用 inline style，否則每次動畫結束就被清掉。**
3. **`data-deck-proxy` 數量 = 8 的斷言檢查的是 HTML 原始碼**（`dom.test.mjs:430`、`visualRedesignBoundaries.test.mjs:122`），不是可見數量。→ 用屬性 + stylesheet 控制可見度**不會破壞這兩個契約**。

---

## 2. 剩餘題目數量的計算方式

reducer 實測確認：**`remainingIds` 不包含目前手上那張牌**。

- `DRAW_COMPLETED`：`remainingIds.slice(0, -1)`，抽出的那張成為 `currentCardId`
- `DISCARD_COMPLETED`：舊的 current 進 `drawnIds`，再 `slice(0, -1)` 取出補位牌成為新 current

→ **`remainingIds.length` 本身就精確等於「後方牌堆還有幾張」**，需求 4（互動中的卡片不得重複計入）**由資料結構天然滿足**，不需要任何額外扣減。

### 2.1 發牌前的例外

`createInitialState()` 的 `remainingIds` 是 **空陣列**，`SHUFFLE_COMPLETED`／`RESTART_COMPLETED` 才填入 20 個 id。因此 `home`、`deckEntering`、`deckReady`、`shuffling` 這四個狀態下 `remainingIds.length === 0`，但**牌堆其實是滿的**（進場與洗牌動畫需要全部 8 張）。

**規則：**

```text
若 status ∈ { home, deckEntering, deckReady, shuffling } → 深度 = 8（未發牌）
否則                                                     → 深度 = f(remainingIds.length)
```

這同時讓 **restart 自動復原**：`RESTART_STARTED` 把狀態設為 `shuffling` → 立刻回到 8 層，`RESTART_COMPLETED` 後 remaining = 20 → 維持 8 層。

---

## 3. 各進度區間對應的可見 proxy 數量

`visible = Math.ceil(remaining × 8 / 20)`

| 剩餘 | 可見層 | 剩餘 | 可見層 |
|---:|---:|---:|---:|
| 20 · 19 · 18 | **8** | 8 · 9 · 10 | **4** |
| 17 · 16 | **7** | 6 · 7 | **3** |
| 15 · 14 · 13 | **6** | 3 · 4 · 5 | **2** |
| 12 · 11 | **5** | 1 · 2 | **1** |
| — | — | **0** | **0** |

- 20 張時 8 層 ✔ 需求 3
- 最後一張在前方時 `remaining = 0` → **0 層** ✔ 需求 3
- 平均每 2.5 題掉一層，最多一次掉 1 層 → **不會突然跳掉** ✔ 需求 5

### 3.1 收牌順序

可見層 `K` → 保留 DOM index `8-K … 7`，退場 index `0 … 7-K`。
`K=1` 時只剩 index 7，也就是**帶完整卡背藝術的那張** ✔。

---

## 4. 動畫收斂方式

### 4.1 架構選擇：Renderer 寫屬性、CSS 負責動態

| 方案 | 評估 |
|---|---|
| A. Renderer 直接寫 inline opacity | ✘ 會被 GSAP `clearProps` 清掉 |
| B. 新增 AnimationContext 方法 | ✘ 九方法介面凍結 |
| C. 新增 runtime owner／scheduler | ✘ 違反架構原則且有測試強制 |
| **D. Renderer 寫 `data-*`，stylesheet 負責過場** | **✔ 採用** |

方案 D 與既有的 Hint Region 完全同一個模式（Renderer 寫 `data-status`、CSS 做 160ms opacity transition），**零新增 runtime owner、零新增 DOM、零新增 AnimationContext 方法**。

### 4.2 具體機制

1. Renderer 依第 2、3 節算出 `deckDepth`，寫在 deck mount 上：`deckMount.dataset.deckDepth = String(K)`
2. Renderer 對每張 proxy 標記 `proxy.dataset.deckLayer = "active" | "retired"`
3. `styles/table.css` 定義退場外觀：

```css
.table-deck__proxy[data-deck-layer="retired"] {
  opacity: 0;
}
```

4. **過場只在穩定狀態啟用**，避免與 GSAP 每幀寫 inline opacity 打架：

```css
.game-table:is([data-status="readyToDraw"], [data-status="cardBack"], [data-status="cardFront"])
  .table-deck__proxy {
  transition: opacity 320ms var(--ease-standard);
}
```

深度變化恰好發生在 `drawing → cardBack` 與 `discarding → cardBack` 的轉換點，落地時狀態已是 `cardBack`（穩定），因此**淡出必定發生在動畫結束之後**，讀起來是「補位牌落定 → 牌堆隨即變薄」。

5. **只過場 `opacity`，絕不過場 `transform`** —— GSAP 每幀寫 inline transform，加 transition 會造成延遲與抖動。

6. Reduced motion：`styles/motion.css` 既有的 reduce 區塊加一條 `transition: none`，直接收斂到正確數量 ✔ 需求 6。

### 4.3 為什麼不會被 `clearProps` 清掉

`clearProps` 只移除 **GSAP 設過的 inline 樣式**。退場外觀來自 **stylesheet 規則 + `data-` 屬性**，不是 inline style，因此 `enterDeck`／`shuffleDeck`／`drawCard` 結束時的清理**完全不影響**它。

---

## 5. 預計修改的檔案

| 檔案 | 修改 | 風險 |
|---|---|---|
| `src/ui/render.js` | 新增 `deriveDeckDepth(state)` 純函式；view model 加 `deck.depth` 與 `deck.layers`；render 寫 `data-deck-depth` 與每張 proxy 的 `data-deck-layer` | 低（Renderer 既有職責） |
| `src/ui/dom.js` | **不需修改** —— `stackCards` 已經回傳 8 張 | — |
| `styles/table.css` | 退場外觀與穩定狀態過場 | 低 |
| `styles/motion.css` | reduce 下 `transition: none` | 低 |
| `index.html` | **不需修改** —— 不新增節點 | — |
| `src/animations/**` | **不需修改** | — |

**不新增任何檔案、不新增任何 DOM 節點、不新增 runtime owner。**

---

## 6. 既有測試與拓撲契約需要如何更新

### 6.1 「3 / 8 / 1」拓撲契約 —— 結論：**不需要破壞，只需要擴充定義**

DOM 仍然是 3 Hero ／ **8 proxies** ／ 1 active，一張都沒少。改變的只是「其中幾張可見」。因此：

| 契約 | 是否受影響 |
|---|---|
| `dom.test.mjs:430` HTML 中 `data-deck-proxy` = 8 | **不受影響**（查原始碼） |
| `visualRedesignBoundaries.test.mjs:122` 同上 | **不受影響** |
| `deckAnimations` 要求恰好 8 張、7／9 張拋錯 | **不受影響**（`stackCards` 仍是 8） |
| `gameController.test.mjs` 的 `topology: "3/8/1"` 檢查 | **不受影響**（數 DOM 節點） |

**建議的重新定義措辭：**

> 拓撲契約維持 **3 / 8 / 1 的 DOM 節點數**，另新增一條正交契約：**可見 proxy 層數是 GameState 的純函式**，值域 0–8，由 `deriveDeckDepth()` 決定。DOM 數量與可見層數是兩個獨立不變式。

### 6.2 需要更新的既有測試

| 測試 | 更新內容 |
|---|---|
| `tests/render.test.mjs` | view model 新增 `deck.depth`／`deck.layers`；12 個 status 的表格測試需補上預期深度 |
| `tests/dom.test.mjs` | 新增：8 張 proxy 皆帶 `data-deck-layer`（初始 active） |
| `tests/gameController.test.mjs` | 20 題整輪測試補上「深度單調遞減、每次最多降 1」的斷言 |

### 6.3 新增測試 `tests/deckDepletion.test.mjs`

1. `deriveDeckDepth` 對 21 個 remaining 值的完整對照表
2. 四個發牌前狀態強制回 8
3. 深度序列在完整一輪中**單調不遞增**且**每步最多降 1**
4. `complete` → 0；restart 後 → 8
5. 退場永遠從最深的一端收，`K≥1` 時 DOM index 7（帶藝術的頂牌）永不退場
6. Renderer 不對 proxy 寫任何 inline style（防止被 `clearProps` 清掉的回歸）
7. CSS：過場只作用於 `opacity`，且只在穩定狀態啟用
8. reduced motion 下 `transition: none`

---

## 7. 對效能、手勢與無障礙的影響

| 面向 | 影響 |
|---|---|
| **效能** | 每次 render 最多寫 8 個屬性；opacity 過場走合成層，不觸發 layout。無新增 timeline／ticker／RAF |
| **手勢** | **零影響** —— proxy 是 `pointer-events: none`；門檻只依 active card 寬度，與牌堆無關 |
| **翻牌／拖曳／離場／補位** | **零影響** —— 完全不碰 active card 與 `.card-inner` |
| **動畫鎖** | **零影響** —— 不 dispatch、不建立 Promise、不參與 Controller 流程 |
| **焦點** | **零影響** —— proxy 不可聚焦；deck button 的 disabled 狀態由既有邏輯決定 |
| **ARIA** | **零影響** —— 8 張 proxy 全部 `aria-hidden="true"`，可見與否對輔助科技無差別；進度已由 `progressText` 播報 |
| **鍵盤** | **零影響** |
| **complete 流程** | 深度 0 且 `deckMount` 本來就在 complete 隱藏 |
| **reduced motion** | 直接跳到正確層數，無過場 |

### 7.1 一個需要你確認的視覺判斷

`remaining = 0`（最後一張在手上）時，**後方牌堆完全空白**，但 deck mount 仍佔位（`hidden` 只在 home／complete／error 為真）。這符合需求 3 的字面要求，且避免版面位移。若你希望最後一張時牌堆區域整個收掉，需要額外決定——**建議維持佔位**。

---

## 8. 建議的 TDD 與 Browser QA 驗收項目

### 8.1 TDD 順序

1. RED：`deckDepletion.test.mjs` 的純函式對照表（`deriveDeckDepth` 尚不存在）
2. GREEN：在 `render.js` 實作純函式並納入 view model
3. RED：Renderer 寫屬性的契約
4. GREEN：render 迴圈寫 `data-deck-depth` 與 `data-deck-layer`
5. RED：CSS 契約（退場外觀、過場範圍、reduce）
6. GREEN：`table.css` + `motion.css`
7. 完整回歸（目前 442 項）

### 8.2 Browser QA（需求 10 指定的關鍵區間）

| 情境 | 驗收 |
|---|---|
| `deckReady`／`shuffling` | 8 層，進場與洗牌動畫不受影響 |
| `readyToDraw`（remaining 20） | 8 層 |
| 逐題推進 | 深度序列 `8,8,8,7,7,6,6,6,5,5,4,4,4,3,3,2,2,2,1,1,0`，**每步最多降 1** |
| **最後三張**（remaining 2） | 1 層，頂牌仍帶完整卡背藝術 |
| **最後兩張**（remaining 1） | 1 層 |
| **最後一張**（remaining 0） | **0 層**，deck 區域空白但不位移 |
| **complete** | 0 層且 deck mount 隱藏 |
| 從 complete restart | **回到 8 層** |
| 四視口 320／390／768／1440 | 無溢出、無位移 |
| reduced motion | 直接收斂、無過場 |
| 完整流程回歸 | 翻牌、拖曳回彈、左右離場、補位、鍵盤、選單重新洗牌全通過 |
| 殘留檢查 | 每次動畫後 proxy 無 inline style 殘留，`data-deck-layer` 仍正確 |

---

## 9. 本輪未做的事

未修改任何 production 檔案；未新增測試；未執行 Git 操作；未進行 R-2／R-3／R-5；未建立 LICENSE／NOTICE／manifest／README。
