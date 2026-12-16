# 任務：打字遊戲封面（首頁總覽）改版 — 督促進步、成績狀態、強項弱點、個性稱號（≥200 種）

工作目錄：/workspace/typing-trainer（main，HEAD 9c82d8c 已上線，含診療室、IME 選字回饋、戰鬥版診斷）。單一離線 index.html，繁體中文介面。
**絕對不可修改 `<script id="three-lib">`**（整段 SHA-256 必須仍為 ee1dee8f…e973）。不可加入外部資源（字型、圖片、CDN）。不可 git commit / push。不要刪除或修改無關的未追蹤檔案。
你的沙箱可能無法啟動 Chrome。瀏覽器測試與截圖我會在沙箱外執行；你可用 node --check 檢查語法，並寫好 Playwright 腳本。本機 http://127.0.0.1:8772 服務 /workspace/typing-trainer。

## 使用者原話（勇志）
「遊戲的封面要更多的看得出督促進步的安排，要說明成績狀態和弱點強項；還有描述個性的稱號，至少200種稱號」

## 先讀懂現況
- 首頁 bridge 在 showFlightPanel() 內（約 6140–6178 行）：.bridge-card > .bridge-hero（標題「宇宙戰艦」、.campaign-progress、button[data-mission]、button.bridge-clinic[data-route=clinic]）+ .bridge-links（4 張 article 卡）。pane.onclick 處理 data-mission / data-route / data-clinic。
- 既有稽核限制：audit/r30-ui-nav-verify.cjs 要求 #main-nav 與 .bridge-links article 數量＝4，會點 .bridge-hero [data-mission]。**保留 .bridge-hero、其中的 [data-mission] 按鈕、.bridge-links 四張卡與 #main-nav**（可以調整外觀與位置，但不要刪或改這些選擇器的數量）。
- 診療室：clinic 資料在 localStorage "typing-trainer:clinic:v1"（sessions[]：{time,mode,input,length,hits,errors,speed,unit,accuracy}；diagnoses[]：{time,partial,categories{類別:{samples,errors,accuracy,ms,confidence}}}；raw{}/ime{}：每個鍵/字 {hits,errors,pickErrors,timeSum,timeCount,streak}；pairs[]：{mode,expected,actual,count}）。diagnoseClinic() 回傳 units/weak/slow/picks/pairs/performance/mastered。startClinicBattle(mode)：無參數＝遊戲診斷；mode "raw"/"ime"＝弱點戰鬥訓練。clinicButton(action,label)。
- 進度：localStorage "typing-trainer:v1" 的 store：xp、level()=1+floor(xp/120)、RANKS（約 6212 行）、store.streak{count,last}（連續練習天數）、store.games[]（出擊：{at,speed,unit,acc,won,bestCombo,mode,raw,...}）、store.history、store.campaign.stars、recommendedMission()、MISSIONS、store.badges。
- 風格：沿用遊戲現有深色太空風、字型、按鈕樣式（btn-primary / btn-secondary）。

## 需求：首頁一打開就看得到四塊內容（在 hero 與四張模式卡之間，或合理整合；手機可捲動）
1. **督促進步（今日航行計畫）**
   - 今日建議練習：依診療室弱點＋戰役進度產生，例如「先用注音戰鬥練 ㄓ → ㄗ 與 ㄕ，再挑戰第 N 關」。
   - 本週目標＋進度條：例如本週完成 5 場出擊（含診療室訓練／診斷），顯示 n/5 與百分比；目標可依程度調整但要固定可預期。週以週一開始，本地日期。
   - 連續練習天數（store.streak，若最後一天不是今天或昨天則為 0，與飛行員紀錄的算法一致）。
   - 下一個里程碑：例如距離下一軍階還差多少 XP、距離下一關／下一顆星、連續 7 天等，挑最近的一個並顯示進度。
   - 明確的主要 CTA 按鈕，直接開始建議的練習：有弱點→針對性戰鬥訓練（startClinicBattle("raw"或"ime")，依最弱項目所屬模式）；沒有診療資料→遊戲診斷（startClinicBattle()）；沒有弱點但有戰役→繼續戰役（brief/recommended）。按鈕文字要寫出要做什麼。
2. **成績狀態**
   - 目前等級與軍階（level()、RANKS）。
   - 正確率、速度（區分 鍵／分 與 字／分，不要混算）。
   - 與近期表現比較的趨勢：最近幾場 vs 之前幾場，顯示 ↑／↓／→ 與差值。
   - 最近一次診斷日期（台灣本地時間格式）與涵蓋度（例如已診斷 8/10 類、完整／部分）。
3. **強項與弱點**
   - 前 3 強項、前 3 弱點，用白話描述（例如「聲調 ˇ 很穩，正確率 98%」「常把 ㄓ 打成 ㄗ（12 次）」「選字常選錯：船」）。可結合診療室的鍵／字、混淆對、選字錯誤、慢的項目、模式與句長正確率。
   - 沒有資料時顯示空狀態，引導做遊戲診斷（附按鈕）。
4. **個性稱號（至少 200 種）**
   - 資料表：至少 200 個**不重複**的繁體中文稱號，太空艦隊風格、有趣、不帶侮辱。每筆含 id、稱號、稀有度（普通／稀有／史詩／傳說）、判定條件或所屬性格維度、說明。
   - 依實際行為輪廓**確定性**選出稱號（同樣資料得到同樣稱號），考量維度至少：速度 vs 正確率、穩定度（場次間起伏）、連續天數、練習時段（清晨／白天／晚上／深夜，依 sessions/games 的 time）、中文選字錯誤、進步幅度、模式偏好（注音鍵位／中文輸入法／句子）、長句 vs 短句、失敗後是否繼續挑戰、累積場數等。
   - 顯示目前稱號＋一行理由（例如「你最近 10 場正確率 97%，但速度偏慢——穩紮穩打的護盾官」的風格）。
   - 沒有資料時給新手稱號（例如「剛報到的見習艦員」）。
   - 解鎖圖鑑：曾經獲得過的稱號記錄在 localStorage（新 key，例如 "typing-trainer:titles:v1"，讀取時要能容忍壞資料），首頁可打開「稱號圖鑑」查看全部稱號（未解鎖顯示為 ??? 或剪影，顯示稀有度與解鎖數 n/總數），玩家可以裝備一個已解鎖稱號；裝備的稱號顯示在首頁。圖鑑要能關閉回到首頁，Esc 也要能關。要有稀有度分級的視覺區別。
   - 稱號在首頁載入、回到首頁、練習結束後更新並記錄解鎖。

## 品質要求
- 桌機 1280x800、手機直向 390x844、`?renderer=2d` 都正常，不可水平溢出，無 console error。
- 所有插入 HTML 的資料要 esc()。
- 離線可用；localStorage 壞掉或被停用時首頁仍能顯示。
- 除錯介面：新增 window.__home，至少提供 profile:()=>目前行為輪廓、title:()=>目前稱號（id、名稱、稀有度、理由）、titles:()=>完整稱號資料表、unlocked:()=>已解鎖 id、equip:(id)=>裝備、plan:()=>今日建議與 CTA 動作、summary:()=>首頁顯示的各項數值。方便測試。

## 驗證
新增 audit/home-cover-verify.cjs（用 audit/lib.cjs 的 launch/open，BASE 用 process.env.BASE || 'http://127.0.0.1:8772/index.html'），檢查：
- 空資料：四塊區塊都存在，顯示空狀態與「開始遊戲診斷」引導，CTA 會進入遊戲診斷戰鬥；新手稱號；無 console error；無水平溢出（桌機、手機、2d）。
- 稱號資料表 ≥200 筆、名稱全部不重複、都是繁體中文、稀有度合法；
- 多組不同的種子資料（快而準、快而錯多、慢而準、穩定、起伏大、連續多天、深夜練習、選字常錯、進步明顯、偏好長句、偏好注音、失敗後仍繼續等，至少 10 組）會得到多種不同稱號（例如至少 8 種不同），同一組資料重載後稱號相同；
- 種子資料：顯示等級軍階、正確率、速度、趨勢方向、最近診斷日期與涵蓋度、3 強項 3 弱點、本週進度條數值、連續天數、里程碑、今日建議；CTA 進入針對性戰鬥訓練；
- 圖鑑：可打開、列出 ≥200 格、解鎖數正確、可裝備已解鎖稱號且重載後保留、不能裝備未解鎖稱號、可關閉；
- 舊首頁元素仍在：.bridge-hero [data-mission]、.bridge-links article 4 張；
- 截圖：review/home-empty-desktop.png、review/home-empty-phone.png、review/home-empty-2d.png、review/home-seeded-desktop.png、review/home-seeded-phone.png、review/home-seeded-2d.png、review/home-titles-desktop.png、review/home-titles-phone.png（整頁截圖 fullPage，讓四塊內容都看得到）。

既有 audit/r33-verify.sh、audit/clinic-verify.cjs、audit/ime-feedback-verify.cjs、audit/clinic-game-verify.cjs 必須繼續通過（不要修改它們，除非必要且說明理由）。

最後用繁體中文簡短回報改了什麼、稱號總數、新增檔案、已知限制。
