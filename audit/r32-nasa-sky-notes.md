# R32 — NASA/ESA/STScI 實拍星空視覺設計筆記（Three.js 太空天空背景層）

> 目的：以 NASA / ESA / STScI 公開高畫質實拍影像為依據，整理可直接寫成程式的視覺數值。
> 範圍：僅本筆記，不改動其他檔案。所有 hex 皆為 sRGB、未做額外 gamma 處理的參考值。

---

## 0. 參考來源（實際查閱）

- **JWST「Cosmic Cliffs」NGC 3324（Carina）** — ESA/Webb, "Cosmic Cliffs in Carina (NIRCam)"：https://www.esa.int/ESA_Multimedia/Images/2022/07/Cosmic_Cliffs_in_Carina_NIRCam
- **Cosmic Cliffs 科學說明** — NASA Science SVS："The Webb Space Telescope Studies the Cosmic Cliffs in NGC 3324"：https://science.nasa.gov/svs/the-webb-space-telescope-studies-the-cosmic-cliffs-in-ngc-3324-2/
- **JWST Pillars of Creation（M16, NIRCam）** — NASA Science："Pillars of Creation (NIRCam Image)"：https://science.nasa.gov/asset/webb/pillars-of-creation-nircam-image/
- **Hubble vs Webb Pillars 並排** — ESA："Hubble and Webb showcase the Pillars of Creation (side by side)"：https://www.esa.int/ESA_Multimedia/Images/2022/10/Hubble_and_Webb_showcase_the_Pillars_of_Creation_side_by_side
- **JWST Tarantula Nebula（30 Doradus, NIRCam）** — NASA Science："Tarantula Nebula (NIRCam Compass Image)"：https://science.nasa.gov/asset/webb/tarantula-nebula-nircam-compass-image/
- **Hubble Ultra Deep Field / XDF** — NASA Science："Hubble's Deep Fields"：https://science.nasa.gov/mission/hubble/science/universe-uncovered/hubble-deep-fields/ ；"Hubble Goes to the eXtreme"：https://science.nasa.gov/missions/hubble/hubble-goes-to-the-extreme-to-assemble-farthest-ever-view-of-the-universe/
- **ISS 大氣弧光＋銀河** — NASA Earth Observatory："The Galaxy Next Door"（ISS073-E-1198989，airglow 黃/綠/紅層）：https://science.nasa.gov/earth/earth-observatory/the-galaxy-next-door/ ；ESA："Milky Way and Earth's airglow from the Space Station"：https://www.esa.int/ESA_Multimedia/Images/2023/11/Milky_Way_and_Earth_s_airglow_from_the_Space_Station ；原始太空人照片庫 Gateway to Astronaut Photography：https://eol.jsc.nasa.gov/
- **JWST 繞射星芒（6+2 尖）成因** — Universe Today："Wondering About the 6 Rays…"：https://www.universetoday.com/articles/wondering-about-the-6-rays-coming-out-of-jwsts-test-image-heres-why-they-happen ；Wikipedia "Diffraction spike"：https://en.wikipedia.org/wiki/Diffraction_spike
- **恆星色溫→RGB** — Harre & Heller (2021) "Digital color codes of stars"：https://onlinelibrary.wiley.com/doi/10.1002/asna.202113868 ；Mitchell Charity "What color are the stars"：http://www.vendian.org/mncharity/dir3/starcolor/
- **Hubble SHO 窄頻調色參考** — PhotographingSpace "The Thing with Colors in Astrophotography"：https://www.photographingspace.com/ap-color/

---

## 1. 星空分布與光學特性

### 1.1 非均勻疏密（不可用均勻隨機）
- 背景星數：以 1920×1080 視野計，總數 **1800–2500 顆** 點星（深空暗區下限、含銀河帶上限）。
- 空間分布 = **銀河帶（高斯帶狀）＋ 全域泊松底噪**：
  - 沿畫面對角線定一條銀河帶軸，帶內密度用高斯：`density = exp(-(d/σ)²)`，`σ ≈ 0.18 * 畫面高`，帶中心密度約為暗區 **4–6×**。
  - 其餘以均勻泊松撒點，但再乘一層低頻 fbm（scale ≈ 3）製造「成團/空洞」，避免機械均勻。
  - 保留 1–2 塊明顯 **深空暗區**（密度降至 0.2×），對應 HUDF 那種「黑底疏散」觀感（HUDF 全幅逾 1 萬星系但極暗）。

### 1.2 亮度分級（冪律）
- 分佈：**≈90% 極暗微星、≈9% 中星、≈1% 亮星**，星芒只給最亮的 **約 0.3–0.5%**。
- 建議尺寸/亮度（point size px、alpha）：
  - 極暗：size 0.6–1.2，alpha 0.15–0.4
  - 中星：size 1.2–2.2，alpha 0.4–0.75
  - 亮星：size 2.2–4.0，alpha 0.8–1.0（+ bloom）
- 亮度抽樣用冪律：`b = pow(rand, 3.0)`（偏暗），再映射到上面區間。

### 1.3 黑體色溫分布（主序星代表色，sRGB hex）
| 類 | 溫度(K) | 代表 hex | 觀感 | 建議比例 |
|----|---------|----------|------|----------|
| O/B | 10k–40k | `#9bb0ff` → `#aabfff` | 藍白 | 8% |
| A/F | 6k–10k | `#cad7ff` → `#f8f7ff` | 冷白/純白 | 22% |
| G | 5k–6k | `#fff4ea` → `#ffe8c8` | 暖黃 | 30% |
| K | 3.9k–5k | `#ffd2a1` → `#ffc488` | 橘黃 | 28% |
| M | 2k–3.9k | `#ffb56c` → `#ffcc6f` | 橘紅 | 12% |
- 實作：先抽類別（上表機率），再在該類兩端 hex 間 `lerp` 取隨機中間值，avoid 全部同色。
- 注意（來自 Harre 2021）：真實早型星(O/B/A)比純黑體更偏藍、紅通道更低；K 型最接近黑體。亮星可略提飽和。

### 1.4 星芒（diffraction spikes）
- **JWST 樣式＝6 大尖 + 2 小尖（共 8 尖）**：6 尖來自六角鏡、互成 60°；2 條水平小尖來自次鏡支架。只給最亮藍白星。
  - 6 尖長度 = 星半徑 **6–10×**，2 小尖 = 6 尖的 **0.35–0.5×**；尖端向外線性淡出、中心加十字 glow。
- **Hubble 樣式＝4 尖**（90° 十字，來自次鏡四支架），用於另一種「舊派」亮星點綴。
- 建議：JWST 6+2 當主（科幻感強），Hubble 4 尖少量混用。星芒用 additive sprite 疊加，不要每顆都加（過曝且廉價感）。

### 1.5 輕微閃爍（twinkle）
- 僅中/亮星：`alpha *= 0.85 + 0.15*sin(t*speed + phase)`；`speed` 每星隨機 0.5–2.0 Hz，`phase` 隨機。極暗星不閃（避免雜訊感）。顏色不閃、只閃亮度。

---

## 2. 星雲結構與色彩層次

### 2.1 兩套調色（對應兩種來源觀感）
- **JWST / NIRCam 近紅外觀感（Cosmic Cliffs / Pillars / Tarantula）**：金琥珀→橘紅塵埃 + 青白電離邊緣 + 黑色鏤空腔。代表色：
  - 明亮電離邊緣（金琥珀）：`#ffb24d`、`#ffd79a`
  - 青白高能邊界/恆星簇（Tarantula 中央藍）：`#bfe6ff`、`#9fd0ff`
  - 塵埃主體：`#c6702e`、`#8a3f1e`、暗塵 `#2a1206`
  - 鏤空腔/底：近黑 `#0a0608`
- **Hubble / SHO 窄頻觀感（Pillars 經典）**：SII→紅、Hα→綠/金、OIII→藍/青。高對比金藍：
  - 金/琥珀（S 主導）：`#e8a24b`、`#caa23f`
  - 青藍（OIII）：`#2e8fb0`、`#1f6f9c`、`#64c8d2`
  - 綠金過渡（Hα）：`#9ab84e`（少量，避免整片綠）

### 2.2 結構層次（由亮到暗，決定縱深）
1. **明亮電離邊緣**：薄而亮的勾邊，沿星雲與腔體交界，additive，最高飽和。
2. **柔和半透明氣體**：大面積低飽和暈，multiply/normal 混合，alpha 0.1–0.3。
3. **暗塵帶（dark dust lanes）**：**用 multiply 壓暗**背景星與氣體，形成前景遮擋→縱深關鍵（Pillars 的立體感來源）。暗塵不是黑色實心，而是 0.55–0.8 的乘法遮罩。

### 2.3 程序化合成（noise 配方）
- 基礎雲形：**fbm**（5–6 octave，lacunarity 2.0，gain 0.5）。
- 絲狀/脊狀邊緣：**ridged noise** `1 - abs(fbm)` 做電離邊緣與塵埃纖維（Tarantula「蜘蛛腳」纖維感）。
- **domain warp**：`fbm(p + K*fbm(p + ...))`，`K ≈ 0.3–0.6`，製造翻騰、非對稱的真實雲團。
- 合成順序：`背景星 → (multiply 暗塵遮罩) → (normal 柔和氣體) → (additive 亮邊緣) → bloom`。
- 顏色不要線性插值整張：用 noise 值查 **colour ramp（LUT）**，把低值→暗塵、中值→塵埃主體、高值→金琥珀/青白邊緣。
- 只放 **1 大 + 1~2 小** 星雲，偏畫面邊角（見第 4 節構圖），中央留暗。

---

## 3. 飄浮與動態物件

### 3.1 流星 / 微隕石軌跡
- 頻率：隨機 **每 6–14 秒 1 條**（泊松），尖峰時可短暫群發 2–3 條。
- 外觀：細長頭亮尾淡，長度為畫面寬 **8%–20%**，頭寬 1.5–2.5px，尾部拖尾衰減（指數）。
- 色彩：頭白偏藍 `#ffffff`→`#cfe4ff`，尾部轉暖 `#ffd9a0`→透明（高速摩擦感）。
- 生命週期：劃過 **0.4–0.9s**，淡出 0.2s；角度大多接近水平/對角，略帶隨機。

### 3.2 微弱光子流 / 高能粒子軌跡
- 極細（<1px）、低 alpha（0.1–0.25）短線段，沿單一主方向緩慢漂移；數量 30–60，當「空間介質」氛圍，不搶眼。
- 偶發高能粒子：短而亮的青白閃點 `#aee4ff`，壽命 0.15s。

### 3.3 視差多層（parallax）
- 分 **3–4 層**，遠→近速度比約 `1 : 2 : 3.5 : 6`：
  1. 深空星雲（最慢，近乎靜止，0.1–0.2 px/s）
  2. 背景微星（0.3 px/s）
  3. 星雲碎片/中星（0.8 px/s）
  4. 前景星塵顆粒（最快，2–4 px/s，略帶景深模糊/較大）
- 速度感：整體朝單一方向緩慢平移（如太空飛行），前景顆粒可加極微徑向發散（朝畫面外）強化「向前飛」。
- 遊戲狀態耦合：打字 combo/速度高時，可把各層速度乘 1.2–1.6、流星頻率提高，製造加速感。

---

## 4. 構圖與可讀性

- **三分法**：星雲亮區、亮星團放在 4 個三分交點附近或邊角，**不放正中**（參考 Cosmic Cliffs 亮區偏下、Tarantula 亮團偏中但四周留暗腔）。
- **中央打字區保持暗、低對比**：中央約 45%–55% 寬高維持近黑低飽和，確保白色字卡對比。
- **中央暗角 vignette（建議數值）**：
  - 徑向遮罩：中心 alpha 0（全透）、邊緣不壓；但針對打字區另加一層 **中央柔暗罩**：中心疊 `rgba(2,4,10,0.35–0.5)`，半徑 = 畫面短邊 0.35，羽化 0.25。
  - 四角 vignette：`smoothstep` 從 r=0.6 起壓暗至角落 ×0.4 亮度。
- **避免與白字競爭**：背景亮區亮度上限壓在字卡亮度的 ~60% 以下；字卡後方若恰逢亮星雲，動態降其 alpha 或加局部暗罩（contrast guard）。
- 整體色溫：背景偏冷藍黑（`#05070f` 基底），讓暖金星雲與白字各自突出；避免大面積高飽和填滿全屏。
- 動態不過載：任一時刻螢幕上明顯動的元素（流星+前景顆粒）控制在視覺可忽略程度，閱讀時不分心。

---

## 5. 實作檢查清單

- [ ] 背景星以「銀河高斯帶 + 泊松底噪 + 低頻 fbm 成團」生成，非均勻隨機；保留 1–2 塊深空暗區。
- [ ] 星亮度走冪律（≈90/9/1），僅最亮 0.3–0.5% 加星芒。
- [ ] 星色依 O/B/A/F/G/K/M 比例抽樣，兩端 hex 間 lerp（參照 §1.3 表）。
- [ ] 星芒：JWST 6+2 尖為主、Hubble 4 尖少量；additive，僅亮星。
- [ ] 中/亮星輕微 twinkle（只閃亮度 0.85–1.0），極暗星不閃。
- [ ] 星雲：fbm + ridged + domain warp；colour ramp LUT；暗塵用 multiply 做遮擋縱深。
- [ ] 提供 JWST 近紅外 與 Hubble SHO 兩套色票，至少實作一套（建議 JWST 金琥珀×青白）。
- [ ] 星雲只放 1 大 +1~2 小、置於邊角，中央留暗。
- [ ] 流星（6–14s/條，0.4–0.9s，頭白尾暖）、微弱光子流、前景星塵顆粒。
- [ ] 3–4 層視差（速度比 1:2:3.5:6），整體單向緩移 + 前景微徑向發散。
- [ ] 中央暗角/柔暗罩（center `rgba(2,4,10,0.4)`、r≈0.35、四角 ×0.4）確保白字對比。
- [ ] contrast guard：字卡後若遇亮區自動局部壓暗。
- [ ] 基底冷藍黑 `#05070f`；亮區亮度 ≤ 字卡 ~60%。
- [ ] 效能：點星用單一 Points/BufferGeometry + shader；星雲用少量全屏/大 quad 的 fragment shader 或預烘培貼圖，避免逐幀重算 fbm 過重。
