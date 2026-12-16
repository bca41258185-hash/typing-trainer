// Mobile playability audit for the single-file typing game.
// Verifies: on-screen zhuyin pad in raw battles, tap-to-lock, and that the
// on-screen keyboard never hides enemy tags (portrait + landscape), while the
// desktop layout stays free of the mobile touch keyboard.
//
//   node audit/mobile-verify.cjs              # BASE defaults to 127.0.0.1:8820
//   BASE=http://127.0.0.1:9999/index.html node audit/mobile-verify.cjs
//
// chromium uses the system Chrome + swiftshader; WebKit is used when the
// bundled playwright package is present, otherwise WebKit devices print SKIP.

const fs = require("fs");
const path = require("path");

const BASE = process.env.BASE || "http://127.0.0.1:8820/index.html";
const REVIEW = path.join(__dirname, "..", "review");
fs.mkdirSync(REVIEW, { recursive: true });

const CHROME = "/usr/bin/google-chrome";
const CHROME_ARGS = ["--no-sandbox", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"];

// Resolve a playwright module that also carries WebKit.
let pw = null, webkitAvailable = false;
for (const p of [process.env.PLAYWRIGHT_MODULE, "/home/box/.npm/_npx/e41f203b7505f1fb/node_modules/playwright",
  "/usr/local/lib/pnpm/5/node_modules/playwright-core"]) {
  if (!p) continue;
  try { pw = require(p); break; } catch { /* keep trying */ }
}
if (!pw) { console.error("No playwright module found"); process.exit(1); }
try { webkitAvailable = !!(pw.webkit && pw.webkit.executablePath && fs.existsSync(pw.webkit.executablePath())); }
catch { webkitAvailable = false; }

const PORTRAIT = { iphone13: { w: 390, h: 844 }, iphonese: { w: 375, h: 667 }, pixel7: { w: 412, h: 915 } };
const DEVICES = [
  { id: "iphone13", label: "iPhone 13", engine: "webkit", dpr: 3, ...PORTRAIT.iphone13 },
  { id: "iphonese", label: "iPhone SE", engine: "webkit", dpr: 2, ...PORTRAIT.iphonese },
  { id: "pixel7", label: "Pixel 7", engine: "chromium", dpr: 2.625, ...PORTRAIT.pixel7 },
];

let FAIL = 0;
const pass = (m) => console.log("PASS " + m);
const fail = (m) => { FAIL++; console.log("FAIL " + m); };
const check = (cond, m) => (cond ? pass(m) : fail(m));

async function launch(engine) {
  if (engine === "webkit") return pw.webkit.launch({ headless: true });
  return pw.chromium.launch({ executablePath: CHROME, headless: true, args: CHROME_ARGS });
}

async function newPage(browser, dev, landscape) {
  const viewport = landscape ? { width: dev.h, height: dev.w } : { width: dev.w, height: dev.h };
  const ctx = await browser.newContext({
    viewport, deviceScaleFactor: dev.dpr, isMobile: dev.engine === "chromium", hasTouch: true,
  });
  const page = await ctx.newPage();
  page.errors = [];
  page.on("pageerror", (e) => page.errors.push(String(e)));
  await page.goto(BASE + "?debug=1", { waitUntil: "load" });
  return page;
}

// Drive to a mission briefing and start the battle. Route through the map first
// so navigating to the same lesson index still fires a hashchange.
async function startMission(page, idx) {
  await page.evaluate(() => { location.hash = "#map"; });
  await page.waitForTimeout(120);
  await page.evaluate((i) => { location.hash = "#brief/" + i; }, idx);
  await page.waitForFunction(() => {
    const s = document.getElementById("flight-start");
    const m = document.getElementById("flight-message");
    return s && m && !m.hidden && s.offsetParent !== null;
  }, { timeout: 8000 });
  await page.click("#flight-start");
  await page.waitForFunction(() => window.__flightDebug && window.__flightDebug.phase === "active", { timeout: 8000 });
  await page.waitForFunction(() => document.querySelectorAll("#flight-labels .flight-tag").length > 0, { timeout: 8000 });
  await page.waitForTimeout(350);
}

// Shrink the visible area to emulate the on-screen keyboard.
async function openKeyboard(page, dev, landscape) {
  if (dev.engine === "chromium") {
    // interactive-widget=resizes-content shrinks the layout viewport on Android.
    const w = landscape ? dev.h : dev.w;
    const full = landscape ? dev.w : dev.h;
    const kb = Math.round(full * (landscape ? 0.46 : 0.5));
    await page.setViewportSize({ width: w, height: kb });
  } else {
    // iOS keeps the layout viewport but shrinks visualViewport.
    const full = landscape ? dev.w : dev.h;
    const kb = Math.round(full * (landscape ? 0.48 : 0.52));
    await page.evaluate((h) => {
      const vv = window.visualViewport;
      try { Object.defineProperty(vv, "height", { configurable: true, get: () => h }); } catch {}
      try { Object.defineProperty(vv, "scale", { configurable: true, get: () => 1 }); } catch {}
      vv.dispatchEvent(new Event("resize"));
    }, kb);
  }
  await page.waitForTimeout(400);
}

// A tag is "visible" when it sits inside the battlefield stage, and the stage
// itself sits inside the visible (keyboard-reduced) viewport. This covers both
// the in-layout touch pad (raw) and the OS keyboard (ime/passage).
async function tagCoverage(page) {
  return page.evaluate(() => {
    const vv = window.visualViewport;
    const visH = vv && vv.scale === 1 ? vv.height : window.innerHeight;
    const st = document.getElementById("flight-stage").getBoundingClientRect();
    const limit = Math.min(visH, st.bottom);
    const tags = [...document.querySelectorAll("#flight-labels .flight-tag")];
    const out = [];
    for (const t of tags) {
      if (t.offsetParent === null && t.getClientRects().length === 0) continue;
      const r = t.getBoundingClientRect();
      if (r.width === 0 && r.height === 0) continue;
      out.push({ top: Math.round(r.top), bottom: Math.round(r.bottom) });
    }
    const bad = out.filter((r) => r.bottom > limit + 3 || r.top < st.top - 3);
    return { count: out.length, bad, visH: Math.round(visH), stageBottom: Math.round(st.bottom), limit: Math.round(limit) };
  });
}

async function run() {
  for (const dev of DEVICES) {
    if (dev.engine === "webkit" && !webkitAvailable) { console.log("SKIP " + dev.label + " (webkit unavailable)"); continue; }
    let browser;
    try { browser = await launch(dev.engine); }
    catch (e) { console.log("SKIP " + dev.label + " (" + dev.engine + " launch failed: " + e.message + ")"); continue; }

    for (const landscape of [false, true]) {
      const orient = landscape ? "landscape" : "portrait";
      const tag = `${dev.id}-${orient}`;
      let page;
      try {
        page = await newPage(browser, dev, landscape);
      } catch (e) { fail(`${tag}: context/goto (${e.message})`); continue; }

      try {
        // 1. Clean load, no horizontal overflow on home.
        check(page.errors.length === 0, `${tag}: home loads without pageerror` + (page.errors[0] ? " :: " + page.errors[0] : ""));
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
        check(overflow <= 1, `${tag}: home has no horizontal overflow (${overflow}px)`);

        // 2. Raw lesson 0: touch keypad appears and lands a hit.
        await startMission(page, 0);
        const padVisible = await page.evaluate(() => {
          const vg = document.getElementById("view-game");
          const pad = document.getElementById("flight-touchpad");
          return vg.classList.contains("show-touchpad") && pad && getComputedStyle(pad).display !== "none" &&
            pad.querySelectorAll(".tk").length >= 37;
        });
        check(padVisible, `${tag}: raw battle shows on-screen zhuyin pad`);

        const before = await page.evaluate(() => window.__flightDebug.correct || 0);
        const expected = await page.evaluate(() => {
          for (const e of window.__flightDebug.enemies) if (e.codes && e.codes[e.rawOffset]) return e.codes[e.rawOffset];
          return null;
        });
        if (expected) {
          await page.evaluate((code) => {
            const key = document.querySelector(`#flight-touchpad .tk[data-code="${code}"]`);
            if (key) key.dispatchEvent(new Event("pointerdown", { bubbles: true, cancelable: true }));
          }, expected);
          await page.waitForTimeout(120);
          const after = await page.evaluate(() => window.__flightDebug.correct || 0);
          check(after > before, `${tag}: tapping the zhuyin key registers a hit (${before}->${after})`);
        } else {
          fail(`${tag}: could not read an expected key code`);
        }

        // 3. Tap a live enemy tag to lock it (dispatch on the real enemy's tag so
        // the earlier hit having retired enemies[0] cannot stale the DOM query).
        await page.waitForFunction(() => window.__flightDebug.enemies.some((e) => e.tag && e.tag.isConnected), { timeout: 8000 });
        const locked = await page.evaluate(() => {
          const g = window.__flightDebug;
          const enemy = g.enemies.find((e) => e.tag && e.tag.isConnected);
          if (!enemy) return null;
          g.lock = null;
          enemy.tag.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }));
          return g.lock === enemy;
        });
        check(locked === true, `${tag}: tapping an enemy tag locks it`);

        await page.screenshot({ path: path.join(REVIEW, `mobile-${tag}-raw.png`) });

        // 4. Nothing hides enemy tags. Raw (brief/0) uses the in-layout touch pad
        // (no OS keyboard), so the stage already excludes it. IME/passage lessons
        // (12/14/15) summon the OS keyboard, which we emulate by shrinking the view.
        for (const idx of [0, 12, 14, 15]) {
          await startMission(page, idx);
          const raw = idx === 0;
          if (!raw) await openKeyboard(page, dev, landscape);
          await page.waitForTimeout(250);
          const cov = await tagCoverage(page);
          check(cov.count > 0 && cov.bad.length === 0,
            `${tag}: brief/${idx} all ${cov.count} tags on-screen (stage<=${cov.limit}px)` +
            (cov.bad.length ? ` (worst bottom=${Math.max(...cov.bad.map((b) => b.bottom))})` : ""));
          if (idx === 0 || idx === 14) {
            await page.screenshot({ path: path.join(REVIEW, `mobile-${tag}-brief${idx}${raw ? "-pad" : "-keyboard"}.png`) });
          }
          // restore viewport for the next mission start
          if (!raw && dev.engine === "chromium") {
            await page.setViewportSize(landscape ? { width: dev.h, height: dev.w } : { width: dev.w, height: dev.h });
            await page.waitForTimeout(150);
          }
        }
      } catch (e) {
        fail(`${tag}: ${e.message}`);
      } finally {
        if (page) await page.close().catch(() => {});
      }
    }
    await browser.close().catch(() => {});
  }

  // Desktop must never show the mobile touch keypad.
  let desktop;
  try {
    desktop = await launch("chromium");
    const ctx = await desktop.newContext({ viewport: { width: 1280, height: 720 } });
    const page = await ctx.newPage();
    page.errors = [];
    page.on("pageerror", (e) => page.errors.push(String(e)));
    await page.goto(BASE + "?debug=1", { waitUntil: "load" });
    await startMission(page, 0);
    const padShown = await page.evaluate(() => {
      const vg = document.getElementById("view-game");
      const pad = document.getElementById("flight-touchpad");
      return vg.classList.contains("show-touchpad") || (pad && getComputedStyle(pad).display !== "none");
    });
    check(!padShown, "desktop 1280x720: no mobile zhuyin pad");
    check(page.errors.length === 0, "desktop 1280x720: no pageerror" + (page.errors[0] ? " :: " + page.errors[0] : ""));
    await page.screenshot({ path: path.join(REVIEW, "mobile-desktop-raw.png") });
    await page.close().catch(() => {});
  } catch (e) {
    fail("desktop: " + e.message);
  } finally {
    if (desktop) await desktop.close().catch(() => {});
  }

  console.log("FAIL=" + FAIL);
  process.exit(FAIL ? 1 : 0);
}

run().catch((e) => { console.error(e); process.exit(1); });
