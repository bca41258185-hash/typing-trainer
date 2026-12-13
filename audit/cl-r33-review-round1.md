All 16 topics meet ≥200 words / ≥100 sentences, fully unique — so t198u/t199u content **is** satisfied (the verifier just can't confirm it because it's coupled to the broken arch-audit). I have everything needed. Writing the report.

# R33 CL 審核 Round 1

## 分數

| 維度 | 分數 |
|------|------|
| 1. 視覺震撼度與 3A 電影光影 | 13/20 |
| 2. 戰艦建模與 PBR 材質工藝 | 16/20 |
| 3. 物理模擬與打擊／飛行速度感 | 17/20 |
| 4. 打字可讀性與介面整合 | 13/20 |
| 5. 工程品質與效能穩定 | 13/20 |

**總分：72/100**

## 各維度扣分點（具體指出截圖中看到的問題或程式碼位置）

### 維度 1（視覺，封頂 14）
- **t200u 未實作，強制封頂 14。** 要求「真正的 Three.js 3D 互動星圖」，但 `renderMissionMap`／`starMapHTML`（index.html:5095、5197–5205）產出的是純 DOM／CSS 星圖：節點用 `left:${x}% top:${y}%` 絕對定位、捲動時以 `--drift`（5214–5216）做 2D 視差，`mapNodeArt` 畫 SVG。全程沒有 WebGL 場景、沒有 Raycaster 推鏡、沒有能量航線粒子流、沒有離場釋放 context 的邏輯。grep 到的 `Raycaster` 全部落在壓縮後的 `#three-lib`（line 1021），非自寫星圖。要求的 `review/r33-campaign-3d.png`／`r33-campaign-3d-phone.png` **根本不存在**，顯示此功能未開發。
- 正面：後製管線是真的——`WebGLRenderTarget` 多級 bloom（index.html:12041–12072，`bloomLevels>=2`）、HalfFloat HDR 並在不支援時降級 UnsignedByte（11978、12048）、`ACESFilmicToneMapping`（11218/12072）、`PMREMGenerator`（9803）、環帶行星與環陰影、恆星繞射星芒、星雲 vapor shader。`review/r33-combat-fx.png`、`r33-battleship-fx.png` 的構圖與光影確實明顯超越 R32（`review/r32-nasa-*`）。封頂內給 13。

### 維度 2（建模／PBR）
- 主角艦建模紮實（分層艦體、機翼、雙引擎噴焰、暖色點綴），護盾用自寫 shell shader 並有受擊漣漪（`shieldImpact` 9872–9892、`updateShield` 11343），玻璃用 `MeshPhysicalMaterial`（10061），裝甲以 `onBeforeCompile`（10953）做程序紋理。
- 扣分：敵方小艦（`r33-battle-3d.png`、`r33-keystroke-fx.png` 中左右兩側的小楔形艦）細節明顯偏低、金屬反光弱，仍有輕微積木感；大戰艦六角護盾盤（`r33-battleship-fx.png`）質感不錯但艦體本體偏簡。-4。

### 維度 3（物理／打擊感）
- **t197u 兩項皆實作且測試 PASS。** (a) 多艦編隊：`formation()`（6485–6505）用 `Intl.Segmenter` 切詞、`clamp(ceil(len/6),2,5)` 拆 2–5 段、末段 role=`旗艦`、其餘 `護衛`，逐段擊破（`r33-squadron.png` 顯示「旗艦 3/3」「護衛 2/3」字卡與旗艦壓軸）。(b) 每鍵回饋：`feedback.shots++`（7049）、曳光彈 tracer（11086–11094）、槍口閃光＋後座力（recoil 11498/11856、`muzzleSide`）、護盾漣漪（`feedback.ripples++` 9892）、火花池（9247）、受擊力矩與音效，`audit/r33-squadron-feedback-verify.cjs` 對 IME 與 raw 兩路皆驗證 shots/ripples/tracers 每鍵 +1、碎片 8–16、角衝量>0，摘要 `r33-squadron-feedback 0`（PASS）。
- 物理引擎為真實剛體：固定步長 1/120＋累加器 substeps（11738–11821）、慣量張量、`moment/torque`、陀螺項 `w×(I·w)`（11781）、角阻尼、四元數積分、定點衝量（11763–11767）、鏡頭 chase 剛體彈簧。`audit/r33-engine-verify.cjs` 驗證撞擊後玩家/敵艦角速>0.05、靜止後歸零、碎片池 8–16 且回收歸零，摘要 `r33-engine 0`（PASS）。`r33-explosion-debris.png` 可見剛體碎塊四射、warp 條紋高速穿梭感明確。-3（敵艦受擊後位移手感可再更有重量）。

### 維度 4（可讀性／UI，封頂 14）
- **t201u 未實作，強制封頂 14。** 要求走勢圖「只顯示同模式同難度並標示於標題、紀錄頁可篩選」，但 `renderSortieTrend` 在結算頁（index.html:7637）與紀錄頁（5670）都直接吃 **完整** `sortieHistory()`，**完全沒有依 mode／difficulty 過濾**；標題固定為「出擊趨勢」（5609），下拉選單只是指標切換（綜合分數／各軸），既無模式難度標示、紀錄頁也無篩選控制。`review/r33-result-check.png` 的走勢標題印證：只有「出擊趨勢」+「綜合分數」下拉，看不到模式／難度。
- 正面：字卡、注音、基準分徽章（`+179`/`+200`）、得分飄字（`+4182`）、編隊字卡的目前段高亮與「你打的」比對、麵包屑導覽、結算離開確認（`r33-result-check.png`）都清晰不刺眼，手機版（`r33-home-phone.png`、`r33-battle-3d-phone.png`）排版正常。封頂內給 13。

### 維度 5（工程品質）
- **全套測試未全綠：`/tmp/r33-sum.txt` 顯示 `FAIL=1`。** 失敗項為 `audit/content/verify_content.py`（實測 exit 1：`Missing required common chars: 仰勒囪墩…` 與 `HOMOPHONE_GEN does not match…`）。
- **連帶缺陷：`audit/r33-sentence-bank-verify.cjs` 架構耦合錯誤。** 它在第 7 行先 `execFileSync` 跑 `verify_content.py`，該腳本一掛整個驗證就在進瀏覽器檢查「游戲題庫 ≥100 句／≥200 詞／不重複袋」前就 throw（`r33-sentence-bank 1 retry=1`）。也就是 t198u/t199u 的官方驗證**永遠無法完成**。
- 持平說明：我直接核對 `audit/content/topics/*.json`，16 個主題 words 203–241、sentences 105–121、全部去重無重複（TOPICS_OK），故 **t198u/t199u 的內容其實達標**，問題純粹出在 arch-content 稽核腳本與驗證器的耦合，而非題庫本身。
- 正面：離線單檔（`ext_refs 0`）、`#three-lib` 未變（`threelib_same True`）、物件池不洩漏（engine test 60 連殺＋resize 後 textures/geometries 不漲，PASS）、2D／low 降級測試 PASS、`shots 0`。扣分集中在「驗證套件呈紅、t198/t199 無法被自動確認」。-7。

## 下一輪必須修正的改進建議（依優先順序）

1. **實作 t200u 真 3D 戰役星圖（維度 1 解封的關鍵）。** 用既有 Three.js：3D 星體／軌道基地 InstancedMesh、三種狀態材質、能量航線 `Points` 粒子流、星雲 additive glow、`OrbitControls` 風格拖曳＋巡航、`Raycaster` hover 高亮與點選推鏡，保留現有 DOM 按鈕與鍵盤操作做無障礙層，低畫質時回退現有 2D 星圖，離場時 `dispose()` 幾何／材質／RT 並釋放 context。補拍 `review/r33-campaign-3d.png`、`r33-campaign-3d-phone.png`。
2. **修 `verify_content.py`（解除 FAIL=1）。** 補齊 `audit/content/common_chars.txt` 缺的 `仰勒囪墩憩揮昇泵畸盥盲矽窪罩翼腱裁謄貯釘鈣鍰鏽` 於正確位置，並讓 `HOMOPHONE_GEN` 依 common-character 順序的同調組對齊；讓此腳本 exit 0。
3. **解耦 t198/t199 驗證。** 把 `r33-sentence-bank-verify.cjs` 的 arch-content 稽核拆成獨立步驟（或先跑瀏覽器題庫檢查再跑 content 稽核），確保游戲題庫的 ≥100 句／≥200 詞／不重複袋能被獨立確認為 PASS；順便補驗每主題 `flagshipLine` 旗艦長句 ≥100 的實際通過數。
4. **實作 t201u 走勢過濾（維度 4 解封）。** `renderSortieTrend` 以「當前結算的 mode＋difficulty」過濾 `sortieHistory()`，標題改為「出擊趨勢 · <模式> · <難度>」；紀錄頁加模式／難度篩選下拉，並在 `review/r33-result-check.png` 重拍驗證標題。補 `audit/r33-trend-filter-verify.cjs`（目前缺檔）。
5. **提升敵方小艦與大戰艦艦體建模／PBR**（維度 2）：敵艦增加面數與法線細節、金屬 roughness/metalness 分佈、引擎自發光，縮小與主角艦的質感落差。
6. 微調受擊物理重量感：敵艦被擊中時加入更明顯的後退位移與二段式抖動衰減，讓「擊中」比目前更有頓挫。

## 一句話總評
R33 的即時圖形管線、剛體物理與逐鍵打擊回饋已達準 3A 水準且有測試背書（t197u 完整落地），但三項勇志追加需求打了折——t200u 3D 星圖完全沒做、t201u 走勢過濾沒做、加上 arch-content 稽核讓全套測試呈紅並卡死 t198/t199 的自動驗證，封住了維度 1／4／5 的上限。

SCORES: v=13 m=16 p=17 r=13 e=13 total=72
