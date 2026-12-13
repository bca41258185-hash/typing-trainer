請上網研究 NASA / ESA / STScI 公開的高畫質星空實拍影像，為一個 Three.js 網頁打字遊戲的 3D 太空「天空背景層」整理視覺設計筆記。只寫一個檔案：/workspace/typing-trainer-sky/audit/r32-nasa-sky-notes.md（繁體中文，精簡具體，約 120–200 行），不要修改其他任何檔案，不要 git 操作。

必須實際查閱並列出參考來源（標題＋網址），至少包含：
- JWST Carina Nebula "Cosmic Cliffs"（NGC 3324）
- JWST 與 Hubble 的 Pillars of Creation（M16）
- JWST Tarantula Nebula（30 Doradus）
- Hubble Ultra Deep Field 或 Hubble Legacy 星場（暗星密度）
- ISS 拍攝的地球大氣層弧光（airglow）與銀河星空照片（NASA Earth Observatory / Gateway to Astronaut Photography）
- 可加：JWST 首批影像的繞射星芒（6 尖＋2 小尖）、Hubble 的 4 尖星芒

筆記要明確抓出並給出可直接寫成程式的數值建議（顏色 hex、比例、密度分布）：
1. 星空分布與光學特性：非均勻疏密（銀河帶高斯帶狀密度、深空暗區稀疏）、亮度分級（例如冪律：約 90% 極暗微星、9% 中星、1% 亮星，只有極少數帶星芒）、黑體色溫分布（O/B 藍白 #9bb0ff~#aabfff、A/F 白 #cad7ff~#f8f7ff、G 暖黃 #fff4ea~#ffe8c8、K/M 橘紅 #ffd2a1~#ffb56c 及比例），星芒樣式（JWST 6+2 尖 vs Hubble 4 尖）、輕微閃爍。
2. 星雲結構與色彩層次：明亮電離邊緣（金琥珀/青白）＋深邃暗塵埃帶（dark dust lanes 遮擋背景星光形成縱深）＋柔和半透明氣體層次；JWST NIRCam 調色 vs Hubble SHO 調色；如何用 fbm/ridged noise、domain warp、多層 additive 與 multiply(暗塵) 合成。
3. 飄浮與動態物件：流星/微隕石細長軌跡（頻率、長度、色彩、淡出時間）、微弱光子流/高能粒子軌跡、不同視差速度的星雲碎片與星塵顆粒、速度感。
4. 構圖與可讀性：電影構圖焦點（三分法、亮區放邊角）、中央打字區保持較暗低對比（建議中央暗角 vignette 數值）、避免背景與白色字卡競爭。
5. 最後給一段「實作檢查清單」。