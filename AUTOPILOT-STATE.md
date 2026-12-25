# 白瓷星軌 GIT-29 自主收尾 STATE（由 Fable 5.2 每輪更新）

## 目標（全部達成才寫 DONE）
1. review/celestial-scenes-verify.cjs 全部 PASS（目前 19/22）：
   - V-I1 Boss 中文長句實際啟動（依所選主題）
   - V-I2 Boss 英文 GEPT 長句實際啟動（0 漢字）
   - V-I3 Boss 時長：使用者 03:09 說仍太長 → 新目標 50WPM/90% 約 45 秒、40WPM ≤ 60 秒（請同步更新 verify 門檻），保留最後一擊高潮感
2. 已知 bug：asteroid_belt 米白 WebGL 彗星畫成大片青瓷四邊形 → 修掉
3. 既有回歸套件全過（portal-variants-verify.cjs 等）、node check-integrity.cjs PASS、index.html 不得出現使用者個人姓名（node 檢查 \u52c7\u5fd7 出現次數為 0）
4. 雙風格截圖補齊到 review/celestial-shots/（含 Boss 長句、閃躲、主題選單、黑洞、蟲洞、字牌重疊）
5. Opus 5.6 視覺審查（claude -p --model claude-opus-5-6）→ APPROVE 且 0 個 P0，寫 review/celestial-opus-review-rN.md；有 P0/P1 就修完再審
6. Fable 5.2 總驗收 → review/celestial-scenes-fable-accept.md 寫 VERDICT: PASS

## 硬性限制
- 只改 /workspace/typing-trainer-fable-demo/index.html（及 review/ 下的測試、報告檔）
- 絕不 git commit / push，絕不碰 /workspace/typing-trainer/
- 不改 <script id="three-lib">；不改 createPost/composeCream/creamLayers/drawPaper/createInk
- 每次大改前先備份到 backups/

## 進度紀錄（每輪在下方追加：時間、做了什麼、驗證數字、下一步）

### 第 1 輪（2026-12-25 05:06 起，Fable 5.2）
**查明的事實**
- V-I1/V-I2 先前 FAIL 的直接原因是測試 hook `stepBoss` 沒有推進 `flight.time`（Boss 永遠停在 WARNING），已修 verify 的 hook。
- 舊 V-I3 是手寫公式（寫死 totalChars），不是實測。新增 `review/boss-duration-sim.cjs`：用打字 bot（含 10% 錯鍵、0.4s 反應）在虛擬時鐘驅動**真實** Boss 狀態機（fireIME / fireRaw / NG.fireEn）。
- 改前實測：英文 50WPM ≈ 80s、40WPM ≈ 97s；注音直打 50WPM ≈ 93s；**中文輸入法模式根本打不贏**（核心句 16 字但逾時上限 9 秒 → 無限 SEALED 迴圈，玩家被磨死）。
**改了什麼（index.html，備份 backups/index.pre-autopilot-r1-boss-pace.html）**
- CFG.boss.pace：shield:[1,1]、core:[2,2]、floaters:[2,2]；新增 pace.sent 各模式句長（ime 6–7 字、raw 6–8、en 17–25 鍵；終結句 ime 7–8、raw 9–11、en 30–40）。
- pick()：每階段「一句開場＋一短詞收尾」，最長句留給終結一擊；中文句改取主題句的**完整分句**（不足才截斷）；修掉 cleanSent 正則把字母 s 當標點的 bug；新增 25 句英文 GEPT 短句；Boss 短詞改跟所選主題（g.pool）。
- coreLock()：核心逾時改為「玩家自身速度 ×2 + 2 秒」下限，慢速玩家也打得完。
- lockOn()：只有真的句子才掛 ng-sentence-tag。
**驗證數字**
- check-integrity PASS；個人姓名 0 次。
- boss-duration-sim（4 runs，ime 句長 5–6 時）：50WPM 平均 zh-ime-math 43.5 / zh-ime-mix 42.8 / zh-raw 43.6 / en 41.8 秒；40WPM 最大 51.4 / 54.9 / 50 / 51.3 秒；全部擊破、最後一擊皆為終結長句。
- celestial-scenes-verify：21/22（V-I3 新門檻 PASS、V-I2 PASS；V-I1 因開場句 5 字 < 測試要求 6 字而 FAIL → 已把 ime 句長改為 6–7，**尚未重跑確認**）。
- 注意：這次 verify 全程跑了 28 分鐘（平常 1.5 分鐘），box 上 headless Chrome 偶發極慢／page.goto 逾時，下一輪若再遇到先 `pgrep -f chrome` 清殘留行程。
**本輪收尾實測（08:54）**
- celestial-scenes-verify：**22/22 PASS**（ime 句長 6–7 後）。V-I3 實測：50WPM 平均 zh-ime-math 45.4 / zh-ime-mix 46.6 / zh-raw 42.9 / en 41.2 秒；40WPM 最大 54.9 / 57.0 / 50.0 / 51.3 秒；60WPM 38–41 秒；全勝、終結長句為最後一擊。
- check-integrity PASS、個人姓名 0。目標 1 已達成。
- box 會被掛起（wall clock 跳 2 小時但 uptime 只走幾分鐘），verify 顯示 20+ 分鐘是掛起造成，不是測試變慢；截圖偶發 30s 逾時重跑即可。
**下一步**
1. 目標 3：跑 portal-variants-verify.cjs 等既有回歸套件（Boss 節奏改動後尤其要看 full-ng-test / test-boss-p2p3 / stress-boss-test 是否還過；它們若寫死舊的鎖數或句長需同步更新斷言）。
2. 目標 2：asteroid_belt 米白 WebGL 彗星畫成青瓷大四邊形 → 尚未動（先用 cream + 3D 截圖重現）。
3. 目標 4–6：補雙風格截圖 → Opus 5.6 視覺審查（review/celestial-opus-review-r1.md）→ Fable 驗收，皆未開始。
**本輪追加（回歸套件）**
- `node review/portal-variants-verify.cjs` **FAIL**：`clips()` 第 310 行 `c.portal.clipCount` → `c.portal` 為 undefined（cream + renderer=2d 頁面，api.clipCheck() 走 clipCanvas(g) 分支）。
- 已在暫存副本用 backups/index.pre-autopilot-r1-boss-pace.html 重跑，**同樣失敗** → 是本輪之前就存在的問題，不是 Boss 節奏改動造成。尚未修。目標 3 因此**未達成**。
- 下一輪第一件事：看 clipCanvas(g) 回傳值為何少了 `portal`（是 celestial 改動把它拿掉，還是測試該更新），修到 portal-variants-verify 全過；再跑 full-ng-test / test-boss-p2p3 / stress-boss-test。
- 本輪未建立 DONE（目標 2–6 未完成）。未做任何 git commit/push。

### 第 2 輪（2026-12-25 約 10:20–15:20，Fable 5.2）
**開場實測**：celestial-scenes-verify 22/22 PASS、check-integrity PASS、個人姓名 0。

**修了什麼（index.html，備份 backups/index.pre-autopilot-r2-gate2d-null.html）**
1. **真回歸（天體改動帶進來的）：2D 模式沒有傳送門時每幀丟錯。** `drawBiome` 的 `gateGlaze2d=cream&&({...})[tr.kind]` 在 `tr` 為 null（平常巡航）時丟 `Cannot read properties of null (reading 'kind')`，由 `draw2d` 的 guard 吃掉但計入 errors；累積 3 次（CFG.errors.max）後 NextGen 自動 `exit("error")`。也就是 **2D 後備渲染（renderer=2d，兩種風格都會）進場幾幀後整個 NextGen 就退出**。這就是上一輪 portal-variants-verify `c.portal undefined` 的根因（clipCheck 回 `{ok:false,reason:"inactive"}`）。修法：`[tr?.kind]`（1 行）。backups/index.pre-celestial-P1.html 沒有這行，確認是天體階段引入。
   - 注意：celestial-scenes-verify 的 V-B4「0 runtime errors」抓不到這個（fail() 走 console.warn 不是 error）。**下一輪應補一條 verify：2D cream/space 巡航跑 ≥10 幀後 `api.state().active===true` 且 `errors.count===0`。**
2. **目標 2（asteroid_belt 大四邊形）：修了最可能的元兇，但原始回報畫面我沒有 100% 重現。** 用 `review/belt-fx-sweep.cjs --locate`（把遠景 FX 各 kind 塗除錯色、掃 12 個環繞角度）量到：彗星本體僅 ~300–370px、採礦光束 <150px、無人機 <450px，都不是「大片」。真正大片的是同一個 shader（`mine()` 遠景層）裡的**暗塵帶卡（kind 5，6900×720、貼在視空間）**：alpha 在左右完全沒有衰減、上下邊緣仍有 ~.07，環繞視角／寬螢幕時會露出一整塊帶硬邊的灰藍矩形（改前截圖 `review/celestial-shots/belt-fx/cream-orbit-090-r2.png` 右緣 x≈1160 可見垂直硬邊）。修法：塵帶四邊加 smoothstep 羽化；彗星尾在 quad 尾端也加淡出（原本尾端 alpha .023 > discard 門檻 .015 會被直切）。改後 `cream-orbit-090-r2fix.png` 硬邊消失。**下一輪請用 1920×1080 寬螢幕＋cream/space 各拍一張再確認，並交給 Opus 視覺審查判定是否仍有「青瓷四邊形」**（若 Opus 仍看到，下一個嫌疑是 kind 2 採礦無人機：平塗青瓷五邊形）。
   - 附帶觀察（未修，P2）：kind 5/6/7 是視空間定位，環繞 360° 時彗星永遠黏在畫面同一位置，不隨鏡頭轉動。

**驗證數字（修後）**
- celestial-scenes-verify：**22/22 PASS**（14:54 完成）。check-integrity PASS、個人姓名 0。
- portal-variants-verify（目標 3）：clips(18) 已過，整套可跑到底，但 **仍 FAIL：check 14 ×7、16 ×2、17 ×6，另 waves() 丟 `bake throttle`**。
- 對照組：同一套件改指向 backups/index.pre-celestial-P1.html → **25/25 全過（0 FAIL）**。所以這些都是天體場景改動後才出現的，需逐項判定：
  - **16/17**（cruise 與舊 3 種門型對 pre-portal 基準圖的像素差，cream ~.005、space ~.01–.02）：天空多了天體本來就會變，偏向「基準過期」，但要確認差異只來自天體層（建議測試中把天體層關掉或改用 post-celestial 基準，不要直接放寬門檻）。
  - **14**（draw calls：cream 上限 39+extra，現在 initial 45、過門 57–61；且 `end.calls===initial===control` 不成立，control 飄到 47/57）：天體層 +6 calls 屬預期，但 calls 會隨時間飄動、過門時多出十幾個 call 需查是否有東西沒在過門後釋放（可能是真的效能回歸）。
  - **bake throttle**（單一 paint 內 bakes 增加 >1）：可能是真回歸（天體烘焙與門烘焙同幀），需查。
- ⚠️ 對照組那次執行把 `review/portal-shots/` 的圖覆寫成 pre-celestial 版本；下一輪對現行 index.html 重跑 portal 套件時會自動重生，在那之前不要拿 portal-shots 給 Opus 審。

**新增檔案**：`review/belt-fx-sweep.cjs`（帶 FX 定位掃描）、`review/belt-comet-shot.cjs`（彗星開關對照）、`review/celestial-shots/belt-fx/*`、`belt-comet-*-before/loc.png`。

**目標狀態**：1 ✅（22/22）｜2 🟡 已修最可能元兇，待寬螢幕截圖＋Opus 確認｜3 ❌ portal 套件 14/16/17/bake throttle 未過；full-ng-test / test-boss-p2p3 / stress-boss-test 尚未跑｜4 🟡 截圖大致齊，缺 belt 修後寬螢幕、2D 修後巡航｜5 ❌ 未開始｜6 ❌ 未開始。**未建立 DONE。未做任何 git commit/push。**

**下一步（依序）**
1. portal 套件：先查 `bake throttle` 與 check 14 的 draw-call 飄動（真回歸優先修 index.html）；16/17 用「關天體層」或新基準的方式更新測試，並在測試註解寫明原因。修到 25/25。
2. 跑 full-ng-test / test-boss-p2p3 / stress-boss-test（Boss 節奏改過，寫死舊鎖數／句長的斷言要同步）。
3. celestial-scenes-verify 補「2D 巡航不退出、errors.count=0」一條。
4. belt 寬螢幕雙風格截圖 → Opus 5.6 視覺審查 r1 → 修 P0/P1 → Fable 驗收。
