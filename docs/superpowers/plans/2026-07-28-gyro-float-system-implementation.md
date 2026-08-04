# Gyro Float System Implementation Plan

**文件日期：** 2026-07-28  
**修訂日期：** 2026-07-29  
**狀態：** 已核准；已納入 relative alpha rotateZ 與 Device Certification 狀態修訂

> **For agentic workers:** REQUIRED SUB-SKILL: Use
> `superpowers:executing-plans` to execute one Task at a time. Each Task ends at
> its own review gate. Do not dispatch subagents, initialize Git, create a
> branch, commit, push, or create a worktree.

**Goal:** 在不改變 Domain、Controller、Task 5 Flip 與 Task 6 Shadow/Tilt
contracts 的前提下，加入可校準、可濾波、可降級、可暫停的 Gyro + Idle
Float presentation system。

**Architecture:** Permission adapter、sensor source、pure motion model 與 Card
compositor 分離。Card DOM 只新增 `.card-float`，形成
`lift → float → tilt → inner`；Pointer 與 Gyro 經 arbiter 保證只有一個
Tilt writer。Task 5 raw Flip 維持 700ms，motion-aware wrapper 在 Flip 前後
呼叫既有 presentation layer 的 `suspend()` / `resume()`。

**Tech Stack:** HTML、CSS、Vanilla JavaScript ES modules、現有本地 GSAP
`3.12.5`、Device Orientation API、Screen Orientation API、Page Visibility
API、Node 20+ `node:test`、injected fake sensor/timer/scheduler。

**產品與技術依據：**

1. `docs/superpowers/specs/2026-07-28-gyro-float-system-design.md`
2. `docs/superpowers/specs/2026-07-28-premium-tabletop-3d-card-design.md`
3. `docs/superpowers/plans/2026-07-28-premium-tabletop-3d-card-implementation.md`
4. [W3C Device Orientation and Motion](https://www.w3.org/TR/orientation-event/)
5. [W3C Screen Orientation](https://www.w3.org/TR/screen-orientation/)
6. [W3C Page Visibility Level 2](https://www.w3.org/TR/page-visibility-2/)

## Baseline and execution gate

- Premium Task 1–6 與 Editorial Tabletop Revision 已 PASS。
- Premium Task 7、Premium Task 8 與原 conversation-card-game Task 9 尚未
  執行。
- 本計畫是 Premium Task 6.5，共 7 個依序執行的 Task。
- 每次只執行使用者核准的單一 Task；完成、驗證、回報後停止。
- 本計畫完成並核准後，恢復點仍是 Premium Task 7，不是原 Task 9。
- 目前 baseline 為 `npm.cmd test` 既有 102 tests PASS；每一 Task 必須保留
  這 102 個既有 regression 並通過該 Task 新增的 tests。
- Tasks 1–7的automated、syntax、browser、performance、scope與regression
  gates通過即可標記`Implementation PASS`。
- iPhone Safari或Android Chrome真機證據未齊時另標
  `Cross-platform Device Certification: PENDING`，不把implementation
  標成BLOCKED；正式release / Final QA前兩者都必須完成並標記
  `Cross-platform Device Certification: PASS`。

## Global constraints

- 禁止修改 `data/questions.json`、`src/data/**`、`src/state/**`、
  `src/controllers/gameController.js`。
- 禁止修改 `GameState` schema、Reducer actions、Store、Session 或
  `GameController` public methods。
- 禁止改名或增加 AnimationContext methods；既有 `flipCard()` 與
  `finishImmediately("flip")` contract 保留。
- Task 5 `flipCard({gsap,elements})` 的 five-stage timing 與 700ms raw
  duration 不改。
- Task 6 `calculateTilt()` 與 `createCardTilt()` public signatures 保留。
- Task 6 Contact/Floating Shadow 的 resting、lift、edge、settle frozen
  values 保留；Gyro 只可增加 additive offset。
- Card Back、Question Face、Card Edge、3:4 geometry、Editorial Tabletop
  與 Homepage layout 不重設計。
- GSAP 固定使用現有本地 `3.12.5`；不增加 npm dependency 或 motion
  library。
- Sensor event 不直接寫 DOM、不建立 tween/timeline、不讀 layout。
- scheduler tick 不 query DOM、不讀 card bounds、不動畫 blur。
- rotateX以relative beta為來源，rotateY以relative gamma為來源；screen
  orientation normalization只調整畫面軸向。
- Gyro rotateZ只使用合法穩定的relative alpha、`0.015` gain與
  `±0.45deg` clamp；alpha shortest delta必須處理`359 ↔ 0`環繞。
- alpha缺失、不合法、不穩定或unsupported時Gyro rotateZ固定`0deg`；
  beta/gamma與Idle rotateZ保持可用，不要求absolute orientation或
  magnetometer permission。
- Gyro與Idle rotateZ合成後再次hard clamp到`±0.6deg`。
- `.card-float`是Gyro rotateZ、Idle rotateZ與合成rotateZ的唯一writer；
  `.card-tilt`只寫rotateX / rotateY，不寫rotateZ。
- `prefers-reduced-motion: reduce` 關閉 Gyro、Pointer Tilt、Idle Float 與
  Shadow Parallax。
- Permission denied、unsupported、insecure、error 或 no-sample 都不能
  阻擋開始遊戲。
- 不執行 Git 初始化、branch、commit、push、worktree 或設定變更。

## Planned file structure

```text
src/
├─ animations/
│  ├─ cardAnimations.js               # 保留 raw 700ms Flip；不由 6.5 修改
│  ├─ cardTilt.js                     # 既有 Pointer Tilt public contract
│  ├─ gyroMotion.js                   # 純 calibration/dead-zone/filter/gain/clamp
│  ├─ deviceOrientation.js            # permission + sensor/lifecycle adapter
│  ├─ cardGyroFloat.js                # scheduler、Idle、arbiter、DOM compositor
│  └─ cardMotionGate.js               # suspend-aware operation wrapper
├─ ui/
│  ├─ cardView.js                     # 新增唯一 .card-float / floatLayer
│  └─ startMotionGate.js              # permission progressive-enhancement gate
styles/
└─ card.css                           # .card-float neutral 3D layer + shadow vars
tests/
├─ helpers/
│  └─ fakeMotionEnvironment.mjs       # fake window/document/screen/timer/scheduler
├─ gyroMotion.test.mjs
├─ deviceOrientation.test.mjs
├─ cardGyroFloat.test.mjs
├─ cardMotionIntegration.test.mjs
├─ cardView.test.mjs                  # shared DOM regression
├─ cardTilt.test.mjs                  # Pointer regression
├─ cardAnimations.test.mjs            # raw Flip regression
└─ manual/
   ├─ premium-card-visual-fixture.html
   ├─ premium-card-visual-fixture.mjs
   ├─ premium-tabletop-3d-card-qa.md
   └─ screenshots/
      └─ 2026-07-28-premium-gyro-*.png
```

## Locked types and interfaces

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
 * @typedef {Readonly<{
 *   status: OrientationAccessStatus,
 *   sensorAllowed: boolean
 * }>} OrientationAccessResult
 */

/**
 * @typedef {'stable'|'pointer-idle'|'gyro-idle'|'idle-only'}
 *   CardMotionMode
 */
```

```js
requestDeviceOrientationAccess({
  windowRef,
  motionQuery
}): Promise<OrientationAccessResult>

createDeviceOrientationSource({
  windowRef,
  documentRef,
  sampleTimeoutMs = 1500,
  timers
}): {
  start: (accessResult: OrientationAccessResult) => void,
  stop: () => void,
  subscribe: (listener: Function) => () => void,
  recalibrate: (reason: string) => void,
  destroy: () => void
}

createGyroMotionModel({
  deadZoneDeg = 1.25,
  smoothingTimeConstantMs = 180
} = {}): {
  calibrate: (sample: OrientationSample, screenAngle: number) => void,
  setTarget: (sample: OrientationSample, screenAngle: number) => boolean,
  step: (deltaMs: number) => Readonly<{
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
}): CardMotionMode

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
  enable: (accessResult: OrientationAccessResult) => CardMotionMode,
  disable: () => void,
  suspend: (reason: string) => Promise<void>,
  resume: (reason: string) => Promise<void>,
  recalibrate: (reason: string) => void,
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

`CardPresentationElements` 新增 `floatLayer`；既有欄位名稱與意義不變。

---

### Task 1: Pure Gyro Motion Model

**Files:**

- Create: `src/animations/gyroMotion.js`
- Create: `tests/gyroMotion.test.mjs`
- Test: `tests/gyroMotion.test.mjs`

**Purpose:** 建立完全不讀 DOM、sensor event 或 GSAP 的 calibration、
circular alpha delta、screen-axis normalization、soft dead zone、low-pass、
gain與hard clamp純邏輯。

**Interfaces:**

- Consumes: 必要的finite `{beta,gamma,timeStamp}`、可選
  `alpha:number|null`、screen angle `0/90/180/270`、`deltaMs`。
- Produces:

```js
createGyroMotionModel({
  deadZoneDeg = 1.25,
  smoothingTimeConstantMs = 180
})
```

- Produces internal named exports供精準測試：

```js
normalizeScreenAngle(angle): 0|90|180|270
shortestAngularDelta(current, baseline): number
applySoftDeadZone(value, deadZoneDeg): number
mapDeviceDeltaToScreen({deviceX, deviceY, screenAngle}):
  {screenX:number, screenY:number}
```

**RED test:**

- [ ] 建立 `tests/gyroMotion.test.mjs`，先 import 尚不存在的 module。
- [ ] 寫第一筆 sample calibration 測試：baseline
  `{alpha:359,beta:38,gamma:-7}` 後 `step(16)` 為完整 neutral。
- [ ] 寫relative mapping測試：relative beta驅動rotateX、relative gamma
  驅動rotateY，不使用absolute姿勢。
- [ ] 寫circular alpha測試：

```js
assert.equal(shortestAngularDelta(0, 359), 1);
assert.equal(shortestAngularDelta(359, 0), -1);
```

- [ ] 寫alpha mapping測試：dead-zone與filter後乘`0.015`，Gyro
  rotateZ不得超過`±0.45deg`。
- [ ] 寫alpha fallback測試：`null`、`NaN`、`Infinity`、負數、`360`、
  unsupported均使Gyro rotateZ為`0deg`，同一sample的X/Y仍有合法輸出。
- [ ] 寫alpha instability測試：相鄰sample在`<=100ms`內shortest delta
  `>45deg`後，`alphaStable=false`且Gyro Z target回0；下一次recalibration
  前不自行恢復。
- [ ] 寫 `0/90/180/270` mapping：

```js
assert.deepEqual(
  mapDeviceDeltaToScreen({
    deviceX: 10,
    deviceY: 4,
    screenAngle: 90,
  }),
  { screenX: 4, screenY: -10 },
);
```

- [ ] 寫 soft dead-zone測試：`±1.25 → 0`、`1.5 → 0.25`、
  `-2 → -0.75`。
- [ ] 寫 low-pass測試：`filterWeight = 1 - exp(-16/180)`，允許
  `1e-9` floating tolerance；`deltaMs=500`必須按`50ms`計算。
- [ ] 寫 gain與hard clamp測試：極端sample仍為X `±2`、Y `±3`、
  Gyro Z `±0.45`。
- [ ] 寫非法資料測試：beta/gamma為`NaN`、`Infinity`、`null`時整筆sample
  不改target；只有alpha非法時仍更新X/Y target；
  非canonical angle先正規化，無法正規化時拋
  `RangeError("Screen angle must resolve to 0, 90, 180, or 270.")`。
- [ ] 執行：

```powershell
node --test tests/gyroMotion.test.mjs
```

預期：RED，錯誤為 `ERR_MODULE_NOT_FOUND`。

**GREEN implementation:**

- [ ] 實作 `normalizeScreenAngle()`，支援 `-90 → 270`、
  `360 → 0`，拒絕非90度倍數與非finite值。
- [ ] 實作`shortestAngularDelta()`：
  `((current - baseline + 540) % 360) - 180`，正確處理`359 ↔ 0`。
- [ ] 實作 `applySoftDeadZone()`，在臨界點連續且保留正負方向。
- [ ] 實作以 `-screenAngle` 旋轉 device vector 的screen mapping。
- [ ] `createGyroMotionModel()`保存beta/gamma baseline、可選alpha
  baseline、alphaStable、deadzoned target delta、filtered current delta與
  calibrated flag。
- [ ] `setTarget()` 未calibrated時把sample作baseline並回傳`false`；
  合法後續sample更新target並回`true`；非法sample回`false`且不改state。
- [ ] `step()` 先執行`180ms` filter，再套
  `rotateX=-screenY*0.12`、`rotateY=screenX*0.16`、
  `rotateZ=relativeAlpha*0.015`與hard clamp；alpha不可用時Z固定0但X/Y
  照常輸出。
- [ ] alpha instability只停用本calibration session的Gyro Z，不要求
  absolute orientation、`absolute === true`或magnetometer permission。
- [ ] `reset()` 清除baseline、target與current；`getState()`與
  `step()`回傳frozen snapshot。

**Verification:**

- [ ] 執行：

```powershell
node --test tests/gyroMotion.test.mjs
node --check src/animations/gyroMotion.js
npm.cmd test
```

- [ ] 預期：focused tests全PASS；既有102個 tests無failure。
- [ ] 靜態掃描確認module不含`document`、`window`、`gsap`、
  `addEventListener`、Data、State、Session或Controller import。

**Browser / Device QA:**

- [ ] 本Task不宣稱真機手感；在Node fake sample中輸出0/90/180/270
  對照表，人工確認符號方向與Design一致。

**Acceptance Criteria:**

- [ ] 第一筆sample永遠neutral。
- [ ] `359 → 0`與`0 → 359`各為`+1/-1deg`，不出現`±359deg`跳動。
- [ ] dead zone、filter、gain、clamp順序固定。
- [ ] X/Y/Z不可能超過`±2/±3/±0.45deg`。
- [ ] alpha失效時X/Y完整可用，Gyro Z為0且Idle Z未被此model禁止。
- [ ] 算法是pure、deterministic且可注入時間。
- [ ] 未修改任何Card、Domain或Controller檔案。

---

### Task 2: Permission Adapter and Orientation Source Lifecycle

**Files:**

- Create: `src/animations/deviceOrientation.js`
- Create: `tests/deviceOrientation.test.mjs`
- Create: `tests/helpers/fakeMotionEnvironment.mjs`
- Test: `tests/deviceOrientation.test.mjs`

**Purpose:** 將權限請求與sensor listener生命週期從Card presentation拆開，
並以fake window/document/screen/timer完整測試。

**Interfaces:**

- Consumes: injected `windowRef`、`documentRef`、`motionQuery`、
  `screen.orientation`、timer functions。
- Produces:

```js
requestDeviceOrientationAccess({windowRef, motionQuery})
createDeviceOrientationSource({
  windowRef,
  documentRef,
  sampleTimeoutMs,
  timers
})
```

- Source `subscribe(listener)`送出三種frozen event：

```js
{type:'sample', sample:{alpha,beta,gamma,timeStamp}, screenAngle}
{type:'recalibrate', reason:
  'orientation-change'|'visibility-resume'|'manual'|'sensor-resume'}
{type:'status', status:
  'listening'|'ready'|'timed-out'|'stopped'}
```

**RED test:**

- [ ] 建立fake event targets、mutable `document.visibilityState`、
  `screen.orientation.angle`、controllable timer與listener count。
- [ ] 寫secure-context、unsupported、reduced、granted、denied、
  not-required與permission rejection測試。
- [ ] 斷言只有static `requestPermission`存在且非reduced時才呼叫它；拒絕、
  exception與unsupported均回frozen fallback result，不throw outward。
- [ ] 寫source valid sample forwarding測試：beta / gamma為
  `null/NaN/Infinity`時不emit；beta / gamma合法但alpha為
  `null/NaN/Infinity`、負數或`>=360`時仍emit，並把alpha正規化為
  `null`，不犧牲X/Y motion。
- [ ] 寫`1500ms` timeout測試：未收到valid sample時emit
  `timed-out`並移除deviceorientation listener。
- [ ] 寫orientation change測試：emit recalibrate，不沿用舊screen angle。
- [ ] 寫visibility測試：hidden移除sensor listener與timeout；visible重掛、
  emit `visibility-resume`並重新開始timeout。
- [ ] 寫Screen Orientation API缺少時的`window.orientationchange`
  fallback。
- [ ] 寫unsubscribe、stop、destroy idempotency與late event無副作用測試。
- [ ] 執行focused test，預期 `ERR_MODULE_NOT_FOUND`。

**GREEN implementation:**

- [ ] `requestDeviceOrientationAccess()`先檢查`motionQuery.matches`，
  reduced回`{status:'reduced',sensorAllowed:false}`且不prompt。
- [ ] 再檢查`windowRef.isSecureContext`與orientation capability。
- [ ] static request存在時只呼叫無參數`requestPermission()`；granted才將
  `sensorAllowed`設true。
- [ ] 沒有static request但event capability存在時回
  `{status:'not-required',sensorAllowed:true}`。
- [ ] `createDeviceOrientationSource()`只接受permission result，不自行問
  權限。
- [ ] source attach/remove Device Orientation、Screen Orientation、
  orientation fallback、visibility listeners；所有refs由constructor注入。
- [ ] `start()`在第一次啟動後emit`listening`；由stopped或timed-out狀態
  重新啟動時先emit`recalibrate` reason `sensor-resume`再開始sample
  timeout。
- [ ] 第一筆valid beta / gamma sample emit `ready`後再emit sample；每筆
  sample附正規化screen angle，alpha只在finite且位於`[0,360)`時原值
  forwarding，否則以`null` forwarding。
- [ ] source與permission adapter都不要求`event.absolute === true`、absolute
  orientation或magnetometer permission；只有beta / gamma時完整運作。
- [ ] timeout、hidden、stop、destroy清理timer與listener；visible只在
  access允許時重啟。

**Verification:**

- [ ] 執行：

```powershell
node --test tests/deviceOrientation.test.mjs
node --check src/animations/deviceOrientation.js
node --check tests/helpers/fakeMotionEnvironment.mjs
npm.cmd test
```

- [ ] 預期：所有permission/status/lifecycle tests PASS；既有102 tests
  regression PASS。
- [ ] 靜態掃描確認沒有Card selectors、GSAP、Controller或Domain imports。

**Browser / Device QA:**

- [ ] Desktop Chrome/Edge console執行feature detection，確認不彈prompt。
- [ ] 使用fake environment記錄每個lifecycle listener從1降至0。
- [ ] 真機permission prompt與實際sample留到Task 7硬體gate。

**Acceptance Criteria:**

- [ ] Permission adapter與source是兩個不同責任。
- [ ] denied/unsupported/insecure/error/reduced均可由caller直接fallback。
- [ ] alpha不可用不會被誤判為整個sensor unavailable，也不阻止valid
  beta / gamma sample進入motion model。
- [ ] hidden與destroy後沒有sensor/timer活動。
- [ ] orientation change與visibility resume都要求recalibration。
- [ ] 不使用第三方sensor library。

---

### Task 3: Shared Card Float Layer Migration

**Files:**

- Modify: `src/ui/cardView.js`
- Modify: `styles/card.css`
- Modify: `tests/cardView.test.mjs`
- Modify: `tests/homeHero.test.mjs`
- Modify: `tests/manual/premium-card-visual-fixture.mjs`
- Test: `tests/cardView.test.mjs`
- Test: `tests/homeHero.test.mjs`

**Purpose:** 在所有shared Card Object加入唯一`.card-float` layer，不改
Card Back、Question Face、Task 6 Tilt、Task 5 Flip或Homepage layout。

**Interfaces:**

- Consumes: 現有`createCardPresentation()`與
  `CardPresentationElements`。
- Produces:

```text
.card-lift
└── .card-float
    └── .card-tilt
        └── .card-inner
```

- `CardPresentationElements`新增：

```js
floatLayer: HTMLElement
```

**RED test:**

- [ ] 先更新`REQUIRED_REFS`，在`liftLayer`與`tiltLayer`間要求
  `.card-float`。
- [ ] 斷言Homepage三張cards與fixture card全部透過同一
  `createCardPresentation()`得到`floatLayer`。
- [ ] 斷言`.card-float`沒有button、tabindex、event listener或內容。
- [ ] CSS contract要求：

```css
.card-float {
  width: 100%;
  height: 100%;
  transform-style: preserve-3d;
  transform: translate3d(0, 0, 0) rotateZ(0deg);
}
```

- [ ] 斷言`.card-tilt`仍只負責rotateX/Y、`.card-inner`仍只負責flip。
- [ ] 執行：

```powershell
node --test tests/cardView.test.mjs tests/homeHero.test.mjs
```

預期：RED，缺少`floatLayer`與`.card-float`。

**GREEN implementation:**

- [ ] `createCardPresentation()`建立`.card-float`，將原
  `lift → tilt`改成`lift → float → tilt`。
- [ ] 回傳frozen object加入`floatLayer`，不改其他ref名稱。
- [ ] 在`card.css`加入neutral layer；不新增Card surface、shadow或
  Homepage override。
- [ ] fixture不自行畫新Card，只接受新的shared ref。

**Verification:**

- [ ] 執行：

```powershell
node --test tests/cardView.test.mjs tests/homeHero.test.mjs
node --test tests/cardAnimations.test.mjs tests/cardTilt.test.mjs
node --check src/ui/cardView.js
npm.cmd test
```

- [ ] 預期：shared DOM tests、Task 5 Flip、Task 6 Tilt與完整suite PASS。
- [ ] 確認`cardAnimations.js`仍只操作`liftLayer`、`inner`與shadow；
  `cardTilt.js`仍只操作`tiltLayer`。

**Browser / Device QA:**

- [ ] Homepage `390 × 844`與`1440 × 900`外觀、尺寸、CTA與overflow不變。
- [ ] fixture的Back、Edge、Question Face三態無surface穿透。
- [ ] raw 700ms Flip的0°、90°、180°與Card size不變。
- [ ] Console 0 errors/warnings；新增DOM不攔pointer或focus。

**Acceptance Criteria:**

- [ ] 所有Card共用一個`.card-float` contract。
- [ ] `.card-float`初始為visual neutral。
- [ ] 既有Lift、Tilt、Inner責任不變。
- [ ] Homepage decorative cards保持`aria-hidden`且沒有motion listener。
- [ ] 未修改Card Back、Question Face或Domain。

---

### Task 4: Gyro and Idle Float Runtime Compositor

**Files:**

- Create: `src/animations/cardGyroFloat.js`
- Create: `tests/cardGyroFloat.test.mjs`
- Modify: `tests/helpers/fakeGsap.mjs`
- Modify: `tests/helpers/fakeMotionEnvironment.mjs`
- Modify: `tests/manual/premium-card-visual-fixture.mjs`
- Modify if required: `tests/manual/premium-card-visual-fixture.html`
- Test: `tests/cardGyroFloat.test.mjs`

**Purpose:** 用單一scheduler把filtered Gyro、deterministic Idle與additive
Shadow Parallax寫入各自layer；sensor event只更新target。

**Interfaces:**

- Consumes: Task 1 model、Task 2 source、Task 3 `floatLayer`、Task 6
  `pointerTilt`、injected media queries/scheduler/GSAP。
- Produces:

```js
selectCardMotionMode({reduced, finePointer, sensorReady})
createCardGyroFloat({
  gsap,
  elements,
  pointerTilt,
  orientationSource,
  motionQuery,
  finePointerQuery,
  scheduler,
  motionModel
})
```

- Scheduler contract：

```js
{
  add(callback): void,
  remove(callback): void,
  now(): number
}
```

**RED test:**

- [ ] 寫mode table四組輸入與四種locked result。
- [ ] 寫sensor event只呼叫model `setTarget()`，不呼叫GSAP的測試。
- [ ] 寫單一tick才執行DOM writes的測試；連續100個sensor events仍只有
  一個scheduler callback，沒有timeline或`gsap.to()`。
- [ ] 用fixed timestamp驗證Idle deterministic且範圍為：
  `Y ±2px`、`Z ±1.25px`、Idle Z rotation `±0.12deg`。
- [ ] 驗證合法穩定alpha產生的Gyro rotateZ自身維持`±0.45deg` clamp；
  alpha fallback時該值為`0deg`，Idle rotateZ仍運作。
- [ ] 驗證Gyro+Idle先計算combined Z並hard clamp `±0.6deg`，再由
  `floatLayer`單獨輸出最終rotateZ；`tiltLayer`不得接收rotateZ。
- [ ] 驗證gyro mode只寫`tiltLayer` rotateX/Y；Idle Y/Z與Gyro + Idle
  combined rotateZ只寫`floatLayer`；inner、lift、root皆不被寫入。
- [ ] 驗證shadow custom properties：
  X `±1.5px`、Y `±0.75px`，不寫`filter`、width、opacity或Task 6 state。
- [ ] 執行focused test，預期module missing RED。

**GREEN implementation:**

- [ ] 實作pure `selectCardMotionMode()`。
- [ ] 建立fixed-phase Idle函式，使用`4.9/5.7/6.4/6.8s`分量並在最終
  clamp。
- [ ] runtime subscribe source；sample只更新model target與sensorReady。
- [ ] scheduler tick取得`deltaMs`、model output與Idle output；先將
  Gyro/Idle rotateZ合成並clamp到`±0.6deg`，再由`floatLayer`單獨寫入
  rotateZ；gyro mode的`tiltLayer`只寫rotateX / rotateY。
- [ ] Contact Shadow additive offset使用CSS individual `translate`相關
  custom properties；不覆寫Task 6 GSAP transform。
- [ ] `willChange`只在scheduler active時為`transform`；neutral/stopped時
  回`auto`。
- [ ] 一張active Card永遠只有一個scheduler callback。

**Verification:**

- [ ] 執行：

```powershell
node --test tests/cardGyroFloat.test.mjs
node --test tests/cardAnimations.test.mjs tests/cardTilt.test.mjs
node --check src/animations/cardGyroFloat.js
npm.cmd test
```

- [ ] 靜態掃描runtime沒有`querySelector`、`getBoundingClientRect`、
  `requestAnimationFrame` duplicate loop、Canvas、WebGL或Domain import。
- [ ] fake GSAP斷言每tick沒有timeline與tween creation。

**Browser / Device QA:**

- [ ] fixture使用synthetic injected sample顯示neutral、left、right三態。
- [ ] fixture以query-driven development-only模式顯示Idle upper/lower、
  simulated Gyro Tilt與Question Face + Float，不新增正式產品控制。
- [ ] Card Back與Question Face文字不模糊、不鏡像、不改尺寸。
- [ ] Shadow parallax肉眼僅形成方向差，不出現獨立移動的灰色橢圓。
- [ ] Desktop Performance panel確認只有一個active ticker，沒有layout
  read/write thrash。

**Acceptance Criteria:**

- [ ] Idle不是規律兩點來回或random jitter。
- [ ] Gyro X/Y/Z、Idle與shadow各自遵守hard limits；最終Z也遵守
  `±0.6deg`。
- [ ] alpha invalid/unsupported/unstable只移除Gyro Z，不移除Idle Z或
  beta / gamma motion。
- [ ] inner Flip與lift layer未被runtime寫入。
- [ ] continuous motion不動畫blur。
- [ ] Homepage decorative stack不啟動runtime。

---

### Task 5: Input Arbitration, Suspension, Lifecycle, and Reduced Motion

**Files:**

- Modify: `src/animations/cardGyroFloat.js`
- Modify: `src/animations/deviceOrientation.js`
- Modify: `tests/cardGyroFloat.test.mjs`
- Modify: `tests/deviceOrientation.test.mjs`
- Modify: `tests/helpers/fakeMotionEnvironment.mjs`
- Test: `tests/cardGyroFloat.test.mjs`
- Test: `tests/deviceOrientation.test.mjs`
- Test: `tests/cardTilt.test.mjs`

**Purpose:** 完成Pointer/Gyro互斥、Flip/Drag-ready suspension、visibility、
recalibration、Reduced Motion與destroy cleanup。

**Interfaces:**

- Consumes: Task 4 runtime、Task 6
  `pointerTilt.setEnabled()/reset()/destroy()`、Task 2 source lifecycle。
- Extends Task 2 source status events with the production lifecycle event：

```js
{ type: "status", status: "hidden" }
```

- `deviceOrientation.js` remains the only Page Visibility owner。
  `cardGyroFloat.js` consumes source events and must not add a second
  `document.visibilitychange` listener。
- `start(accessResult)` always owns the compositor's visibility lifecycle while
  active；only `sensorAllowed:true` attaches the sensor listener and sample
  timeout。This keeps Pointer + Idle and Idle-only modes pausable without
  enabling Gyro。
- Produces public methods：

```js
enable(accessResult): CardMotionMode
disable(): void
suspend(reason): Promise<void>
resume(reason): Promise<void>
recalibrate(reason): void
destroy(): void
getMode(): CardMotionMode
```

**RED test:**

- [ ] fine pointer + hover選`pointer-idle`：Pointer enabled、source不寫
  tilt。
- [ ] coarse + ready sensor選`gyro-idle`：Pointer disabled、Gyro為唯一
  Tilt writer。
- [ ] coarse + denied/unsupported/timed-out選`idle-only`。
- [ ] reduced選`stable`：source/scheduler/Pointer皆停，所有layers與shadow
  offset為neutral。
- [ ] `suspend("flip")`在`120ms`將influence、Idle與parallax歸零，Promise
  只在neutral後resolve。
- [ ] `resume("flip")`在最後reason移除後使用`260ms` influence ramp；重複
  reason idempotent。
- [ ] `suspend("flip")`加`suspend("drag")`後只resume flip不得恢復；
  resume drag才可恢復。
- [ ] orientation change、visibility resume與explicit recalibrate使下一筆
  sample作baseline且不jump。
- [ ] production Orientation Source在hidden時emit
  `{type:"status",status:"hidden"}`，並detach sensor listener與sample
  timeout；fake source不能是此行為的唯一來源。
- [ ] compositor收到hidden後停止scheduler與presentation writes，將
  Float、Tilt、Shadow Parallax歸neutral，但不改`card-inner` Flip
  orientation。
- [ ] visible由Orientation Source emit `visibility-resume`
  recalibration並重新attach sensor；sensor-capable mode必須等第一筆合法
  sample建立新baseline後，才以`260ms`平滑恢復，不沿用hidden前角度。
- [ ] Pointer + Idle與Idle-only以source lifecycle-only模式接收hidden /
  visible；不attach sensor或sample timeout。
- [ ] repeated hidden / visible不得duplicate sensor listener、media
  listener或scheduler callback。
- [ ] destroy後hidden / visible、late source event與transition completion
  都不再觸發presentation writes。
- [ ] disable/destroy後pending source event、media change、timer、
  scheduler callback與Promise completion皆無DOM副作用。
- [ ] 執行focused tests，預期現有Task 4 runtime缺少完整lifecycle而RED。

**GREEN implementation:**

- [ ] runtime持有`Set` suspension reasons與一個influence value。
- [ ] `suspend()` kill舊influence transition、關閉Pointer、以120ms
  `power2.out`回neutral；reduced時立即完成。
- [ ] `resume()`只移除指定reason；Set空且visible/full-motion時以260ms
  `power2.out`恢復。
- [ ] mode切換先neutralize舊writer再啟用新writer。
- [ ] Orientation Source在hidden時自行detach sensor與timeout並emit
  `status:hidden`；compositor只消費該event、停止scheduler、取消pending
  transition並neutralize，不直接監聽Page Visibility，也不呼叫source
  stop而失去visible lifecycle。
- [ ] visible由source emit `visibility-resume`；compositor reset model，
  sensor-capable mode等待第一筆合法sample作neutral baseline後再以260ms
  `power2.out`恢復。Pointer + Idle與Idle-only不需sensor baseline。
- [ ] Pointer輸入使用既有`setEnabled(false)`停止writer，並由compositor
  以`120ms power2.out`完成neutral transition；不修改`cardTilt.js`
  public contract。
- [ ] motionQuery change為reduce時立即stable；改回no-preference時依access
  與input capability重選mode並recalibrate。
- [ ] destroy移除source subscription、media listeners、scheduler與所有
  transitions；不destroy caller擁有的Card DOM。

**Verification:**

- [ ] 執行：

```powershell
node --test tests/cardGyroFloat.test.mjs tests/cardTilt.test.mjs
node --test tests/deviceOrientation.test.mjs
node --test tests/cardAnimations.test.mjs
node --check src/animations/cardGyroFloat.js
node --check src/animations/deviceOrientation.js
npm.cmd test
```

- [ ] 預期：arbiter、nested suspension、reduced、visibility與cleanup全部
  PASS；Task 5/6 regressions PASS。
- [ ] 確認同一時間只有Pointer或Gyro一方可寫`tiltLayer`。

**Browser / Device QA:**

- [ ] Desktop pointer + Idle、pointerleave回正與Flip前neutral正常。
- [ ] DevTools reduce mode中Card完全stable且fixture仍可顯示Question。
- [ ] hidden tab期間scheduler callback count不增加；visible後第一個sensor
  sample neutral。
- [ ] 使用production Orientation Source驗證hidden status、sensor /
  timeout detach及visible重新calibration；compositor source不重複註冊
  Page Visibility listener。

**Acceptance Criteria:**

- [ ] Pointer與Gyro沒有writer race。
- [ ] Flip Edge Moment可取得neutral Tilt。
- [ ] future Drag可使用相同reason contract，不需新增GameState。
- [ ] Reduced Motion完全關閉Gyro/Idle/Parallax。
- [ ] lifecycle不留下listener、timer或ticker。
- [ ] hidden不改`.card-inner`的`0/180deg` Flip orientation；visible不使用
  hidden前baseline或Gyro angle。

---

### Task 6: Motion-aware Flip Wrapper and Progressive Start Gate

**Files:**

- Create: `src/animations/cardMotionGate.js`
- Create: `src/ui/startMotionGate.js`
- Create: `tests/cardMotionIntegration.test.mjs`
- Modify: `tests/manual/premium-card-visual-fixture.html`
- Modify: `tests/manual/premium-card-visual-fixture.mjs`
- Modify: `tests/manual/premium-tabletop-3d-card-qa.md`
- Test: `tests/cardMotionIntegration.test.mjs`
- Test: `tests/gameController.test.mjs`
- Test: `tests/cardAnimations.test.mjs`

**Purpose:** 用既有Animation Port相容方式將motion suspension包住raw Flip，
並提供不阻擋start的permission gate；正式table尚未存在時只在manual
fixture完成production-capability驗證。

**Interfaces:**

- Consumes: Task 5 motion controller、Task 5 raw
  `flipCard({gsap,elements})`、permission adapter、caller注入的
  `start()`。
- Produces:

```js
withSuspendedCardMotion({motion, reason, operation}): Promise<unknown>

createMotionAccessGate({
  requestAccess,
  onAccess,
  start
}): {
  run: () => Promise<unknown>
}
```

**RED test:**

- [ ] 用deferred Promise斷言順序：

```text
suspend("flip") resolved
→ raw flip called once
→ raw flip resolved
→ resume("flip") called once
→ wrapper resolved
```

- [ ] raw operation reject時仍呼叫resume，且原error語意向caller保留。
- [ ] resume的260ms ramp不延長wrapper completion；wrapper只等待suspend
  與raw operation。
- [ ] 建立不寫入production的Task 7 contract harness：harness以
  `fullFlip({gsap,elements})`呼叫motion-aware function，再只對外暴露
  no-argument `flipCard()`與`finishImmediately()`；證明Task 7不需新增
  Controller port。
- [ ] 真實Controller連點10次仍只有一個raw 700ms timeline；suspend與
  resume各一次。
- [ ] start gate granted/denied/unsupported/insecure/error/reduced均
  `onAccess`一次、`start`一次；repeated concurrent `run()`共用同一
  Promise，不重複prompt或start。
- [ ] permission adapter reject轉為error result後仍start；start自身reject
  則向caller傳遞。
- [ ] 執行focused tests，預期兩個module missing RED。

**GREEN implementation:**

- [ ] `withSuspendedCardMotion()` await suspension，try/await operation，
  finally啟動resume；return/rethrow保留operation結果。
- [ ] `createMotionAccessGate()`保存pending Promise，依序
  `requestAccess → onAccess → start`；permission failure mapping後仍start。
- [ ] gate不import Controller、DOM或Card module；由未來composition root
  注入既有start callback。
- [ ] fixture新增test-only permission control與synthetic sensor controls；
  不修改首頁CTA、首頁排版或建立gameplay screen。
- [ ] fixture raw Flip改用motion-aware wrapper；移除原本僅
  `tiltController.setEnabled(false/true)`的局部互斥，避免兩套lock。
- [ ] 在QA文件鎖定Premium Task 7 handoff：
  `createCardFlipBinding({fullFlip: motionAwareFullFlip})`，不改
  AnimationContext。

**Verification:**

- [ ] 執行：

```powershell
node --test tests/cardMotionIntegration.test.mjs
node --test tests/cardAnimations.test.mjs tests/cardTilt.test.mjs
node --test tests/gameController.test.mjs
node --check src/animations/cardMotionGate.js
node --check src/ui/startMotionGate.js
npm.cmd test
```

- [ ] 預期：raw Flip仍精確700ms；Controller lock、motion suspension、
  permission fallback與所有regression PASS。
- [ ] 靜態掃描gate沒有State/Reducer/Session schema或Controller method
  coupling。

**Browser / Device QA:**

- [ ] fixture synthetic Gyro non-neutral時啟動Flip，確認120ms內回neutral。
- [ ] 90° Edge Moment沒有X/Y/Z扭曲，Question Face無鏡像或穿透。
- [ ] Flip settle後260ms平滑恢復；快速連點只一條timeline。
- [ ] fixture denied/unsupported/error controls仍進入ready state。
- [ ] Homepage沒有新增permission button或sensor listener。

**Acceptance Criteria:**

- [ ] 不建立第二組Animation Port或Controller API。
- [ ] Task 5 raw Flip與Task 6 shadow state不修改。
- [ ] Permission任何結果都不阻擋start。
- [ ] fixture control只存在manual QA頁。
- [ ] 未建立table、drag、swipe或discard。

---

### Task 7: Implementation QA and Cross-platform Device Certification Gate

**Files:**

- Modify: `tests/manual/premium-tabletop-3d-card-qa.md`
- Create: `tests/manual/screenshots/2026-07-28-premium-gyro-neutral-390x844.png`
- Create: `tests/manual/screenshots/2026-07-28-premium-gyro-left-390x844.png`
- Create: `tests/manual/screenshots/2026-07-28-premium-gyro-right-390x844.png`
- Create: `tests/manual/screenshots/2026-07-28-premium-gyro-flip-edge-390x844.png`
- Create: `tests/manual/screenshots/2026-07-28-premium-gyro-final-390x844.png`
- Test: `tests/manual/premium-tabletop-3d-card-qa.md`

**Purpose:** 將Task 6.5的implementation品質與跨平台真機認證分開記錄：
完整自動回歸、browser、performance與scope gates通過即可標記
`Implementation PASS`；iPhone/Android真機證據獨立標記
`Cross-platform Device Certification: PENDING|PASS`，且不以desktop模擬
取代真機。

**Interfaces:**

- Consumes: Tasks 1–6所有public contracts與manual fixture。
- Produces: 分列`Implementation`與`Cross-platform Device Certification`
  的Task 6.5 QA record、五張canonical `390 × 844` evidence與Premium
  Task 7可用的motion-aware fullFlip handoff。

**RED test:**

- [ ] 在QA文件先建立逐項unchecked matrix：iPhone Safari、Android
  Chrome、Desktop Chrome、Desktop Edge、Reduced Motion、visibility、
  orientation、permission、performance、scope/hash。
- [ ] 先執行完整suite與Browser fixture；未驗證真機項保持
  `Cross-platform Device Certification: PENDING`，不得標PASS，也不把
  implementation標成FAIL/BLOCKED。

**GREEN implementation:**

- [ ] 先完成所有不依賴指定真機的automated、syntax、desktop browser、
  performance、scope/hash與visual regression項目，逐項附證據並決定
  `Implementation PASS|BLOCKED`。
- [ ] 有安全HTTPS top-level origin與指定真機時開啟fixture；頁面上確認
  `window.isSecureContext === true`。LAN IP的plain HTTP不列入有效認證。
- [ ] iPhone Safari可用時執行granted與denied兩條flow；記錄device、iOS與
  Safari version，否則保持Certification PENDING。
- [ ] Android Chrome可用時執行permission/no-static-request、valid sample與
  no-sample fallback；記錄device、Android與Chrome version，否則保持
  Certification PENDING。
- [ ] 每支可用手機均測自然持握、左/右、前/後、合法alpha Z motion、
  alpha unavailable fallback、`359 ↔ 0`、大角度clamp、dead zone、flip
  suspension/resume、portrait/landscape與app resume。
- [ ] Desktop Chrome/Edge測Pointer + Idle、無sensor prompt、pointerleave、
  Flip與Homepage regression。
- [ ] DevTools reduce測Gyro、Idle、Parallax全停，Question仍可顯示。
- [ ] Performance錄製10秒active card：只有一個motion scheduler、sensor
  event不建timeline、無持續layout measurement、hidden後callback停止。
- [ ] 產出五張指定PNG；Edge Moment可另附錄影，但不取代canonical截圖。

**Verification:**

- [ ] 執行：

```powershell
node --test tests/gyroMotion.test.mjs
node --test tests/deviceOrientation.test.mjs
node --test tests/cardGyroFloat.test.mjs
node --test tests/cardMotionIntegration.test.mjs
node --test tests/cardAnimations.test.mjs tests/cardTilt.test.mjs
npm.cmd test
```

- [ ] 對所有production `.js/.mjs`執行`node --check`。
- [ ] 啟動：

```powershell
npm.cmd run serve
```

- [ ] 驗證fixture與所有CSS/JS/SVG/JSON資源HTTP 200、Browser Console
  0 errors/warnings。
- [ ] 重新計算並比對以下protected files SHA-256：

```text
data/questions.json
src/data/questionSchema.js
src/data/questionRepository.js
src/state/shuffle.js
src/state/gameState.js
src/state/gameReducer.js
src/state/selectors.js
src/state/gameStore.js
src/state/localGameSession.js
src/controllers/gameController.js
```

- [ ] 使用`rg`確認無Canvas、WebGL、third-party gyro、background
  animation、new dependency或Task 7 reducedMotion production file。
- [ ] 掃描本Plan實作結果沒有table、drag、swipe、discard或原Task 9
  gameplay檔案。

**Browser / Device QA:**

- [ ] iPhone Safari：自然持握neutral、左右/前後、clamp、dead zone、
  alpha Z/fallback/circular boundary、granted/denied、Flip、orientation、
  visibility全部PASS；無裝置時明列PENDING，不宣稱PASS。
- [ ] Android Chrome：自然持握neutral、左右/前後、clamp、dead zone、
  alpha Z/fallback/circular boundary、permission/no-sample fallback、
  Flip、orientation、visibility全部PASS；無裝置時明列PENDING，不宣稱
  PASS。
- [ ] Desktop Chrome/Edge：Pointer + Idle、no prompt、Homepage regression
  PASS。
- [ ] `390 × 844`：Card Back與Question Face均從Editorial Tabletop清楚
  separation，motion不破壞文字閱讀。
- [ ] `320 × 568`、`768 × 1024`、`1440 × 900`無horizontal overflow或
  Card geometry regression。

**Acceptance Criteria:**

- [ ] 所有自動測試0 failure，既有102 tests regression全部保留。
- [ ] Desktop、Reduced Motion、visibility與performance gates PASS。
- [ ] Domain protected hashes一致。
- [ ] AnimationContext、Controller與Task 5 raw Flip contracts一致。
- [ ] 上述automated、syntax、browser、performance、scope、hash與regression
  gates全數PASS時，Task 6.5標記`Implementation PASS`。
- [ ] iPhone Safari或Android Chrome任一真機證據缺少時，另標
  `Cross-platform Device Certification: PENDING`；不把Implementation
  改成BLOCKED，也不以desktop模擬補證。
- [ ] iPhone Safari與Android Chrome都在HTTPS真機完成全部matrix後，標記
  `Cross-platform Device Certification: PASS`。
- [ ] 正式release / Final QA必須等待
  `Cross-platform Device Certification: PASS`；Premium Task 7仍只可在
  使用者另行核准後執行，Certification PENDING不改寫Task 6.5
  implementation結果。
- [ ] 未執行Premium Task 7、Premium Task 8或原Task 9。

---

## Premium Task 7 compatibility handoff

Task 6.5完成後，Premium Task 7維持原public interface：

```js
createCardFlipBinding({
  gsap,
  elements,
  motionQuery,
  fullFlip,
  reducedFlip
}): {
  flipCard: () => Promise<void>,
  finishImmediately: () => void
}
```

composition root注入：

```js
const motionAwareFullFlip = (options) =>
  withSuspendedCardMotion({
    motion: gyroFloat,
    reason: "flip",
    operation: () => flipCard(options),
  });
```

Reduced path不啟動Gyro runtime；`flipCardReduced()`仍依Premium Task 7原
規格執行140ms fade/orientation change。Controller不讀media query、
permission或sensor status。

## Requirement coverage matrix

| Gyro Design要求 | 對應Task |
|---|---|
| Baseline、relative delta、screen normalization | 1 |
| Dead zone、low-pass、gain、hard clamp | 1 |
| Optional alpha circular delta、Gyro Z fallback與Z總clamp | 1、2、4、7 |
| Permission與secure-context progressive enhancement | 2、6 |
| Orientation/visibility/sample timeout/recalibration | 2、5 |
| `.card-float`與shared Card migration | 3 |
| Idle Y/Z/Z-rotation deterministic motion | 4 |
| Shadow additive parallax | 4 |
| Pointer/Gyro arbitration | 4、5 |
| Flip suspend/resume與future Drag reason | 5、6 |
| Reduced Motion完全stable | 2、5、7 |
| Start不被permission結果阻擋 | 6 |
| Implementation PASS與iPhone/Android Device Certification | 7 |
| Performance、cleanup、hidden pause | 4、5、7 |
| Domain/Controller/Animation Port不變 | 全Tasks、handoff |

## Plan self-review result

- 25節Design要求均映射到明確Task與驗收。
- 7個Tasks依pure math → sensor adapter → DOM layer → compositor →
  lifecycle → integration → device QA排序，沒有循環依賴。
- `requestDeviceOrientationAccess`、`createDeviceOrientationSource`、
  `createGyroMotionModel`、`selectCardMotionMode`、
  `createCardGyroFloat`、`withSuspendedCardMotion`與
  `createMotionAccessGate`名稱、參數與回傳值全文件一致。
- `.card-float`是唯一新DOM layer；Homepage與Gameplay仍共用同一Card。
- Pointer與Gyro由arbiter保證唯一Tilt writer。
- Flip、Drag、Reduced、permission、fallback與cleanup均有可測contract。
- Implementation PASS與Cross-platform Device Certification分開記錄；
  真機認證不以desktop模擬取代，且正式release / Final QA仍以iPhone與
  Android兩者PASS為硬gate。
- 每個Task都有Files、Purpose、Interfaces、RED test、GREEN
  implementation、Verification、Browser / Device QA與Acceptance
  Criteria。
- 未完成占位標記、模糊步驟、未定介面與需求矛盾掃描結果為0。
- 沒有Git操作、production dependency、Domain change、Premium Task 7
  實作或原Task 9 gameplay偷跑。
