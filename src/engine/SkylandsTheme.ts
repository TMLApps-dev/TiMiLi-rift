export type SkylandsPhase = 'dawn' | 'neon_storm' | 'eclipse';

export interface RgbColor {
  r: number;
  g: number;
  b: number;
}

export interface SkylandsEnvironment {
  phase: SkylandsPhase;
  stormWeight: number;
  eclipseWeight: number;
  skyTop: string;
  skyMid: string;
  skyHorizon: string;
  skyGlow: string;
  cloudFill: string;
  mountainFill: string;
  ruinBody: string;
  ruinTrim: string;
  ruinPillar: string;
  spireBody: string;
  spireCrystal: string;
  sunCore: string;
  sunMid: string;
  sunCorona: string;
  crystalGlowScale: number;
  lightningAlpha: number;
  celestialAlpha: number;
}

export const SKYLANDS_THRESHOLDS = {
  stormStartMeters: 340,
  stormFullMeters: 500,
  eclipseStartMeters: 920,
  eclipseFullMeters: 1100,
} as const;

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp01((x - edge0) / Math.max(1, edge1 - edge0));
  return t * t * (3 - 2 * t);
}

function lerpNum(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function lerpRgb(a: RgbColor, b: RgbColor, t: number): RgbColor {
  return {
    r: Math.round(lerpNum(a.r, b.r, t)),
    g: Math.round(lerpNum(a.g, b.g, t)),
    b: Math.round(lerpNum(a.b, b.b, t)),
  };
}

function rgbStr(c: RgbColor, alpha = 1): string {
  if (alpha >= 0.999) {
    return `rgb(${c.r}, ${c.g}, ${c.b})`;
  }
  return `rgba(${c.r}, ${c.g}, ${c.b}, ${alpha.toFixed(3)})`;
}

function blendPalette<T extends Record<string, RgbColor>>(
  dawn: T,
  storm: T,
  eclipse: T,
  stormT: number,
  eclipseT: number
): Record<keyof T, RgbColor> {
  const out = {} as Record<keyof T, RgbColor>;
  for (const key in dawn) {
    const mid = lerpRgb(dawn[key], storm[key], stormT);
    out[key] = lerpRgb(mid, eclipse[key], eclipseT);
  }
  return out;
}

const DAWN_PALETTE = {
  skyTop: { r: 14, g: 38, b: 92 },
  skyMid: { r: 30, g: 96, b: 172 },
  skyHorizon: { r: 96, g: 186, b: 242 },
  skyGlow: { r: 253, g: 224, b: 138 },
  cloud: { r: 248, g: 250, b: 252 },
  mountain: { r: 30, g: 74, b: 138 },
  ruinBody: { r: 37, g: 76, b: 139 },
  ruinTrim: { r: 56, g: 189, b: 248 },
  ruinPillar: { r: 30, g: 58, b: 110 },
  spireBody: { r: 30, g: 58, b: 95 },
  spireCrystal: { r: 250, g: 204, b: 21 },
  sunCore: { r: 255, g: 248, b: 205 },
  sunMid: { r: 253, g: 224, b: 71 },
  sunCorona: { r: 253, g: 224, b: 71 },
};

const STORM_PALETTE = {
  skyTop: { r: 6, g: 16, b: 44 },
  skyMid: { r: 14, g: 42, b: 96 },
  skyHorizon: { r: 29, g: 78, b: 216 },
  skyGlow: { r: 56, g: 189, b: 248 },
  cloud: { r: 100, g: 132, b: 184 },
  mountain: { r: 15, g: 38, b: 84 },
  ruinBody: { r: 22, g: 46, b: 96 },
  ruinTrim: { r: 34, g: 211, b: 238 },
  ruinPillar: { r: 15, g: 31, b: 70 },
  spireBody: { r: 17, g: 38, b: 74 },
  spireCrystal: { r: 34, g: 211, b: 238 },
  sunCore: { r: 165, g: 243, b: 252 },
  sunMid: { r: 56, g: 189, b: 248 },
  sunCorona: { r: 34, g: 211, b: 238 },
};

const ECLIPSE_PALETTE = {
  skyTop: { r: 7, g: 7, b: 28 },
  skyMid: { r: 30, g: 18, b: 74 },
  skyHorizon: { r: 88, g: 36, b: 136 },
  skyGlow: { r: 250, g: 204, b: 21 },
  cloud: { r: 92, g: 74, b: 148 },
  mountain: { r: 26, g: 18, b: 64 },
  ruinBody: { r: 34, g: 24, b: 78 },
  ruinTrim: { r: 250, g: 204, b: 21 },
  ruinPillar: { r: 22, g: 15, b: 56 },
  spireBody: { r: 28, g: 20, b: 68 },
  spireCrystal: { r: 250, g: 204, b: 21 },
  sunCore: { r: 12, g: 10, b: 36 },
  sunMid: { r: 250, g: 204, b: 21 },
  sunCorona: { r: 34, g: 211, b: 238 },
};

export function getSkylandsEnvironment(distanceMeters: number): SkylandsEnvironment {
  const d = Math.max(0, distanceMeters);
  const stormT = smoothstep(
    SKYLANDS_THRESHOLDS.stormStartMeters,
    SKYLANDS_THRESHOLDS.stormFullMeters,
    d
  );
  const eclipseT = smoothstep(
    SKYLANDS_THRESHOLDS.eclipseStartMeters,
    SKYLANDS_THRESHOLDS.eclipseFullMeters,
    d
  );

  let phase: SkylandsPhase = 'dawn';
  if (eclipseT >= 0.5) {
    phase = 'eclipse';
  } else if (stormT >= 0.5) {
    phase = 'neon_storm';
  }

  const c = blendPalette(DAWN_PALETTE, STORM_PALETTE, ECLIPSE_PALETTE, stormT, eclipseT);
  const cloudAlpha = lerpNum(lerpNum(0.35, 0.44, stormT), 0.3, eclipseT);
  const lightningAlpha = stormT * (1 - eclipseT);
  const celestialAlpha = eclipseT;
  const crystalGlowScale = lerpNum(lerpNum(1.0, 1.38, stormT), 1.48, eclipseT);

  return {
    phase,
    stormWeight: stormT,
    eclipseWeight: eclipseT,
    skyTop: rgbStr(c.skyTop),
    skyMid: rgbStr(c.skyMid),
    skyHorizon: rgbStr(c.skyHorizon),
    skyGlow: rgbStr(c.skyGlow, lerpNum(lerpNum(0.45, 0.25, stormT), 0.28, eclipseT)),
    cloudFill: rgbStr(c.cloud, cloudAlpha),
    mountainFill: rgbStr(c.mountain, lerpNum(0.42, 0.55, Math.max(stormT, eclipseT))),
    ruinBody: rgbStr(c.ruinBody),
    ruinTrim: rgbStr(c.ruinTrim),
    ruinPillar: rgbStr(c.ruinPillar),
    spireBody: rgbStr(c.spireBody),
    spireCrystal: rgbStr(c.spireCrystal, 0.72),
    sunCore: rgbStr(c.sunCore, 0.95),
    sunMid: rgbStr(c.sunMid, 0.42),
    sunCorona: rgbStr(c.sunCorona, 0.35),
    crystalGlowScale,
    lightningAlpha,
    celestialAlpha,
  };
}
