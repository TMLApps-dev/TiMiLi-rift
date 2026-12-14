export class ScoreSystem {
  private score = 0;
  private shards = 0;
  private distancePixels = 0;
  private distanceScoreAccum = 0;

  static readonly PIXELS_PER_METER = 45;
  static readonly POINTS_PER_METER = 2;

  reset(): void {
    this.score = 0;
    this.shards = 0;
    this.distancePixels = 0;
    this.distanceScoreAccum = 0;
  }

  addDistance(dxPixels: number): void {
    if (dxPixels <= 0) return;
    const prevMeters = Math.floor(this.distancePixels / ScoreSystem.PIXELS_PER_METER);
    this.distancePixels += dxPixels;
    const nextMeters = Math.floor(this.distancePixels / ScoreSystem.PIXELS_PER_METER);
    const deltaMeters = nextMeters - prevMeters;
    if (deltaMeters > 0) {
      this.distanceScoreAccum += deltaMeters * ScoreSystem.POINTS_PER_METER;
      this.score += deltaMeters * ScoreSystem.POINTS_PER_METER;
    }
  }

  addCrystal(shardValue: number, basePoints: number, comboMultiplier: number, isOvercharge: boolean): number {
    const overchargeBonus = isOvercharge ? 1.5 : 1;
    const earned = Math.round(basePoints * comboMultiplier * overchargeBonus);
    this.shards += shardValue;
    this.score += earned;
    return earned;
  }

  addSmashBonus(comboMultiplier: number): number {
    const earned = 50 * comboMultiplier;
    this.shards += 2;
    this.score += earned;
    return earned;
  }

  addRiftWeaveBonus(points: number, bonusShards: number): number {
    const earned = Math.max(0, Math.round(points));
    const shards = Math.max(0, Math.round(bonusShards));
    this.shards += shards;
    this.score += earned;
    return earned;
  }

  getScore(): number {
    return this.score;
  }

  getShards(): number {
    return this.shards;
  }

  getDistanceMeters(): number {
    return Math.floor(this.distancePixels / ScoreSystem.PIXELS_PER_METER);
  }
}
