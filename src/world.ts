import {
  WIDTH,
  HEIGHT,
  STAR,
  STAR_CORE_R,
  MU,
  GRAVITY_SOFTEN,
  SHIP_R,
  SHIP_TURN,
  SHIP_THRUST,
  SHIP_DRAG_HALFLIFE,
  SHIP_MAX_SPEED,
  SHIP_FACING_UP,
  BULLET_SPEED,
  BULLET_LIFE,
  BULLET_MAX,
  BULLET_COOLDOWN,
  ROCK,
  SPLIT_KICK,
  SAFE_POINT,
  START_LIVES,
  RESPAWN_INVULN,
  EXTRA_LIFE_STEP,
  WAVE_BANNER_TIME,
  SAUCER_R,
  SAUCER_SPEED,
  SAUCER_SCORE,
  SAUCER_FIRST,
  SAUCER_MIN_GAP,
  SAUCER_MAX_GAP,
  SAUCER_FIRE_INTERVAL,
  SAUCER_BULLET_SPEED,
  SAUCER_BULLET_LIFE,
  SAUCER_MAX_LIFE,
  SAUCER_MAX_DISTANCE,
  type RockSize,
} from "./constants";
import { Ship, Bullet, Rock, Saucer } from "./entities";
import { rand, randInt, wrap, wrapDelta, wrapDist, clamp } from "./mathutil";

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
  size: number;
}

export type Sound =
  | "fire"
  | "shatter"
  | "death"
  | "extra"
  | "wave"
  | "saucer";

const SPLIT_MAP: Record<RockSize, RockSize | null> = {
  large: "medium",
  medium: "small",
  small: null,
};

export class World {
  ship: Ship | null = null;
  bullets: Bullet[] = [];
  rocks: Rock[] = [];
  saucer: Saucer | null = null;
  particles: Particle[] = [];

  score = 0;
  lives = START_LIVES;
  wave = 0;
  gameOver = false;

  // internal timers
  private fireCooldown = 0;
  private deathTimer = 0; // >0 while ship dead and waiting to respawn
  private bannerTimer = 0;
  private bannerSpawned = false;
  bannerWave = 0;
  gameTime = 0;
  private nextSaucerAt = SAUCER_FIRST;
  private nextExtraLife = EXTRA_LIFE_STEP;
  extraLifeFlash = 0;

  private sounds: Sound[] = [];

  constructor() {
    this.respawnShip(false);
    // Kick off the first wave banner immediately.
  }

  takeSounds(): Sound[] {
    const s = this.sounds;
    this.sounds = [];
    return s;
  }

  get saucerActive(): boolean {
    return this.saucer !== null;
  }

  get inBanner(): boolean {
    return this.bannerTimer > 0;
  }

  private respawnShip(invuln: boolean) {
    const s = new Ship(SAFE_POINT.x, SAFE_POINT.y);
    s.angle = SHIP_FACING_UP;
    s.invuln = invuln ? RESPAWN_INVULN : RESPAWN_INVULN; // always grace on spawn
    this.ship = s;
  }

  // ---- Wave management ----
  private spawnWave(n: number) {
    const mult = Math.min(1.4, 1 + 0.04 * (n - 1));
    const count = 3 + n;
    for (let i = 0; i < count; i++) {
      let x = 0,
        y = 0;
      // reject positions too close to ship or star
      for (let tries = 0; tries < 200; tries++) {
        x = rand(0, WIDTH);
        y = rand(0, HEIGHT);
        const dStar = wrapDist(x, y, STAR.x, STAR.y);
        const shipRef = this.ship ?? SAFE_POINT;
        const dShip = wrapDist(x, y, shipRef.x, shipRef.y);
        if (dStar >= 200 && dShip >= 300) break;
      }
      const spd =
        rand(ROCK.large.minSpeed, ROCK.large.maxSpeed) * mult;
      const a = rand(0, Math.PI * 2);
      this.rocks.push(
        new Rock(x, y, Math.cos(a) * spd, Math.sin(a) * spd, "large")
      );
    }
  }

  private spawnRockOffscreen(size: RockSize) {
    const cfg = ROCK[size];
    const spd = rand(cfg.minSpeed, cfg.maxSpeed);
    const edge = randInt(0, 3);
    let x = 0,
      y = 0,
      vx = 0,
      vy = 0;
    const m = cfg.r + 4;
    switch (edge) {
      case 0: // left, moving right
        x = -m;
        y = rand(0, HEIGHT);
        vx = spd;
        vy = rand(-spd * 0.5, spd * 0.5);
        break;
      case 1: // right, moving left
        x = WIDTH + m;
        y = rand(0, HEIGHT);
        vx = -spd;
        vy = rand(-spd * 0.5, spd * 0.5);
        break;
      case 2: // top, moving down
        x = rand(0, WIDTH);
        y = -m;
        vy = spd;
        vx = rand(-spd * 0.5, spd * 0.5);
        break;
      default: // bottom, moving up
        x = rand(0, WIDTH);
        y = HEIGHT + m;
        vy = -spd;
        vx = rand(-spd * 0.5, spd * 0.5);
        break;
    }
    this.rocks.push(new Rock(wrap(x, WIDTH), wrap(y, HEIGHT), vx, vy, size));
  }

  // ---- Scoring ----
  private addScore(n: number) {
    this.score += n;
    while (this.score >= this.nextExtraLife) {
      this.lives++;
      this.nextExtraLife += EXTRA_LIFE_STEP;
      this.extraLifeFlash = 2.0;
      this.sounds.push("extra");
    }
  }

  // ---- Firing ----
  private tryFire() {
    if (!this.ship) return;
    if (this.fireCooldown > 0) return;
    const live = this.bullets.filter((b) => !b.fromSaucer).length;
    if (live >= BULLET_MAX) return;
    const s = this.ship;
    const dirx = Math.cos(s.angle);
    const diry = Math.sin(s.angle);
    const nose = SHIP_R + 4;
    const bx = s.x + dirx * nose;
    const by = s.y + diry * nose;
    const vx = s.vx + dirx * BULLET_SPEED;
    const vy = s.vy + diry * BULLET_SPEED;
    this.bullets.push(new Bullet(wrap(bx, WIDTH), wrap(by, HEIGHT), vx, vy, BULLET_LIFE));
    this.fireCooldown = BULLET_COOLDOWN;
    this.sounds.push("fire");
  }

  // ---- Main step (fixed dt) ----
  step(
    dt: number,
    controls: {
      left: boolean;
      right: boolean;
      thrust: boolean;
      fire: boolean;
    }
  ) {
    this.gameTime += dt;
    if (this.fireCooldown > 0) this.fireCooldown -= dt;
    if (this.extraLifeFlash > 0) this.extraLifeFlash -= dt;

    this.updateWaves(dt);
    this.updateShip(dt, controls);
    this.updateGravityBodies(dt);
    this.updateSaucer(dt);
    this.updateParticles(dt);
    this.resolveCollisions();
    this.updateDeath(dt);
  }

  private updateWaves(dt: number) {
    // Start a new wave banner when the field is empty.
    if (this.rocks.length === 0 && this.bannerTimer <= 0 && !this.gameOver) {
      this.wave++;
      this.bannerWave = this.wave;
      this.bannerTimer = WAVE_BANNER_TIME;
      this.bannerSpawned = false;
      this.sounds.push("wave");
    }
    if (this.bannerTimer > 0) {
      this.bannerTimer -= dt;
      if (this.bannerTimer <= 0 && !this.bannerSpawned) {
        this.spawnWave(this.wave);
        this.bannerSpawned = true;
      }
    }
  }

  private updateShip(
    dt: number,
    controls: { left: boolean; right: boolean; thrust: boolean; fire: boolean }
  ) {
    const s = this.ship;
    if (!s) return;

    if (s.invuln > 0) s.invuln -= dt;

    if (controls.left) s.angle -= SHIP_TURN * dt;
    if (controls.right) s.angle += SHIP_TURN * dt;

    s.thrusting = controls.thrust;
    if (controls.thrust) {
      s.vx += Math.cos(s.angle) * SHIP_THRUST * dt;
      s.vy += Math.sin(s.angle) * SHIP_THRUST * dt;
      // Thrust exhaust particles.
      if (Math.random() < 0.6) {
        const back = s.angle + Math.PI;
        const px = s.x + Math.cos(back) * (SHIP_R + 2);
        const py = s.y + Math.sin(back) * (SHIP_R + 2);
        const spread = rand(-0.4, 0.4);
        const sp = rand(60, 160);
        this.particles.push({
          x: px,
          y: py,
          vx: s.vx * 0.3 + Math.cos(back + spread) * sp,
          vy: s.vy * 0.3 + Math.sin(back + spread) * sp,
          life: rand(0.2, 0.4),
          maxLife: 0.4,
          color: "#ffd166",
          size: rand(1.5, 3),
        });
      }
    }

    // Drag.
    const drag = Math.pow(0.5, dt / SHIP_DRAG_HALFLIFE);
    s.vx *= drag;
    s.vy *= drag;

    // Speed cap.
    const sp = Math.hypot(s.vx, s.vy);
    if (sp > SHIP_MAX_SPEED) {
      const k = SHIP_MAX_SPEED / sp;
      s.vx *= k;
      s.vy *= k;
    }

    // Integrate.
    s.x = wrap(s.x + s.vx * dt, WIDTH);
    s.y = wrap(s.y + s.vy * dt, HEIGHT);

    // Firing.
    if (controls.fire) this.tryFire();

    // Ship vs solid star core: slide along the surface (non-lethal).
    const dx = s.x - STAR.x;
    const dy = s.y - STAR.y;
    const d = Math.hypot(dx, dy);
    const minD = STAR_CORE_R + SHIP_R; // 44
    if (d < minD && d > 0.0001) {
      const nx = dx / d;
      const ny = dy / d;
      // push out to the surface
      s.x = STAR.x + nx * minD;
      s.y = STAR.y + ny * minD;
      // remove inward velocity component, keep tangential
      const vn = s.vx * nx + s.vy * ny;
      if (vn < 0) {
        s.vx -= vn * nx;
        s.vy -= vn * ny;
      }
    }
  }

  private applyGravity(
    b: { x: number; y: number; vx: number; vy: number },
    dt: number
  ) {
    // Direct (non-wrapped) vector to the star.
    const dx = STAR.x - b.x;
    const dy = STAR.y - b.y;
    const d = Math.hypot(dx, dy);
    const dEff = Math.max(d, GRAVITY_SOFTEN);
    const aMag = MU / (dEff * dEff);
    if (d > 0.0001) {
      b.vx += (dx / d) * aMag * dt;
      b.vy += (dy / d) * aMag * dt;
    }
  }

  private updateGravityBodies(dt: number) {
    for (const b of this.bullets) {
      b.prevX = b.x;
      b.prevY = b.y;
      b.dispX = b.vx * dt;
      b.dispY = b.vy * dt;
      this.applyGravity(b, dt);
      // recompute displacement using updated velocity (semi-implicit)
      b.dispX = b.vx * dt;
      b.dispY = b.vy * dt;
      b.x = wrap(b.x + b.vx * dt, WIDTH);
      b.y = wrap(b.y + b.vy * dt, HEIGHT);
      b.life -= dt;
      b.trail.push({ x: b.x, y: b.y });
      if (b.trail.length > 120) b.trail.shift();
    }
    this.bullets = this.bullets.filter((b) => b.life > 0);

    for (const r of this.rocks) {
      this.applyGravity(r, dt);
      r.x = wrap(r.x + r.vx * dt, WIDTH);
      r.y = wrap(r.y + r.vy * dt, HEIGHT);
      r.angle += r.spin * dt;
    }
  }

  private updateSaucer(dt: number) {
    // Spawn cadence.
    if (
      !this.saucer &&
      this.ship &&
      !this.gameOver &&
      this.gameTime >= this.nextSaucerAt
    ) {
      const fromLeft = Math.random() < 0.5;
      const y = rand(60, HEIGHT - 60);
      const vx = fromLeft ? SAUCER_SPEED : -SAUCER_SPEED;
      const x = fromLeft ? -SAUCER_R : WIDTH + SAUCER_R;
      this.saucer = new Saucer(
        wrap(x, WIDTH),
        y,
        vx,
        rand(-50, 50),
        SAUCER_FIRE_INTERVAL
      );
      (this.saucer as any).weaveTimer = rand(0.8, 1.2);
      this.sounds.push("saucer");
    }

    const sc = this.saucer;
    if (!sc) return;
    sc.age += dt;
    sc.distance += Math.abs(sc.vx) * dt;

    // Weave: change vertical direction ~every second.
    const wv = sc as any;
    wv.weaveTimer -= dt;
    if (wv.weaveTimer <= 0) {
      sc.vy = rand(-70, 70);
      wv.weaveTimer = rand(0.8, 1.2);
    }

    // Steer to avoid the star core.
    const dx = sc.x - STAR.x;
    const dy = sc.y - STAR.y;
    const d = Math.hypot(dx, dy);
    const avoid = STAR_CORE_R + sc.r + 60;
    if (d < avoid && d > 0.0001) {
      const nx = dx / d;
      const ny = dy / d;
      const push = (avoid - d) * 6; // stronger the closer it is
      sc.vy += ny * push * dt;
      sc.vx += nx * push * dt * 0.5;
      // hard clamp so it never overlaps the core
      const minD = STAR_CORE_R + sc.r;
      if (d < minD) {
        sc.x = STAR.x + nx * minD;
        sc.y = STAR.y + ny * minD;
      }
    }

    sc.x = wrap(sc.x + sc.vx * dt, WIDTH);
    sc.y = wrap(sc.y + sc.vy * dt, HEIGHT);

    // Firing.
    sc.fireTimer -= dt;
    if (sc.fireTimer <= 0 && this.ship) {
      sc.fireTimer = SAUCER_FIRE_INTERVAL;
      const target = this.ship;
      // aim using shortest wrapped direction
      const ax = wrapDelta(sc.x, target.x, WIDTH);
      const ay = wrapDelta(sc.y, target.y, HEIGHT);
      let ang = Math.atan2(ay, ax);
      ang += rand(-Math.PI / 18, Math.PI / 18); // ±10°
      const vx = sc.vx + Math.cos(ang) * SAUCER_BULLET_SPEED;
      const vy = sc.vy + Math.sin(ang) * SAUCER_BULLET_SPEED;
      this.bullets.push(
        new Bullet(sc.x, sc.y, vx, vy, SAUCER_BULLET_LIFE, true)
      );
    }

    // Despawn.
    if (sc.age >= SAUCER_MAX_LIFE || sc.distance >= SAUCER_MAX_DISTANCE) {
      this.saucer = null;
      this.nextSaucerAt =
        this.gameTime + rand(SAUCER_MIN_GAP, SAUCER_MAX_GAP);
    }
  }

  private updateParticles(dt: number) {
    for (const p of this.particles) {
      p.x = wrap(p.x + p.vx * dt, WIDTH);
      p.y = wrap(p.y + p.vy * dt, HEIGHT);
      p.vx *= Math.pow(0.5, dt / 0.5);
      p.vy *= Math.pow(0.5, dt / 0.5);
      p.life -= dt;
    }
    this.particles = this.particles.filter((p) => p.life > 0);
  }

  // ---- Collisions ----
  private resolveCollisions() {
    const removeBullets = new Set<Bullet>();

    // Bullet vs star core (absorb) for all bullets.
    for (const b of this.bullets) {
      const d = wrapDistDirect(b.x, b.y);
      if (d <= STAR_CORE_R + b.r) removeBullets.add(b);
    }

    // Ship bullets vs rocks (swept) and vs saucer.
    for (const b of this.bullets) {
      if (b.fromSaucer || removeBullets.has(b)) continue;

      // vs rocks
      let hitRock: Rock | null = null;
      for (const r of this.rocks) {
        if (sweptHit(b, r.x, r.y, r.r)) {
          hitRock = r;
          break;
        }
      }
      if (hitRock) {
        removeBullets.add(b);
        this.destroyRock(hitRock, b);
        continue;
      }

      // vs saucer
      if (this.saucer && sweptHit(b, this.saucer.x, this.saucer.y, this.saucer.r)) {
        removeBullets.add(b);
        this.destroySaucer();
      }
    }

    // Rocks vs star core (recycle).
    const recycled: { size: RockSize }[] = [];
    this.rocks = this.rocks.filter((r) => {
      const d = wrapDistDirect(r.x, r.y);
      if (d <= STAR_CORE_R + r.r) {
        recycled.push({ size: r.size });
        return false;
      }
      return true;
    });
    for (const rc of recycled) this.spawnRockOffscreen(rc.size);

    // Ship collisions.
    const s = this.ship;
    if (s && s.invuln <= 0) {
      let dead = false;
      // vs rocks
      for (const r of this.rocks) {
        if (wrapDist(s.x, s.y, r.x, r.y) <= s.r + r.r) {
          dead = true;
          break;
        }
      }
      // vs saucer
      if (!dead && this.saucer) {
        if (wrapDist(s.x, s.y, this.saucer.x, this.saucer.y) <= s.r + this.saucer.r)
          dead = true;
      }
      // vs saucer bullets
      if (!dead) {
        for (const b of this.bullets) {
          if (b.fromSaucer && wrapDist(s.x, s.y, b.x, b.y) <= s.r + b.r) {
            dead = true;
            removeBullets.add(b);
            break;
          }
        }
      }
      if (dead) this.killShip();
    }

    if (removeBullets.size)
      this.bullets = this.bullets.filter((b) => !removeBullets.has(b));
  }

  private destroyRock(r: Rock, bullet: Bullet) {
    this.addScore(ROCK[r.size].score);
    this.sounds.push("shatter");
    this.spawnDebris(r.x, r.y, r.r, "#9aa7bd");

    const next = SPLIT_MAP[r.size];
    // remove parent
    this.rocks = this.rocks.filter((x) => x !== r);
    if (!next) return;

    // Split kick perpendicular to bullet travel.
    let dlen = Math.hypot(bullet.dispX, bullet.dispY);
    let dirx = 1,
      diry = 0;
    if (dlen > 0.0001) {
      dirx = bullet.dispX / dlen;
      diry = bullet.dispY / dlen;
    }
    const perpx = -diry;
    const perpy = dirx;
    for (const sgn of [1, -1]) {
      const vx = r.vx + perpx * SPLIT_KICK * sgn;
      const vy = r.vy + perpy * SPLIT_KICK * sgn;
      this.rocks.push(new Rock(r.x, r.y, vx, vy, next));
    }
  }

  private destroySaucer() {
    if (!this.saucer) return;
    this.addScore(SAUCER_SCORE);
    this.sounds.push("shatter");
    this.spawnDebris(this.saucer.x, this.saucer.y, this.saucer.r, "#ff5c8a");
    this.saucer = null;
    this.nextSaucerAt = this.gameTime + rand(SAUCER_MIN_GAP, SAUCER_MAX_GAP);
  }

  private killShip() {
    const s = this.ship;
    if (!s) return;
    this.spawnDebris(s.x, s.y, 22, "#6cf0ff");
    this.sounds.push("death");
    this.ship = null;
    this.lives--;
    if (this.lives <= 0) {
      this.gameOver = true;
      this.deathTimer = 0;
    } else {
      this.deathTimer = 1.2;
    }
  }

  private updateDeath(dt: number) {
    if (this.ship || this.gameOver) return;
    if (this.deathTimer > 0) {
      this.deathTimer -= dt;
      if (this.deathTimer <= 0 && this.lives > 0) {
        this.respawnShip(true);
      }
    }
  }

  private spawnDebris(x: number, y: number, radius: number, color: string) {
    const n = Math.round(radius * 0.7) + 6;
    for (let i = 0; i < n; i++) {
      const a = rand(0, Math.PI * 2);
      const sp = rand(40, 220);
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        life: rand(0.4, 0.9),
        maxLife: 0.9,
        color,
        size: rand(1.5, 3.5),
      });
    }
  }

  // Populate dimmed background rocks for menu screens.
  seedMenuField() {
    this.rocks = [];
    for (let i = 0; i < 5; i++) {
      const size: RockSize = (["large", "medium", "small"] as RockSize[])[
        randInt(0, 2)
      ];
      const x = rand(0, WIDTH);
      const y = rand(0, HEIGHT);
      if (wrapDist(x, y, STAR.x, STAR.y) < 200) continue;
      const a = rand(0, Math.PI * 2);
      const spd = rand(20, 50);
      this.rocks.push(
        new Rock(x, y, Math.cos(a) * spd, Math.sin(a) * spd, size)
      );
    }
  }
}

// Direct (non-wrapped) distance to the star center.
function wrapDistDirect(x: number, y: number): number {
  return Math.hypot(x - STAR.x, y - STAR.y);
}

// Swept circle test: does the bullet's motion this step come within (b.r + tr)
// of a target circle at (tx, ty)? Uses the recorded displacement and wrapped
// delta so it works across the seam.
function sweptHit(b: Bullet, tx: number, ty: number, tr: number): boolean {
  // Segment start is the pre-step position; use wrapped delta from there to
  // the target center.
  const relx = wrapDelta(b.prevX, tx, WIDTH);
  const rely = wrapDelta(b.prevY, ty, HEIGHT);
  const dx = b.dispX;
  const dy = b.dispY;
  const len2 = dx * dx + dy * dy;
  let t = 0;
  if (len2 > 0.0001) {
    t = clamp((relx * dx + rely * dy) / len2, 0, 1);
  }
  const cx = relx - t * dx;
  const cy = rely - t * dy;
  const rad = b.r + tr;
  return cx * cx + cy * cy <= rad * rad;
}
