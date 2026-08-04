# Gyro Float System Design Addendum

**專案：** `conversation-card-game`  
**產品：** 我們還沒聊過 / Stories We Never Asked  
**文件日期：** 2026-07-28  
**修訂日期：** 2026-07-29  
**狀態：** 已核准；已納入 relative alpha rotateZ 與 Device Certification 狀態修訂  
**上游規格：** `2026-07-28-premium-tabletop-3d-card-design.md`  
**插入位置：** Premium Task 6 完成後、Premium Task 7 開始前

## 1. Goals

Gyro Float System 是純 presentation progressive enhancement。支援
Device Orientation 且取得授權的手機，會以使用者啟用時的自然持握姿勢為
neutral，將相對姿勢轉換為非常克制的卡牌動態：

- `rotateX` 最終輸出不超過 `±2deg`。
- `rotateY` 最終輸出不超過 `±3deg`。
- `rotateZ` 的 Gyro、Idle 與所有 additive contribution 合計不超過
  `±0.6deg`。
- Idle `translateY` 不超過 `±2px`。
- Idle `translateZ` 不超過 `±1.25px`。
- Card Back、Question Face、Flip、Pointer Tilt、Contact/Floating Shadow
  與未來 Drag 維持既有責任分離。
- 權限拒絕、不支援、非安全環境或感測器無資料時，遊戲仍可完整運作。

目標感受是「一張精品厚紙卡在暖灰桌面上非常輕地呼吸」，不是手機姿勢的
一比一複製。

## 2. Non-goals

本增補不加入：

- AR、VR、3D product viewer、物理引擎或手機姿勢一比一控制。
- absolute compass、方位導航或 magnetometer dependency。
- DeviceMotion acceleration、手勢辨識、震動或音效。
- Swipe、Drag、Discard 或 gameplay table。
- 新的權限設定頁、大型「啟用陀螺儀」按鈕或阻擋式 onboarding。
- Canvas、WebGL、第三方 motion library 或新的 animation dependency。
- 對 Question schema、題庫、GameState、Reducer、Store、Session、
  Controller public contract 或 AnimationContext method 名稱的變更。
- 對已通過的 Card Back、Question Face、700ms Flip 或 Task 6 Shadow
  state table 的重設計。

## 3. UX behavior

### 3.1 Full-motion 模式

- 卡牌進入可互動牌桌後，Idle Float 以低幅度、長週期方式運作。
- coarse pointer 手機若有有效 Gyro 資料，Gyro Tilt 與 Idle Float 合成。
- desktop fine pointer 使用 Pointer Tilt 與 Idle Float。
- 沒有有效 Gyro 的 coarse pointer 裝置只保留 Idle Float。
- Gyro、Pointer、Idle 都不改變 Card DOM order、可讀內容或遊戲規則。

### 3.2 Motion hierarchy

優先權由高至低固定為：

1. Reduced Motion：所有 Gyro、Pointer Tilt、Idle Float、Shadow Parallax
   歸零。
2. Flip 或未來 Drag suspension：輸入 influence 歸零，卡牌回到接近
   neutral。
3. coarse pointer 的有效 Gyro 或 fine pointer 的 Pointer Tilt；兩者
   不同時驅動。
4. Idle Float。

### 3.3 Stable presentation

卡牌停止操作後不應持續顫動。感測值在 dead zone 內輸出 neutral；大角度
姿勢被 hard clamp；sensor 中斷時由目前值平順回 neutral，再保留 Idle
fallback。

## 4. Sensor architecture

Sensor 與 presentation 分成四個模組：

1. **Permission adapter**：只做 feature detection、secure-context gate 與
   `requestPermission()`；不綁 DOM、不操作卡牌。
2. **Orientation source**：只管理 `deviceorientation`、Screen Orientation、
   Page Visibility、sample timeout 與 listener lifecycle。
3. **Gyro motion model**：純 JavaScript；負責 calibration、screen-axis
   normalization、dead zone、low-pass、gain 與 clamp。
4. **Card motion compositor**：仲裁 Pointer / Gyro / Idle，將唯一結果寫入
   `.card-float`、`.card-tilt` 與 additive shadow parallax。

正式資料流固定為：

```text
DeviceOrientationEvent(beta, gamma, optional alpha)
        ↓
Permission adapter + Orientation source
        ↓
Calibration baseline
        ↓
Relative device delta
        ↓
Screen-angle normalization
        ↓
Soft dead zone
        ↓
Time-based low-pass filter
        ↓
Gain
        ↓
Per-axis hard clamp
        ↓
Gyro target/current
        ↓
Input arbitration
        ↓
Card motion compositor
        ↓
.card-float + .card-tilt + additive shadow offset
```

`beta`、`gamma` 是完整 Gyro Tilt 的必要輸入；`alpha` 是可選的
rotateZ enhancement。系統不要求 `absolute === true`，也不為 alpha 額外
要求 absolute orientation 或 magnetometer permission。

## 5. Calibration

### 5.1 Initial calibration

初次啟用後的第一筆合法 sample 成為 baseline：

```text
baselineBeta  = sample.beta
baselineGamma = sample.gamma
baselineAlpha = isStableFiniteAlpha(sample.alpha) ? sample.alpha : null
baselineAngle = current screen orientation angle
```

該 sample 本身輸出 `{rotateX:0, rotateY:0, rotateZ:0}`。因此使用者坐著、
站著、躺著或自然斜握手機時都視為 neutral，不假設手機水平或垂直。

可驅動 rotateX / rotateY 的合法 sample 必須同時符合：

- `beta` 與 `gamma` 為有限數字。
- `beta`、`gamma` 不為 `null`。
- document 為 visible。

`alpha` 不影響上述合法性。`alpha` 為 `null`、`NaN`、非 finite、超出
`[0, 360)` 或被判定不穩定時，`baselineAlpha` 為 `null`，Gyro
`rotateZ` 固定為 `0deg`；beta / gamma 仍照常驅動完整 rotateX /
rotateY。整體不合法 sample 被忽略，不改 baseline、target 或 current。

### 5.2 Relative delta

後續使用：

```text
relativeBeta  = shortestAngularDelta(beta, baselineBeta)
relativeGamma = gamma - baselineGamma
relativeAlpha = baselineAlpha === null
  ? null
  : shortestAngularDelta(alpha, baselineAlpha)

deviceX = relativeGamma
deviceY = relativeBeta
```

`relativeBeta` 與 `relativeAlpha` 正規化到 `[-180, 180]`。
`relativeAlpha` 使用 circular shortest-angle difference：

```text
shortestAngularDelta(current, baseline)
  = ((current - baseline + 540) mod 360) - 180

baseline 359deg → current 0deg = +1deg
baseline 0deg   → current 359deg = -1deg
```

不得對 alpha 使用普通 subtraction。`relativeGamma` 依其有限區間直接相減。
portrait `0deg` screen angle 下，relative beta 映射 rotateX、relative gamma
映射 rotateY；landscape 先依 screen angle 轉成 screen axes，再保持相同的
畫面方向。

### 5.3 Alpha stability

alpha 是可選 enhancement，使用以下固定防禦規則：

- `0` 是合法值；`null`、`NaN`、`Infinity`、負數或 `>= 360` 不合法。
- baseline sample 沒有合法 alpha 時，本次 calibration session 不啟用
  Gyro rotateZ；直到下一次 recalibration 才重新評估。
- 已啟用後，若相鄰兩筆合法 alpha 在 `<= 100ms` 內產生超過 `45deg` 的
  shortest-angle jump，標記本次 calibration session 的 alpha
  `unstable`，立即把 Gyro rotateZ target 設為 `0deg`。
- alpha unstable 不清除 beta / gamma baseline，不中止 rotateX /
  rotateY，也不停止 Idle rotateZ。
- alpha 只有在下一次 recalibration 的第一筆穩定合法 sample 才可重新啟用。

### 5.4 Recalibration triggers

以下情況把 model 設為「等待下一筆合法 sample 作 baseline」：

- 初次 `enable()`。
- `screen.orientation` 的 `change`。
- 沒有 Screen Orientation Event 時的 `window.orientationchange` fallback。
- `document.visibilityState` 從 hidden 回到 visible。
- sensor source 停止後再啟動。
- 呼叫公開 `recalibrate(reason)`。
- 有效 sample 中斷超過 `1500ms` 後重新收到資料。

重新校準前先將 Gyro influence 平順歸零。第一筆新 baseline 不產生視覺
位移，避免 portrait / landscape 切換後 Card 跳動。

## 6. Dead zone

每個已轉換成 screen axis 的 relative beta / gamma，以及合法的
relative alpha，使用 `1.25deg` soft dead zone：

```text
abs(value) <= 1.25
  → 0

abs(value) > 1.25
  → sign(value) * (abs(value) - 1.25)
```

使用 soft dead zone 而非在臨界點直接跳到原始值，可避免從 `1.24deg` 到
`1.26deg` 時出現視覺 step。X / Y 分軸處理；dead zone 內不驅動 shadow
parallax。

## 7. Filtering

Sensor event 只更新 target，不直接寫 DOM。單一可注入 scheduler 在可見且
motion enabled 時執行 time-based exponential low-pass：

```text
filterWeight = 1 - exp(-deltaMs / 180ms)
current += (target - current) * filterWeight
```

規則：

- `filterWeight` 是低通濾波權重，不是 Device Orientation 的 `alpha` 方位
  sample。
- time constant 固定 `180ms`。
- 每次 step 的 `deltaMs` clamp 到 `0–50ms`，避免 tab resume 後一次跳到
  target。
- dead-zone 後的角度先進 filter，再乘 gain。
- target 與 current 分開保存；sensor event 不建立 GSAP tween/timeline。
- current 與 target 在每軸差距小於 `0.002deg` 時可 snap，避免無限微動。
- suspend、disable、hidden、destroy 時 scheduler 停止或只運作到 neutral。

這個參數提供柔順與重量感，同時不造成可感知的拖泥帶水。

## 8. Clamp

screen-axis delta 的 gain 與 clamp 固定如下：

| Card output | Input | Gain | Gyro limit |
|---|---|---:|---:|
| `rotateX` | filtered relative beta → screen Y | `-0.12` | `±2deg` |
| `rotateY` | filtered relative gamma → screen X | `0.16` | `±3deg` |
| `rotateZ` | filtered circular relative alpha | `0.015` | `±0.45deg` |

Idle `rotateZ` 另有 `±0.12deg` 限制；兩者合成後再次 hard clamp 到
`±0.6deg`。任何 `NaN`、`Infinity`、`null`、極端 sample 或 orientation
jump 都不能繞過 clamp。

沒有合法穩定 alpha 時，Gyro rotateZ 在 gain 前直接固定為 `0deg`；
Idle rotateZ 仍可在 `±0.12deg` 內運作。完整 Gyro Float 不依賴 alpha，
只取得 beta / gamma 時仍具備 calibration、dead zone、filter、
rotateX / rotateY、Idle Float、suspend / resume 與 shadow parallax。

Screen-axis normalization 使用 `screen.orientation.angle` 的
`0 / 90 / 180 / 270`；`window.orientation` 的 `-90` 等值先正規化。
device vector 以 `-screenAngle` 做二維旋轉：

```text
screenX = deviceX * cos(-angle) - deviceY * sin(-angle)
screenY = deviceX * sin(-angle) + deviceY * cos(-angle)
```

orientation change 一律先 recalibrate，因此不把舊 baseline 跨方向沿用。

## 9. Idle Float

Idle Float 是 deterministic、低幅度、非隨機抖動的 presentation motion：

- `translateY`：兩個不同週期正弦分量合成，最後 clamp `±2px`。
- `translateZ`：兩個不同週期分量合成，最後 clamp `±1.25px`。
- `rotateZ`：兩個低幅度分量合成，Idle contribution clamp
  `±0.12deg`。
- 基礎週期使用 `4.9s`、`5.7s`、`6.4s`、`6.8s` 的不同組合與固定 phase。
- 不使用每 frame random、不用等長「上／下／上／下」keyframe。
- 不改 `rotateX / rotateY`，不改 Card size、layout 或 Question content。

Idle Float 僅綁定 active gameplay Card 或 manual fixture 的主卡。首頁三張
decorative Hero Cards 預設不建立三組永久 motion loop。

## 10. Motion composition

### 10.1 評估方案

**方案 A — 全部使用 `.card-tilt` CSS custom properties**

- 優點：不新增 DOM。
- 缺點：Task 6 的 Pointer Tilt 已由 GSAP 寫入 `.card-tilt` inline
  `transform`；custom properties、GSAP transform cache、Idle translate 與
  Gyro rotate 容易形成多 writer contract，Shadow 也沒有乾淨的合成點。
- 結論：不採用。

**方案 B — 將 Idle 與 Gyro 全部硬塞入 `.card-tilt`**

- 優點：DOM 不變，程式表面最少。
- 缺點：同一層同時承擔 Pointer、Gyro、Idle translate 與 rotateZ；會破壞
  Task 6「Tilt 只處理 rotateX/Y」的責任，suspend 也難以只關閉一部分。
- 結論：不採用。

**方案 C — 新增單一 `.card-float` layer，並保留單一 Tilt writer**

- 優點：Idle translation/rotateZ 與既有 Lift、Tilt、Flip 完全分層；
  Pointer/Gyro 由 arbiter 決定唯一 writer；不必重寫 Task 5/6。
- 成本：`CardPresentationElements` 新增 `floatLayer`，Card DOM 與相關
  tests 需要一次明確 migration。
- 結論：採用。

### 10.2 Locked transform tree

```text
.card-root                     positioning / perspective / future drag
├── .card-contact-shadow       tabletop-plane shadow
└── .card-lift                 flip lift + existing Floating Shadow
    └── .card-float            idle translateY / translateZ + total rotateZ
        └── .card-tilt         exactly one rotateX / rotateY input writer
            └── .card-inner    0 / 180deg Flip only
```

新增 `.card-float` 是唯一 DOM layer 變更。`.card-lift`、`.card-tilt`、
`.card-inner` 的既有責任不變；Card Back 與 Question Face 仍共享同一完整
Card Object。

## 11. Pointer/Gyro arbitration

arbiter mode 固定為四種：

| 條件 | Mode | Tilt writer | Float |
|---|---|---|---|
| Reduced Motion | `stable` | 無 | 無 |
| fine pointer + hover | `pointer-idle` | `createCardTilt()` | 開 |
| coarse/no-hover + valid Gyro | `gyro-idle` | Gyro compositor | 開 |
| coarse/no-hover + denied/unsupported/no sample | `idle-only` | 無 | 開 |

規則：

- fine pointer mode 的 orientation source 不寫 `.card-tilt`。
- gyro mode 呼叫現有 Pointer Tilt `setEnabled(false)` 並回 neutral。
- pointer mode 不啟動 Gyro DOM writes。
- 切換 mode 前先 neutralize 舊 writer，再啟用新 writer。
- hybrid device 以目前 media-query 的 fine-pointer + hover 能力優先；
  不採「最後事件勝出」以避免輸入來源反覆切換。

## 12. Flip priority

Card motion controller 提供 reference-counted suspension：

```text
motion.suspend("flip")
  Gyro/Pointer influence 100% → 0%（120ms）
  Idle contribution → 0
  shadow parallax → 0
  Promise resolve

raw flipCard()
  原 Task 5 的 700ms Five-Stage Flip 完整執行

motion.resume("flip")
  先確認 calibration 仍有效
  influence 0% → 100%（260ms）
```

Task 5 `flipCard({gsap,elements})` 本身不改。Task 7
`createCardFlipBinding()` 仍提供原本 no-argument `flipCard()` port；其
injected `fullFlip` 可由 motion-aware wrapper 包住 raw flip，不新增第二組
AnimationContext API。

為避免 Controller lock 不必要延長，motion-aware wrapper：

1. await `suspend("flip")`。
2. await raw 700ms flip。
3. 在 `finally` 啟動 `resume("flip")`，但不等待 260ms ramp 完成才回傳。

若 resume 中立即開始 Drag，新的 suspension 可取消 ramp 並維持 neutral。

## 13. Future Drag priority

本增補不實作 Drag，但 suspension contract 支援多 reason：

- `suspend("drag")` 與 `suspend("flip")` 存在同一 Set。
- 只有最後一個 reason 被 `resume(reason)` 移除後才允許 influence 恢復。
- Drag 開始先 `suspend("drag")`，再由 `.card-root` 處理 position/rotation。
- Drag 結束、springBack 或 discard settle 後呼叫 `resume("drag")`。
- `.card-root` drag transform 不會覆寫 `.card-float`、`.card-tilt` 或
  `.card-inner`。

## 14. Shadow parallax

Task 6 的四組 frozen shadow states保持唯一高度／blur／opacity模型。本增補
只加入 additive offset：

- Contact Shadow X 最大 `±1.5px`，方向與 `rotateY` 相反。
- Contact Shadow Y 最大 `±0.75px`，方向與 `rotateX` 相反。
- continuous Gyro/Idle 不動畫 `filter: blur()`；blur variation 固定
  `0px`，避免逐幀 filter 成本與 Task 6 state drift。
- additive offset 使用 CSS individual `translate` 或同等不覆寫 GSAP
  `transform` 的機制。
- Flip suspension、Reduced Motion、hidden 與 destroy 時 offset 歸零。

`.card-contact-shadow` 仍留在 tabletop plane，不進 `.card-inner`，也不隨
rotateY 翻轉。

## 15. Permissions

Permission 與 Card motion runtime 分離。公開 permission adapter 僅回傳：

```text
granted
denied
not-required
unsupported
insecure
error
```

決策順序：

1. `window.isSecureContext !== true` → `insecure`。
2. 沒有 `DeviceOrientationEvent` 且沒有 `ondeviceorientation` capability
   → `unsupported`。
3. `DeviceOrientationEvent.requestPermission` 是 function → 必須在
   「開始對話」的 user gesture call stack 中呼叫。
4. Promise resolve `"granted"` → `granted`；`"denied"` → `denied`。
5. API 存在但沒有 static request method → `not-required`，再由實際 sample
   timeout 驗證 sensor 是否可用。
6. throw/reject/未知回傳 → `error`。

不要求 absolute orientation，因此呼叫無參數 `requestPermission()`，不傳
`true`，也不要求 magnetometer。

## 16. Progressive enhancement

首頁 CTA 的正式 composition flow 為：

```text
button[data-action="start"] user gesture
        ↓
requestDeviceOrientationAccess()
        ↓
記錄 presentation capability result
        ↓
無論任何 result 都呼叫既有 start / enter-table flow
        ↓
active Card mount 後 enable({access})
```

權限 prompt 可以延後頁面進場數百毫秒，但 Denied、Unsupported、Insecure
與 Error 都不能阻擋 `start()`。目前 gameplay composition root 尚未建立；
本增補提供可測試的 start-gate contract，既有 Controller method 不接收
permission 參數。沒有額外首頁大型按鈕。

## 17. Reduced motion

`prefers-reduced-motion: reduce` 時：

- Gyro listener 不啟動或立即停止。
- Pointer Tilt disabled。
- Idle scheduler 停止。
- `.card-float`、`.card-tilt` 與 shadow parallax 立即 neutral。
- `enable()` 回傳 `stable` mode。
- 權限 adapter 不主動彈出 sensor prompt；start flow直接使用
  `reduced` capability result並繼續。

這只停用 presentation enhancement，不改 `REVEAL_*`、GameState、
Question mapping 或遊戲規則。Premium Task 7 的 140ms Reduced Flip 仍由
其既定 binding 負責。

## 18. Accessibility

- Gyro 不建立可聚焦元素、不改 DOM order、不改 aria、不改文字內容。
- 卡牌問題保持穩定可讀；輸出角度限制確保文字不因視角過度傾斜。
- keyboard 與 focus 不依賴 sensor。
- Permission 拒絕不造成錯誤頁或功能差異。
- decorative Homepage Cards 不啟動 sensor listener。
- Motion 是純裝飾，不傳達難度、狀態或可操作性資訊。

## 19. Performance

- sensor event 只驗證 finite value並更新 model target。
- 每張 active Card 最多一個 scheduler callback。
- scheduler 只操作已注入的 element references；不在 tick 中
  `querySelector`、`getBoundingClientRect` 或讀 layout。
- 每 tick 使用 GSAP `set()` 或預先建立的 setter 寫 transform，不建立
  timeline或短 tween。
- Idle 使用同一 scheduler，不另開第二個 RAF。
- hidden、reduced、disabled、destroyed 或 suspension 已 neutral 時停止
  callback。
- 不使用 Canvas、WebGL、bitmap texture、`backdrop-filter` 或背景動畫。
- 只有 transform 與小幅 individual shadow translate逐幀更新；不逐幀
  變更 blur。

## 20. Lifecycle

### enable

- 根據 reduced、fine pointer、access 與 sensor status 選 mode。
- gyro-capable mode 綁 source，等待第一筆 sample 作 baseline。
- sample `1500ms` timeout 仍無合法資料時切換 `idle-only` 並停止 sensor
  listener；下次 visible resume 或明確 recalibrate 可再嘗試一次。

### disable

- 停止 source 與 scheduler、關閉 Pointer Tilt、清空 suspension reasons、
  將所有 motion state設為 neutral。

### suspend / resume

- reason 存於 Set；重複相同 reason 為 idempotent。
- suspension influence transition duration 為 `120ms`。
- 最後 reason 移除後以 `260ms` 恢復；若 baseline失效則等新 baseline 後
  才恢復 Gyro influence。

### visibility

- hidden：移除 sensor listener、取消 sample timeout、停止 scheduler並將
  current contribution歸零。
- visible：不重用舊 baseline；重新掛 listener、等待第一筆 sample校準。

### destroy

- 移除 Device Orientation、Screen Orientation、orientation fallback、
  visibility、media-query 與 pointer相關 listeners。
- 取消 timeout、scheduler、GSAP write與 pending influence transition。
- 後續 event、Promise completion 或 sample 不再改 DOM。

## 21. Platform behavior

### iOS Safari

- feature-detect `DeviceOrientationEvent.requestPermission`。
- 必須從 CTA 的 transient user activation 呼叫；不是從 page load、
  timeout 或 enter animation callback 呼叫。
- granted 後才 attach listener；denied/reject 使用 Idle fallback。
- 真機透過 HTTPS 測試；`http://localhost` 只適合同機開發，不等於手機以
  LAN IP 存取的安全環境。

### Android Chrome

- feature-detect event capability；目前常見實作可能沒有 static
  `requestPermission()`，此時回 `not-required`，但仍以 `1500ms` 有效
  sample作最終可用性判斷。
- 若瀏覽器、系統 sensor設定或 Permissions Policy 阻止事件，使用 Idle
  fallback。
- 只使用 relative `deviceorientation`，不依賴
  `deviceorientationabsolute`。

### Desktop Chrome / Edge

- fine pointer + hover 使用 Pointer Tilt + Idle Float。
- 即使 interface 名稱存在但沒有實體 sensor sample，也不啟用 Gyro。
- desktop 不顯示 sensor permission UI。

### Embedded context

正式 v1 預期 top-level same-origin。若未來置於 iframe，host 必須允許
`accelerometer` 與 `gyroscope` Permissions Policy；否則視為 fallback，
不阻擋遊戲。

## 22. Error/fallback behavior

| 條件 | Presentation result | Game result |
|---|---|---|
| Permission granted + valid sample | Gyro + Idle | 正常 |
| Permission denied | Idle only | 正常 |
| API unsupported | Idle only | 正常 |
| Insecure context | Idle only | 正常 |
| Permission exception | Idle only | 正常 |
| `beta/gamma` null 或非 finite | 保留目前 target；逾時後 Idle only | 正常 |
| 1500ms 無 sample | 停 sensor，Idle only | 正常 |
| orientation change | neutral + recalibrate | 正常 |
| page hidden | 全 motion pause | 狀態不變 |
| Reduced Motion | Stable card | 正常 |

錯誤只記錄為 presentation capability status；不 dispatch
`SESSION_FAILED`，因 Gyro 不屬於遊戲 Domain。

## 23. Interfaces

```js
/**
 * @typedef {Object} OrientationSample
 * @property {number|null} alpha
 * @property {number} beta
 * @property {number} gamma
 * @property {number} timeStamp
 */

/**
 * @typedef {'granted'|'denied'|'not-required'|'unsupported'|
 *   'insecure'|'error'|'reduced'} OrientationAccessStatus
 */

/**
 * @typedef {'stable'|'pointer-idle'|'gyro-idle'|'idle-only'}
 *   CardMotionMode
 */

requestDeviceOrientationAccess({
  windowRef,
  motionQuery
}): Promise<Readonly<{
  status: OrientationAccessStatus,
  sensorAllowed: boolean
}>>

createDeviceOrientationSource({
  windowRef,
  documentRef,
  sampleTimeoutMs = 1500,
  timers
}): {
  start: (accessResult) => void,
  stop: () => void,
  subscribe: (listener) => () => void,
  recalibrate: (reason) => void,
  destroy: () => void
}

createGyroMotionModel({
  deadZoneDeg = 1.25,
  smoothingTimeConstantMs = 180
} = {}): {
  calibrate: (sample, screenAngle) => void,
  setTarget: (sample, screenAngle) => boolean,
  step: (deltaMs) => Readonly<{
    rotateX: number,
    rotateY: number,
    rotateZ: number
  }>,
  reset: () => void,
  getState: () => Readonly<{
    calibrated: boolean,
    baseline: null|Readonly<{
      alpha: number|null,
      beta: number,
      gamma: number,
      screenAngle: 0|90|180|270,
      alphaEnabled: boolean
    }>,
    targetDelta: Readonly<{
      screenX:number,
      screenY:number,
      relativeAlpha:number
    }>,
    currentDelta: Readonly<{
      screenX:number,
      screenY:number,
      relativeAlpha:number
    }>,
    alphaStable: boolean
  }>
}

selectCardMotionMode({
  reduced,
  finePointer,
  sensorReady
}): 'stable'|'pointer-idle'|'gyro-idle'|'idle-only'

createCardGyroFloat({
  gsap,
  elements,
  pointerTilt,
  orientationSource,
  motionQuery,
  finePointerQuery,
  scheduler,
  motionModel
}): {
  enable: (accessResult) => CardMotionMode,
  disable: () => void,
  suspend: (reason) => Promise<void>,
  resume: (reason) => Promise<void>,
  recalibrate: (reason) => void,
  destroy: () => void,
  getMode: () => CardMotionMode
}

withSuspendedCardMotion({
  motion,
  reason,
  operation
}): Promise<unknown>

createMotionAccessGate({
  requestAccess,
  onAccess,
  start
}): {
  run: () => Promise<unknown>
}
```

`CardPresentationElements` 新增：

```js
/** @property {HTMLElement} floatLayer */
```

Task 7 的 `createCardFlipBinding()`、既有 AnimationContext 與 Controller
public contract不改名、不加 method。

## 24. Testing

自動測試使用 injected fake window、document、screen orientation、timer、
scheduler、media queries、sensor events、GSAP 與 Pointer Tilt double。
覆蓋：

- baseline 與第一筆 sample neutral。
- relative beta → rotateX、relative gamma → rotateY。
- alpha `359 → 0 = +1deg` 與 `0 → 359 = -1deg` circular delta。
- alpha gain `0.015`、Gyro clamp `±0.45deg` 與 Gyro + Idle final clamp
  `±0.6deg`。
- alpha `null`、`NaN`、unsupported與`<=100ms`內`>45deg` jump時，Gyro
  rotateZ為0且beta / gamma motion保持可用。
- 0/90/180/270 screen-axis mapping。
- `1.25deg` soft dead zone。
- `180ms` time-based low-pass 與 `deltaMs <= 50`。
- X/Y/Z hard clamp與非法 sample。
- orientation change、visibility resume與 explicit recalibration。
- granted、denied、not-required、unsupported、insecure、error與 reduced。
- `1500ms` sample timeout與 late resume retry。
- Pointer / Gyro arbitration。
- Idle-only fallback與 deterministic amplitude bounds。
- `suspend("flip")`、resume ramp、nested future `drag` reason。
- additive shadow offset bounds。
- hidden pause與 destroy cleanup。
- Card DOM 新 layer仍共用 Card Back/Question Face。
- Domain protected files沒有 presentation imports或修改。

自動測試不宣稱驗證 sensor手感、紙卡重量感或真機 permission prompt；這些
由 manual device QA 驗收。

## 25. Manual QA

### iPhone Safari（真機、HTTPS）

1. 點「開始對話」時出現 permission，Granted 可進場。
2. Denied 仍可進場並保留 Idle Float。
3. 自然持握啟用後 Card neutral。
4. 慢慢左／右傾，Y 軸不超過 `±3deg`。
5. 前／後傾，X 軸不超過 `±2deg`。
6. 緩慢繞螢幕法線旋轉時，合法alpha只產生`±0.45deg`內的rotateZ。
7. 以sensor diagnostic確認`359 → 0`與`0 → 359`沒有大角度跳動。
8. alpha不可用或不穩定時Gyro rotateZ歸零，X/Y與Idle rotateZ仍正常。
9. 大角度傾斜仍 hard clamp，Card 不倒下。
10. 手部細微抖動落在 dead zone，不 jitter。
11. Flip 前 120ms 回 neutral，90° Edge Moment 不被扭曲。
12. Flip 完成後 Gyro 260ms 平滑恢復。
13. portrait / landscape 切換後第一筆 sample neutral，無 jump。
14. 切 app／鎖屏再回來時重新校準。
15. Reduce Motion 開啟時 sensor、Idle與parallax 全停。

### Android Chrome（真機、HTTPS）

執行上述 3–15，另驗證沒有 static permission method時直接進入
sample-detection flow；系統 sensor 被禁用或無 sample時在 `1500ms` 後退回
Idle，遊戲不中斷。

### Desktop Chrome / Edge

- fine pointer 使用 Pointer Tilt + Idle。
- 不彈 sensor permission。
- Pointer 離開仍依 Task 6 契約回 neutral。
- Flip suspension、resume與Question Face readability正常。
- Homepage decorative cards沒有 motion listeners。

### Required evidence

- 自動測試完整結果。
- iPhone Safari與Android Chrome的裝置／OS／browser版本紀錄。
- granted、denied、orientation change、flip suspension的測試紀錄。
- Desktop Chrome與Edge的 Pointer + Idle檢查。
- `390 × 844` Gyro neutral／left／right／flip edge／final截圖或錄影。

### Status gates

Task 6.5 使用兩個獨立狀態，不把硬體可得性與實作品質混為一談：

**Implementation Status**

- Automated tests、Node syntax、Browser QA、Reduced Motion、performance、
  lifecycle、scope、Domain hashes與既有regression全部通過時，標記
  `Implementation PASS`。
- iPhone Safari或Android Chrome真機證據尚未齊全，不把Implementation
  標成BLOCKED。

**Cross-platform Device Certification**

- iPhone Safari或Android Chrome任一真機證據未完成時，標記
  `Cross-platform Device Certification: PENDING`。
- iPhone Safari與Android Chrome兩者均在HTTPS真機完成上述QA後，標記
  `Cross-platform Device Certification: PASS`。
- Certification PENDING不否定Task 6.5 implementation，也不要求重跑已
  PASS的pure/browser tests；新增真機證據後更新QA紀錄即可。
- 正式release與Final QA只有在Certification PASS後才能標記完成。

## 26. Official platform references

- [W3C Device Orientation and Motion](https://www.w3.org/TR/orientation-event/)：
  secure context、relative orientation座標、Permissions Policy與visible
  document event delivery。
- [W3C Screen Orientation](https://www.w3.org/TR/screen-orientation/)：
  `screen.orientation.angle`與`change` lifecycle。
- [W3C Page Visibility Level 2](https://www.w3.org/TR/page-visibility-2/)：
  hidden時暫停更新、visible時恢復。
- [W3C Secure Contexts](https://www.w3.org/TR/secure-contexts/)：
  HTTPS與localhost potentially trustworthy規則。
- [MDN DeviceOrientationEvent.requestPermission](https://developer.mozilla.org/en-US/docs/Web/API/DeviceOrientationEvent/requestPermission_static)：
  feature detection、transient user activation、granted/denied與
  `NotAllowedError`。
- [WebKit Device Orientation permission record](https://bugs.webkit.org/show_bug.cgi?id=201676)：
  iOS Safari需由使用者互動請求權限的實作依據。
- [Chrome Device Orientation changes](https://developer.chrome.com/blog/device-orientation-changes)：
  Chrome relative orientation與feature detection背景。

## 27. Design self-review

- Goals、Non-goals與progressive enhancement邊界完整。
- 三個 Motion Composition方案均有取捨，選定方案只新增一層
  `.card-float`。
- `rotateX ±2deg`、`rotateY ±3deg`、合成 `rotateZ ±0.6deg`、
  `translateY ±2px`、`translateZ ±1.25px`全文件一致。
- Gyro rotateZ只來自合法穩定relative alpha，使用circular shortest delta、
  `0.015` gain與`±0.45deg` clamp；alpha fallback不影響X/Y。
- Calibration、dead zone、filter、gain、clamp順序固定且可測。
- Pointer與Gyro不競爭同一 Tilt layer。
- Flip與future Drag使用reference-counted suspension，不改Domain。
- Reduced Motion關閉Gyro、Idle與Shadow Parallax。
- Permission所有非成功狀態都有不阻擋遊戲的fallback。
- iOS、Android、Desktop、secure context、orientation與visibility均有
  明確行為。
- Implementation PASS與Cross-platform Device Certification
  PENDING/PASS分離；release gate仍要求兩支真機PASS。
- 未加入v1新gameplay、第三方library或第二套AnimationContext。
- 未完成占位標記、需求矛盾與模糊責任掃描結果為0。
