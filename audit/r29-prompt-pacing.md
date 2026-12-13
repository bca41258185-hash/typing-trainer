延續剛才 R29 視覺升級（index.html 已改、尚未 commit）。現在補一項節奏平衡需求，並產出截圖。嚴禁更動 <script id="three-lib">，不要 git commit/push，不要改計分／星級／內容資料。

需求（使用者原話：「出現句子後遊戲難度會直上升，所以句子出現後其他敵艦的出現頻率也要下降到合理程度。」）
1. 先讀懂現有敵艦生成邏輯（戰役、無盡、各模式），定義「句子型敵艦」：type==='battleship' 的大戰艦，以及任何目標為句子／較長字串（請依現有資料欄位判定，例如標記為句子或字數 >= 某合理門檻）的敵艦。寫成一個具名函式（如 hasSentenceEnemy(g)）。
2. 句子型敵艦存活時：其他一般敵艦生成間隔乘上明確常數倍率（建議約 2.2 倍，可依實測調整到合理），並將同時在場的非句子敵艦上限壓到明確常數（建議 2；低難度可為 1–2），常數集中宣告並加註解。句子敵艦被擊破或離開後立即恢復原本生成頻率與上限。不要讓節奏卡死（句子敵艦本身仍正常推進）。
3. 新增驗證腳本 audit/r29-sentence-pacing-verify.cjs（仿照現有 r28-*-verify.cjs 的 Playwright/puppeteer 用法），自動化確認：有句子敵艦在場時，其他敵艦平均生成間隔明顯變長（例如 >= 1.8 倍）且同場非句子敵艦數 <= 上限；句子敵艦消失後恢復正常間隔；WebGL 與 ?renderer=2d 皆無 console error/pageerror。輸出 PASS 與實測數字。
4. 重新跑：node --check（非 three-lib 的 script）、python3 validate_arch_content.py、python3 audit/content/verify_content.py、audit/r25-preedit-verify.cjs、r26-endless-difficulty-verify.cjs、r27-radar-verify.cjs、r28-features-verify.cjs、r28-final-score-verify.cjs、r28-phase1-verify.cjs、r28-history-verify.cjs、r29-sentence-pacing-verify.cjs，全部須 PASS（失敗就修 index.html，不要改舊腳本遷就）。
5. 寫 audit/r29-shots.cjs 並執行，用 1440x900 拍下高辨識度截圖到 review/：
   - r29-battle-3d.png：WebGL 3D 實戰（戰艦、星空星雲、多艘敵艦清楚可見）
   - r29-combat-fx.png：命中雷射＋高連擊（>=20）＋爆炸衝擊波正在發生的瞬間（可透過模擬正確輸入或遊戲內部狀態觸發）
   - r29-battleship-fx.png：無盡模式大戰艦對決（護盾光環可見）
   - r29-result-check.png：結算頁（確認無跑版）
   截圖時確保畫面已渲染數百毫秒、特效確實出現，不要黑畫面。
6. 把節奏平衡的具體倍率、上限、驗證實測數字附加到 audit/codex-r29-visual-fx.md，最後輸出精簡中文報告。