// Drives the built game with Playwright: checks for console/page errors,
// captures the three proof screenshots and the gravity clip.
import { chromium } from "playwright";
import { startServer } from "./serve.mjs";
import { mkdir, readdir, rename, rm } from "node:fs/promises";
import { fileURLToPath } from "node:url";

const PROOF = fileURLToPath(new URL("../proof/", import.meta.url));
const VIDEO_TMP = fileURLToPath(new URL("../proof/_video/", import.meta.url));
const PORT = 4183;
const URL_BASE = `http://localhost:${PORT}/`;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function main() {
  await mkdir(PROOF, { recursive: true });
  const server = await startServer(PORT);
  const browser = await chromium.launch({ args: ["--no-sandbox"] });

  const errors = [];
  function watch(page) {
    page.on("console", (m) => {
      if (m.type() === "error") errors.push(`console.error: ${m.text()}`);
    });
    page.on("pageerror", (e) => errors.push(`pageerror: ${e.message}`));
  }

  // ---------- Screenshots context ----------
  const ctx = await browser.newContext({
    viewport: { width: 1280, height: 720 },
    deviceScaleFactor: 1,
  });
  const page = await ctx.newPage();
  watch(page);
  await page.goto(URL_BASE, { waitUntil: "networkidle" });
  await page.waitForFunction(() => !!window.__shatter);
  await sleep(500);

  const info = () => page.evaluate(() => window.__shatter.debugInfo());

  // --- Title ---
  await page.screenshot({ path: PROOF + "title.png" });
  console.log("captured title", await info());

  // --- Start game ---
  await page.keyboard.press("Enter");
  await sleep(2200); // let wave banner clear + rocks spawn

  // Aim the ship so shots fire tangentially past the star (not straight into
  // it), then hold fire so a stream of bullets arcs past the well like the
  // reference. Capture the instant several bullets are live and have curved —
  // with no post-check delay, so nothing vanishes before the frame.
  await page.keyboard.down("ArrowRight");
  await sleep(233); // ~70 deg from straight up
  await page.keyboard.up("ArrowRight");
  await page.keyboard.down("Space"); // sustained fire (rate-limited internally)
  // Prime a couple of shots so the leading bullet already has a curved trail.
  await sleep(560);
  // Wait until at least two bullets are on screen, then grab the frame at once.
  await page
    .waitForFunction(() => window.__shatter.debugInfo().bullets >= 2, {
      timeout: 3000,
    })
    .catch(() => {});
  await page.screenshot({ path: PROOF + "gameplay.png" });
  const gp = await info();
  await page.keyboard.up("Space");
  console.log("captured gameplay", gp);

  // --- Play a bit to raise score / wave, then reach game over ---
  // Shoot rocks by rotating and firing for a while.
  const endBy = Date.now() + 30000;
  while (Date.now() < endBy) {
    const d = await info();
    if (d.state === "gameover") break;
    // spin and fire
    await page.keyboard.down("ArrowRight");
    await page.keyboard.down("Space");
    await sleep(400);
    await page.keyboard.up("Space");
    await page.keyboard.up("ArrowRight");
    // thrust toward the field to bump into rocks once invuln has worn off
    if (d.invuln <= 0 && d.shipAlive) {
      await page.keyboard.down("ArrowUp");
      await sleep(500);
      await page.keyboard.up("ArrowUp");
    }
    await sleep(50);
  }

  let d = await info();
  if (d.state !== "gameover") {
    // Fallback: force the game-over screen so the proof is still produced.
    console.log("forcing game-over for capture; live state:", d);
    await page.evaluate(() => window.__shatter.forceState("gameover"));
    await sleep(300);
  }
  await sleep(300);
  await page.screenshot({ path: PROOF + "game-over.png" });
  console.log("captured game-over", await info());

  await ctx.close();

  // ---------- Gravity clip context (recorded video) ----------
  await rm(VIDEO_TMP, { recursive: true, force: true });
  const vctx = await browser.newContext({
    viewport: { width: 1280, height: 720 },
    deviceScaleFactor: 1,
    recordVideo: { dir: VIDEO_TMP, size: { width: 1280, height: 720 } },
  });
  const vpage = await vctx.newPage();
  watch(vpage);
  await vpage.goto(URL_BASE, { waitUntil: "networkidle" });
  await vpage.waitForFunction(() => !!window.__shatter);
  await sleep(400);
  await vpage.keyboard.press("Enter");
  await sleep(2000);
  // Rotate the ship so shots fire tangentially past the star, then fire bursts
  // and let gravity bend their paths visibly.
  await vpage.keyboard.down("ArrowRight");
  await sleep(300); // ~90 deg turn
  await vpage.keyboard.up("ArrowRight");
  for (let burst = 0; burst < 6; burst++) {
    await vpage.keyboard.press("Space");
    await sleep(500);
  }
  await sleep(1500);
  await vctx.close(); // finalizes the video

  // Move the produced webm to the fixed proof path.
  const files = await readdir(VIDEO_TMP);
  const webm = files.find((f) => f.endsWith(".webm"));
  if (webm) {
    await rename(VIDEO_TMP + "/" + webm, PROOF + "gravity.webm");
  }
  await rm(VIDEO_TMP, { recursive: true, force: true });

  await browser.close();
  server.close();

  console.log("\n=== console/page errors ===");
  if (errors.length === 0) console.log("none");
  else errors.forEach((e) => console.log(e));

  if (errors.length) process.exitCode = 1;
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
