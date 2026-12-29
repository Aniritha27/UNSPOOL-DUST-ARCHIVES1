import {
  ACHIEVEMENTS,
  evaluateSolveAchievements,
  loadAchievements,
  saveAchievements,
} from "./achievements.js";
import {
  formatDateKey,
  generateDailyPuzzle,
  getChallengeNumber,
  loadDailyHistory,
  recordDailyCompletion,
} from "./daily.js";
import { AtmosphereEngine } from "./atmosphere.js";
import { AudioEngine } from "./audio.js";
import { LORE_ENTRIES, SPOOL_DESCRIPTIONS } from "./lore.js";
import { PuzzleEngine } from "./puzzle.js";

const SAVE_KEY = "unspool_save_v1";
const SETTINGS_KEY = "unspool_settings_v1";
const LORE_KEY = "unspool_lore_v1";
const TUTORIAL_KEY = "unspool_tutorial_done_v1";
const STATS_KEY = "unspool_stats_v1";

const TUTORIAL_STEPS = [
  {
    heading: "Spool Rotation",
    text: "Click any brass spool—or focus it with Tab and press Enter or Space—to rotate it 90° clockwise through North, East, South, and West.",
  },
  {
    heading: "Target Direction",
    text: "Each spool displays a target direction indicator above it (↑ North, → East, ↓ South, ← West). Rotate the spool until its glowing pointer needle matches that mark.",
  },
  {
    heading: "Alignment",
    text: "When a spool reaches its target direction, its connection points glow sage green and the horizontal binding thread bridge advances across the chamber.",
  },
  {
    heading: "Seal Unlocking",
    text: "Align every spool in the chamber to unbind the archive seal, record your final turn count, and unlock new story fragments and achievements.",
  },
];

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
      btnMenuDaily: document.getElementById("btn-menu-daily"),
      btnMenuContinue: document.getElementById("btn-menu-continue"),
      btnMenuSettings: document.getElementById("btn-menu-settings"),
      btnMenuHowTo: document.getElementById("btn-menu-howto"),
      btnMenuCredits: document.getElementById("btn-menu-credits"),

      // In-game buttons
      btnPause: document.getElementById("btn-pause"),
      btnReturnMenu: document.getElementById("btn-return-menu"),
      btnUndo: document.getElementById("btn-undo"),
      btnReset: document.getElementById("btn-reset"),
      btnHint: document.getElementById("btn-hint"),
      btnLore: document.getElementById("btn-lore"),
      btnAchievements: document.getElementById("btn-achievements"),
      btnDailyCal: document.getElementById("btn-daily-cal"),
      btnPlayToday: document.getElementById("btn-play-today"),
      btnAtmosphere: document.getElementById("btn-atmosphere"),
      btnMute: document.getElementById("btn-mute"),

      // Modals
      modalSettings: document.getElementById("modal-settings"),
      modalHowTo: document.getElementById("modal-howto"),
      modalCredits: document.getElementById("modal-credits"),
      modalReset: document.getElementById("modal-reset"),
      modalLore: document.getElementById("modal-lore"),
      modalAchievements: document.getElementById("modal-achievements"),
      modalDaily: document.getElementById("modal-daily"),
      modalTutorial: document.getElementById("modal-tutorial"),
      modalPause: document.getElementById("modal-pause"),
      btnPauseResume: document.getElementById("btn-pause-resume"),
      btnPauseResumeX: document.getElementById("btn-pause-resume-x"),
      btnPauseRestart: document.getElementById("btn-pause-restart"),
      btnPauseSettings: document.getElementById("btn-pause-settings"),
      btnPauseMenu: document.getElementById("btn-pause-menu"),
      tutorialStepLabel: document.getElementById("tutorial-step-label"),
      tutorialHeading: document.getElementById("tutorial-heading"),
      tutorialText: document.getElementById("tutorial-text"),
      btnTutorialBack: document.getElementById("btn-tutorial-back"),
      btnTutorialNext: document.getElementById("btn-tutorial-next"),
      btnTutorialSkip: document.getElementById("btn-tutorial-skip"),
      btnTutorialSkipX: document.getElementById("btn-tutorial-skip-x"),
      dailySummary: document.getElementById("daily-summary"),
      dailyCalendar: document.getElementById("daily-calendar"),
      dailyHistoryList: document.getElementById("daily-history"),
      achievementsProgress: document.getElementById("achievements-progress"),
      achievementsList: document.getElementById("achievements-list"),
      loreProgress: document.getElementById("lore-progress"),
      loreEntries: document.getElementById("lore-entries"),
      btnConfirmReset: document.getElementById("btn-confirm-reset"),
      settingDust: document.getElementById("setting-dust"),
      settingAudio: document.getElementById("setting-audio"),
      settingVolume: document.getElementById("setting-volume"),
      settingAmbientVolume: document.getElementById("setting-ambient-volume"),
      settingReduceMotion: document.getElementById("setting-reduce-motion"),
      settingHighContrast: document.getElementById("setting-high-contrast"),
      settingTheme: document.getElementById("setting-theme"),
      btnExportBackup: document.getElementById("btn-export-backup"),
      btnImportBackup: document.getElementById("btn-import-backup"),
      inputImportBackup: document.getElementById("input-import-backup"),
      btnClearSave: document.getElementById("btn-clear-save"),
      settingsFeedback: document.getElementById("settings-feedback"),
    };

    this.settings = this._loadSettings();
    this.unlockedLore = this._loadLore();
    this.unlockedAchievements = loadAchievements();
    this.dailyHistory = loadDailyHistory();
    this.stats = this._loadStats();
    this.currentDailyKey = null;
    this.usedHintThisRun = false;
    this.tutorialStep = 0;
    this.isPaused = false;

    this.atmosphere = new AtmosphereEngine(this.elements.canvas, {
      particleCount: 70,
    });

    this.audio = new AudioEngine({
      enabled: this.settings.audio,
      volume: this.settings.volume,
      ambientVolume: this.settings.ambientVolume,
    });

    this.puzzle = new PuzzleEngine(this.elements.board, {
      onUpdate: (stats) => this.handleUpdate(stats),
      onStatusChange: (message) => this.updateStatus(message),
      onSpoolRotate: (index, isAligned) => {
        this.audio.playRotate();
        if (isAligned) {
          this.audio.playAlign();
          const newlyUnlocked = this._unlockLore("entry_align");
          const spoolInfo = SPOOL_DESCRIPTIONS[index];
          if (newlyUnlocked) {
            this.updateStatus(`Lore Unlocked: Brass Heartbeat — ${spoolInfo?.name ?? "Spool"} aligned.`);
          } else if (spoolInfo) {
            this.updateStatus(`${spoolInfo.name}: ${spoolInfo.text}`);
          }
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
      this.currentDailyKey = null;
      this.elements.victoryBanner?.classList.add("is-hidden");
      this.elements.board?.classList.remove("is-solved");
      this._showGame();
      this.puzzle.start();
      this._updateModeLabel();
      this._saveProgress();
      this._maybeShowTutorial();
    });

    this.elements.btnMenuDaily?.addEventListener("click", () => {
      this.audio.playClick();
      this._startDailyChallenge();
    });

    this.elements.btnDailyCal?.addEventListener("click", () => {
      this.audio.playClick();
      this._renderDailyModal();
      this._openModal(this.elements.modalDaily);
    });

    this.elements.btnPlayToday?.addEventListener("click", () => {
      this.audio.playClick();
      this._closeAllModals();
      this._startDailyChallenge();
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
    this.elements.btnPause?.addEventListener("click", () => {
      this.audio.playClick();
      this._pauseGame();
    });

    this.elements.btnPauseResume?.addEventListener("click", () => {
      this.audio.playClick();
      this._resumeGame();
    });

    this.elements.btnPauseResumeX?.addEventListener("click", () => {
      this.audio.playClick();
      this._resumeGame();
    });

    this.elements.btnPauseRestart?.addEventListener("click", () => {
      this.audio.playClick();
      this._resumeGame();
      const state = this.puzzle.getState();
      if (state.isActive && state.turns > 0) {
        this._openModal(this.elements.modalReset);
        return;
      }
      this._performReset();
    });

    this.elements.btnPauseSettings?.addEventListener("click", () => {
      this.audio.playClick();
      this._openModal(this.elements.modalSettings);
    });

    this.elements.btnPauseMenu?.addEventListener("click", () => {
      this.audio.playClick();
      this._resumeGame();
      this._saveProgress();
      this._showMenu();
    });

    this.elements.btnReturnMenu?.addEventListener("click", () => {
      this.audio.playClick();
      this._saveProgress();
      this._showMenu();
    });

    this.elements.btnUndo?.addEventListener("click", () => {
      if (this.isPaused) return;
      this.audio.playClick();
      if (this.puzzle.undo()) {
        this._saveProgress();
      }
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
      this.usedHintThisRun = true;
      const hintMessage = this.puzzle.getHint();
      this.updateStatus(hintMessage);
    });

    this.elements.btnLore?.addEventListener("click", () => {
      this.audio.playClick();
      this._renderLoreModal();
      this._openModal(this.elements.modalLore);
    });

    this.elements.btnAchievements?.addEventListener("click", () => {
      this.audio.playClick();
      this._renderAchievementsModal();
      this._openModal(this.elements.modalAchievements);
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

    this.elements.settingAmbientVolume?.addEventListener("input", (event) => {
      const ambientVolume = Number(event.target.value) / 100;
      this.settings.ambientVolume = ambientVolume;
      this.audio.setAmbientVolume(ambientVolume);
      this._saveSettings();
    });

    this.elements.settingReduceMotion?.addEventListener("change", (event) => {
      const reduceMotion = Boolean(event.target.checked);
      this.settings.reduceMotion = reduceMotion;
      document.body.dataset.motion = reduceMotion ? "reduced" : "full";
      if (reduceMotion) {
        this.atmosphere.stop();
      } else if (this.settings.dust) {
        this.atmosphere.start();
      }
      this._saveSettings();
    });

    this.elements.settingHighContrast?.addEventListener("change", (event) => {
      const highContrast = Boolean(event.target.checked);
      this.settings.highContrast = highContrast;
      document.body.dataset.contrast = highContrast ? "high" : "normal";
      this._saveSettings();
    });

    this.elements.settingTheme?.addEventListener("change", (event) => {
      const theme = event.target.value;
      this.settings.theme = theme;
      document.body.dataset.theme = theme;
      this._saveSettings();
    });

    this.elements.btnExportBackup?.addEventListener("click", () => {
      this.audio.playClick();
      this._exportBackup();
    });

    this.elements.btnImportBackup?.addEventListener("click", () => {
      this.audio.playClick();
      this.elements.inputImportBackup?.click();
    });

    this.elements.inputImportBackup?.addEventListener("change", (event) => {
      const file = event.target.files?.[0];
      if (file) {
        this._importBackupFile(file);
      }
      event.target.value = "";
    });

    this.elements.btnClearSave?.addEventListener("click", () => {
      this.audio.playClick();
      this._clearProgress();
      if (this.elements.settingsFeedback) {
        this.elements.settingsFeedback.textContent = "Saved archive progress cleared.";
      }
    });

    this.elements.btnTutorialBack?.addEventListener("click", () => {
      this.audio.playClick();
      if (this.tutorialStep > 0) {
        this.tutorialStep -= 1;
        this._renderTutorialStep();
      }
    });

    this.elements.btnTutorialNext?.addEventListener("click", () => {
      this.audio.playClick();
      if (this.tutorialStep < TUTORIAL_STEPS.length - 1) {
        this.tutorialStep += 1;
        this._renderTutorialStep();
      } else {
        this._completeTutorial();
      }
    });

    [this.elements.btnTutorialSkip, this.elements.btnTutorialSkipX].forEach((btn) => {
      btn?.addEventListener("click", () => {
        this.audio.playClick();
        this._completeTutorial();
      });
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
      this.elements.modalLore,
      this.elements.modalAchievements,
      this.elements.modalDaily,
    ].forEach((modal) => {
      modal?.addEventListener("click", (event) => {
        if (event.target === modal) {
          this._closeAllModals();
        }
      });
    });

    // Keyboard Escape to close active modal or toggle Pause/Resume in game
    document.addEventListener("keydown", (event) => {
      if (event.key !== "Escape") return;

      const isGameVisible = !this.elements.gameShell?.classList.contains("is-hidden");
      const anyOtherModalOpen = [
        this.elements.modalSettings,
        this.elements.modalHowTo,
        this.elements.modalCredits,
        this.elements.modalReset,
        this.elements.modalLore,
        this.elements.modalAchievements,
        this.elements.modalDaily,
        this.elements.modalTutorial,
      ].some((m) => m && !m.classList.contains("is-hidden"));

      if (anyOtherModalOpen) {
        this._closeAllModals();
        return;
      }

      if (this.isPaused) {
        this._resumeGame();
      } else if (isGameVisible) {
        this._pauseGame();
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
      this.elements.modalLore,
      this.elements.modalAchievements,
      this.elements.modalDaily,
      this.elements.modalTutorial,
      this.elements.modalPause,
    ].forEach((modal) => modal?.classList.add("is-hidden"));
  }

  _pauseGame() {
    this.isPaused = true;
    this.elements.board?.setAttribute("inert", "");
    if (this.elements.board) {
      this.elements.board.style.pointerEvents = "none";
    }
    this._openModal(this.elements.modalPause);
  }

  _resumeGame() {
    this.isPaused = false;
    this.elements.board?.removeAttribute("inert");
    if (this.elements.board) {
      this.elements.board.style.pointerEvents = "";
    }
    this.elements.modalPause?.classList.add("is-hidden");
  }

  _maybeShowTutorial() {
    try {
      if (window.localStorage.getItem(TUTORIAL_KEY) === "1") return;
    } catch {
      return;
    }
    this.tutorialStep = 0;
    this._renderTutorialStep();
    this._openModal(this.elements.modalTutorial);
  }

  _renderTutorialStep() {
    const step = TUTORIAL_STEPS[this.tutorialStep];
    if (!step) return;
    if (this.elements.tutorialStepLabel) {
      this.elements.tutorialStepLabel.textContent = `Step ${this.tutorialStep + 1} of ${TUTORIAL_STEPS.length}`;
    }
    if (this.elements.tutorialHeading) {
      this.elements.tutorialHeading.textContent = step.heading;
    }
    if (this.elements.tutorialText) {
      this.elements.tutorialText.textContent = step.text;
    }
    if (this.elements.btnTutorialBack) {
      this.elements.btnTutorialBack.disabled = this.tutorialStep === 0;
    }
    if (this.elements.btnTutorialNext) {
      this.elements.btnTutorialNext.textContent =
        this.tutorialStep === TUTORIAL_STEPS.length - 1 ? "Begin" : "Next";
    }
  }

  _completeTutorial() {
    try {
      window.localStorage.setItem(TUTORIAL_KEY, "1");
    } catch {
      // Ignore storage errors
    }
    this._closeAllModals();
  }

  _startDailyChallenge() {
    const today = formatDateKey();
    const daily = generateDailyPuzzle(today);
    this.currentDailyKey = today;
    this.usedHintThisRun = false;
    this.elements.victoryBanner?.classList.add("is-hidden");
    this.elements.board?.classList.remove("is-solved");
    this._showGame();
    this.puzzle.startCustom(daily);
    this._updateModeLabel();
    this._saveProgress();
  }

  _performReset() {
    this.usedHintThisRun = false;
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
    if (this.elements.btnUndo) {
      this.elements.btnUndo.disabled = !this.puzzle.canUndo();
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

    const modeKey = this.puzzle.getState().mode || "beginner";
    this._unlockLore(`entry_${modeKey}`);
    this._recordSolveStats(modeKey, turns);

    if (modeKey === "daily" && this.currentDailyKey) {
      this.dailyHistory = recordDailyCompletion(this.currentDailyKey, turns);
    }

    const newlyEarned = evaluateSolveAchievements(
      { mode: modeKey, turns, usedHint: this.usedHintThisRun },
      this.unlockedAchievements
    );
    if (newlyEarned.length > 0) {
      this.unlockedAchievements.push(...newlyEarned);
      saveAchievements(this.unlockedAchievements);
    }

    if (this.elements.victoryTurnsValue) {
      this.elements.victoryTurnsValue.textContent = String(turns);
    }
    this.elements.victoryBanner?.classList.remove("is-hidden");
    this._saveProgress();
    if (this.elements.message) {
      this.elements.message.textContent =
        newlyEarned.length > 0
          ? `Achievement unlocked (${newlyEarned.length})! Check Achievements & Lore.`
          : "All spools aligned. Open Lore to read your archive fragments.";
    }
  }

  _renderDailyModal() {
    if (!this.elements.dailyCalendar || !this.elements.dailyHistoryList || !this.elements.dailySummary) {
      return;
    }

    const now = new Date();
    const todayKey = formatDateKey(now);
    const todayNum = getChallengeNumber(todayKey);
    const completedCount = Object.keys(this.dailyHistory).length;
    const todayDone = Boolean(this.dailyHistory[todayKey]?.solved);

    this.elements.dailySummary.textContent =
      `Challenge #${todayNum} (${todayKey}) • ${todayDone ? "Completed" : "Not Completed"} • ${completedCount} Total Days`;

    // Render current month calendar grid
    this.elements.dailyCalendar.innerHTML = "";
    const weekdays = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
    weekdays.forEach((day) => {
      const h = document.createElement("div");
      h.className = "cal-day-header";
      h.textContent = day;
      this.elements.dailyCalendar.appendChild(h);
    });

    const year = now.getFullYear();
    const month = now.getMonth();
    const firstDay = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();

    for (let i = 0; i < firstDay; i++) {
      const empty = document.createElement("div");
      empty.className = "cal-cell is-empty";
      this.elements.dailyCalendar.appendChild(empty);
    }

    for (let day = 1; day <= daysInMonth; day++) {
      const key = formatDateKey(new Date(year, month, day));
      const cell = document.createElement("div");
      cell.className = "cal-cell";
      if (key === todayKey) cell.classList.add("is-today");
      if (this.dailyHistory[key]?.solved) cell.classList.add("is-completed");
      cell.textContent = String(day);
      this.elements.dailyCalendar.appendChild(cell);
    }

    // Render recent completion history list
    this.elements.dailyHistoryList.innerHTML = "";
    const keys = Object.keys(this.dailyHistory).sort().reverse().slice(0, 10);
    if (keys.length === 0) {
      const emptyMsg = document.createElement("p");
      emptyMsg.className = "lore-entry-text";
      emptyMsg.textContent = "No daily challenges completed yet. Start today's archive to begin your record.";
      this.elements.dailyHistoryList.appendChild(emptyMsg);
      return;
    }

    keys.forEach((key) => {
      const record = this.dailyHistory[key];
      const item = document.createElement("article");
      item.className = "lore-entry";
      item.innerHTML = `
        <div class="lore-entry-header">
          <h3 class="lore-entry-title">Daily #${record.number}</h3>
          <span class="lore-badge">${key}</span>
        </div>
        <p class="lore-entry-text">Completed in ${record.turns} turns.</p>
      `;
      this.elements.dailyHistoryList.appendChild(item);
    });
  }

  _renderAchievementsModal() {
    if (!this.elements.achievementsList || !this.elements.achievementsProgress) return;
    this.elements.achievementsProgress.textContent =
      `${this.unlockedAchievements.length} / ${ACHIEVEMENTS.length} Unlocked • ${this.stats.totalCompleted} Solved • ${this.stats.totalTurns} Total Turns`;
    this.elements.achievementsList.innerHTML = "";

    // Show best performance & difficulty progress summary card
    const summary = document.createElement("article");
    summary.className = "lore-entry";
    const bestB = this.stats.bestTurns.beginner ?? "—";
    const bestI = this.stats.bestTurns.intermediate ?? "—";
    const bestE = this.stats.bestTurns.expert ?? "—";
    summary.innerHTML = `
      <div class="lore-entry-header">
        <h3 class="lore-entry-title">Archive Record</h3>
        <span class="lore-badge">${this.stats.totalCompleted} Completed</span>
      </div>
      <p class="lore-entry-text">
        Beginner: ${this.stats.completedByMode.beginner || 0} (Best: ${bestB}) •
        Intermediate: ${this.stats.completedByMode.intermediate || 0} (Best: ${bestI}) •
        Expert: ${this.stats.completedByMode.expert || 0} (Best: ${bestE})
      </p>
    `;
    this.elements.achievementsList.appendChild(summary);

    ACHIEVEMENTS.forEach((item) => {
      const isUnlocked = this.unlockedAchievements.includes(item.id);
      const card = document.createElement("article");
      card.className = isUnlocked ? "lore-entry" : "lore-entry is-locked";
      card.innerHTML = `
        <div class="lore-entry-header">
          <h3 class="lore-entry-title">${item.title}</h3>
          <span class="lore-badge">${isUnlocked ? "Unlocked" : "Locked"}</span>
        </div>
        <p class="lore-entry-text">${item.description}</p>
      `;
      this.elements.achievementsList.appendChild(card);
    });
  }

  _unlockLore(id) {
    if (this.unlockedLore.includes(id)) return false;
    this.unlockedLore.push(id);
    try {
      window.localStorage.setItem(LORE_KEY, JSON.stringify(this.unlockedLore));
    } catch {
      // Ignore storage errors
    }
    return true;
  }

  _loadLore() {
    const defaults = ["entry_vault"];
    try {
      const raw = window.localStorage.getItem(LORE_KEY);
      if (!raw) return defaults;
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? [...new Set([...defaults, ...parsed])] : defaults;
    } catch {
      return defaults;
    }
  }

  _renderLoreModal() {
    if (!this.elements.loreEntries || !this.elements.loreProgress) return;
    this.elements.loreProgress.textContent = `${this.unlockedLore.length} / ${LORE_ENTRIES.length} Fragments Unlocked`;
    this.elements.loreEntries.innerHTML = "";

    LORE_ENTRIES.forEach((entry) => {
      const isUnlocked = this.unlockedLore.includes(entry.id);
      const card = document.createElement("article");
      card.className = isUnlocked ? "lore-entry" : "lore-entry is-locked";
      card.innerHTML = `
        <div class="lore-entry-header">
          <h3 class="lore-entry-title">${entry.chapter}: ${isUnlocked ? entry.title : "Sealed Fragment"}</h3>
          <span class="lore-badge">${isUnlocked ? "Unlocked" : "Locked"}</span>
        </div>
        <p class="lore-entry-text">${isUnlocked ? entry.text : entry.unlockHint}</p>
      `;
      this.elements.loreEntries.appendChild(card);
    });
  }

  _applySettings() {
    document.body.dataset.theme = this.settings.theme || "brass";
    document.body.dataset.contrast = this.settings.highContrast ? "high" : "normal";
    document.body.dataset.motion = this.settings.reduceMotion ? "reduced" : "full";

    if (this.settings.dust && !this.settings.reduceMotion) {
      this.atmosphere.start();
    } else {
      this.atmosphere.stop();
    }
    this._syncAtmosphereUI(this.settings.dust);
    this._syncAudioUI(this.settings.audio);
    if (this.elements.settingVolume) {
      this.elements.settingVolume.value = String(Math.round(this.settings.volume * 100));
    }
    if (this.elements.settingAmbientVolume) {
      this.elements.settingAmbientVolume.value = String(
        Math.round((this.settings.ambientVolume ?? 0.5) * 100)
      );
    }
    if (this.elements.settingReduceMotion) {
      this.elements.settingReduceMotion.checked = Boolean(this.settings.reduceMotion);
    }
    if (this.elements.settingHighContrast) {
      this.elements.settingHighContrast.checked = Boolean(this.settings.highContrast);
    }
    if (this.elements.settingTheme) {
      this.elements.settingTheme.value = this.settings.theme || "brass";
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

  _loadStats() {
    const defaults = {
      totalCompleted: 0,
      totalTurns: 0,
      completedByMode: { beginner: 0, intermediate: 0, expert: 0, daily: 0 },
      bestTurns: { beginner: null, intermediate: null, expert: null, daily: null },
    };
    try {
      const raw = window.localStorage.getItem(STATS_KEY);
      if (!raw) return defaults;
      const parsed = JSON.parse(raw);
      return {
        ...defaults,
        ...parsed,
        completedByMode: { ...defaults.completedByMode, ...(parsed.completedByMode || {}) },
        bestTurns: { ...defaults.bestTurns, ...(parsed.bestTurns || {}) },
      };
    } catch {
      return defaults;
    }
  }

  _recordSolveStats(modeKey, turns) {
    this.stats.totalCompleted += 1;
    this.stats.totalTurns += turns;
    this.stats.completedByMode[modeKey] = (this.stats.completedByMode[modeKey] || 0) + 1;

    const currentBest = this.stats.bestTurns[modeKey];
    if (currentBest === null || currentBest === undefined || turns < currentBest) {
      this.stats.bestTurns[modeKey] = turns;
    }

    try {
      window.localStorage.setItem(STATS_KEY, JSON.stringify(this.stats));
    } catch {
      // Ignore storage errors
    }
  }

  _exportBackup() {
    const payload = {
      app: "unspool-dust-archives",
      version: 1,
      exportedAt: new Date().toISOString(),
      data: {
        save: this._loadProgress(),
        settings: this.settings,
        lore: this.unlockedLore,
        achievements: this.unlockedAchievements,
        dailyHistory: this.dailyHistory,
        stats: this.stats,
      },
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "unspool-dust-archives-backup.json";
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    if (this.elements.settingsFeedback) {
      this.elements.settingsFeedback.textContent = "Backup exported successfully.";
    }
  }

  _importBackupFile(file) {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        if (!parsed || parsed.app !== "unspool-dust-archives" || typeof parsed.data !== "object") {
          if (this.elements.settingsFeedback) {
            this.elements.settingsFeedback.textContent = "Invalid backup file format.";
          }
          return;
        }

        const confirmed = window.confirm(
          "Restore this backup? Your current saved progress and settings will be replaced."
        );
        if (!confirmed) return;

        const { save, settings, lore, achievements, dailyHistory, stats } = parsed.data;
        if (save) window.localStorage.setItem(SAVE_KEY, JSON.stringify(save));
        if (settings && typeof settings === "object") {
          this.settings = { ...this._loadSettings(), ...settings };
          this._saveSettings();
          this._applySettings();
        }
        if (Array.isArray(lore)) {
          this.unlockedLore = lore;
          window.localStorage.setItem(LORE_KEY, JSON.stringify(lore));
        }
        if (Array.isArray(achievements)) {
          this.unlockedAchievements = achievements;
          saveAchievements(achievements);
        }
        if (dailyHistory && typeof dailyHistory === "object") {
          this.dailyHistory = dailyHistory;
          window.localStorage.setItem("unspool_daily_history_v1", JSON.stringify(dailyHistory));
        }
        if (stats && typeof stats === "object") {
          this.stats = { ...this._loadStats(), ...stats };
          window.localStorage.setItem(STATS_KEY, JSON.stringify(this.stats));
        }

        this._updateContinueState();
        if (this.elements.settingsFeedback) {
          this.elements.settingsFeedback.textContent = "Backup restored successfully.";
        }
      } catch {
        if (this.elements.settingsFeedback) {
          this.elements.settingsFeedback.textContent = "Could not parse backup JSON file.";
        }
      }
    };
    reader.readAsText(file);
  }

  _saveSettings() {
    try {
      window.localStorage.setItem(SETTINGS_KEY, JSON.stringify(this.settings));
    } catch {
      // Ignore storage errors
    }
  }

  _loadSettings() {
    const defaults = {
      dust: true,
      audio: true,
      volume: 0.6,
      ambientVolume: 0.5,
      reduceMotion: false,
      highContrast: false,
      theme: "brass",
    };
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
