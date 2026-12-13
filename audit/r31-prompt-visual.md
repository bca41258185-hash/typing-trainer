R31 寫實 PBR 光影材質＋3A 級絢爛深空升級（基準：本機 commit e8e9637，已通過全部驗證，含 R29 與 R30）。使用者原話：「其實我希望畫面再有寫實的光影材質，更加絢爛，像穿梭於 3A 大作的太空之中。」

嚴格守則：
- 絕對不可修改 <script id="three-lib">（整段 SHA-256 必須仍為 ee1dee8f006aab2614df687df0968337b2d3a699413536f79717a84f4829e973）。Three.js 版本為 r149，只用其內建能力。
- 維持單一離線 index.html，零外部網路請求／CDN／外部貼圖；所有貼圖用 Canvas 程序化生成。
- 不要 git commit、不要 git push。
- 完整保留所有 R28／R29／R30 功能（無上限綜合分數、星級前綴戰艦稱號、? 門檻提示、結算頁 Space/Enter 不跳下一場與 #leave-confirm 離開確認、句子艦降頻、困難敵艦高分與基準分角標／擊破得分飄字、R30 艦橋首頁與五入口頂部導覽、飛行員紀錄、16 主題、?renderer=2d 降級、低畫質設定）。既有 DOM id/class 保留；不可放寬任何既有驗證斷言。

升級重點：
1. 電影級渲染管線與環境反射：renderer 改用 THREE.ACESFilmicToneMapping（合理 toneMappingExposure，約 0.9–1.15 依實際畫面調整）與 THREE.sRGBEncoding，確認畫面不發灰、對比飽滿；用程式生成深空星雲＋恆星主光的程序化環境（例如建一個小型 envScene 或 equirect CanvasTexture），經 THREE.PMREMGenerator 產生 scene.environment，讓金屬戰艦有星空／恆星鏡面反射與冷暖邊緣高光。燈光：恆星主方向光（暖金白，方向與遠景恆星一致）＋星雲冷青補光＋遠端洋紅／紫羅蘭逆光 rim light。
2. 程序化 PBR 金屬裝甲材質：CanvasTexture 只生成一次並快取共用：map（裝甲分縫、風化塗裝）、bumpMap 或 normalMap（接縫、鉚釘凹槽）、roughnessMap（拋光與消光分區）、emissiveMap（能量管線、駕駛艙窗格微光）。升級玩家戰艦與戰機／巡洋艦／大戰艦材質為 MeshStandardMaterial／MeshPhysicalMaterial（高 metalness、適度 roughness、駕駛艙罩 clearcoat 反光、分段引擎噴口內部發光與動態羽流光暈）。艦體細節加強但幾何輕量：主翼能量導流槽、引擎進氣口、大戰艦多段裝甲＋旋轉／脈動六角護盾 ShaderMaterial（Fresnel 邊緣發光＋命中漣漪）。低畫質模式自動降級（較小貼圖、關閉部分層）。
3. 3A 級絢爛深空場景：
   - 遠景主恆星＋多層柔和光暈＋細長十字星芒＋微弱鏡頭光斑（sprite/additive），作為主光方向來源。
   - 寫實大氣層行星：程序化帶狀雲層／地表細節紋理，外層 ShaderMaterial Fresnel 大氣散射（向光面亮、背光面深、邊緣青藍大氣光），透明度有層次的行星環。
   - 多層體積感星雲與星塵（深藍黑基底＋電光青、紫羅蘭、金琥珀雲氣、微塵、不同色溫亮度星點），有縱深與速度感。
   - 戰鬥光影：雷射內核白亮＋外層色光暈；命中瞬間短暫點光源閃光照亮裝甲（點光源用小型池，數量固定，避免 shader 重編譯）；多層火焰／電漿／碎片／衝擊波爆炸；高連擊躍遷光流與微弱邊緣輝光。
   - 務必確保敵艦字卡、注音、基準分角標、得分飄字與 UI 文字依然清晰、對比足夠、不刺眼、不被遮擋（必要時給字卡加深色半透明底與陰影，泛光不得壓過字卡）。
   - 效能與記憶體：程序化貼圖與材質快取共用；特效物件池化，不洩漏幾何／材質（renderer.info.memory.geometries/textures 在長時間戰鬥中不應持續成長）；低畫質與 ?renderer=2d 正常。

驗證：
- 新增 audit/r31-visual-verify.cjs（風格參考 audit/r30-ui-nav-verify.cjs 與 audit/lib.cjs）：檢查 WebGL 模式下 renderer.toneMapping===ACESFilmic、outputEncoding===sRGB、scene.environment 存在、玩家／敵艦材質為 Standard/Physical 且帶 map 與 roughnessMap/emissiveMap、主恆星／行星大氣／星雲物件存在；戰鬥一段時間後 renderer.info.memory 幾何/貼圖數量不持續增長（有上限）；低畫質模式與 ?renderer=2d 可正常進戰鬥；無 console error/pageerror。可在 window 上暴露必要的 debug 鉤子（僅讀取用）。
- 新增 audit/r31-shots.cjs，產生 review/r31-home.png（1440×900）、review/r31-home-phone.png（390×844）、review/r31-battle-3d.png、review/r31-combat-fx.png（射擊命中爆炸瞬間）、review/r31-battleship-fx.png（大戰艦與護盾）、review/r31-result-check.png（結算頁與離開確認視窗）。參考 audit/r29-shots.cjs 的做法（固定亂數種子、隱藏 #flight-debug）。
- 全部重跑且必須 PASS：非 three-lib script 的 node --check、python3 validate_arch_content.py、python3 audit/content/verify_content.py、node audit/r25-preedit-verify.cjs、r26-endless-difficulty-verify.cjs、r27-radar-verify.cjs、r28-features-verify.cjs、r28-final-score-verify.cjs、r28-phase1-verify.cjs、r28-history-verify.cjs、r29-sentence-pacing-verify.cjs、r29-result-guard-verify.cjs、r29-scoring-verify.cjs、r30-ui-nav-verify.cjs、r31-visual-verify.cjs，並跑 audit/r31-shots.cjs 產生截圖。
- 自行檢視截圖確認金屬光影、行星大氣、星雲耀斑明顯升級且字卡可讀，必要時迭代調整。
- 最後寫 audit/codex-r31-visual.md 簡要報告（改了什麼、驗證結果、已知限制）。