# 任務：為 201 個個性稱號加上「程式畫的角色」頭像（程序化 inline SVG）

工作目錄：/workspace/typing-trainer（main，HEAD 9a02393，本機 commit 尚未 push，已含首頁封面改版與 201 個稱號）。單一離線 index.html，繁體中文介面。
**絕對不可修改 `<script id="three-lib">`**（整段 SHA-256 必須仍為 ee1dee8f…e973）。不可使用 AI 圖片、外部圖片、外部字型或任何外部資源。不可 git commit / push。不要刪除或修改無關的未追蹤檔案。
你的沙箱可能無法啟動 Chrome。瀏覽器測試與截圖我會在沙箱外執行；你可用 node --check 檢查語法，並寫好 Playwright 腳本。本機 http://127.0.0.1:8772 服務 /workspace/typing-trainer。

## 需求
為全部 201 個稱號各畫一個角色頭像，用程式產生的 inline SVG（不要 <img>、不要 base64 圖檔）：
1. **組合零件**：太空艦隊船員頭像，由零件組成：頭盔／髮型／護目鏡、臉型、眼睛／表情、制服／衣領、徽章（emblem）、配件、背景。每個稱號的組合由稱號 id **確定性**決定（同一個稱號每次都長一樣；可用 id 雜湊選零件）。
2. **性格類型決定造型主題**：稱號資料表在「Each specialty has ten service milestones」註解之後，homeRoles 有 20 種性格 dimension（sharp 光速領航員、rush 彗星追風手、careful 星盾守護者、steady 定軌工程師、swing 躍遷試飛員、streak 守望艦長、dawn 晨曦觀星家、day 日冕巡航員、evening 暮星掌舵手、night 月影偵察兵、picks 字海尋寶家、growth 升空推進師、raw 音符導航官、ime 星語譯碼員、sentence 電文編纂官、long 遠征通訊官、short 短波傳令兵、retry 不屈先鋒、veteran 銀河探索家、scout 星圖測繪員），加上 rookie 見習艦員。每種性格要有專屬的主題／表情／徽章，讓外觀符合個性，例如：
   - 速度型（sharp）：流線型護目鏡＋速度線；rush：彗星尾／火焰般的髮或頭盔。
   - 精準型（careful）：單片眼鏡／瞄準鏡；steady：水平儀／穩定的表情。
   - 夜貓（night）：月亮徽章、深色調；dawn：日出；day：太陽；evening：暮色。
   - 堅持不懈（retry）：OK 繃／疤痕；streak：連續天數的火焰或日曆徽章。
   - 其他類型也各自要有看得出的特徵（音符、譯碼符號、電文、長卷軸、短波天線、星圖、寶物、上升箭頭、星圖測繪工具等）。
3. **資歷前綴決定裝備升級**：10 個前綴（初航、銀翼、星火、流光、蒼穹、極光、星環、超新星、天河、無界，對應 id 尾碼 -0 到 -9）決定裝備等級：階級章數量、肩章、披風、光環等逐步升級。
4. **稀有度決定外框**：普通＝樸素框；稀有＝藍色框；史詩＝紫色發光框；傳說＝金色、有流光動畫（必須尊重 prefers-reduced-motion: reduce，此時不播放動畫）。
5. **201 個都要視覺上不同**：所有 201 個稱號產生的 SVG 字串必須兩兩不同（稽核會比對雜湊，唯一數必須＝201）。除了字串不同，也要在畫面上看得出差異（零件組合、配色要真的有變化），不要只靠藏一個不同的 id 或透明度 0 的元素來湊數。
6. **顯示位置**：
   - 首頁「個性稱號」卡片（homeTitleMarkup）：顯示目前裝備稱號的頭像（若沒裝備就顯示自動判定的稱號）。
   - 稱號圖鑑格狀清單（openHomeBook 的 .book-grid）：每格顯示頭像；未解鎖的顯示**剪影**（同一角色的深色剪影，不要洩漏細節，或統一的剪影風格），已裝備的要有標記。
   - 裝備後首頁卡片頭像要跟著更新。
7. **風格**：可愛或酷，手機小尺寸（約 48–72px）仍看得清楚。SVG 用 viewBox，尺寸用 CSS 控制，不可造成水平溢出。桌機、手機直向 390x844、`?renderer=2d` 都要正常。
8. **檔案大小**：index.html 增加量要小（目標 < 25 KB），用共用零件函式與簡短路徑，不要每個稱號寫死一份 SVG。
9. 無障礙：頭像 SVG 加 aria-hidden="true"（稱號文字已存在）。
10. 除錯介面：在 window.__home 新增 portrait:(id)=>該稱號的 SVG 字串、portraits:()=>所有稱號 {id, svg} 的陣列，方便稽核。

## 驗證
更新 audit/home-cover-verify.cjs（保留原有檢查），新增：
- __home.portraits() 有 201 筆，SVG 字串雜湊唯一數＝201，每個都是合法 SVG（以 DOMParser 解析無 parsererror，有 viewBox）；
- 每個 SVG 都不含 <image、href 外部連結、url(http；
- 首頁個性稱號卡片有頭像 SVG；
- 圖鑑 201 格都有頭像，未解鎖的是剪影（有可辨識的 class 或 data 屬性），已解鎖的不是剪影；
- 裝備其他稱號後首頁卡片頭像改變為該稱號的頭像；
- 傳說外框在 prefers-reduced-motion: reduce 下沒有動畫；
- 截圖：review/home-portrait-desktop.png（有資料的首頁，整頁）、review/home-portrait-phone.png（手機首頁）、review/home-portrait-2d.png（?renderer=2d 首頁）、review/home-portrait-book-desktop.png（圖鑑，含解鎖與剪影）、review/home-portrait-book-phone.png、review/title-portraits-sheet.png（201 個頭像的總覽圖，每格附稱號名稱與稀有度，可用 page.setContent 組合所有 SVG 後截圖）。

既有 audit/r33-verify.sh、audit/clinic-verify.cjs、audit/ime-feedback-verify.cjs、audit/clinic-game-verify.cjs 必須繼續通過，不要修改它們。注意 r30-ui-nav-verify.cjs 會檢查手機首頁的 .bridge-links 卡片按鈕在首屏內，所以首頁頭像不要把手機首頁撐得太高。

最後用繁體中文簡短回報改了什麼、index.html 增加的位元組數、已知限制。
