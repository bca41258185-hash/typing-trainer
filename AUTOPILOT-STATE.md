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
