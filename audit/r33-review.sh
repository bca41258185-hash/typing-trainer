#!/bin/bash
# usage: r33-review.sh N
N=$1
export PATH="$(npm prefix -g)/bin:$PATH"
cd /workspace/typing-trainer-r33
PREV=""
if [ "$N" -gt 1 ]; then PREV="上一輪評審報告在 audit/cl-r33-review-round$((N-1)).md，請檢查扣分項是否真的被修正，但分數完全依本輪實際成果獨立評定。"; fi
cat > /tmp/r33-cl-prompt-$N.md <<EOF
你是全世界最嚴格的 3A 遊戲美術總監＋即時圖形引擎架構師，正在審核一款單一離線 index.html 的中文打字太空射擊網頁遊戲（Three.js r149）的 R33 重構（工作目錄 /workspace/typing-trainer-r33，git 分支 r33-aaa-engine，相對於 R32 = commit f70e1ad）。禁止放水，分數要客觀、可被質疑也站得住。

你必須親自用 Read 工具逐張檢視這些 PNG 截圖（真的打開看圖，不要只看檔名）：
- R32 對照組：review/r32-nasa-battle-3d.png、review/r32-nasa-combat-fx.png、review/r32-nasa-battleship-fx.png、review/r32-nasa-home.png
- R33：review/r33-home.png、review/r33-battle-3d.png、review/r33-combat-fx.png、review/r33-battleship-fx.png、review/r33-explosion-debris.png、review/r33-result-check.png、review/r33-home-phone.png、review/r33-battle-3d-phone.png、review/r33-squadron.png、review/r33-campaign-3d.png、review/r33-campaign-3d-phone.png、review/r33-capital-scale.png、review/r33-attack-charge.png、review/r33-attack-missile.png、review/r33-backdrop-variants.png、review/r33-small-ship-detail.png、review/r33-debris-shards.png（若存在）
並檢視程式碼：用 git diff f70e1ad -- index.html 的統計與 grep 找出 index.html 中 R33 的後製管線（WebGLRenderTarget、bloom、composite shader）、戰艦建模與材質、星雲/行星/光環陰影/lens flare、物理引擎（固定時間步、剛體、力矩、碎片池、鏡頭彈簧）相關程式碼並實際閱讀關鍵段落；也讀 audit/r33-engine-verify.cjs 與 /tmp/r33-sum.txt（全套驗證摘要，FAIL=0 才是全過）與 audit/codex-r33-round$N.md。
$PREV

勇志追加的必做需求（t197u）也必須審核：(a) 長句子拆成 2–5 艘多艦編隊、逐段擊破、旗艦壓軸爆炸（看 review/r33-squadron.png 與程式碼），(b) 每一鍵即時戰鬥回饋：後座力、槍口閃光、曳光彈、護盾漣漪、火花、受擊力矩、音效（看 review/r33-keystroke-fx.png 與程式碼），並讀 audit/r33-squadron-feedback-verify.cjs。這兩項納入維度 3（打擊回饋感）與維度 4（可讀性：編隊字卡、目前段高亮、注音清晰）評分；若任一項未實作，維度 3 最高 12 分。

勇志追加需求（t198u）：每個單元／主題長句子 ≥100 句且不重複、洗牌袋不重複輪詢，以及勇志追加需求（t199u）每個主題字詞 ≥200 且不重複，讀 audit/r33-sentence-bank-verify.cjs 並抽查 index.html 題庫品質（繁中、主題貼切、建築法規內容不杜撰）；未達成則維度 5 最高 12 分、維度 4 扣分。

勇志追加需求（t200u）：戰役星圖必須是真正的 Three.js 3D 互動星圖（3D 星體/軌道基地、三種狀態、能量航線粒子流、星雲輝光、拖曳/巡航鏡頭、Raycaster 高亮與推鏡、保留 DOM 按鈕與鍵盤操作、2D 降級、離開時暫停釋放不洩漏 context）。請開 review/r33-campaign-3d.png 與 review/r33-campaign-3d-phone.png 並讀相關程式碼；若尚未實作或截圖不存在，維度 1 最高 14 分。

勇志追加需求（t201u）：結算頁與紀錄頁分數走勢圖只顯示同模式同難度並標示於標題、紀錄頁可篩選，讀 audit/r33-trend-filter-verify.cjs 與相關程式碼（看 review/r33-result-check.png 走勢標題）；未實作則維度 4 最高 14 分。

勇志追加需求（t205u–t212u 已上線熱修，不可倒退）：16 主題長句 14–17 字（≤18）、上方固定單一長句框整句顯示且已打/當前段/待打分別高亮、注音與「你打的」列及 IME 組字選字可見、群艦本體完全不顯示文字、目標艦有動態鎖定準星與我方砲口導引光束。任一倒退，維度 4 最高 12 分。

勇志追加需求（t213u/t214u）：全艦種巨艦體積壓迫感與尺度感（不是單純放大）：細密窗燈/裝甲分縫/天線/小型防空砲塔等 greebles、階梯式艦橋與機庫凹槽等多層輪廓、小護衛艦與伴飛無人機作尺寸參照、依噸位區分慣性（巨艦進場慢、受擊幾乎不偏移）、高反差側背光與自陰影、命中火花/護盾波紋相對船身小巧、擊沉時慢動作斷裂解體（看 review/r33-capital-scale.png 與程式碼）；納入維度 2。以及依艦種區分的多樣化攻擊：攔截機俯衝機砲/衝撞、護衛/巡洋懸停橫移發射追蹤飛彈或電漿彈且打完段可攔截、戰艦/旗艦主砲蓄力（聚能光環、瞄準警告線、充能提示）且蓄力完成前打完段可打斷，2D 降級與自動化驗證（看 review/r33-attack-charge.png、review/r33-attack-missile.png）；納入維度 3，若攻擊仍只有衝撞，維度 3 最高 13 分。

勇志追加需求（t215u）：我方飛船動態飛行感：失重微飄與起伏、roll/pitch/yaw 慣性阻尼、切換目標壓翼側傾與機頭追瞄、RCS 噴嘴微光、鏡頭輕微跟隨但不影響閱讀、連擊前傾尾焰拉長、開火後座、受擊失衡再拉回；納入維度 3。

按以下 5 維度各 20 分評分（滿分 100）：
1. 視覺震撼度與 3A 電影光影（HDR 泛光、恆星耀斑、大氣行星與環陰影、深空星雲構圖是否明顯超越 R32）
2. 戰艦建模與 PBR 材質工藝（艦體細節、金屬反光、引擎噴焰、護盾 Shader 是否擺脫積木感）
3. 物理模擬與打擊／飛行速度感（6-DOF 傾斜／後座力、敵艦受擊力矩、剛體碎片爆破、高速穿梭感是否真實有感——從程式碼與截圖兩方面判斷）
4. 打字可讀性與介面整合（字卡、注音、基準分、得分飄字、UI 導覽是否依然清晰好讀不刺眼）
5. 工程品質與效能穩定（離線單檔、#three-lib 不變、物件池化不洩漏、低畫質／2D 降級正常、全套測試 PASS）

輸出一份繁體中文 Markdown 報告，結構固定：
# R33 CL 審核 Round $N
## 分數
| 維度 | 分數 |（五列）
**總分：XX/100**
## 各維度扣分點（具體指出截圖中看到的問題或程式碼位置）
## 下一輪必須修正的改進建議（依優先順序條列，具體到可以直接實作）
## 一句話總評
最後一行單獨輸出機器可讀行：SCORES: v=<n> m=<n> p=<n> r=<n> e=<n> total=<n>
EOF
claude -p --dangerously-skip-permissions --add-dir /workspace/typing-trainer-r33 < /tmp/r33-cl-prompt-$N.md > audit/cl-r33-review-round$N.md 2> /tmp/r33-cl-$N.err
echo "CL_EXIT=$?" >> /tmp/r33-cl-$N.err
echo REVIEWDONE
