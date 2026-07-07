import { WIDTH, HEIGHT } from "./constants";

export function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

export function rand(min: number, max: number): number {
  return min + Math.random() * (max - min);
}

export function randInt(min: number, max: number): number {
  return Math.floor(rand(min, max + 1));
}

// Wrap a coordinate into [0, size).
export function wrap(v: number, size: number): number {
  return ((v % size) + size) % size;
}

// Shortest signed delta from a to b on a wrapped axis of given size.
// Result is in (-size/2, size/2].
export function wrapDelta(a: number, b: number, size: number): number {
  let d = b - a;
  d = ((d % size) + size) % size;
  if (d > size / 2) d -= size;
  return d;
}

// Shortest wrapped distance between two points on the torus.
export function wrapDist(
  ax: number,
  ay: number,
  bx: number,
  by: number
): number {
  const dx = wrapDelta(ax, bx, WIDTH);
  const dy = wrapDelta(ay, by, HEIGHT);
  return Math.hypot(dx, dy);
}
