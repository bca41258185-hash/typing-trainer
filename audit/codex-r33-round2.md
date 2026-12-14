# R33 第二輪實作與驗證

基準為 `r33-aaa-engine` 分支的 `ac7d15c`。遊戲仍只需要 `index.html`。所有新繪圖程式與材質都在遊戲腳本內，沿用內嵌 Three.js r149。

## 功能與程式碼位置

| 項目 | index.html 行號及函式 | 實作 |
| --- | --- | --- |
| 星圖 | 5073 `mountAtlas`、5334 `cancelMapMotion`、5342 `travelToMission`、5388 `renderMissionMap` | 透視鏡頭、帶凹凸貼圖的星球、軌道基地與星環。依進度使用暖金、青色脈動及暗灰材質。曲線航道使用共用 Points 粒子流，星雲使用離線程序貼圖。支援拖曳、滾輪、巡航、Raycaster 提示、推鏡、Tab 和 Enter。離場取消動畫、斷開 ResizeObserver、釋放資源與 WebGL context。 |
| 走勢 | 5792 `trendGroup`、5808 `renderTrendFilters`、5861 `renderSortieTrend`、7801 `finishFlight` | 新出擊保存實際難度，結算依該局篩選，紀錄頁從最新組別開始，模式變更時只列有資料的難度。切換指標保留同組資料，歷史明細仍可查全部場次。 |
| 內容與 HUD | 1532 `HOMOPHONE_GEN`、3718 `COMMON_HAN_SOURCE`、6745 `formation`、10044 `placeSquadHud`、10097 `drawSquadLock` | 依嵌入字典原順序補足 23 字，核對同調組、注音和來源。長句沿用固定框顯示進度，其他目標字卡避開編隊艦身與固定框。保留組字列、選字、導引光束和準星。 |
| 尺度與解體 | 10589 `fitDecks`、10675 `fractureCapital`、10706 `updateBreakup`、10718 `makeShip`、11669 `strike`、11980 `updateShield`、12312 `updateTurrets` | 共用艦體批次和材質，窗燈以 InstancedMesh 繪製。艦種分級配置側甲、甲板、天線、轉塔、機庫與小型伴飛機。質量、慣量與後座量依噸位調整。旗艦一般命中只產生局部火花與波紋。最後擊沉才讓三段艦體分離，減慢碎片、延時引爆。 |
| 敵方攻擊 | 7308 `fireVisualShot`、8384 `enemyScreenTarget`、8856–8990 `armAttack`、`advanceAttack`、`stopAttack`、`drawAttacks`、`tickFlight`、9106 `damageShield` | 攔截機俯衝，護衛艦在中距離發射可攔截的電漿彈，旗艦與母艦蓄力發射光束。段落長度、輸入法與難度決定時限。完成對應段落取消該次攻擊。沿用扣盾、連擊和擊墜計分，避免遠程攻擊再疊加撞擊傷害。 |
| 我方動態 | 12407 `FlightBody`、12451 `simulate`、12498 `updatePlayer`、12762 `spawnLaser3d`、13045 `drawFlight` | 沿用 120 Hz 剛體彈簧阻尼，加入上下飄移、轉向 RCS、連擊俯仰與尾焰、射擊後座及受擊失衡。攝影機僅跟隨部分位移與轉角。Canvas 2D 使用簡化的俯仰及側傾彈簧。遵守減少動態效果設定。 |

## 驗證結果

`bash audit/r33-verify.sh` 結束碼 0，總結為 **FAIL=0**。兩項 Python 內容驗證、19 項瀏覽器驗證與截圖程序均通過。R28 features 首次失敗及後續修正詳見下方回歸細節。

## 驗證方式

使用 `http://127.0.0.1:8771/index.html`，在工作目錄執行 `bash audit/r33-verify.sh`。環境未安裝原腳本寫死的 Playwright 路徑，故加入本機 playwright-core 備援，保留 PLAYWRIGHT_MODULE 覆寫。腳本使用 Chrome 和 SwiftShader，關閉 Python 位元碼輸出。

- 三方庫區塊的 SHA-256 為 `ee1dee8f006aab2614df687df0968337b2d3a699413536f79717a84f4829e973`，外部 HTTP(S) 引用 0。
- `audit/content/verify_content.py` 核對 16 主題、6,683 個不同練習項目、2,167 字、751 個語境讀音覆寫，差異 0。新增比對內嵌資料和字序，保留原同調檢查。
- `audit/r33-sentence-bank-verify.cjs` 直接讀瀏覽器中的題庫，獨立檢查長度、三段重組、正規化去重、注音、三輪洗牌與詞語和句子各 100 次實際出題。16 主題合計 3,541 詞、1,746 句，每主題 203–241 詞、105–121 句，長度 14–17 字（含標點）。原建築題庫驗證由總腳本另跑。
- `audit/r33-trend-filter-verify.cjs` 注入混合模式、難度和缺欄位資料，驗證圖點實值、標題、篩選及儲存相容性。R28 history 原本要求合併不同模式，已將最早刻度與選字點數兩項預期改為同組紀錄。
- `audit/r33-campaign-verify.cjs` 監測五次建立和離場，逐次確認 renderer 釋放、context 遺失、渲染停止。另驗證 Raycaster、推鏡、Tab、Enter、滑鼠與手機觸控拖曳、鎖定狀態和兩種 2D 降級。
- `audit/r33-ship-attack-verify.cjs` 在 3D、2D 檢查俯衝、攔截、打斷及未打斷時護盾從 100 到 88，另驗證側傾、鏡頭幅度與減少動態效果。
- `audit/r33-shots.cjs` 在 Chrome 實拍 15 張圖。測試使用模擬通關星數、舊成績及遊戲時鐘，調整攻擊剩餘時間以捕捉特定畫格。戰鬥圖逐張確認仍在 WebGL，結算驗證圖點數。

## 判定方式與限制

- 3D 星圖以首個未過關任務為可挑戰節點，已過關任務可重玩。列表、2D 星圖與既有關卡網址保留原有自由選關行為。3D 點選後推進到任務簡報，玩家按開始才計時。
- 舊資料優先採用 mode、difficulty、endlessDifficulty 或分享標題。戰役以關卡分組，缺難度採標準。無盡依鍵位、詞語、句子細分，缺難度採 50。完全無法推定時使用主題練習與標準。讀取時推定，不回寫舊資料。
- 飛彈選用電漿彈表現。電漿彈、警告與光束由兩種渲染器共用螢幕投影層。低畫質減少窗燈、天線和無人機，2D 沿用簡化艦體。旗艦的斷裂使用艦體三角面分段，未做逐面動態切割。
- 手機以 390×844 模擬。瀏覽器內可驗證 IME 組字內容及輸入框定位，無法涵蓋所有作業系統的原生選字視窗或實機 GPU 效能。

## 截圖核對

| 圖檔 | 畫面 |
| --- | --- |
| [桌機星圖](../review/r33-campaign-3d.png) 和 [手機星圖](../review/r33-campaign-3d-phone.png) | 四關已完成，第五關可挑戰，後續關卡鎖定。兩種尺寸都能辨識節點、星環和航道。 |
| [尺度對照](../review/r33-capital-scale.png) 和 [編隊](../review/r33-squadron.png) | 可見艦橋窗列、天線與護衛艦。固定框顯示整句、當前段、當前字、注音與「你打的」。編隊艦身沒有字卡。 |
| [電漿彈](../review/r33-attack-missile.png) 和 [主砲蓄力](../review/r33-attack-charge.png) | 攻擊讀數在左下方。飛彈圖可辨識紅色彈體與曲線尾跡，蓄力圖可見聚能環和警告線。 |
| [解體](../review/r33-explosion-debris.png) | 擊沉後可見分離的艦體、二次爆炸和飛散裝甲。 |
| [結算](../review/r33-result-check.png) | 無盡模式詞語難度 76 共五點，測試注入的難度 49 已排除。 |

## 回歸細節

- 總腳本中 `r28-features` 首次抽中分裂艦，兩艘子艦占據進場空間，重試通過（`1 retry=0`）。已修改該測試清空航道時的目標選擇，避開分裂艦，保留實際擊鍵流程和原有斷言。另跑 `node audit/r28-features-verify.cjs --battleship-only`，四種組合全部通過。
- 另重跑 R25 組字與 R26 無盡難度。R31 高畫質連續擊墜 60 艘，最後三次採樣均為 46 個幾何、18 張貼圖。R33 引擎測試另外檢查 60 次擊墜、回收、縮放及離線資源。
- 星圖五次離場共記錄 5 次 renderer.dispose、5 次 context 遺失、135 次幾何釋放、345 次材質釋放與 15 次貼圖釋放。這些數值是 API 呼叫及 context 狀態觀測，沒有量測實體顯示卡記憶體。
