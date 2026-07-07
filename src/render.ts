import {
  WIDTH,
  HEIGHT,
  STAR,
  STAR_CORE_R,
  STAR_HALO_R,
  COLORS,
  MONO,
  SHIP_R,
} from "./constants";
import type { World } from "./world";
import type { Ship, Rock, Bullet, Saucer } from "./entities";

// Draw something at a body's position plus wrapped duplicates when its shape
// straddles a field edge, so it never visibly pops across the seam.
function drawWrapped(
  _ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  fn: (ox: number, oy: number) => void
) {
  const offX = [0];
  const offY = [0];
  if (x < r) offX.push(WIDTH);
  if (x > WIDTH - r) offX.push(-WIDTH);
  if (y < r) offY.push(HEIGHT);
  if (y > HEIGHT - r) offY.push(-HEIGHT);
  for (const ox of offX) for (const oy of offY) fn(x + ox, y + oy);
}

export class Renderer {
  ctx: CanvasRenderingContext2D;

  constructor(ctx: CanvasRenderingContext2D) {
    this.ctx = ctx;
  }

  clear() {
    const ctx = this.ctx;
    ctx.fillStyle = COLORS.bg;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
    // subtle vignette / starfield dots
    ctx.save();
    ctx.globalAlpha = 0.5;
    ctx.fillStyle = "#0c1220";
    for (const s of STARFIELD) {
      ctx.fillRect(s.x, s.y, s.z, s.z);
    }
    ctx.restore();
  }

  drawStar(alpha = 1) {
    const ctx = this.ctx;
    ctx.save();
    ctx.globalAlpha = alpha;
    // Halo — soft radial gradient fading out by STAR_HALO_R.
    const g = ctx.createRadialGradient(
      STAR.x,
      STAR.y,
      STAR_CORE_R * 0.4,
      STAR.x,
      STAR.y,
      STAR_HALO_R
    );
    g.addColorStop(0, "rgba(255, 210, 122, 0.55)");
    g.addColorStop(0.28, "rgba(255, 123, 61, 0.42)");
    g.addColorStop(0.6, "rgba(255, 123, 61, 0.16)");
    g.addColorStop(1, "rgba(255, 123, 61, 0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(STAR.x, STAR.y, STAR_HALO_R, 0, Math.PI * 2);
    ctx.fill();

    // Core.
    ctx.shadowBlur = 40;
    ctx.shadowColor = COLORS.starHalo;
    const cg = ctx.createRadialGradient(
      STAR.x,
      STAR.y,
      0,
      STAR.x,
      STAR.y,
      STAR_CORE_R
    );
    cg.addColorStop(0, "#fff4d6");
    cg.addColorStop(0.5, COLORS.starCore);
    cg.addColorStop(1, "#f2a94e");
    ctx.fillStyle = cg;
    ctx.beginPath();
    ctx.arc(STAR.x, STAR.y, STAR_CORE_R, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  drawShip(ship: Ship, alpha = 1) {
    // Invulnerability blink.
    let a = alpha;
    if (ship.invuln > 0) {
      a *= Math.floor(ship.invuln * 8) % 2 === 0 ? 1 : 0.25;
    }
    const ctx = this.ctx;
    drawWrapped(ctx, ship.x, ship.y, SHIP_R + 20, (ox, oy) => {
      ctx.save();
      ctx.translate(ox, oy);
      ctx.rotate(ship.angle);
      ctx.globalAlpha = a;

      // Thrust flame (behind the tail), flickering.
      if (ship.thrusting) {
        const flick = 0.6 + Math.random() * 0.7;
        ctx.save();
        ctx.shadowBlur = 16;
        ctx.shadowColor = COLORS.thrust;
        ctx.fillStyle = COLORS.thrust;
        ctx.beginPath();
        ctx.moveTo(-13, 7);
        ctx.lineTo(-13 - 16 * flick, 0);
        ctx.lineTo(-13, -7);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      // Hull triangle: nose forward (+x), tail back.
      ctx.shadowBlur = 14;
      ctx.shadowColor = COLORS.ship;
      ctx.strokeStyle = COLORS.ship;
      ctx.lineWidth = 2;
      ctx.lineJoin = "round";
      ctx.beginPath();
      ctx.moveTo(20, 0);
      ctx.lineTo(-14, 13);
      ctx.lineTo(-8, 0);
      ctx.lineTo(-14, -13);
      ctx.closePath();
      ctx.stroke();
      // faint inner fill
      ctx.globalAlpha = a * 0.18;
      ctx.fillStyle = COLORS.ship;
      ctx.fill();
      ctx.restore();
    });
  }

  drawRock(rock: Rock, alpha = 1) {
    const ctx = this.ctx;
    drawWrapped(ctx, rock.x, rock.y, rock.r + 6, (ox, oy) => {
      ctx.save();
      ctx.translate(ox, oy);
      ctx.rotate(rock.angle);
      ctx.globalAlpha = alpha;
      ctx.shadowBlur = 10;
      ctx.shadowColor = COLORS.rock;
      ctx.strokeStyle = COLORS.rock;
      ctx.lineWidth = 2;
      ctx.lineJoin = "round";
      ctx.beginPath();
      const n = rock.verts.length;
      for (let i = 0; i < n; i++) {
        const ang = (i / n) * Math.PI * 2;
        const rr = rock.r * rock.verts[i];
        const px = Math.cos(ang) * rr;
        const py = Math.sin(ang) * rr;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.stroke();
      ctx.globalAlpha = alpha * 0.08;
      ctx.fillStyle = COLORS.rock;
      ctx.fill();
      ctx.restore();
    });
  }

  drawBullet(b: Bullet) {
    const ctx = this.ctx;
    const color = b.fromSaucer ? COLORS.saucer : COLORS.bullet;
    // Trail
    if (b.trail.length > 1) {
      ctx.save();
      ctx.lineCap = "round";
      for (let i = 1; i < b.trail.length; i++) {
        const p0 = b.trail[i - 1];
        const p1 = b.trail[i];
        // skip segments that jump across a wrap seam
        if (Math.abs(p1.x - p0.x) > WIDTH / 2 || Math.abs(p1.y - p0.y) > HEIGHT / 2)
          continue;
        ctx.globalAlpha = (i / b.trail.length) * 0.5;
        ctx.strokeStyle = color;
        ctx.lineWidth = (i / b.trail.length) * 2.5;
        ctx.beginPath();
        ctx.moveTo(p0.x, p0.y);
        ctx.lineTo(p1.x, p1.y);
        ctx.stroke();
      }
      ctx.restore();
    }
    drawWrapped(ctx, b.x, b.y, b.r + 6, (ox, oy) => {
      ctx.save();
      ctx.shadowBlur = 10;
      ctx.shadowColor = color;
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(ox, oy, b.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });
  }

  drawSaucer(s: Saucer, alpha = 1) {
    const ctx = this.ctx;
    drawWrapped(ctx, s.x, s.y, s.r + 8, (ox, oy) => {
      ctx.save();
      ctx.translate(ox, oy);
      ctx.globalAlpha = alpha;
      ctx.shadowBlur = 14;
      ctx.shadowColor = COLORS.saucer;
      ctx.strokeStyle = COLORS.saucer;
      ctx.lineWidth = 2;
      ctx.lineJoin = "round";
      // Flattened disc: bottom hull + dome.
      const w = s.r;
      ctx.beginPath();
      ctx.ellipse(0, 2, w, w * 0.42, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(0, -2, w * 0.55, w * 0.42, 0, Math.PI, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = alpha * 0.12;
      ctx.fillStyle = COLORS.saucer;
      ctx.beginPath();
      ctx.ellipse(0, 2, w, w * 0.42, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });
  }

  drawParticles(world: World) {
    const ctx = this.ctx;
    ctx.save();
    for (const p of world.particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // Full playfield scene. `dim` fades everything for menu backgrounds.
  drawScene(world: World, dim = 1) {
    this.drawStar(dim);
    for (const r of world.rocks) this.drawRock(r, dim);
    this.drawParticles(world);
    for (const b of world.bullets) this.drawBullet(b);
    if (world.saucer) this.drawSaucer(world.saucer, dim);
    if (world.ship) this.drawShip(world.ship, dim);
  }

  // ---- Text helpers ----
  text(
    str: string,
    x: number,
    y: number,
    opts: {
      size?: number;
      color?: string;
      align?: CanvasTextAlign;
      weight?: string;
      glow?: string;
      letterSpacing?: number;
      alpha?: number;
    } = {}
  ) {
    const ctx = this.ctx;
    const size = opts.size ?? 24;
    ctx.save();
    ctx.globalAlpha = opts.alpha ?? 1;
    ctx.font = `${opts.weight ?? "bold"} ${size}px ${MONO}`;
    ctx.textAlign = opts.align ?? "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = opts.color ?? COLORS.text;
    if (opts.glow) {
      ctx.shadowBlur = size * 0.7;
      ctx.shadowColor = opts.glow;
    }
    if (opts.letterSpacing) {
      (ctx as any).letterSpacing = `${opts.letterSpacing}px`;
    }
    ctx.fillText(str, x, y);
    ctx.restore();
  }
}

// Precomputed static starfield speckle (deterministic-ish, generated once).
const STARFIELD: { x: number; y: number; z: number }[] = (() => {
  const arr: { x: number; y: number; z: number }[] = [];
  let seed = 1337;
  const rnd = () => {
    seed = (seed * 1103515245 + 12345) & 0x7fffffff;
    return seed / 0x7fffffff;
  };
  for (let i = 0; i < 90; i++) {
    arr.push({ x: rnd() * WIDTH, y: rnd() * HEIGHT, z: rnd() < 0.85 ? 1 : 2 });
  }
  return arr;
})();
