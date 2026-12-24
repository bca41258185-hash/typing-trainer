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
