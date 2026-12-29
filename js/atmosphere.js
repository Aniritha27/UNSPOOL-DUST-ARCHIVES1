/**
 * AtmosphereEngine
 * High-performance canvas renderer for floating dust motes and subtle
 * archive lantern light effects.
 */
export class AtmosphereEngine {
  /**
   * @param {HTMLCanvasElement} canvas
   * @param {Object} [options]
   * @param {number} [options.particleCount=70]
   */
  constructor(canvas, options = {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d", { alpha: true });
    this.particleCount = options.particleCount ?? 70;

    this.particles = [];
    this.animationFrameId = null;
    this.isRunning = false;
    this.isPausedByVisibility = false;
    this.lastTime = 0;
    this.elapsed = 0;
    this.width = 0;
    this.height = 0;
    this.lanternGradient = null;

    this._prefersReducedMotion = window.matchMedia?.(
      "(prefers-reduced-motion: reduce)"
    ).matches;

    this._handleResize = this.resize.bind(this);
    this._handleVisibility = this._onVisibilityChange.bind(this);
    this._tick = this._tick.bind(this);
  }

  /**
   * Initialize canvas sizing, particles, and lifecycle listeners.
   */
  init() {
    if (!this.canvas || !this.ctx) return;
    this.resize();
    this._createParticles();
    window.addEventListener("resize", this._handleResize, { passive: true });
    document.addEventListener("visibilitychange", this._handleVisibility);

    if (!this._prefersReducedMotion) {
      this.start();
    } else {
      this._renderStaticFrame();
    }
  }

  /**
   * Update canvas dimensions and cached gradients to match viewport.
   */
  resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.width = window.innerWidth;
    this.height = window.innerHeight;

    this.canvas.width = Math.floor(this.width * dpr);
    this.canvas.height = Math.floor(this.height * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Cache overhead lantern gradient so it isn't rebuilt every frame
    const radius = Math.max(this.width, this.height) * 0.6;
    const gradient = this.ctx.createRadialGradient(
      this.width * 0.5,
      this.height * 0.08,
      24,
      this.width * 0.5,
      this.height * 0.08,
      radius
    );
    gradient.addColorStop(0, "rgba(215, 178, 110, 0.11)");
    gradient.addColorStop(0.5, "rgba(168, 130, 70, 0.035)");
    gradient.addColorStop(1, "rgba(215, 178, 110, 0)");
    this.lanternGradient = gradient;
  }

  /**
   * Start the animation loop.
   */
  start() {
    if (this.isRunning) return;
    this.isRunning = true;
    this.lastTime = performance.now();
    this.animationFrameId = window.requestAnimationFrame(this._tick);
  }

  /**
   * Stop the animation loop and clear the canvas.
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
    document.removeEventListener("visibilitychange", this._handleVisibility);
  }

  /**
   * Pause loop when tab is hidden to conserve resources.
   */
  _onVisibilityChange() {
    if (document.hidden) {
      if (this.isRunning) {
        this.isPausedByVisibility = true;
        if (this.animationFrameId !== null) {
          window.cancelAnimationFrame(this.animationFrameId);
          this.animationFrameId = null;
        }
      }
    } else if (this.isPausedByVisibility) {
      this.isPausedByVisibility = false;
      if (this.isRunning) {
        this.lastTime = performance.now();
        this.animationFrameId = window.requestAnimationFrame(this._tick);
      }
    }
  }

  /**
   * Seed dust particles across two subtle depth layers.
   */
  _createParticles() {
    this.particles = Array.from({ length: this.particleCount }, (_, idx) => {
      const isForeground = idx % 4 === 0;
      return {
        x: Math.random() * this.width,
        y: Math.random() * this.height,
        radius: isForeground
          ? Math.random() * 1.6 + 1.1
          : Math.random() * 1.0 + 0.4,
        speedY: isForeground
          ? Math.random() * 14 + 9
          : Math.random() * 7 + 4,
        swayAmp: isForeground ? Math.random() * 12 + 6 : Math.random() * 6 + 2,
        swaySpeed: Math.random() * 0.6 + 0.3,
        phase: Math.random() * Math.PI * 2,
        baseAlpha: isForeground
          ? Math.random() * 0.32 + 0.2
          : Math.random() * 0.22 + 0.08,
        twinkleSpeed: Math.random() * 1.1 + 0.4,
      };
    });
  }

  /**
   * Draw one static frame for reduced-motion preferences.
   */
  _renderStaticFrame() {
    this.ctx.clearRect(0, 0, this.width, this.height);
    if (this.lanternGradient) {
      this.ctx.fillStyle = this.lanternGradient;
      this.ctx.fillRect(0, 0, this.width, this.height);
    }
    for (const p of this.particles) {
      this.ctx.beginPath();
      this.ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
      this.ctx.fillStyle = `rgba(236, 210, 158, ${p.baseAlpha})`;
      this.ctx.fill();
    }
  }

  /**
   * Delta-timed render and update loop.
   * @param {number} now
   */
  _tick(now) {
    if (!this.isRunning) return;

    const dt = Math.min((now - this.lastTime) / 1000, 0.05);
    this.lastTime = now;
    this.elapsed += dt;

    this.ctx.clearRect(0, 0, this.width, this.height);

    // Cached lantern light with gentle breathing pulse
    if (this.lanternGradient) {
      this.ctx.save();
      this.ctx.globalAlpha = 0.85 + Math.sin(this.elapsed * 0.7) * 0.15;
      this.ctx.fillStyle = this.lanternGradient;
      this.ctx.fillRect(0, 0, this.width, this.height);
      this.ctx.restore();
    }

    // Update & render floating dust motes
    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i];
      p.y -= p.speedY * dt;
      const swayX = Math.sin(this.elapsed * p.swaySpeed + p.phase) * p.swayAmp;
      const drawX = p.x + swayX;

      // Wrap smoothly when rising past the top edge
      if (p.y < -p.radius * 2) {
        p.y = this.height + p.radius * 2;
        p.x = Math.random() * this.width;
      }

      const twinkle = 0.75 + Math.sin(this.elapsed * p.twinkleSpeed + p.phase) * 0.25;
      const alpha = p.baseAlpha * twinkle;

      this.ctx.beginPath();
      this.ctx.arc(drawX, p.y, p.radius, 0, Math.PI * 2);
      this.ctx.fillStyle = `rgba(238, 214, 162, ${alpha.toFixed(3)})`;
      this.ctx.fill();
    }

    this.animationFrameId = window.requestAnimationFrame(this._tick);
  }
}
