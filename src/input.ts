// Keyboard input. Tracks held keys and a queue of discrete "pressed" actions
// (menu navigation, confirm, back, pause) consumed once per frame.

export type Action =
  | "up"
  | "down"
  | "confirm"
  | "back"
  | "pause"
  | "mute";

export class Input {
  private held = new Set<string>();
  private queue: Action[] = [];

  constructor() {
    window.addEventListener("keydown", this.onKeyDown);
    window.addEventListener("keyup", this.onKeyUp);
    window.addEventListener("blur", () => this.held.clear());
  }

  private onKeyDown = (e: KeyboardEvent) => {
    const code = e.code;
    // Prevent scrolling / default for game keys.
    if (
      [
        "ArrowUp",
        "ArrowDown",
        "ArrowLeft",
        "ArrowRight",
        "Space",
        "KeyW",
        "KeyA",
        "KeyS",
        "KeyD",
        "KeyP",
        "Enter",
      ].includes(code)
    ) {
      e.preventDefault();
    }

    if (!e.repeat) {
      switch (code) {
        case "ArrowUp":
        case "KeyW":
          this.queue.push("up");
          break;
        case "ArrowDown":
        case "KeyS":
          this.queue.push("down");
          break;
        case "Enter":
        case "Space":
          this.queue.push("confirm");
          break;
        case "Escape":
          this.queue.push("back");
          break;
        case "KeyP":
          this.queue.push("pause");
          break;
        case "KeyM":
          this.queue.push("mute");
          break;
      }
    }
    this.held.add(code);
  };

  private onKeyUp = (e: KeyboardEvent) => {
    this.held.delete(e.code);
  };

  isHeld(...codes: string[]): boolean {
    return codes.some((c) => this.held.has(c));
  }

  // Flight controls
  turnLeft(): boolean {
    return this.isHeld("ArrowLeft", "KeyA");
  }
  turnRight(): boolean {
    return this.isHeld("ArrowRight", "KeyD");
  }
  thrust(): boolean {
    return this.isHeld("ArrowUp", "KeyW");
  }
  fire(): boolean {
    return this.isHeld("Space");
  }

  // Drain discrete actions.
  takeActions(): Action[] {
    const q = this.queue;
    this.queue = [];
    return q;
  }
}
