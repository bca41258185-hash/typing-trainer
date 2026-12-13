R32 第二輪（同分支 r32-nasa-sky，工作目錄 /workspace/typing-trainer-sky）。第一輪已完成 NASA 天空層重設計（見 audit/codex-r32-sky.md 與 audit/r32-sky-verify.cjs）。使用者玩過線上 R31 後追加兩項需求，請在現有 index.html 上直接加入。時間有限，請約 20 分鐘內完成。

守則同前：絕不修改 <script id="three-lib">（SHA-256 ee1dee8f006aab2614df687df0968337b2d3a699413536f79717a84f4829e973）；單一離線 index.html、零外部請求；不 git commit／push／切分支；保留 R28–R32 全部功能、DOM id/class 與既有驗證斷言（不可放寬）；物件池化，不得每幀 new 幾何/材質/貼圖。測試伺服器是 http://127.0.0.1:8769（audit/lib.cjs 已指向，勿改回 8766）。

需求 1：強化太空飛行速度感（使用者：「我覺得目前飛行的速度感感受不出來」）
- 目前背景偏慢、偏平移。改成「戰艦高速向前衝刺」：多層 3D Z 軸飛掠星點與前景星塵光絲，從遠方深空湧向鏡頭，越靠近邊緣拉出越長的流線（速度依層次遠/中/近明顯拉開），中央字卡區保持乾淨（中央附近的粒子更暗更短或略避開）。
- 鏡頭微幅動態 FOV 伸縮：出擊推進時與高連擊加速時微拉廣角（例如 +3~+8 度，平滑插值），prefers-reduced-motion 時關閉（也減弱流線）。
- 玩家戰艦雙引擎噴焰與流線氣流隨速度／連擊明顯加強；偶發高速擦身而過的遠近太空碎岩／星塵流（池化）。從第一秒就感受到高速穿梭深空。
- 低畫質減量；?renderer=2d 也加強徑向飛掠星流（從中心向外加速拉長的星線）。
- 在 ?debug=1 的 window.__r32 增加唯讀欄位（例如 warpStreaks、warpSpeed、fovBase、fovCurrent、debrisPool、activeDebris、reducedMotion）。

需求 2：無盡模式選單新增「加入長句子（大戰艦）」選項
- 在 #endless 設定面板加入清楚直覺的選項（位置與風格與輸入方式、主題、無盡難度一致，例如 select 或 checkbox，id 建議 #endless-long-sentences），桌機 1440×900 與手機 390×844 都不跑版、無橫向捲軸。
- 預設開啟（保持原本體驗，r28-features、r29-sentence-pacing 等既有測試不受影響）。
- 關閉時：無盡模式出擊不生成長句子敵艦／大戰艦（一般詞彙戰機與巡洋艦照常），設定存 localStorage，重整後仍記住。

驗證（全部 PASS）：
- 擴充 audit/r32-sky-verify.cjs：速度感（warp 粒子存在、位置沿 Z 軸/徑向隨時間前進並回收、FOV 在高連擊或出擊時大於基準且 reduced-motion 時不變、碎岩池固定大小）、長句子選項（預設開啟可出現大戰艦/長句子；關閉後無盡出擊一段時間內不生成長句子大戰艦；reload 後仍為關閉）、記憶體穩定、低畫質與 ?renderer=2d 正常、0 console error/pageerror。
- 更新 audit/r32-shots.cjs：重新產生 review/r32-nasa-home.png、r32-nasa-battle-3d.png、r32-nasa-combat-fx.png、r32-nasa-battleship-fx.png，並新增 review/r32-nasa-endless.png（1440×900 無盡模式選單，可看到新選項）。不覆寫 review/r31-*.png。
- 重跑 node --check（非 three-lib）、r25-preedit、r26-endless-difficulty、r27-radar、r28-features、r28-final-score、r28-phase1、r28-history、r29-sentence-pacing、r29-result-guard、r29-scoring、r30-ui-nav、r31-visual、r32-sky 驗證；結束前用 git checkout 還原被回歸測試覆寫的非 r32-nasa-* 截圖。
- 親自檢視截圖確認速度感明顯、文字清晰。
- 在 audit/codex-r32-sky.md 追加第二輪報告段落。
