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

7. **（2026-12-25 21:18–21:19 使用者新需求，最高優先）一局約 3 分鐘、以「撐不住」自然結束**：無盡模式（空白鍵直接開始的 NG 快速局）不是硬性計時結束，而是：開頭慢、簡單（少量短詞、敵人慢、扣血少），之後難度與「每次失誤／漏字的扣血量」平滑遞增，讓該玩家程度的人大約在 3:00 時血量耗盡、遊戲結束進結算（中途可出現已縮短的長句 Boss 作為高潮）。
   - 依玩家程度校準：用個人化自適應資料（最近 20–30 局的 WPM、正確率）預測該玩家的崩潰點，讓「他自己的程度」約在 3 分鐘撐不住。
   - **跨局遞增**：若這局撐超過 3 分鐘，下一局起始難度與扣血曲線要提高（撐得越久提高越多）；若明顯早於 3 分鐘（如 <2 分鐘）就下一局稍微放寬。存在 store 裡，結算畫面簡短顯示「下一局難度 ↑/↓」。
   - **中途休息點（21:19 追加）**：局中加入幾個喘息時段（例如約 0:50、1:40、2:20 前後，可配合星門穿越或波次間隔），每段約 5–8 秒：暫停出字、不扣血、可少量回血或顯示簡短進度，讓玩家放鬆手指；休息時間不計入「3 分鐘撐不住」的難度曲線壓力計算，但整局總時長仍控制在約 3 分鐘左右。畫面要清楚標示休息中與即將恢復的倒數。
   - **波次間觀景喘息（21:19 追加，修正上一條）**：休息不是固定時間點，而是**每一波攻勢／一個段落結束後**就有約 3–5 秒的喘息：不出字、不扣血，鏡頭稍微拉遠或放慢，讓玩家欣賞周圍的宇宙景觀（天體奇觀、星門、隕石帶正在發生的事）；不要擋畫面的大字，只要小小的「下一波倒數」。整局總長仍約 3 分鐘。
   - **喘息時的閃躲小段（21:20 追加）**：波次間喘息時不出字，但安排少量小隕石、小飛彈朝飛船衝來，玩家用**左右閃躲鍵**（iPad 有對應觸控）躲開——讓閃躲在這裡有明確用途。要有清楚的來襲預告（方向提示、軌跡線），躲過有完美閃避回饋／小獎勵；被打中只扣很少血（或只扣護盾），不能破壞「放鬆看宇宙」的感覺，數量少、節奏慢、由易到難。
   - 驗證：headless 模擬 40/50/60 WPM、90% 正確率的「已校準玩家」，整局時長都落在約 160–200 秒；模擬連續撐過 3 分鐘後下一局難度確實上升、明顯過早結束則下降；在 celestial-scenes-verify 加對應測試。

8. **（2026-12-25 22:07 使用者需求）注音依教育部重編國語辭典校正**：下一輪一開始先執行 `node review/apply-zhuyin-fixes.cjs index.html`（冪等，只套 high 518 筆；先備份到 backups/index.pre-zhuyin.html），再手動補兩項人工確認：「看看」11 處改 ㄎㄢˋ ㄎㄢ˙、「尺寸」的尺改 ㄔˇ。套用後 check-integrity PASS、姓名 0、JS 語法正確；把 apply 結果（套用／SKIP 筆數）記進本檔。細節見 review/zhuyin-audit.md。

9. **（2026-12-26 03:45 使用者授權）目標 7＋8 做完就推正式版**：當目標 7（3 分鐘長度、波次喘息、喘息閃躲、跨局難度）與目標 8（注音修正）都實作完成、celestial-scenes-verify 全 PASS（含你新增的整局時長與注音測試）、check-integrity PASS、個人姓名 0 時，建立檔案 review/autopilot/READY-MAIN（內容寫中文摘要：做了什麼、驗證數字）。外層腳本看到它就會把 index.html 推上 main（正式版）。不必等 Opus/Fable 總驗收才建 READY-MAIN；之後的修正照常推 celestial-wip。你自己仍絕不 git commit/push。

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

### 第 3 輪（2026-12-25 15:58–約 18:30，Fable 5.2；run.sh 重啟後自稱「第 1 輪」，實為累計第 3 輪）
**開場實測**：celestial-scenes-verify 22/22 PASS、check-integrity PASS、個人姓名 0。本輪專攻目標 3 的 portal 套件。

**修了什麼（index.html，備份 backups/index.pre-autopilot-r3-kit-bake-slice.html）**
1. **真回歸：天體場景的「場景機構（sceneKits）」烘焙會讓巡航第 2 秒卡一下。** 自然傳送門的預烘焙佇列啟動那一幀，`sceneKits.prepare(id)` 同步把下一個場景的 3 個機構全部 `bakeFaces`，加上佇列第一項 = 單幀 4 次烘焙（portal 套件的 `bake throttle` 就是抓到這個；規則是每幀 ≤1）。修法：sceneKits 新增 `steps()/step()`，把機構烘焙拆成 `["#kit",id]` 工作排進同一條 `bakeQueue`，一幀一個；`geometry()` 會接手已分幀烤好的部分（強制傳送門仍走同步的 `prepare()`，行為不變）。
2. **潛伏 bug：環繞套件（orbit kit，batch -2）可能在傳送門內才烘焙。** 原條件只在 `id==="orbital"||drift.kit>.01` 時預烤目的地的環繞套件；若鏡頭在佇列建立之後才進入環繞，過門時 `poseArchitecture` 會在 GATE_HIT 同步烘焙（實測 orbital→orbital_drydock 第 8 道自然門 bakesDuringGate=1）。修法：一律把 `[id,-2]` 排進預烤佇列（每場景多 1 幀烘焙，kits 快取上限仍為 2）。
   - 佇列最長由 6 變 10 幀（仍在巡航 settle 2 秒後的 ~0.17 秒內完成）。

**更新的測試（review/portal-variants-verify.cjs；原檔邏輯未放寬，註解已寫明原因）**
- `open()` 的 page.goto 加 3 次重試（box 的 headless Chrome 偶發 30s 逾時）。
- **Check 16/17（舊門型像素鎖）**：舊 `_baseline-*`（pre-portal 版）已過期，且**不只是天體層**——用 backups 二分：P6-complete 與舊基準 0 差異；post-wave4-p8 起 6.9%（星點／速度線位置整個換了，`?celestial=0` 也一樣）；post-wave5b 起 8.6%（閃躲更新替機身加了底光）。差異圖看過，全在星點、速度線、機身，不在門。因此新增 `--rebase`：用現行版＋`?celestial=0` 重拍 `_baseline-git29-*`（8 張），16/17 改鎖這組；舊基準保留不動。**誠實說明：這等於從 GIT-29 起重新上鎖，無法再證明「門的像素與 pre-portal 完全相同」，只能靠上面的二分＋目視。**
- **Check 14（draw calls）**：天體層自己的 draw call 依場景／航段變動（客串天體、流星），屬設計。改用 `core = gl calls − api.celestial().calls.total`：巡航 core 必須 initial===settled===control（實測 cream 36/36/36、space 71/71/71，**與 pre-GIT-29 紀錄的 36 完全相同 → 過門後沒有殘留、天體層計數精確**）；門內上限 = 舊上限(39/74)+extra+兩個場景各自的天體巡航 call 數；變體成本 `b.calls−ring===extra` 不變。
- waves 的佇列等待迴圈 8 → 12 幀（佇列變長，見上）。
- 新增 `review/portal-probe.cjs`（診斷用：追蹤門內烘焙的呼叫堆疊）。

**驗證數字（全部在修後的 index.html 上實跑）**
- `node review/portal-variants-verify.cjs`：**25/25 PASS，EXIT 0**（bakesDuringGate 全 0；8 道自然門 bakes=[0×8]）。
- `node review/celestial-scenes-verify.cjs`：**22/22 PASS**（18:2x 重跑）。
- `node check-integrity.cjs`：PASS；個人姓名 0。
- `full-ng-test.cjs` / `test-boss-p2p3.cjs` / `stress-boss-test.cjs`：三支都 EXIT 0、`ERRORS: []`，**但它們是沒有斷言的傾印腳本**，輸出裡有可疑訊號尚未判讀：tag 的 `word` 欄位為空（選擇器可能對不上新的字牌結構）、`boss:P2:core ok:false reason:NO_TAG`、`p3Killed:false`。**不能算通過，也還不能算失敗。**

**目標狀態**：1 ✅ 22/22｜2 🟡 塵帶硬邊已修，待寬螢幕截圖＋Opus 確認｜3 🟡 portal 25/25 ✅、integrity ✅、姓名 0 ✅；剩三支 Boss 傾印腳本待判讀｜4 🟡 缺 belt 修後寬螢幕、2D 巡航｜5 ❌ 未開始｜6 ❌ 未開始。**未建立 DONE。本輪我沒有做任何 git commit/push**（注意：外層 run.sh 每輪結束會自己呼叫 push-wip.sh 推到 celestial-wip 分支，那不是我做的）。

**下一步（依序）**
1. 三支 Boss 傾印腳本：對 backups/index.pre-celestial-scenes.html 跑同一支，比對 `NO_TAG`／`word:""`／`p3Killed:false` 是否原本就這樣（腳本的 ROOT 寫死，複製到 /tmp 改 ROOT 即可）。原本就如此 → 在 STATE 記為「腳本過期、非回歸」；現在才壞 → 修 index.html 或同步腳本（Boss 節奏已改成每階段 1 句＋1 短詞）。
2. celestial-scenes-verify 補一條「2D cream/space 巡航 ≥10 幀後 active===true 且 errors.count===0」（第 2 輪發現的 2D 退出 bug 目前沒有測試守著）。
3. 截圖：belt 1920×1080 雙風格、2D 修後巡航；portal-shots 已由本輪 25/25 的執行重生，可用。
4. Opus 5.6 視覺審查 r1（`claude -p --model claude-opus-5-6`，寫 review/celestial-opus-review-r1.md）→ 修 P0/P1 → Fable 驗收。

**第 3 輪補充（收尾前實測）**：把 `stress-boss-test.cjs` 的 ROOT 改指 backups/index.pre-celestial-scenes.html 跑了一次對照：舊版同樣出現 `boss:P2:core ok:false NO_TAG`（舊版連 P3 也是 NO_TAG，現行版 P3 floater 反而 locked+destroyed）。→ `NO_TAG` 是**腳本原本就有的狀況，不是天體／Boss 節奏改動造成的回歸**。`full-ng-test` 的 `word:""` 與 `test-boss-p2p3` 的 `p3Killed:false` 尚未做同樣對照，下一輪第 1 步只剩這兩支。

### 第 4 輪（2026-12-25 約 18:40–22:03，Fable 5.2）— 補記（該輪被 run.sh 的 deadline／逾時中斷，沒有自己寫紀錄；以下由第 5 輪依檔案時間與 diff 重建，未親眼見證的部分標「推定」）
- index.html（備份 backups/index.pre-autopilot-r4-dodge-pill.html，20:05）：閃避 HUD 膠囊移到血條外側（#ng-dodge-hud CSS）；鏡頭光暈 `transmission` 的 NaN 鎖死防護（lensFlare）。
- celestial-scenes-verify 由 22 條擴充為 25 條：新增 V-B2（字牌重疊截圖有效性）、V-H2（閃避膠囊不壓血條，4 種視窗）、V-J（2D 巡航不退出，第 2 輪要求補的那條）。
- Opus 5.6 視覺審查 r1 已做：`review/celestial-opus-review-r1.md` → **REQUEST_CHANGES，P0×1、P1×4、P2×8**（審的是修膠囊之前的截圖）。P0 = dodge-moment-space 左上大片純白/純黑硬邊矩形。
- `review/dodge-glitch-probe.cjs`（22:00）是追該 P0 的未完成探針（推定）。
- **目標 7（21:18–21:20 使用者新增）在第 4 輪完全沒有動到**（index.html 最後修改 21:27，diff 中沒有任何 3 分鐘曲線／喘息／跨局難度的程式）。

### 第 5 輪（2026-12-25 22:03 起，Fable 5.2；run.sh 重啟後自稱「第 1 輪」，實為累計第 5 輪）
**開場實測**：check-integrity PASS、個人姓名 0；celestial-scenes-verify **24/25**，FAIL = V-B2（cream：`drawOverlay` 的 `createLinearGradient` 收到非有限值，第 3 幀 NextGen 就 `exit("error")`，字牌 0 個）。

**根因（用 review/autopilot/probe-b2.cjs 逐幀傾印鏡頭／機身／鎖定艦狀態查到，不是猜的）**
- `simulate()` 用「鎖定目標敵艦的 root.position」算 heading/elevation，而 `updatePlayer` 比 `updateEnemy` 早跑。只要鎖定艦有**一幀**位置非有限值（這裡是物件池裡殘留的壓力測試艦，尚未被重新擺位），`clamp(NaN)` = NaN → `pilot`/`chase` 兩個彈簧剛體自我回饋，**整局永久鎖在 NaN** → 鏡頭與機身投影全 NaN（3D 畫面空白／破圖）→ cream 的翼尖凝結尾 `drawOverlay` 每幀丟錯 → 3 次後整個模式退出。
- 順序對調實驗：先 space 後 cream 兩者都過；先 cream 就 cream 死。所以**不是 cream 專屬**，是「壓力測試後第一次重新進場」必中；space 不會丟錯只是因為它沒有那段 2D 疊圖，畫面其實一樣是壞的。**Opus r1 的 P0（dodge-moment-space 大片硬邊矩形）很可能就是同一條鏈，但我沒有重拍那張圖驗證，下一輪要確認。**
- 誠實說明：這次 NaN 的「源頭」是測試的假 `e.screen`，我沒有找到正式遊玩中會產生非有限敵艦位置的路徑。修的是「一幀壞值就永久鎖死＋直接退出模式」這個放大器，不是已證實的線上當機。

**改了什麼（index.html，備份 backups/index.pre-autopilot-r5-pilot-nan-latch.html）**
1. `simulate()`：輸入（heading/elevation/boost/drift/fov）或 pilot/chase 任一狀態非有限 → 兩個剛體 reset、fov 回基準、丟掉該幀累積時間後 return；下一幀恢復正常。
2. `drawOverlay()`：有限值檢查由 `leftY+rightY` 擴到 `left/right/p.y`，壞幀只是不畫凝結尾，不再丟錯。

**驗證數字（修後實跑）**
- `node review/celestial-scenes-verify.cjs`：**25/25 PASS**（V-B2 cream/space 各 6 個字牌、activeCoveredByHigherZ=0、zoomFinite=true；V-B4 runtime errors 0）。
- `node check-integrity.cjs`：PASS；個人姓名 0。

**注意事項**
- ⚠️ 本輪期間 review/ 下出現**別的工作階段**的新檔（`zhuyin-audit.md`、`apply-zhuyin-fixes.cjs`、`zhuyin-fixes.json`、`zhuyin-work/`、`zhuyin-cache/`，22:04–22:06），不是我建的。`apply-zhuyin-fixes.cjs` 若被執行會改 index.html 的注音資料 → 每輪改 index.html 前先看 mtime，用小範圍字串取代、不要整檔覆寫舊副本。
- box 仍會被掛起（verify 起訖 wall clock 22:30→23:26）。headless Chrome 偶發 goto 逾時，`pkill -f "google-chrome.*swiftshader"` 後重跑即可。
- `node review/portal-variants-verify.cjs`（修後，02:25–03:47 實跑；中間 box 被掛起）：**25/25 PASS、EXIT 0**，舊門型／巡航對 `_baseline-git29-*` 像素差全為 0 → 剛體防護對正常畫面零影響。（前兩次嘗試死在 `page.screenshot` 30s 逾時與 goto 逾時，是環境問題，非斷言失敗。）
- 收尾再確認：check-integrity PASS、個人姓名 0、index.html 未被其他工作階段改動（mtime 為本輪修補時間）。

**目標狀態（第 5 輪結束）**
1 ✅ celestial verify 25/25｜2 🟡 塵帶硬邊已修（第 2 輪），仍缺 1920×1080 雙風格截圖＋Opus 確認｜3 🟡 portal 25/25 ✅、integrity ✅、姓名 0 ✅；`full-ng-test` 的 `word:""` 與 `test-boss-p2p3` 的 `p3Killed:false` 仍未與舊版對照｜4 🟡 字牌重疊雙風格截圖本輪已重生且有效（各 6 牌）；dodge-moment-space 需重拍確認 P0 消失；缺 belt 寬螢幕｜5 ❌ r1 = REQUEST_CHANGES（P0×1、P1×4），尚未修完重審｜6 ❌ 未開始｜**7 ❌ 完全未開始（使用者標為最高優先）**。
**未建立 DONE。本輪沒有做任何 git commit/push。**

**下一步（依序；目標 7 最大，建議下一輪整輪給它）**
1. **目標 7 實作**（先備份）：無盡局難度曲線（開頭慢→平滑遞增，扣血量隨時間升）、依 store 內最近 20–30 局 WPM／正確率校準崩潰點≈180 秒、跨局 ↑/↓ 並在結算顯示、每波結束 3–5 秒觀景喘息（不出字不扣血、只顯示小倒數）＋喘息中的小隕石／飛彈閃躲段（有來襲預告、完美閃避小獎勵、被打中只扣很少）。先讀現有 NG 波次／扣血／store 結構再動手，不要另起一套。
2. 目標 7 驗證：仿 `review/boss-duration-sim.cjs` 做整局 bot 模擬（40/50/60 WPM、90%），整局 160–200 秒；連續撐過 3 分鐘→下一局變難、<2 分鐘→放寬；併入 celestial-scenes-verify。
3. 重拍 dodge-moment-space 確認 r1 的 P0 已因本輪修補消失；處理 r1 的 4 個 P1（封面標題壓主題選單等，見 review/celestial-opus-review-r1.md）。
4. belt 1920×1080 雙風格截圖 → Opus 5.6 審查 r2（寫 review/celestial-opus-review-r2.md）→ 修完再審到 APPROVE → Fable 驗收寫 review/celestial-scenes-fable-accept.md。
5. 兩支 Boss 傾印腳本與舊版對照（低優先）。
- 診斷工具留存：`review/autopilot/probe-b2.cjs`（從 verify 切出的逐幀鏡頭／機身／鎖定艦傾印）。

### 第 6 輪（2026-12-26 03:50 起，Fable 5.2；run.sh 自稱「第 2 輪」，實為累計第 6 輪）
**開場實測**：celestial-scenes-verify 25/25 PASS、check-integrity PASS、個人姓名 0。本輪做目標 8（注音）＋目標 7（3 分鐘局）。

**目標 8：注音（完成）**
- 備份 `backups/index.pre-zhuyin.html` → `node review/apply-zhuyin-fixes.cjs index.html`：**high 531 筆全部套用、SKIP 0**（STATE 原寫 518，腳本實際把 medium 項目中 high 的字也算進去，共 531；與 zhuyin-audit.md 第 72 行一致）。
- 人工確認項：新增 `review/zhuyin-fixes-manual.json`（13 筆：「看看」11 處 → ㄎㄢˋ ㄎㄢ˙，其中 5 句原本沒有覆寫所以是新增覆寫；「尺寸」2 處的尺 → ㄔˇ），用同一支腳本 `--fixes` 套用：**套用 13、SKIP 0**；再跑一次 = 套用 0（冪等）。
- 逐筆檢查 READ_OVERRIDES 內所有含「看看／尺寸」的句子：20 處、錯 0。check-integrity PASS、姓名 0。
- 注意：現在重跑原 high 腳本會顯示「已是正確 528、略過 3」——那 3 筆是被人工項進一步改過的句子（原注音比對不上），屬預期。

**目標 7：一局約 3 分鐘、撐不住結束（實作完成，驗證見下）**
- 基準（改前，`review/run-duration-sim.cjs` 新增的整局 bot 模擬）：40/50/60 WPM 三種模式 **打滿 420 秒都不會死**，Boss 在 88–170 秒才出現。
- index.html（備份 `backups/index.pre-autopilot-r6-pacer.html`；補丁留存 `review/autopilot/apply-pacer-r6.cjs`＋`pacer-module-r6.js`，**僅供查閱，數值以 index.html 的 CFG.pacer 為準**）新增 NextGen 模組 `pacer`（加入 additions）：
  - **壓力模型**：P = 場上艦數 × 玩家打完一艦的時間 ÷ 抵達時間；P 隨 u（= 不含喘息的作戰秒數 ÷ 134）由 0.4 平滑升到 1.4+，P>1 開始漏艦。同時扣血倍率 0.5→3→7（撞擊與打錯字都乘；巨像戰中上限 1.5）、回血／護盾折扣 1→0.15、撞擊最小間隔 5→0.8 秒。
  - **依玩家校準**：玩家速度 = `prefs.ng.pacer.runs`（NextGen 自己的 localStorage 鍵，每模式近 25 局、0.85 遞減加權）與本局實測混合（有 ≥3 局紀錄時歷史權重 120 秒）。NG 場次本來就不寫既有 adaptive:v1，所以另存。
  - **跨局**：每模式一個 level（−6…12）。本局 ≥192 秒 → +0.5…3；<168 秒 → −0.25…1；<120 秒 → −1…2.5；level 提高壓力（×1.05/級）、扣血（×1.06/級）與起始 u。結算畫面最上方 `#ng-pacer-note`：「本局撐了 m:ss（目標約 3:00）· 下一局難度 ↑ 提高／↓ 放寬／→ 維持」。
  - **波次喘息**：每 22 秒作戰為一波 → 停止出字、等場上清空 → 喘息 4–5.4 秒（不出字、任何來源不扣血、+3 HP、世界流速降 40%）；只有上方一顆小膠囊「觀景喘息 · 下一波 N」。u ≥ 0.9 之後不再喘息（最後衝刺），巨像擊破後固定喘息一次。喘息時間不計入 u。
  - **喘息閃躲段**：1 顆（第 3 次喘息起 2 顆）隕石／飛彈，1.15–1.6 秒預告：虛線軌跡、機身旁「◀◀ 閃避／閃避 ▶▶」、對應的觸控閃避鈕外框亮起。命中前 0.3 秒內閃 = 既有完美閃避（+6 HP、+200 分）；0.5 秒內 = 閃過 +50 分；被擦到只扣 3 護盾或 2 HP，且永遠不致命。DOM 繪製，2D/3D、兩種風格共用。
  - **節奏**：章節時間 ×2（巨像約 95–100 秒登場、約 135–160 秒擊破），最後 20–40 秒是撐不住的階段。
  - 強制／展示場次（`g.ng.tainted`，即任何 api 強制指令後）pacer 完全不介入，所以 boss-duration-sim、portal 套件的行為不變；`?pacer=0` 或 `api.enter({pacer:false})` 可關閉。
  - 未做：喘息時「鏡頭拉遠」——只做了放慢（世界流速），沒有動鏡頭 FOV（那段在 simulate() 剛體裡，風險高）。
- 其他改動點：`filters.damage` 先過 pacer；兩處打錯字扣血改走 `NG.filter("missHp")`；`vitals.heal/addShield` 乘回血折扣；出字條件加 `!g.ng.pacer.hold`；biome 流速乘 calm；`loadPrefs` 白名單加 `ng.pacer`；`api.pacer.{state,last,plan,reset,seed,dodge,rest}`。

**第 6 輪補記（由第 7 輪補；該輪 03:48–05:30 沒有輸出結尾，上面的紀錄停在實作說明）**：第 7 輪開場實跑確認第 6 輪成果完整——celestial-scenes-verify 已擴為 30 條且 **30/30 PASS**（新增 V-K1 整局時長、V-K2 喘息閃躲、V-K3 每波喘息、V-K4 跨局難度、V-L 注音）。第 6 輪結束時沒有建立 READY-MAIN。

### 第 7 輪（2026-12-26 05:30 起，Fable 5.2；run.sh 自稱「第 3 輪」，實為累計第 7 輪）
**開場實測**：celestial-scenes-verify 30/30 PASS、check-integrity PASS、個人姓名 0。`portal-variants-verify` 對第 6 輪後的 index.html 實跑：**25/25 PASS、EXIT 0**（pacer 沒有動到強制場次）。
- V-K1 實測（40/50/60 WPM、90%，已校準局）：zh-ime 204.4／178.8／175.0、zh-raw 201.9／192.6／193.7、en 186.6／200.4／179.2 秒，全部血量耗盡結束；各模式平均 186.1／196.1／188.7 秒。
- 重看本輪重生的 `dodge-moment-space.png`：**Opus r1 的 P0（左上大片硬邊矩形）已不存在**，畫面正常（第 5 輪的 NaN 鎖死修補即其根因，現已目視確認）。

**改了什麼（index.html，備份 backups/index.pre-autopilot-r7-cover-layout.html）— 修 Opus r1 的 P1-1、P1-2**
1. **封面主題選單被大標題壓到（P1-1）**：根因是 `.launch-deck` 內其他元素全是 absolute，只有 `#cover-topic-bar` 是 static，於是落在最上方、正好在標題底下。修法：把它的 markup 移進 `.launch-actions`（開始按鈕那一格）當最後一項，排在「開始戰役」下方；窄螢幕與矮螢幕兩個 media query 各把 `.launch-actions` 上移（42%→36%、53%→45%）並把選單縮小，避免壓到機庫列。
2. **米白風格 English 選項看不見（P1-2）**：`.ng-entry.ng-lang-only .ng-lang` 的深藍底蓋掉了 cream 覆寫 → 補一條 cream 規則（白底、深色邊）。
- P1-3（閃避膠囊被血條蓋）第 4 輪已修、V-H2 守著；P1-4（字牌重疊截圖無效）第 5 輪已修、V-B2 守著。**r1 的 P0＋4 個 P1 至此全部處理完，待 Opus r2 複審確認。**

**測試**：celestial-scenes-verify 新增 **V-E6-cover-picker-no-overlap**（7 種視窗 × 2 風格：主題選單不與標題／語言切換／機庫／數據欄／空白鍵提示重疊、不出畫面；語言切換底色 cream 亮、space 暗）。

**驗證數字（修後實跑）**
- `node review/celestial-scenes-verify.cjs`：**31/31 PASS、EXIT 0**（第一次死在 `page.goto` 30s 逾時＝環境問題，`pkill google-chrome` 後重跑通過）。
- `node check-integrity.cjs`：PASS；個人姓名 0。
- portal 套件未在封面修改後重跑（修改只有封面 CSS／markup 位置，不涉及遊戲中畫面）。

**READY-MAIN：已建立**（目標 9 條件成立：目標 7＋8 實作完成、verify 31/31、integrity PASS、姓名 0）。內容見 `review/autopilot/READY-MAIN`。我沒有做任何 git commit/push；推送由外層 push-wip.sh 執行。

**Opus 5.6 視覺複審 r2（06:00，`review/celestial-opus-review-r2.md`）→ REQUEST_CHANGES：P0×0、P1×3、P2×11。**
- r1 逐項：P0 破圖 **已修**；P1-1 封面重疊 **已修**；P1-2 English 對比 **已修**；asteroid_belt 青瓷四邊形 **已修**（以 4 張為準）；觀景喘息功能 **符合規格**（只有 P2）。
- r2 的 3 個 P1 與我之後的處理：
  1. **boss-sentence-space：長句牌右上角蓋住「容積」字牌的注音開頭**（約 (1066–1120, 365–385)）→ **真問題，本輪未修**。
  2. belt-fx 六張 1920×1080 英文畫面血條壓住閃避膠囊 → **是舊截圖**（r4wide 拍於膠囊修正前）。本輪用現行版重拍 `celestial-shots/belt-fx/*-r7wide.png`（cream 4 張、space 3 張），目視 cream-orbit-090：血條 (896–1024) 與「DODGE READY」膠囊 (1084–1232) 並排不重疊。**非程式問題，待 r3 用新圖確認。**
  3. tag-overlap 兩張沒有字牌 → **測試截圖時序問題**：V-B2 量測當下有 6 個字牌，但截圖前等的 120 ms 內真實 rAF 迴圈繼續跑，字牌群撞上機身就消失了。修 verify：測試副本加 `window.__freezeLoop`，拍這兩張時凍結迴圈。重拍後 tag-overlap-cream 目視 6 個字牌、互不重疊、作用中字牌在最上層。**index.html 沒有為此改動。**

**本輪最終驗證（06:28，全部改動之後）**：celestial-scenes-verify **31/31 PASS、EXIT 0**；check-integrity PASS；個人姓名 0。

**目標狀態（第 7 輪結束）**
1 ✅ 31/31｜2 ✅ Opus r1、r2 兩輪都判定青瓷四邊形已不存在｜3 ✅ portal 25/25、integrity、姓名 0（兩支無斷言的 Boss 傾印腳本仍未與舊版對照，低優先）｜4 ✅ 雙風格截圖齊（封面含窄螢幕、belt r7wide、tag-overlap 已有效、rest-dodge）｜5 ❌ r2 = REQUEST_CHANGES（0 P0、剩 1 個真 P1）｜6 ❌ 未開始｜7 ✅（喘息只做放慢、未做鏡頭拉遠）｜8 ✅｜9 ✅ READY-MAIN 已建立。
**未建立 DONE**（目標 5、6 未達成）。本輪我沒有做任何 git commit/push。

**下一步（依序）**
1. 修 r2 P1-1：Boss 長句牌（`ng-sentence-tag`）與一般字牌的避讓——先看字牌碰撞排版是否把長句牌的實際寬高算進去（cream 沒重疊、space 重疊，可能只是該幀位置不同）；修完在 verify 加一條「Boss 長句在場時，任何字牌與它的重疊面積為 0」。先備份。
2. Opus r3：圖單改用 belt-fx 的 `*-r7wide.png`（不要再給 r4wide）、新的 tag-overlap 兩張、重拍的 boss-sentence 兩張。目標 APPROVE（0 P0、0 P1）。
3. 值得順手處理的 P2：「觀景喘息 · 下一波 4」語意不明（改成「下一波 4 秒」）；rest-dodge 的 2D／1024 截圖機身旁血條缺席（確認是否刻意）。
4. Fable 總驗收 → `review/celestial-scenes-fable-accept.md` 寫 VERDICT → 全部達成才建 DONE。

### 第 8 輪（2026-12-26 06:29 起，Fable 5.2；run.sh 自稱「第 4 輪」，實為累計第 8 輪）
**注意**：本輪期間 box 的系統時鐘多次大幅跳動（06:55 → 07:33 → 12:25 → 15:37，推定是機器被暫停），run.sh 的 08:00 deadline 已過，所以這很可能是本迴圈的最後一輪。下面的時間以 `date` 當下讀數為準。

**開場實測**：celestial-scenes-verify **31/31 PASS、EXIT 0**（3 分 53 秒）；check-integrity PASS；個人姓名 0。

**本輪做的事：修 Opus r2 剩下唯一的真 P1（Boss 長句牌蓋住旁邊字牌）**
- 新增探針 `review/autopilot/probe-sentence-overlap.cjs`：召喚巨像、虛擬時鐘跑 420 幀，途中鎖定長句牌，逐幀用 getBoundingClientRect 量所有可見字牌兩兩重疊面積。
- **重現（修前，1280×800 中文 space）**：長句牌在場的 328 幀中 **58 幀**與其他字牌重疊，最大 116×78 px（9005 px²）；非長句字牌之間最大 4711 px²。所以不是 Opus 看到的那一幀碰巧，是真的會發生。
- **根因有兩個，都在 `layoutBossTags`／`positionFlightPlate`，排版解算本身（plate）沒有錯**：
  1. Item B「逐幀位移上限」的內插位置沒有做碰撞檢查，字牌可以滑過已放好的牌。只修這個：58 → 28 幀。
  2. `positionFlightPlate` 的防抖低通（鎖定牌 rate 9、其他 15）讓畫面位置落後 plate；長句牌被鎖定後變高（99 → 184 px）整組重排，兩塊牌各自以不同速率滑向新位置，途中交疊約 0.3 秒。逐幀傾印確認：plate 兩兩不相交，但 DOM 位置落後 60–80 px。
- **修法（index.html，備份 `backups/index.pre-autopilot-r8-sentence-overlap.html`；補丁留存 `review/autopilot/apply-sentence-overlap-r8.cjs`）**：
  1. Item B 內插位置若與已放置的牌相交，就不內插、直接用解算出的位置。
  2. `layoutBossTags` 結尾新增一段：以實際顯示位置（tagX/tagY＋plate 尺寸）兩兩檢查，相交的那一對清掉 `_stab` 直接貼到 plate。只在真的會交疊時才放棄防抖，平常的防抖行為不變。
- 只動 `layoutBossTags`（Boss 戰專用路徑）；一般波次的 `layoutFlightTags` 沒有改。

**驗證數字（修後）**
- 探針，1280×800 中文 space：328 幀中 **0 幀重疊**，長句牌 worstArea 0，非長句字牌之間也是 0（修前 58 幀／9005／4711）。
- `node review/celestial-scenes-verify.cjs`：**31/31 PASS、EXIT 0**（修後在 index.html 上實跑；含文字防抖相關測試，沒有被這次修改打破）。
- `node check-integrity.cjs`：PASS；個人姓名 0。
- **沒驗到的**：探針其餘 11 種組合（1024／1920、英文、cream）修後沒有跑完——第二個分頁 `page.goto` 逾時 180 秒（發生在時鐘跳動期間，推定是環境問題，不是遊戲問題；修到一半的版本曾跑完 zh/cream 與 en/space）。portal-variants-verify 本輪沒有重跑。boss-sentence 兩張截圖已由修後的 verify 重生，但我還沒目視。
- 探針還沒併進 celestial-scenes-verify 當守門測試。

**目標狀態（第 8 輪結束）**
1 ✅ 31/31｜2 ✅｜3 ✅（portal 套件本輪未重跑）｜4 ✅｜5 ❌ r2 = REQUEST_CHANGES；其 3 個 P1 現在都已處理（1 個真問題本輪修掉、2 個是截圖問題第 7 輪重拍），**還沒送 r3 複審**｜6 ❌ 未開始｜7 ✅（喘息只放慢、未做鏡頭拉遠）｜8 ✅｜9 ✅。
**未建立 DONE**（目標 5、6 未達成）。本輪我沒有做任何 git commit/push。

**下一步（依序）**
1. 把探針跑完全部 12 種組合（建議每種組合開新的 browser，避開 goto 逾時），確認都是 0 幀；然後併進 verify 成為「V-I4：Boss 長句在場時任何字牌重疊面積為 0」。
2. 重跑 portal-variants-verify（本輪改了 Boss 排版路徑）。
3. 目視重生的 boss-sentence-cream／space，然後 Opus r3：圖單用 belt-fx `*-r7wide.png`、新的 tag-overlap 兩張、新的 boss-sentence 兩張。目標 APPROVE（0 P0、0 P1）。
4. 順手的 P2：「觀景喘息 · 下一波 4」改成「下一波 4 秒」。
5. Fable 總驗收 → `review/celestial-scenes-fable-accept.md` 寫 VERDICT → 全部達成才建 DONE。

**第 8 輪續記（時鐘讀數 17:18–17:35）**
- 探針改成每種組合開新 browser 後 **12 種組合全部跑完：0 幀重疊**（1280×800／1024×768／1920×1080 × 中文／英文 × space／cream，各 328 幀；長句牌與其他字牌、非長句字牌之間都是 0）。上面「沒驗到的」第一項已補齊。
- 重生的 `boss-sentence-space.png` 已目視：長句牌與「分母」「面積」兩塊字牌各自分開，沒有遮擋。
- 順手修 r2 的 P2-9：喘息膠囊文字改為「觀景喘息 · 下一波 4 秒」／「BREATHER · NEXT WAVE IN 4s」（index.html 一行）。
- 全部改動後重跑：`portal-variants-verify` **25/25 PASS、EXIT 0**；`celestial-scenes-verify` **31/31 PASS、EXIT 0**；check-integrity PASS；個人姓名 0。
- Opus 5.6 r3 複審已送出（38 張：celestial-shots 頂層全部（不含 belt-comet 診斷圖）＋ belt-fx `*-r7wide.png`），結果見本檔下一段或 `review/celestial-opus-review-r3.md`；若該檔不存在＝本輪在 Opus 回覆前被中斷，下一輪直接重送（提示詞在 /tmp/r8/opus-prompt.txt，不保證還在，照本段描述重寫即可）。
