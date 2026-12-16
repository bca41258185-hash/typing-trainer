# 任務：稱號改成「40 個角色 × 5 段進化」＝200 個稱號（另保留新手稱號，共 201）

工作目錄：/workspace/typing-trainer（main，HEAD 9473462，本機 commit 尚未 push；首頁封面已有 201 個稱號與程式畫的 SVG 頭像）。單一離線 index.html，繁體中文介面。
**絕對不可修改 `<script id="three-lib">`**（整段 SHA-256 必須仍為 ee1dee8f…e973）。不可使用 AI 圖片、外部圖片、外部字型或任何外部資源。不可 git commit / push。不要刪除或修改無關的未追蹤檔案。
你的沙箱無法啟動 Chrome。瀏覽器測試與截圖我會在沙箱外執行；你可用 node --check 檢查語法，並寫好／更新 Playwright 腳本。本機 http://127.0.0.1:8772 服務 /workspace/typing-trainer。

## 使用者原話（勇志）
「改成這樣好了有四十個角色每個有五段變化」

## 現況
- 稱號資料與邏輯在「Each specialty has ten service milestones」註解之後（約 6323 行起）：homeRoles 有 20 種性格 dimension，前綴 10 個 × 20 種＋rookie＝201。稱號名稱目前是「前綴＋角色」拼接（例如「初航光速領航員」），這次要全部改掉。
- homeProfile() 從 store（xp、streak、games）與診療室 clinic（sessions、diagnoses、ime pickErrors）計算行為輪廓，回傳 dimension 與 reason。
- updateHomeTitle()、earnedTitles／wornTitle 存在 localStorage "typing-trainer:titles:v1"（舊 id 例如 "sharp-2"；讀取時會忽略不存在的 id，保持容錯即可，不必遷移）。
- 頭像：crewStyles、crewPortrait(t, locked)，首頁卡片 homeTitleMarkup、圖鑑 openHomeBook、window.__home.portrait/portraits。
- 稽核：audit/home-cover-verify.cjs（含頭像檢查與總覽圖）。

## 需求
1. **40 個性格角色**：從目前 20 種擴充到 40 種，依行為訊號拆分或新增，例如：速度、正確率、穩定度、連續天數、時段（清晨／白天／晚上／深夜）、中文選字、進步幅度、模式偏好（注音鍵位／中文輸入法／句子）、長句／短句、失敗後再挑戰、探索、老手、逆轉（先退步後進步）、完美主義（接近零失誤）、爆發（短時間高強度）、馬拉松（長時間／大量）、週末練習、連擊高手、護盾生存、診斷認真、弱點特訓勤練、戰役闖關、無盡模式等（依實際可取得的資料設計，訊號要真的從資料算出來）。
   每個角色有：id、角色名稱概念、一句性格描述、以及**視覺上明顯不同的基礎頭像**（輪廓、臉、髮型／頭盔、配色、徽章都要有差異），40 個在小尺寸（約 56px）也要能分辨。
2. **每個角色 5 段進化**：由進度決定（累積場數為主，可加上 XP）。同一角色的 5 段要看得出是同一個角色在進化：裝備、裝甲、披風、光環、外框逐步升級。稀有度隨段數上升，採用乾淨對應：第 1 段 普通、第 2 段 稀有、第 3 段 稀有、第 4 段 史詩、第 5 段 傳說（傳說外框保留金色流光動畫，並尊重 prefers-reduced-motion）。
3. **稱號名稱**：**200 個名稱全部手寫**，自然的繁體中文，不可用「前綴＋角色」公式拼接（例如不可再出現「初航光速領航員」這種）。每個稱號附一行簡短理由／說明。同一角色的 5 個階段名稱要讀起來像這個角色的成長過程（例如從見習到大師的感覺），但不要只是加數字。加上新手稱號「剛報到的見習艦員」，共 201 個，全部不重複。
4. **角色選擇**：依行為輪廓確定性決定角色（同樣資料同樣結果）；階段由進度決定。沒有資料時仍是新手稱號。
5. **解鎖**：達到某角色某階段時，解鎖該角色該階段與之前的階段；已解鎖的保留（換角色後舊角色的解鎖仍在）。
6. **稱號圖鑑**：依角色分組，40 列 × 5 段（新手稱號另外顯示）。未解鎖的階段顯示**該角色的剪影**（保留該角色輪廓特徵，讓玩家看得出是哪個角色），已解鎖顯示完整頭像與名稱，已裝備要標記。可以裝備已解鎖稱號，裝備功能維持。手機上版面要能閱讀，不可水平溢出整個頁面（列內可橫向捲動）。
7. 首頁「個性稱號」卡片顯示目前裝備（或自動）稱號的頭像、名稱、稀有度、理由，並可顯示角色與階段（例如「第 3 段／5」）。
8. 桌機、手機直向 390x844、`?renderer=2d` 都要正常，無 console error。注意 r30-ui-nav-verify.cjs 會檢查手機首頁的 .bridge-links 卡片按鈕在首屏內，首頁不可因此變高太多。
9. 檔案大小：盡量精簡（共用零件函式），但名稱必須手寫。
10. 除錯介面：window.__home 提供 characters:()=>40 個角色資料、titles:()=>201 筆（含 character、stage、rarity、reason）、portrait(id)、portraits:()=>201 筆 {id,svg}，以及 lockedPortrait:(id)=>剪影 SVG，方便稽核。

## 驗證
更新 audit/home-cover-verify.cjs（保留其他首頁檢查），包含：
- 稱號共 201 筆、名稱全部不重複、都是繁體中文；
- 角色共 40 個，每個角色剛好 5 段，階段稀有度符合上述對應；
- 檢查名稱不是公式拼接：同一個角色的 5 個名稱不應只是共用同一後綴加不同前綴（可檢查每個角色的階段名稱去掉共同前後綴後仍有差異，或人工可讀）；
- 201 個頭像 SVG 字串雜湊唯一數＝201；
- 40 個角色的第 1 段頭像渲染成像素後兩兩不同，且差異夠大（縮小到 56px 比較，設定合理門檻，輸出最相近的幾對）；同一角色的 5 段像素也互不相同；
- 多組不同行為輪廓（至少 14 組）對應到多個不同角色（至少 10 個不同角色），同一資料重載後結果相同；
- 圖鑑有 40 列分組、每列 5 段；未解鎖顯示該角色剪影；可裝備、重載保留；
- 截圖：review/title-portraits-sheet.png（40 列 × 5 段總覽，每格附稱號名稱與稀有度，列首附角色名稱）、review/title-characters-sheet.png（40 個角色第 1 段並排，方便看角色是否好分辨）、review/home-portrait-desktop.png、review/home-portrait-phone.png、review/home-portrait-2d.png、review/home-portrait-book-desktop.png、review/home-portrait-book-phone.png。

既有 audit/r33-verify.sh、audit/clinic-verify.cjs、audit/ime-feedback-verify.cjs、audit/clinic-game-verify.cjs 必須繼續通過，不要修改它們。

最後用繁體中文簡短回報：40 個角色清單、階段門檻、index.html 大小變化、已知限制。
