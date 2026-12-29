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

    this.roman = ["I", "II", "III"];
    this.spools = [];
    this.turns = 0;
    this.hintedIndex = null;
    this.isActive = false;
  }

  /**
   * Initialize chamber with default preview state.
   */
  init() {
    this.spools = [
      { current: 0, target: 0 },
      { current: 1, target: 1 },
      { current: 2, target: 2 },
    ];
    this.turns = 0;
    this.hintedIndex = null;
    this.isActive = false;
    this.render();
    this._emitUpdate();
  }

  /**
   * Start a new playable puzzle in the central chamber.
   */
  start() {
    this.spools = [
      { current: 3, target: 0 }, // Needs 1 turn to North
      { current: 0, target: 2 }, // Needs 2 turns to South
      { current: 2, target: 1 }, // Needs 3 turns to East
    ];
    this.turns = 0;
    this.hintedIndex = null;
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
   * Highlight one unaligned spool and provide a directional hint.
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

    this.hintedIndex = index;
    const spool = this.spools[index];
    const targetDir = this.directions[spool.target].label;
    const stepsLeft = (spool.target - spool.current + 4) % 4;
    this.render();

    return `Spool ${this.roman[index]} needs ${stepsLeft} clockwise turn${stepsLeft > 1 ? "s" : ""} to face ${targetDir}.`;
  }

  /**
   * Rotate a spool 90° clockwise.
   * @param {number} index
   */
  rotateSpool(index) {
    if (!this.isActive || !this.spools[index]) return;

    const spool = this.spools[index];
    spool.current = (spool.current + 1) % 4;
    this.turns += 1;
    this.hintedIndex = null;

    const isAligned = spool.current === spool.target;
    this.render();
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
   * Count how many spools match their target direction.
   * @returns {number}
   */
  getAlignedCount() {
    return this.spools.filter((s) => s.current === s.target).length;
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
    if (!savedState || !Array.isArray(savedState.spools) || savedState.spools.length !== 3) {
      this.start();
      return;
    }

    this.spools = savedState.spools.map((s) => ({
      current: Number(s.current) % 4,
      target: Number(s.target) % 4,
    }));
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
   * Render the three spool slots and target direction indicators.
   */
  render() {
    if (!this.container) return;
    this.container.innerHTML = "";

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
      btn.style.transform = `rotate(${spool.current * 90}deg)`;
      btn.setAttribute(
        "aria-label",
        `Spool ${this.roman[index]}, facing ${currentInfo.label}, target ${targetInfo.label}`
      );
      btn.innerHTML = `
        <span class="spool-pointer" aria-hidden="true"></span>
        <span class="spool-core">${this.roman[index]}</span>
      `;
      btn.addEventListener("click", () => this.rotateSpool(index));

      // Footer label
      const label = document.createElement("span");
      label.className = "spool-label";
      label.textContent = isAligned ? "Aligned" : currentInfo.label;

      slot.appendChild(indicator);
      slot.appendChild(btn);
      slot.appendChild(label);
      this.container.appendChild(slot);
    });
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
