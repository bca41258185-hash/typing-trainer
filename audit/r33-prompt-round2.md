# R33 Round 2 — Codex 實作任務

工作目錄：/workspace/typing-trainer-r33（git 分支 r33-aaa-engine，HEAD = ac7d15c，已含 main 的所有熱修）。單一離線 index.html 中文打字太空射擊遊戲（Three.js r149 內嵌於 <script id="three-lib">）。

## 鐵律
- 絕對不可修改 index.html 內 <script id="three-lib">…<\/script> 區塊（整段 SHA-256 必須維持 ee1dee8f006aab2614df687df0968337b2d3a699413536f79717a84f4829e973）。所有新程式寫在其他 script。
- 不可新增任何外部網路引用（src/href=http…），維持離線單檔。
- 不要 git commit、不要 git push、不要碰 GitHub。不要產生要提交的 __pycache__/.pyc。
- 本機伺服器：python3 -m http.server 8771 --bind 127.0.0.1 -d /workspace/typing-trainer-r33（若 8771 沒在跑請自行背景啟動），BASE=http://127.0.0.1:8771/index.html。
- 先讀 audit/cl-r33-review-round1.md（上一輪 72/100 的審核）與 audit/r33-verify.sh、audit/r33-shots.cjs、audit/r33-squadron-feedback-verify.cjs。

## 前置保護（不可倒退，已上線的熱修）
- 16 主題長句已精簡為 14–17 字（上限 ≤18 字），每句拆 3 艘艦。
- 上方固定單一長句框（squad-hud）：整句一次顯示，已打（暗+刪除線）、當前段（橘）、當前字（黃）、待打三種狀態；顯示注音與「第 X / N 艦」。
- 注音、「你打的」列（typed-input-row / target-compose）與 IME 組字選字清楚可見；IME 輸入框對齊該列。
- 所有群艦本體上完全不顯示文字。
- 目標艦有醒目的動態鎖定準星（青色脈動準星、黃色箭頭），我方砲口有導引光束、框到目標的牽引線。
audit/r33-squadron-feedback-verify.cjs 必須持續 PASS（3D 與 ?renderer=2d）。

## 必做項目
1. 真正的 Three.js 3D 互動戰役星圖（取代/包住目前 DOM 的 renderMissionMap / starMapHTML）：
   - 3D 星體與軌道基地；已完成／可挑戰／鎖定三種狀態各有不同材質（例如完成=暖金 PBR 發光、可挑戰=青色脈動、鎖定=暗灰低反照）。
   - 節點間能量航線粒子流（Points/instanced，沿曲線流動）、星雲輝光背景。
   - 滑鼠/觸控拖曳旋轉或平移鏡頭、閒置緩慢巡航；Raycaster hover 高亮＋tooltip；點擊節點平滑推鏡（tween）後進入關卡。
   - 保留 DOM 按鈕（可 Tab/Enter 鍵盤操作、aria-label）作無障礙層；?renderer=2d 或 WebGL 不可用時降級為原本 DOM/2D 星圖。
   - 離開星圖畫面時停止 rAF、dispose geometry/material/texture、renderer.dispose() 並 forceContextLoss() 釋放 WebGL context；重複進出不得洩漏（驗證腳本進出 ≥5 次檢查）。
   - 截圖 review/r33-campaign-3d.png（桌面 1440x900）與 review/r33-campaign-3d-phone.png（手機 390x844）。
2. 分數走勢圖只顯示同模式、同難度：
   - 結算頁與紀錄頁走勢都依 mode + difficulty 過濾，並在標題標示模式與難度（例如「走勢：主題練習・普通」）。
   - 紀錄頁提供模式與難度篩選（select 或按鈕）。
   - 相容舊 localStorage（key typing-trainer:v1）：舊紀錄缺 mode/difficulty 欄位時合理推定/歸為預設，不可崩潰或遺失資料。
   - 新增 audit/r33-trend-filter-verify.cjs（Playwright，仿照既有 verify 寫法，注入混合模式/難度與舊格式紀錄，斷言過濾正確、標題正確、篩選可用、舊資料不壞），並重拍 review/r33-result-check.png。
3. 修復驗證腳本：
   - audit/content/verify_content.py：補齊缺少的 23 個常用字（看 log：python3 audit/content/verify_content.py），並讓 HOMOPHONE_GEN 對齊實際 index.html 內容。修正方向是讓內容/字表正確，不是刪掉檢查。
   - 解耦 audit/r33-sentence-bank-verify.cjs（不要依賴壞掉的 arch-audit 或其他外部腳本），直接驗證：16 主題每句長度 ≤18 字（且 ≥14 為宜）、每主題 ≥100 句且不重複、≥200 詞且不重複、洗牌袋不重複輪詢。
   - 全套 bash audit/r33-verify.sh 必須 FAIL=0；把 r33-trend-filter 加入 r33-verify.sh 的清單。
4. 全艦種的巨艦體積壓迫感與尺度感（不要靠單純放大模型）：
   - 微尺度細節 greebles：成排細密艦橋窗燈（InstancedMesh 或 emissive 貼圖）、裝甲分縫、天線陣列、小型防空砲塔（會轉動）。
   - 多層建築感輪廓：階梯式艦橋塔台、機庫凹槽、厚重側甲；大艦旁伴隨小護衛艦與極小伴飛無人機光點，形成尺寸參照。小型攔截機、中型護衛/巡洋、大型戰艦/旗艦都要有對應等級細節。
   - 依噸位區分慣性：巨艦進場緩慢、受擊幾乎不偏移；小艦靈活。
   - 高反差光影：強化側背光/rim light 與自陰影感。
   - 命中火花、護盾波紋相對大船身要小巧；最後擊沉時才慢動作斷裂解體（分段斷裂、二次爆炸）。
   - 效能：使用 InstancedMesh/共用幾何材質，低畫質可減量。
5. 依艦種區分的多樣化攻擊，不再只有衝撞：
   - 小型攔截機：高速俯衝，短程機砲連射或衝撞。
   - 中型護衛艦／巡洋艦：中距離懸停或橫移，發射追蹤飛彈或電漿彈；玩家打完該段即可攔截（擊落飛來的彈）。
   - 大型戰艦／旗艦：停在中遠距離，主砲蓄力：聚能光環、瞄準警告線、充能提示（UI 上清楚但不遮擋長句框），之後發射巨型光束或齊射彈幕；玩家在蓄力完成前打完該段即可打斷。
   - 公平節奏：蓄力時間依句段長度與難度調整，命中傷害與既有血量/計分系統一致；?renderer=2d 也要有對應的簡化表現（警告與攔截邏輯一致）。
   - 自動化驗證：新增或擴充 audit 腳本（例如 audit/r33-ship-attack-verify.cjs）驗證三類攻擊型態、攔截/打斷邏輯、2D 降級。
6. 我方飛船的動態飛行感：
   - 柔和失重微飄與上下起伏；roll、pitch、yaw 帶慣性阻尼（彈簧-阻尼）。
   - 切換目標時自然壓翼側傾、機頭偏航追瞄，RCS 噴嘴微光。
   - 攝影機輕微跟隨微擺，但不能影響打字閱讀（HUD/長句框是 DOM 固定，不跟著晃；鏡頭擺幅小）。
   - 連擊時機身微前傾、尾焰拉長；開火時短促後座震動；受擊時失衡晃動再拉回。
   - 尊重 prefers-reduced-motion（降低擺幅）。

## 截圖
更新 audit/r33-shots.cjs，除既有 r33-*.png 外新增：review/r33-campaign-3d.png、review/r33-campaign-3d-phone.png、review/r33-capital-scale.png（巨艦與小護衛同框的尺度感）、review/r33-attack-charge.png（旗艦主砲蓄力警告線）、review/r33-attack-missile.png（護衛艦飛彈/電漿）、並更新 review/r33-squadron.png、review/r33-result-check.png。截圖必須真的拍到該狀態（可用測試掛鉤 window.__r33test 之類觸發）。

## 完成條件
- bash audit/r33-verify.sh 最後輸出 FAIL=0（r22-typed 不在清單內，不用管）。
- 自行用 Read 打開關鍵截圖確認畫面正確（沒有文字在艦上、長句框與你打的列可見）。
- 寫一份 audit/codex-r33-round2.md：完成項目、對應程式碼位置（行號/函式名）、驗證結果、已知限制。
