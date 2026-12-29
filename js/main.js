import { AtmosphereEngine } from "./atmosphere.js";
import { AudioEngine } from "./audio.js";
import { PuzzleEngine } from "./puzzle.js";

const SAVE_KEY = "unspool_save_v1";
const SETTINGS_KEY = "unspool_settings_v1";

/**
 * GameApp
 * Coordinates the main menu, modals, atmosphere canvas, audio engine,
 * and puzzle module.
 */
class GameApp {
  constructor() {
    this.elements = {
      canvas: document.getElementById("atmosphere-canvas"),
      mainMenu: document.getElementById("main-menu"),
      gameShell: document.getElementById("game-app"),
      board: document.getElementById("puzzle-board"),
      message: document.getElementById("puzzle-message"),
      hudLevel: document.getElementById("hud-level"),
      hudTurns: document.getElementById("hud-turns"),
      hudAligned: document.getElementById("hud-aligned"),
      modeButtons: document.querySelectorAll(".mode-btn"),
      victoryBanner: document.getElementById("victory-banner"),
      victoryTurnsValue: document.getElementById("victory-turns-value"),
      btnPlayAgain: document.getElementById("btn-play-again"),

      // Menu buttons
      btnMenuStart: document.getElementById("btn-menu-start"),
      btnMenuContinue: document.getElementById("btn-menu-continue"),
      btnMenuSettings: document.getElementById("btn-menu-settings"),
      btnMenuHowTo: document.getElementById("btn-menu-howto"),
      btnMenuCredits: document.getElementById("btn-menu-credits"),

      // In-game buttons
      btnReturnMenu: document.getElementById("btn-return-menu"),
      btnReset: document.getElementById("btn-reset"),
      btnHint: document.getElementById("btn-hint"),
      btnAtmosphere: document.getElementById("btn-atmosphere"),
      btnMute: document.getElementById("btn-mute"),

      // Modals
      modalSettings: document.getElementById("modal-settings"),
      modalHowTo: document.getElementById("modal-howto"),
      modalCredits: document.getElementById("modal-credits"),
      modalReset: document.getElementById("modal-reset"),
      btnConfirmReset: document.getElementById("btn-confirm-reset"),
      settingDust: document.getElementById("setting-dust"),
      settingAudio: document.getElementById("setting-audio"),
      settingVolume: document.getElementById("setting-volume"),
      btnClearSave: document.getElementById("btn-clear-save"),
      settingsFeedback: document.getElementById("settings-feedback"),
    };

    this.settings = this._loadSettings();

    this.atmosphere = new AtmosphereEngine(this.elements.canvas, {
      particleCount: 70,
    });

    this.audio = new AudioEngine({
      enabled: this.settings.audio,
      volume: this.settings.volume,
    });

    this.puzzle = new PuzzleEngine(this.elements.board, {
      onUpdate: (stats) => this.handleUpdate(stats),
      onStatusChange: (message) => this.updateStatus(message),
      onSpoolRotate: (_index, isAligned) => {
        this.audio.playRotate();
        if (isAligned) {
          this.audio.playAlign();
        }
      },
      onSolve: (turns) => this.handleSolve(turns),
    });
  }

  /**
   * Boot the application and bind DOM events.
   */
  init() {
    this.atmosphere.init();
    this._applySettings();
    this.puzzle.init();
    this._updateContinueState();
    this._bindEvents();
  }

  /**
   * Attach menu, modal, audio, and in-game event listeners.
   */
  _bindEvents() {
    // Unlock Web Audio on first user interaction anywhere in the app
    const unlockOnce = () => {
      this.audio.unlock();
      window.removeEventListener("pointerdown", unlockOnce);
      window.removeEventListener("keydown", unlockOnce);
    };
    window.addEventListener("pointerdown", unlockOnce, { once: true });
    window.addEventListener("keydown", unlockOnce, { once: true });

    // Difficulty mode selector buttons
    this.elements.modeButtons?.forEach((btn) => {
      btn.addEventListener("click", () => {
        this.audio.playClick();
        const mode = btn.dataset.mode;
        this.puzzle.setMode(mode);
        this.elements.modeButtons.forEach((b) => {
          const active = b.dataset.mode === mode;
          b.classList.toggle("is-active", active);
          b.setAttribute("aria-pressed", String(active));
        });
      });
    });

    // Main Menu buttons
    this.elements.btnMenuStart?.addEventListener("click", () => {
      this.audio.playClick();
      this.elements.victoryBanner?.classList.add("is-hidden");
      this.elements.board?.classList.remove("is-solved");
      this._showGame();
      this.puzzle.start();
      this._updateModeLabel();
      this._saveProgress();
    });

    this.elements.btnMenuContinue?.addEventListener("click", () => {
      const saved = this._loadProgress();
      if (!saved) return;
      this.audio.playClick();
      this._showGame();
      this.puzzle.loadState(saved);
      this._updateModeLabel();
    });

    this.elements.btnMenuSettings?.addEventListener("click", () => {
      this.audio.playClick();
      if (this.elements.settingsFeedback) {
        this.elements.settingsFeedback.textContent = "";
      }
      this._openModal(this.elements.modalSettings);
    });

    this.elements.btnMenuHowTo?.addEventListener("click", () => {
      this.audio.playClick();
      this._openModal(this.elements.modalHowTo);
    });

    this.elements.btnMenuCredits?.addEventListener("click", () => {
      this.audio.playClick();
      this._openModal(this.elements.modalCredits);
    });

    // In-game controls
    this.elements.btnReturnMenu?.addEventListener("click", () => {
      this.audio.playClick();
      this._saveProgress();
      this._showMenu();
    });

    this.elements.btnReset?.addEventListener("click", () => {
      this.audio.playClick();
      const state = this.puzzle.getState();
      if (state.isActive && state.turns > 0) {
        this._openModal(this.elements.modalReset);
        return;
      }
      this._performReset();
    });

    this.elements.btnConfirmReset?.addEventListener("click", () => {
      this.audio.playClick();
      this._closeAllModals();
      this._performReset();
    });

    this.elements.btnPlayAgain?.addEventListener("click", () => {
      this.audio.playClick();
      this._performReset();
    });

    this.elements.btnHint?.addEventListener("click", () => {
      this.audio.playClick();
      const hintMessage = this.puzzle.getHint();
      this.updateStatus(hintMessage);
    });

    this.elements.btnAtmosphere?.addEventListener("click", () => {
      this.audio.playClick();
      const isOn = this.atmosphere.toggle();
      this.settings.dust = isOn;
      this._saveSettings();
      this._syncAtmosphereUI(isOn);
    });

    this.elements.btnMute?.addEventListener("click", () => {
      const isOn = this.audio.toggleMute();
      this.settings.audio = isOn;
      this._saveSettings();
      this._syncAudioUI(isOn);
      if (isOn) this.audio.playClick();
    });

    // Settings modal controls
    this.elements.settingDust?.addEventListener("change", (event) => {
      const isOn = Boolean(event.target.checked);
      this.settings.dust = isOn;
      this._saveSettings();
      if (isOn) {
        this.atmosphere.start();
      } else {
        this.atmosphere.stop();
      }
      this._syncAtmosphereUI(isOn);
      this.audio.playClick();
    });

    this.elements.settingAudio?.addEventListener("change", (event) => {
      const isOn = Boolean(event.target.checked);
      this.settings.audio = isOn;
      this.audio.setEnabled(isOn);
      this._saveSettings();
      this._syncAudioUI(isOn);
      if (isOn) this.audio.playClick();
    });

    this.elements.settingVolume?.addEventListener("input", (event) => {
      const volume = Number(event.target.value) / 100;
      this.settings.volume = volume;
      this.audio.setVolume(volume);
      this._saveSettings();
    });

    this.elements.btnClearSave?.addEventListener("click", () => {
      this.audio.playClick();
      this._clearProgress();
      if (this.elements.settingsFeedback) {
        this.elements.settingsFeedback.textContent = "Saved archive progress cleared.";
      }
    });

    // Close modals via close buttons or backdrop click
    document.querySelectorAll("[data-close-modal]").forEach((btn) => {
      btn.addEventListener("click", () => {
        this.audio.playClick();
        this._closeAllModals();
      });
    });

    [
      this.elements.modalSettings,
      this.elements.modalHowTo,
      this.elements.modalCredits,
      this.elements.modalReset,
    ].forEach((modal) => {
      modal?.addEventListener("click", (event) => {
        if (event.target === modal) {
          this._closeAllModals();
        }
      });
    });

    // Keyboard Escape to close active modal
    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape") {
        this._closeAllModals();
      }
    });
  }

  _showGame() {
    this._closeAllModals();
    this.elements.mainMenu?.classList.add("is-hidden");
    this.elements.gameShell?.classList.remove("is-hidden");
    this.elements.gameShell?.setAttribute("aria-hidden", "false");
  }

  _showMenu() {
    this._closeAllModals();
    this._updateContinueState();
    this.elements.gameShell?.classList.add("is-hidden");
    this.elements.gameShell?.setAttribute("aria-hidden", "true");
    this.elements.mainMenu?.classList.remove("is-hidden");
  }

  _openModal(modal) {
    this._closeAllModals();
    modal?.classList.remove("is-hidden");
  }

  _closeAllModals() {
    [
      this.elements.modalSettings,
      this.elements.modalHowTo,
      this.elements.modalCredits,
      this.elements.modalReset,
    ].forEach((modal) => modal?.classList.add("is-hidden"));
  }

  _performReset() {
    this.elements.board?.classList.remove("is-solved");
    this.elements.victoryBanner?.classList.add("is-hidden");
    this.puzzle.reset();
    this._updateModeLabel();
    this._saveProgress();
  }

  _updateModeLabel() {
    if (this.elements.hudLevel) {
      this.elements.hudLevel.textContent = this.puzzle.getModeLabel();
    }
  }

  handleUpdate({ turns, aligned, total }) {
    if (this.elements.hudTurns) {
      this.elements.hudTurns.textContent = String(turns);
    }
    if (this.elements.hudAligned) {
      this.elements.hudAligned.textContent = `${aligned} / ${total}`;
    }
    this._saveProgress();
  }

  updateStatus(message) {
    if (this.elements.message && message) {
      this.elements.message.textContent = message;
    }
  }

  handleSolve(turns) {
    this.audio.playVictory();
    this.elements.board?.classList.add("is-solved");
    if (this.elements.victoryTurnsValue) {
      this.elements.victoryTurnsValue.textContent = String(turns);
    }
    this.elements.victoryBanner?.classList.remove("is-hidden");
    this._saveProgress();
    if (this.elements.message) {
      this.elements.message.textContent = "All three spools aligned. The archive seal is unbound.";
    }
  }

  _applySettings() {
    if (this.settings.dust) {
      this.atmosphere.start();
    } else {
      this.atmosphere.stop();
    }
    this._syncAtmosphereUI(this.settings.dust);
    this._syncAudioUI(this.settings.audio);
    if (this.elements.settingVolume) {
      this.elements.settingVolume.value = String(Math.round(this.settings.volume * 100));
    }
  }

  _syncAtmosphereUI(isOn) {
    if (this.elements.settingDust) {
      this.elements.settingDust.checked = isOn;
    }
    if (this.elements.btnAtmosphere) {
      this.elements.btnAtmosphere.setAttribute("aria-pressed", String(isOn));
      this.elements.btnAtmosphere.textContent = isOn ? "Dust: On" : "Dust: Off";
    }
  }

  _syncAudioUI(isOn) {
    if (this.elements.settingAudio) {
      this.elements.settingAudio.checked = isOn;
    }
    if (this.elements.btnMute) {
      this.elements.btnMute.setAttribute("aria-pressed", String(!isOn));
      this.elements.btnMute.textContent = isOn ? "Audio: On" : "Audio: Muted";
    }
  }

  _updateContinueState() {
    const hasSave = Boolean(this._loadProgress());
    if (this.elements.btnMenuContinue) {
      this.elements.btnMenuContinue.disabled = !hasSave;
    }
  }

  _saveProgress() {
    try {
      window.localStorage.setItem(SAVE_KEY, JSON.stringify(this.puzzle.getState()));
    } catch {
      // Ignore storage errors (e.g. private browsing restrictions)
    }
  }

  _loadProgress() {
    try {
      const raw = window.localStorage.getItem(SAVE_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }

  _clearProgress() {
    try {
      window.localStorage.removeItem(SAVE_KEY);
    } catch {
      // Ignore storage errors
    }
    this._updateContinueState();
  }

  _saveSettings() {
    try {
      window.localStorage.setItem(SETTINGS_KEY, JSON.stringify(this.settings));
    } catch {
      // Ignore storage errors
    }
  }

  _loadSettings() {
    const defaults = { dust: true, audio: true, volume: 0.6 };
    try {
      const raw = window.localStorage.getItem(SETTINGS_KEY);
      return raw ? { ...defaults, ...JSON.parse(raw) } : defaults;
    } catch {
      return defaults;
    }
  }
}

document.addEventListener("DOMContentLoaded", () => {
  const app = new GameApp();
  app.init();
});
