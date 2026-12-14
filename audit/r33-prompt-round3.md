# R33 Round 3 — Codex 實作任務

工作目錄 /workspace/typing-trainer-r33（分支 r33-aaa-engine，HEAD = 8c41cbf，Round 2 已 commit）。先完整閱讀 audit/r33-prompt-round2.md（鐵律、前置保護、六大必做項目全部仍然有效，不可倒退）與 audit/cl-r33-review-round2.md（CL Round 2 審核 86/100：v16 m17 p18 r17 e18）。目標：下一次 CL 審核總分 ≥90，五項各 ≥16，全套驗證 FAIL=0。

## 鐵律（重申）
- 不可修改 <script id="three-lib"> 區塊（SHA-256 ee1dee8f006aab2614df687df0968337b2d3a699413536f79717a84f4829e973）。無外部引用。不要 git commit / push。不要產生要提交的 __pycache__/.pyc。
- 伺服器 http://127.0.0.1:8771/index.html（已在跑；若沒有請背景啟動 python3 -m http.server 8771 --bind 127.0.0.1 -d /workspace/typing-trainer-r33）。
- 熱修成果不可倒退：長句 14–17 字（≤18）、上方固定單一長句框三態高亮＋注音＋「你打的」列＋IME 選字可見、艦上不顯示文字、目標鎖定準星與導引光束。

## 本輪依 CL 建議修正（依優先順序）
1. 拉齊小型敵艦與碎片做工（維度 2）：左右小楔形敵艦/攔截機增加面數與造型層次（機身分段、進氣口、翼尖、座艙）、法線/程序細節、metalness/roughness 分佈、引擎自發光與小窗燈；把擊破碎片從紅色立方體換成帶裝甲斷面的不規則殼片（沿用 fractureCapital 的三角面分段邏輯縮小化、外殼材質沿用艦體、斷面發熱橘光漸冷），維持物件池化與不洩漏。
2. 戰鬥天幕明顯區隔 R32（維度 1）：依主題/關卡（或 sector）切換不同星雲色調與不同行星（例如氣態巨行星、冰行星、岩石帶雙星、黑洞吸積盤之一等，至少 4 種組合，程序生成、離線），而不是全場同一顆土星環行星；巨艦場景加輕量 god-rays（後製徑向光散射）或景深感，並加速度相關的徑向模糊（低畫質關閉）。
3. 降低戰鬥畫面視覺競爭（維度 1＋4）：非鎖定目標的視覺元素（攻擊讀數、遠處標記等）降亮/降層級；淡化遠處 warp 條紋密度；碎片顏色不要用刺眼純紅；讓固定長句框與當前目標恆為視覺主角。（注意：艦上本來就不能有文字。）
4. 強化巨艦受擊頓挫（維度 3）：旗艦被打斷段落或中彈時加入兩段式輕微後退位移＋艦體二段抖動衰減（幅度仍小，維持「巨大、穩重」）；高速穿梭補速度相關徑向模糊。
5. 工程可維護性（維度 5）：在 index.html 加清楚章節註解錨點（例如 /* ==== §POSTFX ==== */、§PHYSICS、§ATLAS、§SHIPS、§ATTACKS、§CONTENT），並讓 r33-verify.sh 自己處理 playwright 路徑（lib.cjs 已有 fallback，確認在 verify.sh 中註明/設定 PLAYWRIGHT_MODULE 可選）。
6. 為新功能補驗證：擴充既有 audit（例如 r33-engine 或新增 audit/r33-round3-verify.cjs，並加入 r33-verify.sh 清單）檢查：小艦面數/材質參數達標、碎片為非方塊殼片且池化回收、至少 4 種天幕組合會依主題切換、2D 降級正常、資源不成長。

## 截圖
重拍 audit/r33-shots.cjs 全部截圖，新增 review/r33-backdrop-variants.png（可拼接 2x2 或擇一代表）與 review/r33-small-ship-detail.png（小型敵艦近景）、review/r33-debris-shards.png（新碎片）。用 Read 親自打開確認畫面確實改善（小艦不再積木感、碎片不是紅方塊、天幕和 R32 review/r32-nasa-combat-fx.png 明顯不同、畫面不雜亂、長句框與你打的列可見）。

## 完成條件
- bash audit/r33-verify.sh 最後 FAIL=0。
- 寫 audit/codex-r33-round3.md：完成項目、程式碼位置、驗證結果、已知限制。
