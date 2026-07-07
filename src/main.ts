import { WIDTH, HEIGHT, COLORS } from "./constants";
import { Game } from "./game";

const canvas = document.getElementById("game") as HTMLCanvasElement;
const ctx = canvas.getContext("2d")!;

let scale = 1;
let dpr = 1;

// Fit the fixed 1280x720 field into the window, preserving 16:9 and
// letterboxing the remainder. The canvas backing store is sized in device
// pixels; we then scale the 2D context so all drawing uses logical pixels.
function resize() {
  dpr = window.devicePixelRatio || 1;
  const winW = window.innerWidth;
  const winH = window.innerHeight;
  scale = Math.min(winW / WIDTH, winH / HEIGHT);
  const cssW = WIDTH * scale;
  const cssH = HEIGHT * scale;
  canvas.style.width = `${cssW}px`;
  canvas.style.height = `${cssH}px`;
  canvas.width = Math.round(cssW * dpr);
  canvas.height = Math.round(cssH * dpr);
  ctx.setTransform(dpr * scale, 0, 0, dpr * scale, 0, 0);
  ctx.imageSmoothingEnabled = true;
}

window.addEventListener("resize", resize);
resize();

document.body.style.background = COLORS.bg;

const game = new Game(ctx);
// Expose a tiny read-only snapshot for automated verification.
(window as any).__shatter = game;

let last = performance.now();
function loop(now: number) {
  const dt = (now - last) / 1000;
  last = now;
  // Reset transform each frame in case of DPR change, then draw in logical px.
  ctx.setTransform(dpr * scale, 0, 0, dpr * scale, 0, 0);
  game.frame(Math.min(dt, 0.25));
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
