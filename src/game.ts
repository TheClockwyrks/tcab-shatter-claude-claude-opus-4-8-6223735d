import { WIDTH, HEIGHT, COLORS, FIXED_DT } from "./constants";
import { World } from "./world";
import { Renderer } from "./render";
import { Input } from "./input";
import { AudioEngine } from "./audio";
import { Ship } from "./entities";

type State = "title" | "howto" | "playing" | "paused" | "gameover";

export class Game {
  private world: World;
  private renderer: Renderer;
  private input: Input;
  private audio: AudioEngine;
  private state: State = "title";
  private accumulator = 0;

  private titleSel = 0; // 0 PLAY, 1 HOW TO PLAY
  private pauseSel = 0; // 0 Resume, 1 Restart, 2 Quit
  private overSel = 0; // 0 Play again, 1 Menu
  private titleShip: Ship;
  private uiTime = 0;

  constructor(ctx: CanvasRenderingContext2D) {
    this.renderer = new Renderer(ctx);
    this.input = new Input();
    this.audio = new AudioEngine();
    this.world = new World();
    this.world.seedMenuField();
    this.titleShip = new Ship(WIDTH * 0.62, HEIGHT * 0.66);
    this.titleShip.angle = -Math.PI / 2.5;
  }

  // Minimal read-only snapshot for automated verification (harmless in prod).
  debugInfo() {
    return {
      state: this.state,
      time: this.world.gameTime,
      score: this.world.score,
      wave: this.world.wave,
      lives: this.world.lives,
      rocks: this.world.rocks.length,
      bullets: this.world.bullets.length,
      shipAlive: !!this.world.ship,
      invuln: this.world.ship?.invuln ?? 0,
      saucer: this.world.saucerActive,
    };
  }

  forceState(s: State) {
    this.state = s;
  }

  private startGame() {
    this.world = new World();
    this.state = "playing";
    this.accumulator = 0;
  }

  frame(realDt: number) {
    this.uiTime += realDt;
    this.handleActions();

    if (this.state === "playing") {
      this.accumulator += Math.min(realDt, 0.1);
      const controls = {
        left: this.input.turnLeft(),
        right: this.input.turnRight(),
        thrust: this.input.thrust(),
        fire: this.input.fire(),
      };
      while (this.accumulator >= FIXED_DT) {
        this.world.step(FIXED_DT, controls);
        this.accumulator -= FIXED_DT;
        if (this.world.gameOver) {
          this.state = "gameover";
          this.overSel = 0;
          this.audio.stopContinuous();
          break;
        }
      }
      // continuous audio
      this.audio.setThrust(!!this.world.ship?.thrusting);
      this.audio.setSaucer(this.world.saucerActive);
      // dispatch discrete sound events
      for (const s of this.world.takeSounds()) this.audio.play(s);
    } else {
      // Drift the dimmed menu field slowly for life.
      if (this.state === "title" || this.state === "gameover") {
        this.accumulator += Math.min(realDt, 0.1);
        while (this.accumulator >= FIXED_DT) {
          this.driftMenu(FIXED_DT);
          this.accumulator -= FIXED_DT;
        }
      }
      this.audio.stopContinuous();
      this.world.takeSounds();
    }

    this.render();
  }

  private driftMenu(dt: number) {
    // Move menu-background rocks only (no gravity churn, keep it calm).
    for (const r of this.world.rocks) {
      r.x = (((r.x + r.vx * dt) % WIDTH) + WIDTH) % WIDTH;
      r.y = (((r.y + r.vy * dt) % HEIGHT) + HEIGHT) % HEIGHT;
      r.angle += r.spin * dt * 0.4;
    }
  }

  private handleActions() {
    for (const a of this.input.takeActions()) {
      // Any interaction unlocks audio.
      this.audio.resume();
      if (a === "mute") {
        this.audio.toggleMute();
        continue;
      }
      switch (this.state) {
        case "title":
          if (a === "up") this.titleSel = (this.titleSel + 1) % 2;
          else if (a === "down") this.titleSel = (this.titleSel + 1) % 2;
          else if (a === "confirm") {
            if (this.titleSel === 0) this.startGame();
            else this.state = "howto";
          }
          break;
        case "howto":
          if (a === "confirm" || a === "back") this.state = "title";
          break;
        case "playing":
          if (a === "back" || a === "pause") {
            this.state = "paused";
            this.pauseSel = 0;
            this.audio.stopContinuous();
          }
          break;
        case "paused":
          if (a === "up") this.pauseSel = (this.pauseSel + 2) % 3;
          else if (a === "down") this.pauseSel = (this.pauseSel + 1) % 3;
          else if (a === "back" || a === "pause") this.state = "playing";
          else if (a === "confirm") {
            if (this.pauseSel === 0) this.state = "playing";
            else if (this.pauseSel === 1) this.startGame();
            else {
              this.state = "title";
              this.world = new World();
              this.world.seedMenuField();
            }
          }
          break;
        case "gameover":
          if (a === "up") this.overSel = (this.overSel + 1) % 2;
          else if (a === "down") this.overSel = (this.overSel + 1) % 2;
          else if (a === "confirm") {
            if (this.overSel === 0) this.startGame();
            else {
              this.state = "title";
              this.world = new World();
              this.world.seedMenuField();
            }
          }
          break;
      }
    }
  }

  // ---------------- Rendering ----------------
  private render() {
    const r = this.renderer;
    r.clear();
    switch (this.state) {
      case "title":
        this.renderTitle();
        break;
      case "howto":
        this.renderHowTo();
        break;
      case "playing":
        r.drawScene(this.world);
        this.renderHUD();
        break;
      case "paused":
        r.drawScene(this.world);
        this.renderHUD();
        this.renderPause();
        break;
      case "gameover":
        this.renderGameOver();
        break;
    }
    this.renderMuteHint();
  }

  private renderTitle() {
    const r = this.renderer;
    // dimmed field furniture
    r.drawStar(0.55);
    for (const rock of this.world.rocks) r.drawRock(rock, 0.22);
    r.drawShip(this.titleShip, 0.5);

    r.text("SHATTER", WIDTH / 2, 250, {
      size: 130,
      color: COLORS.ship,
      glow: COLORS.ship,
      letterSpacing: 18,
    });
    r.text("GRAVITY WELL SHOOTER", WIDTH / 2, 370, {
      size: 30,
      color: COLORS.textDim,
      weight: "normal",
      letterSpacing: 12,
    });

    this.menuItem("PLAY", WIDTH / 2, 468, this.titleSel === 0);
    this.menuItem("HOW TO PLAY", WIDTH / 2, 524, this.titleSel === 1);

    r.text("▲  ▼  MOVE     ENTER  SELECT", WIDTH / 2, 676, {
      size: 18,
      color: COLORS.textFaint,
      weight: "normal",
      letterSpacing: 6,
    });
  }

  private menuItem(label: string, x: number, y: number, selected: boolean) {
    const r = this.renderer;
    if (selected) {
      r.text(label, x, y, {
        size: 34,
        color: COLORS.text,
        glow: COLORS.ship,
        letterSpacing: 8,
      });
      // arrows flanking the selected item
      const w = this.approxWidth(label, 34, 8);
      const pulse = 0.5 + 0.5 * Math.sin(this.uiTime * 6);
      r.text("▶", x - w / 2 - 34, y, {
        size: 26,
        color: COLORS.ship,
        glow: COLORS.ship,
        alpha: 0.6 + 0.4 * pulse,
      });
      r.text("◀", x + w / 2 + 34, y, {
        size: 26,
        color: COLORS.ship,
        glow: COLORS.ship,
        alpha: 0.6 + 0.4 * pulse,
      });
    } else {
      r.text(label, x, y, {
        size: 34,
        color: COLORS.textDim,
        weight: "normal",
        letterSpacing: 8,
      });
    }
  }

  private approxWidth(label: string, size: number, spacing: number): number {
    // monospace ~0.6 em per glyph
    return label.length * (size * 0.6 + spacing) - spacing;
  }

  private renderHowTo() {
    const r = this.renderer;
    r.drawStar(0.4);
    r.text("HOW TO PLAY", WIDTH / 2, 90, {
      size: 48,
      color: COLORS.ship,
      glow: COLORS.ship,
      letterSpacing: 8,
    });
    const lines: [string, string][] = [
      ["ROTATE", "LEFT / RIGHT   or   A / D"],
      ["THRUST", "UP   or   W    (momentum — you coast)"],
      ["FIRE", "SPACE   (max 4 shots, rate-limited)"],
      ["PAUSE", "ESC  or  P        MUTE   M"],
      ["", ""],
      ["GRAVITY", "The star pulls bullets and rocks — not"],
      ["", "your ship. Shots and rocks curve past it;"],
      ["", "curve a bullet around the star to hit"],
      ["", "the far side."],
      ["", ""],
      ["SHATTER", "A hit splits a rock: LARGE into two"],
      ["", "MEDIUM, MEDIUM into two SMALL, SMALL"],
      ["", "into nothing. Clear every rock to reach"],
      ["", "the next, denser wave. Beware the saucer."],
    ];
    let y = 170;
    for (const [k, v] of lines) {
      if (k) {
        r.text(k, WIDTH / 2 - 250, y, {
          size: 22,
          color: COLORS.ship,
          align: "right",
          letterSpacing: 3,
        });
      }
      if (v) {
        r.text(v, WIDTH / 2 - 210, y, {
          size: 22,
          color: COLORS.text,
          align: "left",
          weight: "normal",
          letterSpacing: 2,
        });
      }
      y += k || v ? 36 : 18;
    }
    r.text("ESC  /  ENTER   BACK", WIDTH / 2, 680, {
      size: 18,
      color: COLORS.textFaint,
      weight: "normal",
      letterSpacing: 6,
    });
  }

  private renderHUD() {
    const r = this.renderer;
    // Score, top-left, ~44px.
    r.text(String(this.world.score), 40, 50, {
      size: 44,
      color: COLORS.text,
      align: "left",
      glow: COLORS.ship,
      letterSpacing: 2,
    });
    // Lives as small ship glyphs starting near (44, 92).
    const ctx = r.ctx;
    for (let i = 0; i < this.world.lives - 1; i++) {
      ctx.save();
      ctx.translate(52 + i * 30, 96);
      ctx.rotate(-Math.PI / 2);
      ctx.shadowBlur = 8;
      ctx.shadowColor = COLORS.ship;
      ctx.strokeStyle = COLORS.ship;
      ctx.lineWidth = 1.6;
      ctx.lineJoin = "round";
      ctx.beginPath();
      ctx.moveTo(11, 0);
      ctx.lineTo(-8, 7);
      ctx.lineTo(-4, 0);
      ctx.lineTo(-8, -7);
      ctx.closePath();
      ctx.stroke();
      ctx.restore();
    }

    // Wave banner.
    if (this.world.inBanner) {
      r.text(`WAVE ${this.world.bannerWave}`, WIDTH / 2, HEIGHT / 2 - 30, {
        size: 64,
        color: COLORS.text,
        glow: COLORS.ship,
        letterSpacing: 10,
      });
    }

    // Extra life flash.
    if (this.world.extraLifeFlash > 0) {
      const alpha = Math.min(1, this.world.extraLifeFlash);
      r.text("EXTRA SHIP", WIDTH / 2, 120, {
        size: 30,
        color: COLORS.thrust,
        glow: COLORS.thrust,
        letterSpacing: 6,
        alpha,
      });
    }
  }

  private panel(cx: number, cy: number, w: number, h: number) {
    const ctx = this.renderer.ctx;
    const x = cx - w / 2;
    const y = cy - h / 2;
    const rad = 18;
    ctx.save();
    ctx.shadowBlur = 40;
    ctx.shadowColor = "rgba(0,0,0,0.6)";
    ctx.fillStyle = "rgba(15, 22, 36, 0.92)";
    ctx.strokeStyle = "rgba(108, 240, 255, 0.18)";
    ctx.lineWidth = 1.5;
    roundRect(ctx, x, y, w, h, rad);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.stroke();
    ctx.restore();
  }

  private renderPause() {
    const r = this.renderer;
    // dim overlay
    const ctx = r.ctx;
    ctx.save();
    ctx.fillStyle = "rgba(6, 9, 16, 0.55)";
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
    ctx.restore();

    this.panel(WIDTH / 2, HEIGHT / 2, 460, 340);
    r.text("PAUSED", WIDTH / 2, HEIGHT / 2 - 110, {
      size: 44,
      color: COLORS.ship,
      glow: COLORS.ship,
      letterSpacing: 8,
    });
    const items = ["RESUME", "RESTART", "QUIT TO MENU"];
    for (let i = 0; i < items.length; i++) {
      this.menuItem(
        items[i],
        WIDTH / 2,
        HEIGHT / 2 - 20 + i * 56,
        this.pauseSel === i
      );
    }
  }

  private renderGameOver() {
    const r = this.renderer;
    // dimmed field behind
    r.drawStar(0.4);
    for (const rock of this.world.rocks) r.drawRock(rock, 0.18);

    this.panel(WIDTH / 2, HEIGHT / 2, 580, 420);
    r.text("SHATTER", WIDTH / 2, HEIGHT / 2 - 150, {
      size: 22,
      color: COLORS.textDim,
      weight: "normal",
      letterSpacing: 10,
    });
    r.text("GAME OVER", WIDTH / 2, HEIGHT / 2 - 90, {
      size: 68,
      color: COLORS.ship,
      glow: COLORS.ship,
      letterSpacing: 8,
    });
    r.text(`SCORE ${this.world.score}`, WIDTH / 2, HEIGHT / 2 - 15, {
      size: 40,
      color: COLORS.text,
      letterSpacing: 6,
    });
    r.text(`WAVE ${this.world.wave}`, WIDTH / 2, HEIGHT / 2 + 30, {
      size: 24,
      color: COLORS.textDim,
      weight: "normal",
      letterSpacing: 6,
    });
    this.menuItem("PLAY AGAIN", WIDTH / 2, HEIGHT / 2 + 105, this.overSel === 0);
    this.menuItem("MENU", WIDTH / 2, HEIGHT / 2 + 160, this.overSel === 1);
  }

  private renderMuteHint() {
    const r = this.renderer;
    if (this.state === "playing" || this.state === "paused") {
      r.text(this.muted() ? "♪ MUTED  (M)" : "♪  (M)", WIDTH - 30, 40, {
        size: 16,
        color: COLORS.textFaint,
        align: "right",
        weight: "normal",
        letterSpacing: 2,
      });
    }
  }

  private muted() {
    return (this.audio as any).muted as boolean;
  }
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
