import { AtmosphereEngine } from "./atmosphere.js";
import { PuzzleEngine } from "./puzzle.js";

/**
 * GameApp
 * Coordinates the UI, atmosphere canvas, and puzzle module.
 */
class GameApp {
  constructor() {
    this.elements = {
      canvas: document.getElementById("atmosphere-canvas"),
      board: document.getElementById("puzzle-board"),
      message: document.getElementById("puzzle-message"),
      hudMoves: document.getElementById("hud-moves"),
      hudStatus: document.getElementById("hud-status"),
      btnStart: document.getElementById("btn-start"),
      btnReset: document.getElementById("btn-reset"),
      btnAtmosphere: document.getElementById("btn-atmosphere"),
    };

    this.atmosphere = new AtmosphereEngine(this.elements.canvas, {
      particleCount: 70,
    });

    this.puzzle = new PuzzleEngine(this.elements.board, {
      onMove: (moves) => this.updateMoves(moves),
      onStatusChange: (status, message) => this.updateStatus(status, message),
      onSolve: (moves) => this.handleSolve(moves),
    });
  }

  /**
   * Boot the application and bind DOM events.
   */
  init() {
    this.atmosphere.init();
    this.puzzle.init();
    this._bindEvents();
  }

  /**
   * Attach UI control event listeners.
   */
  _bindEvents() {
    this.elements.btnStart?.addEventListener("click", () => {
      this.puzzle.start();
    });

    this.elements.btnReset?.addEventListener("click", () => {
      this.puzzle.reset();
    });

    this.elements.btnAtmosphere?.addEventListener("click", () => {
      const isOn = this.atmosphere.toggle();
      this.elements.btnAtmosphere.setAttribute("aria-pressed", String(isOn));
      this.elements.btnAtmosphere.textContent = isOn ? "Dust: On" : "Dust: Off";
    });
  }

  updateMoves(moves) {
    if (this.elements.hudMoves) {
      this.elements.hudMoves.textContent = String(moves);
    }
  }

  updateStatus(status, message) {
    if (this.elements.hudStatus) {
      this.elements.hudStatus.textContent = status;
    }
    if (this.elements.message && message) {
      this.elements.message.textContent = message;
    }
  }

  handleSolve(moves) {
    if (this.elements.message) {
      this.elements.message.textContent = `Archive unspooled cleanly in ${moves} moves. Press Reset to play again.`;
    }
  }
}

document.addEventListener("DOMContentLoaded", () => {
  const app = new GameApp();
  app.init();
});
