延續 R29（index.html 已有視覺升級與句子敵艦節奏平衡，尚未 commit）。補兩項結算頁需求。嚴禁更動 <script id="three-lib">，不要 git commit/push，不要改計分／星級／內容資料，不要破壞 R29 視覺特效與節奏平衡。

1. 結算頁不要有快速鍵跳下一場：結算畫面開啟時（phase==='result' 或等效狀態），完全移除 Space（以及已停用的 Enter）觸發「下一關」「再玩一次」的功能；把結算頁按鈕上的 <kbd>Space</kbd>（或任何 Space 提示）拿掉，只保留滑鼠／觸控點擊。非結算頁（簡報頁、主選單等）原本按鍵邏輯不受影響。
2. 離開結算頁要再次詢問：在結算頁點「回星圖」「回無盡模式」、頂部「返回 (Esc)」或按 Esc 鍵時，先跳出遊戲風格自訂確認彈窗（不要用 window.confirm），按鈕「留在結算頁」「確定離開」，確認後才真正離開。若 ? 門檻提示或戰艦稱號浮層開著，Esc 先關浮層，再按一次才跳確認。確認彈窗開著時按 Esc = 留在結算頁。彈窗要好按、手機版不跑版，給穩定 id（如 #leave-confirm、#leave-stay、#leave-go）。
3. 驗證：新增 audit/r29-result-guard-verify.cjs，測 (a) 結算頁按 Space、Enter 都不會跳下一關或重玩，且按鈕上無 Space 提示；(b) 點離開按鈕或按 Esc 會跳確認，點「留在結算頁」仍在結算頁，點「確定離開」才離開；浮層開著時 Esc 先關浮層；(c) 檢查 audit/r25-preedit-verify.cjs、r26-endless-difficulty-verify.cjs、r27-radar-verify.cjs、r28-*-verify.cjs、r29-*-verify.cjs、r29-shots.cjs 裡凡用 Space/Enter/Esc 或直接點離開來離開結算頁的步驟或斷言，改成符合新流程（經過確認彈窗）。只能為新需求調整，不可放寬其他斷言。
4. 全部重跑並須 PASS：node --check（非 three-lib script）、python3 validate_arch_content.py、python3 audit/content/verify_content.py、r25、r26、r27、r28-features、r28-final-score、r28-phase1、r28-history、r29-sentence-pacing、r29-result-guard，皆無 console error/pageerror。然後重跑 audit/r29-shots.cjs 更新 review/r29-*.png，並額外拍 review/r29-leave-confirm.png（結算頁確認彈窗）。
5. 結果附加到 audit/codex-r29-visual-fx.md，最後輸出精簡中文報告（含各腳本結果）。

追加需求 B（戰鬥計分與顯示，使用者原話：「打比較困難的戰艦，得到的分數也要比較高；基準分數在遊戲中就要看得到；打敗戰艦也能顯示所得分數。」）
B1. 困難敵艦得分更高：依敵艦類型／字數／當前難度（一般戰機 < 巡洋艦 < 句子大戰艦，並依字詞長度與無盡難度加權）定義集中、具名的基準分數函式（如 enemyBaseScore(enemy, g)），拉開清楚差距。擊破實得分 = 基準分 × 連擊／難度加成（公式集中、加註解）。保持局內 g.score 與 R28 綜合分數相容；若既有測試斷言具體 g.score 數值，只在因本需求改變時調整。
B2. 戰鬥中顯示基準分數：在敵艦標籤或目標卡旁加小角標（如「+120」），清爽、不遮擋目標文字與注音；WebGL 與 ?renderer=2d 都要有；給穩定 class（如 .enemy-base-score）。
B3. 擊破時在爆炸位置跳出醒目的實得分數飄字（如「+680」），2D 模式同步。
B4. 新增 audit/r29-scoring-verify.cjs：驗證大戰艦／困難敵艦基準分 > 一般敵艦、戰鬥畫面可見基準分角標、擊破時出現所得分數飄字且 g.score 增量等於飄字分數；WebGL 與 2D 皆無 console error。並把此腳本加進第 4 步的全部重跑清單；r29-battle-3d.png 與 r29-combat-fx.png 截圖中要看得到基準分角標與擊破得分飄字。在報告中列出各類敵艦基準分與加成公式。