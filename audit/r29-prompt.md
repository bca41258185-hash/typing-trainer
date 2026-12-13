你是資深 Three.js 遊戲特效工程師。專案：/workspace/typing-trainer/index.html（單一離線檔，中文打字太空戰艦遊戲，Three.js r149 內嵌於 <script id="three-lib">）。

任務：在單一回合內把 3D 遊戲畫面與操作回饋全面升級為「絢麗科幻、電影級街機、爽快」，且不破壞任何既有功能。先閱讀現有渲染器（WebGL 與 2D Canvas 降級）、戰艦／敵艦／大戰艦、命中與擊破、連擊、音效開關相關程式碼再動手。

一、絢麗科幻 3D 場景（嚴禁更動 <script id="three-lib"> 內任何一個字元）
- 多層視差星場、動態星雲光帶、遠景星環或行星剪影、微弱速度線（高連擊時加速感更強）。
- 玩家戰艦與敵艦造型升級：更銳利船體幾何、發光推進器尾焰（隨連擊變色／增強）、發光邊緣線或能量紋路；無盡模式大戰艦更具壓迫感並有護盾光環。
- 多色科幻補光（青藍／電紫／金橙），AdditiveBlending 光暈與粒子；共用幾何體／材質、粒子池化，移除物件時 dispose，避免記憶體洩漏與掉幀。

二、爽快操作回饋
- 每鍵／每字命中：從玩家戰艦砲口發射雷射光束／電漿彈直擊目標敵艦，命中火花粒子、敵艦閃白與微後退。
- 連擊升段（10/20/30+）：引擎尾焰變色、雷射加粗變色、畫面邊緣細緻能量脈衝光暈、連擊字樣彈性縮放。
- 擊破：多層爆炸粒子、擴散衝擊波光環、短暫微鏡頭震動（prefers-reduced-motion 時關閉）；大戰艦擊破有連鎖閃光與加分飄字。
- 受擊／失誤：護盾波紋與紅光警示，不遮擋打字目標詞與輸入框。
- Web Audio API 合成音效升級：層次雷射音、連擊音階漸升、爆破低頻衝擊、大戰艦擊破音；完全遵守既有音效開關／靜音設定，不用外部音檔。
- 疊加在畫面上的 DOM 特效層須 pointer-events:none，不可蓋住輸入框、目標詞或按鈕。

三、相容性守則（必須遵守）
- 維持單一離線 index.html，零外部 CDN／網路請求；絕對不動 #three-lib。
- ?renderer=2d 降級模式必須正常且無錯誤（可適度加些 2D 特效）。
- 保留 R28 所有既有功能、DOM id 與 class：無上限綜合分數、星級前綴戰艦稱號、? 過關門檻浮層、結算頁下方折線圖、飛行員紀錄歷史列表與單局詳情、戰艦分級浮層、四大純中文主題、大戰艦敵人、結算頁 Enter 不作用。不要改計分、星級、內容資料。
- 不可有 console error 或 pageerror。

四、完成後自行驗證
- 擷取 index.html 中所有非 three-lib 的 <script> 內容，用 node --check 做語法檢查。
- 依序執行並確認全部 PASS：python3 validate_arch_content.py；python3 audit/content/verify_content.py；node audit/r25-preedit-verify.cjs；node audit/r26-endless-difficulty-verify.cjs；node audit/r27-radar-verify.cjs；node audit/r28-features-verify.cjs；node audit/r28-final-score-verify.cjs；node audit/r28-phase1-verify.cjs；node audit/r28-history-verify.cjs。如失敗，修正 index.html（不要修改驗證腳本來遷就）。
- 不要 git commit、不要 git push。
- 最後輸出精簡中文報告：做了哪些具體特效、各驗證結果、任何已知限制。另把同樣報告寫到 audit/codex-r29-visual-fx.md。
