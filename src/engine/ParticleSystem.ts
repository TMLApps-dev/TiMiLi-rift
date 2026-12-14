export type ParticleShape = 'circle' | 'shard' | 'spark' | 'ring';

export interface Particle {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  gravity: number;
  size: number;
  life: number;
  maxLife: number;
  color: string;
  shape: ParticleShape;
  rotation: number;
  vRot: number;
  additive: boolean;
}

export interface FloatingText {
  active: boolean;
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
  scale: number;
}

const PARTICLE_POOL_SIZE = 160;
const TEXT_POOL_SIZE = 20;

export class ParticleSystem {
  readonly particles: Particle[];
  readonly floatingTexts: FloatingText[];
  private particleCursor = 0;
  private textCursor = 0;

  constructor() {
    this.particles = Array.from({ length: PARTICLE_POOL_SIZE }, () => ({
      active: false,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      gravity: 0,
      size: 4,
      life: 0,
      maxLife: 1,
      color: '#38BDF8',
      shape: 'circle' as ParticleShape,
      rotation: 0,
      vRot: 0,
      additive: false,
    }));

    this.floatingTexts = Array.from({ length: TEXT_POOL_SIZE }, () => ({
      active: false,
      x: 0,
      y: 0,
      vy: -60,
      text: '',
      color: '#FFFFFF',
      life: 0,
      maxLife: 0.7,
      scale: 1,
    }));
  }

  reset(): void {
    for (let i = 0; i < this.particles.length; i++) {
      this.particles[i].active = false;
    }
    for (let i = 0; i < this.floatingTexts.length; i++) {
      this.floatingTexts[i].active = false;
    }
  }

  private allocParticle(): Particle {
    const p = this.particles[this.particleCursor];
    this.particleCursor = (this.particleCursor + 1) % PARTICLE_POOL_SIZE;
    return p;
  }

  private allocText(): FloatingText {
    const t = this.floatingTexts[this.textCursor];
    this.textCursor = (this.textCursor + 1) % TEXT_POOL_SIZE;
    return t;
  }

  spawnBurst(
    x: number,
    y: number,
    count: number,
    colors: string[],
    options?: {
      speedMin?: number;
      speedMax?: number;
      sizeMin?: number;
      sizeMax?: number;
      lifeMin?: number;
      lifeMax?: number;
      gravity?: number;
      shape?: ParticleShape;
      additive?: boolean;
      reducedMotion?: boolean;
    }
  ): void {
    const capped = Math.min(20, Math.max(1, count));
    const actualCount = options?.reducedMotion ? Math.max(2, Math.floor(capped * 0.35)) : capped;
    const speedMin = options?.speedMin ?? 80;
    const speedMax = options?.speedMax ?? 260;
    const sizeMin = options?.sizeMin ?? 3;
    const sizeMax = options?.sizeMax ?? 8;
    const lifeMin = options?.lifeMin ?? 0.25;
    const lifeMax = options?.lifeMax ?? 0.65;
    const gravity = options?.gravity ?? 420;
    const shape = options?.shape ?? 'circle';
    const additive = options?.additive ?? false;

    for (let i = 0; i < actualCount; i++) {
      const p = this.allocParticle();
      const angle = Math.random() * Math.PI * 2;
      const speed = speedMin + Math.random() * (speedMax - speedMin);
      p.active = true;
      p.x = x + (Math.random() - 0.5) * 10;
      p.y = y + (Math.random() - 0.5) * 10;
      p.vx = Math.cos(angle) * speed;
      p.vy = Math.sin(angle) * speed - 40;
      p.gravity = gravity;
      p.size = sizeMin + Math.random() * (sizeMax - sizeMin);
      p.maxLife = lifeMin + Math.random() * (lifeMax - lifeMin);
      p.life = p.maxLife;
      p.color = colors[i % colors.length];
      p.shape = shape;
      p.rotation = Math.random() * Math.PI * 2;
      p.vRot = (Math.random() - 0.5) * 12;
      p.additive = additive;
    }
  }

  spawnRing(x: number, y: number, color: string, size = 18): void {
    const p = this.allocParticle();
    p.active = true;
    p.x = x;
    p.y = y;
    p.vx = 0;
    p.vy = 0;
    p.gravity = 0;
    p.size = size;
    p.maxLife = 0.32;
    p.life = 0.32;
    p.color = color;
    p.shape = 'ring';
    p.rotation = 0;
    p.vRot = 0;
    p.additive = true;
  }

  spawnElectricTrail(x: number, y: number, color: string, reducedMotion = false): void {
    const count = reducedMotion ? 1 : 2;
    for (let i = 0; i < count; i++) {
      const p = this.allocParticle();
      p.active = true;
      p.x = x + (Math.random() - 0.5) * 16;
      p.y = y + (Math.random() - 0.5) * 20;
      p.vx = -60 - Math.random() * 120;
      p.vy = (Math.random() - 0.5) * 70;
      p.gravity = 0;
      p.size = 3 + Math.random() * 4;
      p.maxLife = 0.22 + Math.random() * 0.14;
      p.life = p.maxLife;
      p.color = color;
      p.shape = 'spark';
      p.rotation = Math.random() * Math.PI * 2;
      p.vRot = 0;
      p.additive = true;
    }
  }

  spawnLineageTrail(
    x: number,
    y: number,
    style: 'electric' | 'embers' | 'ice' | 'prism',
    colors: readonly string[],
    reducedMotion = false
  ): void {
    const count = reducedMotion ? 1 : 2;
    for (let i = 0; i < count; i++) {
      const p = this.allocParticle();
      const color = colors[Math.floor(Math.random() * colors.length)] ?? '#38BDF8';
      p.active = true;
      p.x = x + (Math.random() - 0.5) * 18;
      p.y = y + (Math.random() - 0.5) * 22;
      p.color = color;
      p.additive = true;

      if (style === 'embers') {
        p.vx = -40 - Math.random() * 80;
        p.vy = -30 - Math.random() * 90;
        p.gravity = -140; // rising warm embers
        p.size = 3.5 + Math.random() * 4.5;
        p.maxLife = 0.28 + Math.random() * 0.18;
        p.shape = i % 2 === 0 ? 'circle' : 'spark';
        p.rotation = Math.random() * Math.PI * 2;
        p.vRot = (Math.random() - 0.5) * 6;
      } else if (style === 'ice') {
        p.vx = -55 - Math.random() * 95;
        p.vy = (Math.random() - 0.5) * 55;
        p.gravity = 70;
        p.size = 3.5 + Math.random() * 4.5;
        p.maxLife = 0.26 + Math.random() * 0.18;
        p.shape = 'shard';
        p.rotation = Math.random() * Math.PI * 2;
        p.vRot = (Math.random() - 0.5) * 10;
      } else if (style === 'prism') {
        p.vx = -70 - Math.random() * 110;
        p.vy = (Math.random() - 0.5) * 85;
        p.gravity = -20;
        p.size = 4 + Math.random() * 4.5;
        p.maxLife = 0.26 + Math.random() * 0.16;
        p.shape = i % 2 === 0 ? 'shard' : 'spark';
        p.rotation = Math.random() * Math.PI * 2;
        p.vRot = (Math.random() - 0.5) * 12;
      } else {
        p.vx = -80 - Math.random() * 130;
        p.vy = (Math.random() - 0.5) * 70;
        p.gravity = 0;
        p.size = 3.2 + Math.random() * 4.2;
        p.maxLife = 0.2 + Math.random() * 0.14;
        p.shape = 'spark';
        p.rotation = (Math.random() - 0.5) * 0.6;
        p.vRot = 0;
      }
      p.life = p.maxLife;
    }
  }

  spawnFloatingText(x: number, y: number, text: string, color: string, scale = 1): void {
    const t = this.allocText();
    t.active = true;
    t.x = x;
    t.y = y;
    t.vy = -78;
    t.text = text;
    t.color = color;
    t.maxLife = 0.72;
    t.life = 0.72;
    t.scale = scale;
  }

  update(dt: number): void {
    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        continue;
      }
      if (p.shape === 'ring') {
        p.size += dt * 160;
      } else {
        p.vy += p.gravity * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.rotation += p.vRot * dt;
      }
    }

    for (let i = 0; i < this.floatingTexts.length; i++) {
      const t = this.floatingTexts[i];
      if (!t.active) continue;
      t.life -= dt;
      if (t.life <= 0) {
        t.active = false;
        continue;
      }
      t.y += t.vy * dt;
      t.vy *= Math.exp(-3 * dt);
    }
  }
}
