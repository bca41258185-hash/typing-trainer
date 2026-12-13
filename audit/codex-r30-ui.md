# R30 艦橋首頁與導覽

基準為本機 `11ecc54`。遊戲仍只有 `index.html`，插圖和圖示使用內嵌 SVG。直接以 Chrome 離線開啟本機檔案，走訪星圖、紀錄、設定及無盡模式並啟動 2D 出擊，除文件本身外沒有其他請求，也沒有主控台或頁面錯誤。

## 導覽與功能

- 主導覽固定提供首頁總覽、戰役星圖、無盡模式、飛行員紀錄和設定，目前分區以亮色底線及 `aria-current="page"` 標示。手機將麵包屑縮為目前位置。出擊中收起主導覽，保留暫停與無盡結算。
- 首頁四卡提供各功能說明與入口。戰役另有 Enter 快捷鍵，可直達建議關卡簡報。無盡模式顯示輸入方式、主題、難度、時間與速度目標，保留 16 個主題和混合選項。
- 設定頁顯示無盡預設輸入、顯示模式、戰役難度、畫質與提示。音效開關位於右上角。戰役輸入仍由關卡決定，2D 切換從下一次出擊生效，網址指定 `?renderer=2d` 時固定使用 2D。
- 設定完成後回到來源頁，單局詳情返回飛行員紀錄，戰役簡報返回星圖。結算頁的主導覽、麵包屑、返回和 Esc 共用 `#leave-confirm`，取消保留結算，確定後前往所選目的地。

## 驗證

既有驗證腳本與斷言均未修改。使用本機 Chrome 和 Playwright，WebGL 以 SwiftShader 執行，手機以 390×844 觸控視窗模擬。

| 檢查 | 結果 | 範圍 |
| --- | --- | --- |
| `node --check` | PASS | 抽出唯一非 three-lib 程式碼，另檢查導覽及截圖腳本 |
| `python3 validate_arch_content.py` | PASS | 80 句 |
| `python3 audit/content/verify_content.py` | PASS | 16 主題、1,988 項、1,822 字、223 個覆寫，零分歧 |
| `audit/r25-preedit-verify.cjs` | PASS | 組字與輸入定位 |
| `audit/r26-endless-difficulty-verify.cjs` | PASS | 難度滑桿、速度與敵艦 |
| `audit/r27-radar-verify.cjs` | PASS | 雷達、最佳紀錄、放棄、重新載入與分享 |
| `audit/r28-features-verify.cjs` | PASS | 主題、長句艦、提示與結算操作 |
| `audit/r28-final-score-verify.cjs` | PASS | 綜合分數公式、舊紀錄與離線 PNG |
| `audit/r28-phase1-verify.cjs` | PASS | 無上限分數、星級稱號、門檻提示及 Enter |
| `audit/r28-history-verify.cjs` | PASS | 歷史、單局詳情、24 小時制趨勢和分級浮層 |
| `audit/r29-sentence-pacing-verify.cjs` | PASS | 句子艦出場頻率 |
| `audit/r29-result-guard-verify.cjs` | PASS | Space、Enter、Esc、結算停留及確認離開 |
| `audit/r29-scoring-verify.cjs` | PASS | 困難敵艦、基準分角標及擊破飄字 |
| `audit/r30-ui-nav-verify.cjs` | PASS | 四卡直達、目前頁、返回、設定、結算目的地與顯示模式 |
| `audit/r29-shots.cjs` | PASS | 產生下列八張截圖 |

R30 導覽驗證涵蓋 1440×900、390×844，兩種尺寸均跑 WebGL 與 Canvas 2D。各組均符合 `scrollWidth <= clientWidth`，未發現 console error 或 pageerror。初測發現放棄戰役後直接開啟紀錄頁會被攔截，且手機結算趨勢圖底部超出視窗約 11 像素。已區分放棄戰役的直接網址跳轉、縮減手機結算間距，並重跑驗證。

完整回歸中，R28 features 曾在第 12.5 秒未見預期的大戰艦。當時畫面有一艘巡洋艦和兩艘分裂子艦，超過既有的兩艘護航艦限制。另一次手機 WebGL 測試在第 4 秒找不到符合篩選條件的一般敵艦，無法讀取其寬度。此測試使用隨機敵艦，固定時間點的取樣有間歇失敗風險。保留原始出場規則及斷言，原腳本完整重跑通過。

以 Git 基準檔逐位元組比對完整 `<script id="three-lib">` 區塊，內容相同。SHA-256 為 `ee1dee8f006aab2614df687df0968337b2d3a699413536f79717a84f4829e973`。

## 截圖檢查

逐張檢視 `review/` 的八張 PNG，未見破圖、文字互相遮擋或控制項裁切。

| 檔案 | 檢查重點 |
| --- | --- |
| [r29-ui-home.png](../review/r29-ui-home.png) | 桌機四卡同列，關卡與星球插圖分開 |
| [r29-ui-home-phone.png](../review/r29-ui-home-phone.png) | 五個導覽入口及四張卡片均在首屏內 |
| [r29-ui-endless.png](../review/r29-ui-endless.png) | 主題已選日常口語，難度和出擊操作可見 |
| [r29-battle-3d.png](../review/r29-battle-3d.png) | 立體航道、敵艦字牌與分數角標 |
| [r29-combat-fx.png](../review/r29-combat-fx.png) | 光束、爆炸和 +4182 飄字 |
| [r29-battleship-fx.png](../review/r29-battleship-fx.png) | 長句、進度、注音與護航艦 |
| [r29-result-check.png](../review/r29-result-check.png) | 雷達、綜合分數、分享和趨勢 |
| [r29-leave-confirm.png](../review/r29-leave-confirm.png) | 留在結算頁及確定離開按鈕清楚可讀 |
