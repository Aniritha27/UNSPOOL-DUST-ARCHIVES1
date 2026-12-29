/**
 * PuzzleEngine
 * Modular placeholder puzzle logic for Unspool: Dust Archives.
 * Renders a 3x3 alignment grid where clicking a tile cycles its rune/state.
 */
export class PuzzleEngine {
  /**
   * @param {HTMLElement} container - Target DOM element for the puzzle board.
   * @param {Object} [callbacks]
   * @param {Function} [callbacks.onMove] - Called with (moveCount) on each player move.
   * @param {Function} [callbacks.onStatusChange] - Called with (statusText, message).
   * @param {Function} [callbacks.onSolve] - Called when the puzzle is solved.
   */
  constructor(container, callbacks = {}) {
    this.container = container;
    this.callbacks = callbacks;

    this.symbols = ["I", "II", "III"];
    this.gridSize = 9;
    this.targetState = 0; // All tiles aligned to index 0 ("I")

    this.tiles = [];
    this.moves = 0;
    this.isActive = false;
  }

  /**
   * Initialize and render the default board state.
   */
  init() {
    this.tiles = Array.from({ length: this.gridSize }, () => 0);
    this.moves = 0;
    this.isActive = false;
    this.render();
    this._emitStatus("Ready", "Press Start to begin unspooling Archive 01.");
  }

  /**
   * Start or restart a playable puzzle session.
   */
  start() {
    this.tiles = Array.from({ length: this.gridSize }, (_, idx) => (idx % 2 === 0 ? 1 : 2));
    this.moves = 0;
    this.isActive = true;
    this.render();
    this._emitMove();
    this._emitStatus("Active", "Click fragments to align every tile to I.");
  }

  /**
   * Reset the board to a fresh active state.
   */
  reset() {
    this.start();
  }

  /**
   * Export serializable puzzle state for saving.
   * @returns {{tiles: number[], moves: number, isActive: boolean}}
   */
  getState() {
    return {
      tiles: [...this.tiles],
      moves: this.moves,
      isActive: this.isActive,
    };
  }

  /**
   * Restore puzzle state from a previously saved object.
   * @param {{tiles: number[], moves: number, isActive: boolean}} savedState
   */
  loadState(savedState) {
    if (!savedState || !Array.isArray(savedState.tiles)) {
      this.start();
      return;
    }

    this.tiles = savedState.tiles.slice(0, this.gridSize);
    this.moves = Number(savedState.moves) || 0;
    this.isActive = Boolean(savedState.isActive);
    this.render();
    this._emitMove();

    if (this.isSolved()) {
      this.isActive = false;
      this._emitStatus("Unspooled", `Archive aligned in ${this.moves} moves.`);
    } else {
      this._emitStatus("Active", "Click fragments to align every tile to I.");
    }
  }

  /**
   * Handle interaction on a specific tile index.
   * @param {number} index
   */
  handleTileClick(index) {
    if (!this.isActive) return;

    this.tiles[index] = (this.tiles[index] + 1) % this.symbols.length;
    this.moves += 1;
    const isAligned = this.tiles[index] === this.targetState;
    this.render();
    this._emitMove();
    this.callbacks.onTileRotate?.(index, isAligned);

    if (this.isSolved()) {
      this.isActive = false;
      this._emitStatus("Unspooled", `Archive aligned in ${this.moves} moves.`);
      this.callbacks.onSolve?.(this.moves);
    }
  }

  /**
   * Check whether all tiles match the target alignment.
   * @returns {boolean}
   */
  isSolved() {
    return this.tiles.every((value) => value === this.targetState);
  }

  /**
   * Render tile buttons into the puzzle board container.
   */
  render() {
    if (!this.container) return;
    this.container.innerHTML = "";

    this.tiles.forEach((state, index) => {
      const tile = document.createElement("button");
      tile.type = "button";
      tile.className = "puzzle-tile";
      tile.textContent = this.symbols[state];
      tile.setAttribute("aria-label", `Fragment ${index + 1}, value ${this.symbols[state]}`);

      if (state === this.targetState) {
        tile.classList.add("is-aligned");
      }

      tile.addEventListener("click", () => this.handleTileClick(index));
      this.container.appendChild(tile);
    });
  }

  _emitMove() {
    this.callbacks.onMove?.(this.moves);
  }

  _emitStatus(status, message) {
    this.callbacks.onStatusChange?.(status, message);
  }
}
