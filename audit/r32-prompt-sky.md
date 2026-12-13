R32 NASA 級深空「天空層」重設計（基準：本機 commit e71b35b = R31，已通過全部驗證）。工作目錄 /workspace/typing-trainer-sky（分支 r32-nasa-sky）。使用者目標：讓 3D 太空場景的天空層接近 3A 太空大作與 NASA（JWST/Hubble/ISS）實拍美感。

先讀 audit/r32-nasa-sky-notes.md（NASA 影像研究筆記，含具體數值），依其檢查清單實作。時間有限：請在約 20 分鐘內完成，聚焦天空層，不要大改其他系統。

嚴格守則：
- 絕對不可修改 <script id="three-lib">（整段 SHA-256 必須仍為 ee1dee8f006aab2614df687df0968337b2d3a699413536f79717a84f4829e973）。Three.js r149，只用內建能力。
- 單一離線 index.html，零外部網路請求／CDN／外部圖片；全部程序化 Canvas / Shader 生成。
- 不要 git commit、不要 git push、不要切換分支。
- 完整保留 R28／R29／R30／R31 所有功能與 DOM id/class（PBR 戰艦材質、ACES/PMREM、行星大氣、UI 導覽、#leave-confirm、句子艦降頻、基準分角標與得分飄字、低畫質自動降級、?renderer=2d）。不可放寬任何既有驗證斷言；audit/r31-visual-verify.cjs 必須仍 PASS（若其對天空物件名稱有斷言，保留相容的物件/鉤子）。

天空層重設計重點（目前在 index.html 的 buildBackdrop() 約第 7049 行與 WebGL skyMap 約第 8330 行附近，以及星雲/星塵層）：
1. 寫實星空分布：銀河高斯帶（對角）＋泊松底噪＋低頻 fbm 成團，保留 1–2 塊深空暗區；亮度冪律 ≈90% 微暗星／9% 中星／1% 亮星，只有最亮 ~0.4% 帶星芒（JWST 6+2 尖為主、Hubble 4 尖少量）；O/B/A/F/G/K/M 黑體色溫依筆記比例與 hex 區間取色；中亮星輕微 twinkle（可用 Points + ShaderMaterial 單一 draw call）。
2. JWST/Hubble 式星雲：fbm + ridged + domain warp，colour ramp：明亮電離邊緣（金琥珀 #ffb24d/#ffd79a、青白 #bfe6ff）＋柔和半透明氣體＋multiply 暗塵帶遮擋背景星光形成縱深（Cosmic Cliffs/Pillars 感）。1 大 + 1~2 小，放邊角三分點，中央留暗。星雲可有極緩慢的動態（UV 漂移/亮度呼吸，多層視差）。
3. 飄浮動態物件（全部物件池化，固定數量，不得每幀 new 幾何/材質/貼圖）：偶發細長流星／微隕石軌跡（約每 6–14 秒一條，0.4–0.9 秒，頭白偏藍尾暖淡出，高連擊時頻率提高）、微弱光子流／高能粒子軌跡、遠近不同視差速度的小型星雲碎片 sprite 與星塵顆粒（3–4 層，速度比約 1:2:3.5:6，前景微徑向發散造成向前航行感）。
4. 可讀性：中央打字區柔暗罩與四角 vignette，背景亮區亮度壓在字卡亮度約 60% 以下；字卡、注音、+基準分角標、得分飄字必須清晰不被遮擋。
5. 低畫質：減少星數、關閉星芒/部分層/流星頻率降低；?renderer=2d 的 buildBackdrop 2D 畫面也套用新的星色與星雲配方（可簡化）。艦橋首頁背景也應受益於新天空。

驗證（全部必須 PASS）：
- 新增 audit/r32-sky-verify.cjs（風格參考 audit/r31-visual-verify.cjs、audit/lib.cjs）：在 ?debug=1 暴露唯讀 window.__r32（例如 starCount、starTiers、spikeStars、nebulaLayers、meteorPool、activeMeteors、dustLayers 等）；檢查新天空物件存在、星色非單一（至少 4 種色溫類）、戰鬥中流星確實出現並回收、星塵位置隨時間改變、30 秒戰鬥中 renderer.info.memory 幾何／貼圖數不持續增長、低畫質與 ?renderer=2d 可進戰鬥、0 console error / pageerror。
- 新增 audit/r32-shots.cjs（複製 audit/r31-shots.cjs 的作法與相同固定亂數種子、相同畫面條件），輸出 review/r32-nasa-home.png（1440×900 首頁）、review/r32-nasa-battle-3d.png（與 r31-battle-3d.png 同條件）、review/r32-nasa-combat-fx.png、review/r32-nasa-battleship-fx.png。為了展示流星，可在截圖時用 debug 鉤子強制觸發一條流星。不要覆寫 review/r31-*.png。
- 重跑：非 three-lib script 的 node --check；node audit/r25-preedit-verify.cjs、r26-endless-difficulty-verify.cjs、r27-radar-verify.cjs、r28-features-verify.cjs、r28-final-score-verify.cjs、r28-phase1-verify.cjs、r28-history-verify.cjs、r29-sentence-pacing-verify.cjs、r29-result-guard-verify.cjs、r29-scoring-verify.cjs、r30-ui-nav-verify.cjs、r31-visual-verify.cjs、r32-sky-verify.cjs。回歸測試若覆寫舊截圖，結束前用 git checkout -- review/ 中非 r32-nasa-* 的檔案還原。
- 親自檢視 r32 截圖與 r31 對比，確認星空更寫實絢爛、文字清晰；不夠好就調整一輪。
- 最後寫 audit/codex-r32-sky.md 簡要報告（改了什麼、驗證結果、已知限制）。
