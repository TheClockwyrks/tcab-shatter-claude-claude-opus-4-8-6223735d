// Logical play-field dimensions. All gameplay math is in this space.
export const WIDTH = 1280;
export const HEIGHT = 720;

// Star lives at the center of the field for the whole game.
export const STAR = { x: WIDTH / 2, y: HEIGHT / 2 };
export const STAR_CORE_R = 30;
export const STAR_HALO_R = 120;

// Ship spawn / safe point: directly below the star, clear of the core.
export const SAFE_POINT = { x: 640, y: 560 };
export const SHIP_FACING_UP = -Math.PI / 2; // 270deg, straight up

// Palette (specs/overview.md).
export const COLORS = {
  bg: "#060910",
  ship: "#6cf0ff",
  thrust: "#ffd166",
  bullet: "#f2f5f7",
  rock: "#9aa7bd",
  starCore: "#ffd27a",
  starHalo: "#ff7b3d",
  saucer: "#ff5c8a",
  text: "#e6edf3",
  textDim: "#8a94a6",
  textFaint: "#4a5567",
} as const;

// Monospace system stack — renders identically offline, no web fonts.
export const MONO =
  '"SFMono-Regular", "SF Mono", Menlo, Consolas, "Liberation Mono", "DejaVu Sans Mono", monospace';

// --- Physics ---
export const MU = 4_500_000; // gravitational parameter, px^3 / s^2
export const GRAVITY_SOFTEN = 90; // softening radius
export const FIXED_DT = 1 / 120; // 120 Hz simulation

// Ship
export const SHIP_R = 14;
export const SHIP_TURN = (300 * Math.PI) / 180; // rad/s
export const SHIP_THRUST = 480; // px/s^2
export const SHIP_DRAG_HALFLIFE = 3.0; // seconds to lose half speed
export const SHIP_MAX_SPEED = 680;

// Bullets
export const BULLET_R = 3;
export const BULLET_SPEED = 520; // added to ship velocity along facing
export const BULLET_LIFE = 1.5;
export const BULLET_MAX = 4;
export const BULLET_COOLDOWN = 0.18;

// Rocks
export type RockSize = "large" | "medium" | "small";
export const ROCK: Record<
  RockSize,
  { r: number; minSpeed: number; maxSpeed: number; score: number }
> = {
  large: { r: 46, minSpeed: 60, maxSpeed: 110, score: 20 },
  medium: { r: 26, minSpeed: 90, maxSpeed: 150, score: 50 },
  small: { r: 14, minSpeed: 130, maxSpeed: 210, score: 100 },
};
export const SPLIT_KICK = 90; // px/s perpendicular fan

// Saucer
export const SAUCER_R = 18;
export const SAUCER_SPEED = 140;
export const SAUCER_SCORE = 200;
export const SAUCER_FIRST = 18; // seconds into a game
export const SAUCER_MIN_GAP = 25;
export const SAUCER_MAX_GAP = 35;
export const SAUCER_FIRE_INTERVAL = 1.6;
export const SAUCER_BULLET_SPEED = 300;
export const SAUCER_BULLET_LIFE = 1.4;
export const SAUCER_MAX_LIFE = 12; // seconds on field
export const SAUCER_MAX_DISTANCE = WIDTH * 1.5;

// Flow
export const START_LIVES = 3;
export const RESPAWN_INVULN = 2.5;
export const EXTRA_LIFE_STEP = 10_000;
export const WAVE_BANNER_TIME = 1.5;
