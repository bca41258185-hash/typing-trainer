# R29 視覺與操作回饋

已完成單檔離線版 `index.html`。內嵌 `#three-lib` 逐位元組比對一致，保留 R28 計分、星級、內容與介面。未 commit 或 push。

- 多層視差星場、動態星雲、環形行星、連擊速度線、三色補光、銳角艦翼與發光紋路。調整玩家取景和大戰艦入場高度，讓尾焰與護盾更清楚。
- 逐鍵／逐字雷射、命中火花、閃白後退。10／20／30 連擊切換尾焰、光束顏色與粗細，搭配邊緣脈衝和連擊數字彈跳。
- 擊破加入多層爆炸、衝擊波與微震，大戰艦另有連鎖閃光和實際加分飄字。失誤與受擊觸發護盾波紋和紅光。Web Audio 合成雷射、升階音、低頻爆破與大戰艦專屬音效，沿用靜音設定。

**指定驗證全部 PASS**，依序完成非函式庫腳本的 `node --check`、`validate_arch_content.py`、`verify_content.py`、R25 preedit、R26 endless difficulty、R27 radar、R28 features、final score、phase1、history。

**離線實測 PASS**。WebGL 與 `?renderer=2d` 未見 console error 或 pageerror。確認靜音、減少動態效果時零鏡頭震動、畫質切換及裝甲敵艦逐鍵回饋。連續擊破 10 艘大戰艦，WebGL 緩衝區維持 70 個、紋理維持 6 張。

**限制**　測試使用無頭 Chrome 與 SwiftShader，未實測實體手機幀率或喇叭聽感。

## R29 句子艦節奏平衡

- 大戰艦、句子模式的主目標，以及目標文字或整行長度達 6 字的敵艦，都視為句子艦。長度以文字計算，注音鍵數不計。戰役的單艦段落沿用原流程。
- 句子艦存活期間，一般生成與擊破補位間隔乘 **2.2**，非句子敵艦合計最多 **2 艘**，含飛彈與分裂子艦。原容量更低時仍遵守原限制。若已有超過 2 艘，先等空位，不清除現有敵艦。
- 保留原本的生成時間，最後一艘句子艦擊破或離場後立即改用原時間與容量。句子艦照常推進。

執行 `node audit/r29-sentence-pacing-verify.cjs`，無盡難度 90、日常口語、中文輸入法、關閉變體。每 50 毫秒取樣，分段記錄 6 艘一般敵艦的 5 個生成間隔。量間隔時移除一般艦，避免擊破補位或滿場干擾，另留艦 4 秒測上限。

| 渲染 | 平時 | 大戰艦在場 | 實測倍率 | 擊破後 | 在場上限實測 | 六字一般艦在場 | 六字艦離場後 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| WebGL | 0.50 秒 | 1.05 秒 | 2.10 倍 | 0.45 秒 | 2 艘 | 0.97 秒 | 0.45 秒 |
| Canvas 2D | 0.50 秒 | 1.05 秒 | 2.10 倍 | 0.45 秒 | 2 艘 | 0.97 秒 | 0.45 秒 |

兩種渲染均 PASS，console error 與 pageerror 均為 0。擊破後留艦 2 秒均達 4 艘。實測與設定倍率的差距包含逐幀取樣及無盡模式隨時間加速的影響。

`node audit/r29-shots.cjs` 以 WebGL 拍攝 4 張 1440×900 截圖，存放於 `review/r29-*.png`。截圖使用模擬連擊與結算資料，透過輸入觸發大戰艦擊破及下一發雷射，戰鬥特效圖為 41 連擊。

## R29 追加需求　結算頁與戰鬥得分

結算狀態為 `ended`。下一關與再玩一次只接受點擊或觸控，已移除 Space 提示。即使焦點停在按鈕上，Space、Enter 也不會開始下一場。簡報、主選單和輸入法原有按鍵處理保留。

回星圖、回無盡模式、頂部返回與 Esc 共用 `#leave-confirm`。按 Esc 先關閉門檻提示或稱號浮層，再按才開啟確認。彈窗內按 Esc 或「留在結算頁」會關閉彈窗，只有按「確定離開」才返回對應面板。兩個按鈕 `#leave-stay`、`#leave-go` 高度至少 48px。

### 局內計分

追加需求 B 調整 `g.score` 的擊破得分。R28 綜合分數公式、星級、內容資料、句子艦生成條件與節奏均維持原設定。原本讀取局內分數的經驗獎勵仍沿用既有公式，可能因擊破得分提高而提早達到上限。

| 艦種 | 首字分 | 每多一字 |
| --- | ---: | ---: |
| 一般戰機 | 100 | +15 |
| 巡洋艦、裝甲單位 | 240 | +25 |
| 句子艦、大戰艦、母艦 | 500 | +30 |

- `enemyBaseScore` 優先套用句子艦及母艦級距。長度取完整目標文字或整行，包含標點，不計注音按鍵數。
- 顯示基準分為 `round((首字分 + 每字加分 × max(0, 長度 − 1)) × (1 + 0.5 × D))`。無盡模式的 D 為難度滑桿值除以 100。戰役休閒、標準、極速三檔的 D 分別為 0、0.5、1。
- `flightHitScore` 採用計入本次命中後的連擊數 C。倍率為 `min(3, 1 + 0.25 × floor(C / 4))`。擊破實得分為 `round(顯示基準分 × 倍率)`，難度只計一次。未擊破命中仍為 `round(15 × 倍率)`。
- WebGL 和 Canvas 2D 共用右上角標 `.enemy-base-score` 和爆炸位置的金色飄字。飄字顯示最後一擊的實得分，不累加先前逐字得分。連鎖爆炸仍為大戰艦專屬。

### 回歸驗證

檢查 R25 至 R29 的指定腳本後，只有 R28 features、phase1、history 原本用 Space 開始下一場。三者均改成先斷言仍在結算頁，再點擊對應按鈕。原有浮層、分享、選單及輸入法測試保留。新增 result-guard 測試桌機戰役與 360×740 觸控無盡模式，scoring 透過實際輸入擊破敵艦，攔截畫布可視範圍內的 `fillText` 並核對分數增量。

| 最終重跑項目 | 結果 |
| --- | --- |
| 非 three-lib 主腳本 `node --check` | PASS |
| `python3 validate_arch_content.py` | PASS，80 句 |
| `python3 audit/content/verify_content.py` | PASS，16 主題、1,988 項、0 歧異 |
| `r25-preedit-verify.cjs` | PASS |
| `r26-endless-difficulty-verify.cjs` | PASS |
| `r27-radar-verify.cjs` | PASS |
| `r28-features-verify.cjs` | PASS |
| `r28-final-score-verify.cjs` | PASS |
| `r28-phase1-verify.cjs` | PASS |
| `r28-history-verify.cjs` | PASS |
| `r29-sentence-pacing-verify.cjs` | PASS，兩種渲染均為 2.10 倍、護航上限 2 艘，擊破後恢復 4 艘 |
| `r29-result-guard-verify.cjs` | PASS，戰役與無盡模式 |
| `r29-scoring-verify.cjs` | PASS，WebGL 和 Canvas 2D |

無盡難度 76 實測，WebGL 一般艦基準 200、7 連擊實得 250，2D 一般艦基準 159、5 連擊實得 199。兩種渲染的大戰艦均為基準 1,352、20 連擊實得 3,042。四次飄字數值均與局內分數增量一致。

全部驗證後重跑 `node audit/r29-shots.cjs`，PASS。更新 `review/r29-battle-3d.png`、`r29-battleship-fx.png`、`r29-combat-fx.png`、`r29-result-check.png`，新增 `r29-leave-confirm.png`。逐圖檢視確認兩張指定戰鬥圖均看得到角標，擊破飄字分別為 +250 與 +4182。截圖沿用模擬連擊與結算資料。

瀏覽器測試與截圖未見 console error 或 pageerror。手機使用 Chrome 觸控模擬。內嵌 three-lib 與修改前及 HEAD 的 SHA-256 一致。未 commit 或 push。
