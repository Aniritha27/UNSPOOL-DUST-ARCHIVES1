/**
 * PuzzleEngine
 * Central chamber puzzle with three rotating brass spools and target
 * direction indicators (North, East, South, West).
 */
export class PuzzleEngine {
  /**
   * @param {HTMLElement} container
   * @param {Object} [callbacks]
   * @param {Function} [callbacks.onUpdate] - Called with ({ turns, aligned, total }).
   * @param {Function} [callbacks.onStatusChange] - Called with (message).
   * @param {Function} [callbacks.onSpoolRotate] - Called with (index, isAligned).
   * @param {Function} [callbacks.onSolve] - Called with (turns).
   */
  constructor(container, callbacks = {}) {
    this.container = container;
    this.callbacks = callbacks;

    this.directions = [
      { label: "North", arrow: "↑" },
      { label: "East", arrow: "→" },
      { label: "South", arrow: "↓" },
      { label: "West", arrow: "←" },
    ];

    this.modes = {
      beginner: {
        label: "01 • Beginner",
        spools: [
          { current: 0, target: 1, angle: 0 },   // Spool I: North -> East
          { current: 1, target: 2, angle: 90 },  // Spool II: East -> South
          { current: 2, target: 0, angle: 180 }, // Spool III: South -> North
        ],
      },
      intermediate: {
        label: "02 • Intermediate",
        spools: [
          { current: 2, target: 0, angle: 180 }, // Spool I: South -> North
          { current: 3, target: 1, angle: 270 }, // Spool II: West -> East
          { current: 0, target: 3, angle: 0 },   // Spool III: North -> West
          { current: 1, target: 2, angle: 90 },  // Spool IV: East -> South
        ],
      },
      expert: {
        label: "03 • Expert",
        spools: [
          { current: 3, target: 1, angle: 270 }, // Spool I: West -> East
          { current: 0, target: 2, angle: 0 },   // Spool II: North -> South
          { current: 1, target: 3, angle: 90 },  // Spool III: East -> West
          { current: 2, target: 0, angle: 180 }, // Spool IV: South -> North
          { current: 3, target: 2, angle: 270 }, // Spool V: West -> South
        ],
      },
    };

    this.roman = ["I", "II", "III", "IV", "V"];
    this.mode = "beginner";
    this.spools = [];
    this.history = [];
    this.turns = 0;
    this.hintedIndex = null;
    this.hintLevel = 0;
    this.isActive = false;
  }

  /**
   * Select difficulty mode ('beginner', 'intermediate', 'expert').
   * @param {string} modeKey
   */
  setMode(modeKey) {
    if (this.modes[modeKey]) {
      this.mode = modeKey;
    }
  }

  /**
   * Start a custom puzzle configuration (used by Daily Challenge).
   * @param {{ label: string, spools: Array<{current:number,target:number,angle:number}>, dateKey?: string }} config
   */
  startCustom(config) {
    this.mode = "daily";
    this.customLabel = config.label || "Daily Challenge";
    this.dailyDateKey = config.dateKey || null;
    this.spools = config.spools.map((s) => ({ ...s }));
    this.history = [];
    this.turns = 0;
    this.hintedIndex = null;
    this.hintLevel = 0;
    this.isActive = true;
    this.render();
    this._emitUpdate();
    this._emitStatus(`${this.customLabel}: Align all spools to match their target directions.`);
  }

  /**
   * Get display label for the current mode.
   * @returns {string}
   */
  getModeLabel() {
    if (this.mode === "daily" && this.customLabel) {
      return this.customLabel;
    }
    return this.modes[this.mode]?.label ?? "01 • Beginner";
  }

  /**
   * Initialize chamber with default preview state.
   */
  init() {
    this.spools = this.modes.beginner.spools.map((s) => ({ ...s, current: s.target, angle: s.target * 90 }));
    this.turns = 0;
    this.hintedIndex = null;
    this.hintLevel = 0;
    this.isActive = false;
    this.render();
    this._emitUpdate();
  }

  /**
   * Start a new playable puzzle in the central chamber using the active mode.
   * Beginner keeps the original: Spool I -> East, Spool II -> South, Spool III -> North.
   */
  start() {
    const preset = this.modes[this.mode] ?? this.modes.beginner;
    this.spools = preset.spools.map((s) => ({ ...s }));
    this.history = [];
    this.turns = 0;
    this.hintedIndex = null;
    this.hintLevel = 0;
    this.isActive = true;
    this.render();
    this._emitUpdate();
    this._emitStatus("Rotate each brass spool to match its target direction indicator.");
  }

  /**
   * Reset the chamber puzzle.
   */
  reset() {
    this.start();
  }

  /**
   * Provide three progressive hints without automatically rotating any spool
   * or revealing the complete answer immediately.
   * Hint 1: Spool rotation mechanic.
   * Hint 2: Identifies an unaligned spool facing the wrong direction.
   * Hint 3: Reveals the clockwise turns required for that spool.
   * @returns {string} Hint message
   */
  getHint() {
    if (!this.isActive) {
      return "This archive is already unspooled. Press Reset to play again.";
    }

    const index = this.spools.findIndex((s) => s.current !== s.target);
    if (index === -1) {
      return "All spools are already aligned.";
    }

    this.hintLevel = Math.min(this.hintLevel + 1, 3);
    const spool = this.spools[index];
    const currentDir = this.directions[spool.current].label;
    const targetDir = this.directions[spool.target].label;
    const stepsLeft = (spool.target - spool.current + 4) % 4;

    if (this.hintLevel === 1) {
      return "Hint 1/3: Click a spool (or press Enter / Space) to rotate it 90° clockwise through North, East, South, and West.";
    }

    this.hintedIndex = index;
    this._updateDomInPlace();

    if (this.hintLevel === 2) {
      return `Hint 2/3: Spool ${this.roman[index]} is currently facing ${currentDir}, which does not match its target indicator above it.`;
    }

    return `Hint 3/3: Rotate Spool ${this.roman[index]} ${stepsLeft} clockwise turn${stepsLeft > 1 ? "s" : ""} to align it with ${targetDir}.`;
  }

  /**
   * Rotate a spool 90° clockwise using cumulative angle for smooth animation.
   * @param {number} index
   */
  rotateSpool(index) {
    if (!this.isActive || !this.spools[index]) return;

    this.history.push(this.spools.map((s) => ({ ...s })));
    const spool = this.spools[index];
    spool.current = (spool.current + 1) % 4;
    spool.angle = (spool.angle ?? 0) + 90;
    this.turns += 1;
    this.hintedIndex = null;

    const isAligned = spool.current === spool.target;
    this._updateDomInPlace();
    this._emitUpdate();
    this.callbacks.onSpoolRotate?.(index, isAligned);

    if (this.isSolved()) {
      this.isActive = false;
      this._emitStatus(`Archive unspooled cleanly in ${this.turns} turns.`);
      this.callbacks.onSolve?.(this.turns);
    } else if (isAligned) {
      this._emitStatus(`Spool ${this.roman[index]} locked into alignment.`);
    }
  }

  /**
   * Undo the previous spool rotation if available.
   * @returns {boolean} Whether an undo was performed.
   */
  undo() {
    if (!this.isActive || this.history.length === 0) return false;

    this.spools = this.history.pop();
    this.turns = Math.max(0, this.turns - 1);
    this.hintedIndex = null;
    this._updateDomInPlace();
    this._emitUpdate();
    this._emitStatus("Reverted the previous spool rotation.");
    return true;
  }

  /**
   * Whether undo is currently available.
   * @returns {boolean}
   */
  canUndo() {
    return this.isActive && this.history.length > 0;
  }

  /**
   * Check whether a specific spool matches its target direction.
   * @param {number} index
   * @returns {boolean}
   */
  isSpoolAligned(index) {
    const spool = this.spools[index];
    if (!spool) return false;
    return spool.current === spool.target;
  }

  /**
   * Count how many spools match their target direction.
   * @returns {number}
   */
  getAlignedCount() {
    return this.spools.reduce(
      (count, _spool, index) => count + (this.isSpoolAligned(index) ? 1 : 0),
      0
    );
  }

  /**
   * Check whether all spools are aligned.
   * @returns {boolean}
   */
  isSolved() {
    return this.spools.length > 0 && this.getAlignedCount() === this.spools.length;
  }

  /**
   * Export serializable state for saving.
   */
  getState() {
    return {
      mode: this.mode,
      spools: this.spools.map((s) => ({ ...s })),
      turns: this.turns,
      isActive: this.isActive,
    };
  }

  /**
   * Restore puzzle state from saved object.
   * @param {Object} savedState
   */
  loadState(savedState) {
    if (!savedState || !Array.isArray(savedState.spools) || savedState.spools.length < 3) {
      this.start();
      return;
    }

    if (savedState.mode && this.modes[savedState.mode]) {
      this.mode = savedState.mode;
    }

    this.spools = savedState.spools.map((s) => {
      const current = Number(s.current) % 4;
      return {
        current,
        target: Number(s.target) % 4,
        angle: typeof s.angle === "number" ? s.angle : current * 90,
      };
    });
    this.turns = Number(savedState.turns) || 0;
    this.isActive = Boolean(savedState.isActive);
    this.hintedIndex = null;
    this.render();
    this._emitUpdate();

    if (this.isSolved()) {
      this.isActive = false;
      this._emitStatus(`Archive unspooled cleanly in ${this.turns} turns.`);
    } else {
      this._emitStatus("Rotate each brass spool to match its target direction indicator.");
    }
  }

  /**
   * Build detailed antique brass SVG graphic for a spool.
   * @param {number} index
   * @param {boolean} isAligned
   * @returns {string}
   */
  _buildSpoolSvg(index, isAligned) {
    const uid = `spool-${index}`;
    const roman = this.roman[index];
    const pointerFill = isAligned ? "#8fb489" : "#f0d79d";

    // Generate 12 outer mechanical gear notches
    const ticks = Array.from({ length: 12 }, (_, i) => {
      const deg = i * 30;
      const isCardinal = i % 3 === 0;
      return `<rect x="${isCardinal ? 58 : 59}" y="4" width="${isCardinal ? 4 : 2}" height="${isCardinal ? 9 : 6}" rx="1" fill="#a88246" transform="rotate(${deg} 60 60)" />`;
    }).join("");

    // Generate 6 rivets around the central hub
    const rivets = Array.from({ length: 6 }, (_, i) => {
      const deg = i * 60;
      return `<circle cx="60" cy="36" r="2.2" fill="#f0d79d" stroke="#4a381e" stroke-width="0.6" transform="rotate(${deg} 60 60)" />`;
    }).join("");

    return `
      <svg class="spool-svg" viewBox="0 0 120 120" width="100%" height="100%" aria-hidden="true">
        <defs>
          <radialGradient id="${uid}-rim" cx="35%" cy="30%" r="70%">
            <stop offset="0%" stop-color="#f0d79d" />
            <stop offset="40%" stop-color="#a88246" />
            <stop offset="100%" stop-color="#4d391c" />
          </radialGradient>
          <radialGradient id="${uid}-well" cx="50%" cy="45%" r="55%">
            <stop offset="0%" stop-color="#2b2117" />
            <stop offset="100%" stop-color="#0f0b07" />
          </radialGradient>
          <linearGradient id="${uid}-spoke" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#d7b26e" />
            <stop offset="50%" stop-color="#8c6a36" />
            <stop offset="100%" stop-color="#4d391c" />
          </linearGradient>
        </defs>

        <!-- Outer brass ring & gear teeth -->
        <circle cx="60" cy="60" r="56" fill="url(#${uid}-rim)" stroke="#2b1f10" stroke-width="1.5" />
        ${ticks}
        <circle cx="60" cy="60" r="47" fill="url(#${uid}-well)" stroke="#d7b26e" stroke-width="1" stroke-opacity="0.55" />
        <circle cx="60" cy="60" r="41" fill="none" stroke="#a88246" stroke-width="0.8" stroke-dasharray="3 3" />

        <!-- Mechanical spokes -->
        <g fill="url(#${uid}-spoke)" stroke="#2b1f10" stroke-width="0.7">
          <rect x="56.5" y="16" width="7" height="88" rx="2" />
          <rect x="16" y="56.5" width="88" height="7" rx="2" />
          <rect x="57" y="18" width="6" height="84" rx="2" transform="rotate(45 60 60)" opacity="0.55" />
          <rect x="57" y="18" width="6" height="84" rx="2" transform="rotate(-45 60 60)" opacity="0.55" />
        </g>

        <!-- Directional connection points (cardinal lugs) -->
        <circle cx="60" cy="12" r="4.5" fill="${pointerFill}" stroke="#2b1f10" stroke-width="1" />
        <circle cx="108" cy="60" r="3.2" fill="#8c6a36" stroke="#2b1f10" stroke-width="0.9" />
        <circle cx="60" cy="108" r="3.2" fill="#8c6a36" stroke="#2b1f10" stroke-width="0.9" />
        <circle cx="12" cy="60" r="3.2" fill="#8c6a36" stroke="#2b1f10" stroke-width="0.9" />

        <!-- Primary directional pointer needle -->
        <polygon points="60,2 53,22 60,18 67,22" fill="${pointerFill}" stroke="#2b1f10" stroke-width="0.9" />

        <!-- Central riveted hub -->
        <circle cx="60" cy="60" r="24" fill="url(#${uid}-rim)" stroke="#2b1f10" stroke-width="1.2" />
        <circle cx="60" cy="60" r="19" fill="#1b140d" stroke="#d7b26e" stroke-width="1" stroke-opacity="0.7" />
        ${rivets}
        <text x="60" y="66" text-anchor="middle" fill="#f0d79d" font-family="Georgia, serif" font-size="16" font-weight="700" letter-spacing="1">${roman}</text>
      </svg>
    `;
  }

  /**
   * Update the horizontal binding thread bridge based on alignment progress.
   */
  _updateThreadBridge() {
    if (!this.container) return;
    const aligned = this.getAlignedCount();
    const total = this.spools.length || 3;
    const pct = Math.round((aligned / total) * 100);

    this.container.dataset.aligned = String(aligned);
    const fill = this.container.querySelector(".thread-fill");
    if (fill) {
      fill.style.width = `${pct}%`;
    }
  }

  /**
   * Update existing spool DOM nodes in place so CSS rotation transitions
   * and keyboard focus are preserved smoothly.
   */
  _updateDomInPlace() {
    if (!this.container) return;
    const slots = this.container.querySelectorAll(".spool-slot");
    if (slots.length !== this.spools.length) {
      this.render();
      return;
    }

    this._updateThreadBridge();

    this.spools.forEach((spool, index) => {
      const slot = slots[index];
      const btn = slot.querySelector(".spool-btn");
      const label = slot.querySelector(".spool-label");
      const pointerFill = spool.current === spool.target ? "#8fb489" : "#f0d79d";
      const isAligned = spool.current === spool.target;
      const targetInfo = this.directions[spool.target];
      const currentInfo = this.directions[spool.current];

      slot.classList.toggle("is-aligned", isAligned);
      slot.classList.toggle("is-hinted", this.hintedIndex === index);

      if (btn) {
        btn.disabled = !this.isActive;
        btn.style.transform = `rotate(${spool.angle}deg)`;
        btn.setAttribute(
          "aria-label",
          `Spool ${this.roman[index]}, facing ${currentInfo.label}, target ${targetInfo.label}`
        );
        const pointer = btn.querySelector("polygon");
        const topLug = btn.querySelector('circle[cy="12"]');
        if (pointer) pointer.setAttribute("fill", pointerFill);
        if (topLug) topLug.setAttribute("fill", pointerFill);
      }

      if (label) {
        label.textContent = isAligned
          ? `Spool ${this.roman[index]} • Aligned`
          : `Spool ${this.roman[index]} • ${currentInfo.label}`;
      }
    });
  }

  /**
   * Render the three spool slots and target direction indicators.
   */
  render() {
    if (!this.container) return;
    this.container.innerHTML = "";
    this.container.dataset.count = String(this.spools.length);

    // Horizontal binding thread bridge behind the spools
    const bridge = document.createElement("div");
    bridge.className = "thread-bridge";
    bridge.setAttribute("aria-hidden", "true");
    const fill = document.createElement("div");
    fill.className = "thread-fill";
    bridge.appendChild(fill);
    this.container.appendChild(bridge);

    this.spools.forEach((spool, index) => {
      const slot = document.createElement("div");
      slot.className = "spool-slot";

      const isAligned = spool.current === spool.target;
      if (isAligned) slot.classList.add("is-aligned");
      if (this.hintedIndex === index) slot.classList.add("is-hinted");

      const targetInfo = this.directions[spool.target];
      const currentInfo = this.directions[spool.current];

      // Target direction indicator
      const indicator = document.createElement("div");
      indicator.className = "target-indicator";
      indicator.innerHTML = `<span>Target</span><span class="target-arrow" aria-hidden="true">${targetInfo.arrow}</span><span>${targetInfo.label}</span>`;

      // Interactive brass spool
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "spool-btn";
      btn.disabled = !this.isActive;
      btn.style.transform = `rotate(${spool.angle ?? spool.current * 90}deg)`;
      btn.setAttribute(
        "aria-label",
        `Spool ${this.roman[index]}, facing ${currentInfo.label}, target ${targetInfo.label}`
      );
      btn.innerHTML = this._buildSpoolSvg(index, isAligned);
      btn.addEventListener("click", () => this.rotateSpool(index));
      btn.addEventListener("keydown", (event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          this.rotateSpool(index);
        }
      });

      // Footer label
      const label = document.createElement("span");
      label.className = "spool-label";
      label.textContent = isAligned
        ? `Spool ${this.roman[index]} • Aligned`
        : `Spool ${this.roman[index]} • ${currentInfo.label}`;

      slot.appendChild(indicator);
      slot.appendChild(btn);
      slot.appendChild(label);
      this.container.appendChild(slot);
    });

    this._updateThreadBridge();
  }

  _emitUpdate() {
    this.callbacks.onUpdate?.({
      turns: this.turns,
      aligned: this.getAlignedCount(),
      total: this.spools.length,
    });
  }

  _emitStatus(message) {
    this.callbacks.onStatusChange?.(message);
  }
}
