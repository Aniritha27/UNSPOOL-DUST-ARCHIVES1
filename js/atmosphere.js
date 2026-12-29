/**
 * AtmosphereEngine
 * Renders subtle drifting dust motes on a background HTML5 canvas.
 */
export class AtmosphereEngine {
  /**
   * @param {HTMLCanvasElement} canvas
   * @param {Object} [options]
   * @param {number} [options.particleCount=65]
   */
  constructor(canvas, options = {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.particleCount = options.particleCount ?? 65;

    this.particles = [];
    this.animationFrameId = null;
    this.isRunning = false;

    this._handleResize = this.resize.bind(this);
    this._tick = this._tick.bind(this);
  }

  /**
   * Initialize canvas sizing, particles, and resize listener.
   */
  init() {
    if (!this.canvas || !this.ctx) return;
    this.resize();
    this._createParticles();
    window.addEventListener("resize", this._handleResize);
    this.start();
  }

  /**
   * Update canvas dimensions to match viewport.
   */
  resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.width = window.innerWidth;
    this.height = window.innerHeight;

    this.canvas.width = Math.floor(this.width * dpr);
    this.canvas.height = Math.floor(this.height * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  /**
   * Start the animation loop.
   */
  start() {
    if (this.isRunning) return;
    this.isRunning = true;
    this.animationFrameId = window.requestAnimationFrame(this._tick);
  }

  /**
   * Pause the animation loop and clear the canvas.
   */
  stop() {
    this.isRunning = false;
    if (this.animationFrameId !== null) {
      window.cancelAnimationFrame(this.animationFrameId);
      this.animationFrameId = null;
    }
    if (this.ctx) {
      this.ctx.clearRect(0, 0, this.width, this.height);
    }
  }

  /**
   * Toggle animation on or off.
   * @returns {boolean} New running state.
   */
  toggle() {
    if (this.isRunning) {
      this.stop();
    } else {
      this.start();
    }
    return this.isRunning;
  }

  /**
   * Clean up listeners and animation frame.
   */
  destroy() {
    this.stop();
    window.removeEventListener("resize", this._handleResize);
  }

  /**
   * Seed dust particles with randomized properties.
   */
  _createParticles() {
    this.particles = Array.from({ length: this.particleCount }, () => ({
      x: Math.random() * this.width,
      y: Math.random() * this.height,
      radius: Math.random() * 1.8 + 0.4,
      speedX: (Math.random() - 0.5) * 0.25,
      speedY: Math.random() * 0.22 + 0.06,
      alpha: Math.random() * 0.45 + 0.12,
    }));
  }

  /**
   * Render and update one frame.
   */
  _tick() {
    if (!this.isRunning) return;

    this.ctx.clearRect(0, 0, this.width, this.height);

    // Subtle warm archive lantern glow from above
    const glow = this.ctx.createRadialGradient(
      this.width * 0.5,
      this.height * 0.12,
      20,
      this.width * 0.5,
      this.height * 0.12,
      Math.max(this.width, this.height) * 0.55
    );
    glow.addColorStop(0, "rgba(215, 178, 110, 0.08)");
    glow.addColorStop(1, "rgba(215, 178, 110, 0)");
    this.ctx.fillStyle = glow;
    this.ctx.fillRect(0, 0, this.width, this.height);

    for (const p of this.particles) {
      p.x += p.speedX;
      p.y -= p.speedY;

      // Wrap around viewport edges
      if (p.y < -p.radius) {
        p.y = this.height + p.radius;
        p.x = Math.random() * this.width;
      }
      if (p.x < -p.radius) p.x = this.width + p.radius;
      if (p.x > this.width + p.radius) p.x = -p.radius;

      this.ctx.beginPath();
      this.ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
      this.ctx.fillStyle = `rgba(235, 212, 168, ${p.alpha})`;
      this.ctx.fill();
    }

    this.animationFrameId = window.requestAnimationFrame(this._tick);
  }
}
