import {
  ROCK,
  SHIP_R,
  BULLET_R,
  SAUCER_R,
  SHIP_FACING_UP,
  type RockSize,
} from "./constants";
import { rand, randInt } from "./mathutil";

export interface Body {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
}

export class Ship implements Body {
  x: number;
  y: number;
  vx = 0;
  vy = 0;
  r = SHIP_R;
  angle = SHIP_FACING_UP; // facing, radians
  thrusting = false;
  invuln = 0; // seconds of invulnerability remaining

  constructor(x: number, y: number) {
    this.x = x;
    this.y = y;
  }
}

export class Bullet implements Body {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r = BULLET_R;
  life: number;
  fromSaucer: boolean;
  // Trail of recent positions for the curved streak.
  trail: { x: number; y: number }[] = [];
  // Swept-collision bookkeeping: pre-step position and this step's displacement.
  prevX: number;
  prevY: number;
  dispX = 0;
  dispY = 0;

  constructor(
    x: number,
    y: number,
    vx: number,
    vy: number,
    life: number,
    fromSaucer = false
  ) {
    this.x = x;
    this.y = y;
    this.prevX = x;
    this.prevY = y;
    this.vx = vx;
    this.vy = vy;
    this.life = life;
    this.fromSaucer = fromSaucer;
  }
}

export class Rock implements Body {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  size: RockSize;
  angle = rand(0, Math.PI * 2);
  spin: number; // rad/s, cosmetic
  // Irregular polygon: unit radii per vertex.
  verts: number[];

  constructor(x: number, y: number, vx: number, vy: number, size: RockSize) {
    this.x = x;
    this.y = y;
    this.vx = vx;
    this.vy = vy;
    this.size = size;
    this.r = ROCK[size].r;
    this.spin = rand(-0.8, 0.8);
    const n = randInt(8, 11);
    this.verts = [];
    for (let i = 0; i < n; i++) {
      this.verts.push(rand(0.72, 1.0));
    }
  }
}

export class Saucer implements Body {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r = SAUCER_R;
  fireTimer: number;
  age = 0;
  distance = 0; // horizontal distance travelled

  constructor(x: number, y: number, vx: number, vy: number, fireTimer: number) {
    this.x = x;
    this.y = y;
    this.vx = vx;
    this.vy = vy;
    this.fireTimer = fireTimer;
  }
}
