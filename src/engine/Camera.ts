export class Camera {
  x = 0;
  y = -110;
  scale = 1;
  viewportWidth = 1280;
  viewportHeight = 720;

  // Trauma-based camera shake
  private trauma = 0;
  shakeOffsetX = 0;
  shakeOffsetY = 0;

  resize(width: number, height: number): void {
    this.viewportWidth = Math.max(320, width);
    this.viewportHeight = Math.max(320, height);

    // Ensure ~740 world units horizontally on narrow portrait phones (e.g. 720x1600 / 360x800)
    // so Volt is crisp and upcoming obstacles/gaps remain clearly readable ahead
    if (this.viewportWidth < 680) {
      this.scale = Math.max(0.48, Math.min(0.9, this.viewportWidth / 740));
    } else if (this.viewportWidth < 1024) {
      this.scale = Math.max(0.75, Math.min(1.08, this.viewportWidth / 960));
    } else {
      this.scale = Math.max(0.95, Math.min(1.28, this.viewportWidth / 1180));
    }
  }

  follow(unicornX: number, unicornY: number, dt: number): void {
    const isPortrait = this.viewportHeight > this.viewportWidth;
    const leadRatio = isPortrait ? 0.18 : 0.23;
    const worldVisibleWidth = this.viewportWidth / this.scale;
    const targetX = unicornX - worldVisibleWidth * leadRatio;

    // Gentle vertical follow so ground stays anchored comfortably above mobile thumb controls
    const clampedUnicornY = Math.max(-180, Math.min(40, unicornY));
    const groundScreenRatio = isPortrait ? 0.62 : 0.72;
    const worldVisibleHeight = this.viewportHeight / this.scale;
    const targetY = clampedUnicornY * 0.35 - worldVisibleHeight * (groundScreenRatio - 0.5);

    this.x = targetX;
    const damp = 1 - Math.exp(-8 * dt);
    this.y += (targetY - this.y) * damp;
  }

  snapTo(unicornX: number, unicornY: number): void {
    const isPortrait = this.viewportHeight > this.viewportWidth;
    const leadRatio = isPortrait ? 0.18 : 0.23;
    const worldVisibleWidth = this.viewportWidth / this.scale;
    this.x = unicornX - worldVisibleWidth * leadRatio;

    const groundScreenRatio = isPortrait ? 0.62 : 0.72;
    const worldVisibleHeight = this.viewportHeight / this.scale;
    this.y = unicornY * 0.35 - worldVisibleHeight * (groundScreenRatio - 0.5);
  }

  addTrauma(amount: number): void {
    this.trauma = Math.min(1, this.trauma + amount);
  }

  updateShake(dt: number, enabled: boolean): void {
    if (!enabled || this.trauma <= 0.001) {
      this.trauma = Math.max(0, this.trauma - dt * 3);
      this.shakeOffsetX = 0;
      this.shakeOffsetY = 0;
      return;
    }
    const shake = this.trauma * this.trauma * 16;
    this.shakeOffsetX = (Math.random() * 2 - 1) * shake;
    this.shakeOffsetY = (Math.random() * 2 - 1) * shake;
    this.trauma = Math.max(0, this.trauma - dt * 2.2);
  }

  worldToScreenX(wx: number): number {
    return (wx - this.x) * this.scale + this.shakeOffsetX;
  }

  worldToScreenY(wy: number): number {
    return (wy - this.y) * this.scale + this.viewportHeight * 0.5 + this.shakeOffsetY;
  }

  screenToWorldX(sx: number): number {
    return (sx - this.shakeOffsetX) / this.scale + this.x;
  }

  screenToWorldY(sy: number): number {
    return (sy - this.viewportHeight * 0.5 - this.shakeOffsetY) / this.scale + this.y;
  }

  getWorldVisibleRight(): number {
    return this.x + this.viewportWidth / this.scale;
  }

  getWorldVisibleLeft(): number {
    return this.x;
  }
}
