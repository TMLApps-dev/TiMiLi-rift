import test from 'node:test';
import assert from 'node:assert/strict';
import { ComboSystem, COMBO_WINDOW_SECONDS } from '../../systems/ComboSystem';
import { ScoreSystem } from '../../systems/ScoreSystem';
import {
  OverchargeSystem,
  OVERCHARGE_DURATION_SECONDS,
  OVERCHARGE_MAX_CHARGE,
} from '../../systems/OverchargeSystem';
import { DifficultySystem } from '../../systems/DifficultySystem';
import { getSkylandsEnvironment } from '../SkylandsTheme';
import { SaveManager, SAVE_SCHEMA_VERSION, SAVE_STORAGE_KEY, createDefaultSaveData, type StorageLike } from '../../storage/SaveManager';
import { getTranslations } from '../../localization/i18n';
import { AVATAR_THEMES, getAvatarTheme, isValidAvatarThemeId } from '../../customization/avatarThemes';
import {
  LINEAGES,
  LINEAGE_CONFIGS,
  getNewlyUnlockedLineages,
  getRemainingScoreToUnlock,
  getThemesForLineage,
  isLineageUnlocked,
} from '../../customization/lineages';
import {
  detectPlatformCapabilities,
  shouldAutoShowInstallBanner,
  PWA_DISMISS_COOLDOWN_MS,
} from '../../pwa/installUtils';
import {
  generatePseudonym,
  generatePseudonymOptions,
  isValidGeneratedPseudonym,
} from '../../leaderboard/pseudonyms';
import { countryCodeToFlag, getCountryName, isValidCountryCode } from '../../leaderboard/countries';
import {
  LOCAL_LEADERBOARD_STORAGE_KEY,
  LocalLeaderboardManager,
} from '../../leaderboard/LocalLeaderboard';

test('ComboSystem progresses x1 -> x5 and resets after 2-second window', () => {
  const combo = new ComboSystem();
  assert.equal(combo.getMultiplier(), 1);

  for (let i = 0; i < 15; i++) {
    combo.registerCollection();
  }
  assert.equal(combo.getMultiplier(), 5);
  assert.equal(combo.getMaxMultiplier(), 5);

  combo.update(COMBO_WINDOW_SECONDS - 0.1);
  assert.equal(combo.getMultiplier(), 5);

  const expired = combo.update(0.2);
  assert.equal(expired, true);
  assert.equal(combo.getMultiplier(), 1);
  assert.equal(combo.getMaxMultiplier(), 5);
});

test('ScoreSystem accumulates distance, shards, and multiplied crystal points', () => {
  const score = new ScoreSystem();
  score.addDistance(ScoreSystem.PIXELS_PER_METER * 10);
  assert.equal(score.getDistanceMeters(), 10);
  assert.equal(score.getScore(), 20);

  const earned = score.addCrystal(3, 30, 4, false);
  assert.equal(earned, 120);
  assert.equal(score.getShards(), 3);
  assert.equal(score.getScore(), 140);
});

test('OverchargeSystem activates at 100% and runs for exactly 5 seconds', () => {
  const oc = new OverchargeSystem();
  assert.equal(oc.isActive(), false);

  assert.equal(oc.addCharge(50), false);
  assert.equal(oc.isActive(), false);

  assert.equal(oc.addCharge(OVERCHARGE_MAX_CHARGE), true);
  assert.equal(oc.isActive(), true);
  assert.equal(oc.getTimeRemaining(), OVERCHARGE_DURATION_SECONDS);

  oc.update(3.0);
  assert.equal(oc.isActive(), true);

  const res = oc.update(2.1);
  assert.equal(res.ended, true);
  assert.equal(oc.isActive(), false);
  assert.equal(oc.getChargeRatio(), 0);
});

test('DifficultySystem starts in intro phase and scales speed smoothly', () => {
  const diff = new DifficultySystem();
  const intro = diff.getState(10, 50);
  const mid = diff.getState(400, 4000);
  const late = diff.getState(2000, 20000);

  assert.equal(intro.isIntroPhase, true);
  assert.equal(mid.isIntroPhase, false);
  assert.ok(mid.baseSpeed > intro.baseSpeed);
  assert.ok(late.baseSpeed >= mid.baseSpeed);
  assert.ok(late.obstacleDensity > intro.obstacleDensity);
});

test('SaveManager validates corrupted data, persists records and avatarTheme, and defaults to French', () => {
  const mem = new Map<string, string>();
  const mockStorage: StorageLike = {
    getItem: (k) => mem.get(k) ?? null,
    setItem: (k, v) => {
      mem.set(k, v);
    },
  };

  const mgr = new SaveManager(mockStorage);
  assert.equal(mgr.load().language, 'fr');
  assert.equal(mgr.load().avatarTheme, 'volt');

  // Legacy saves without avatarTheme default cleanly to volt while preserving score
  mem.set(SAVE_STORAGE_KEY, JSON.stringify({ bestScore: 777, language: 'en' }));
  const migrated = mgr.load();
  assert.equal(migrated.bestScore, 777);
  assert.equal(migrated.language, 'en');
  assert.equal(migrated.avatarTheme, 'volt');

  // Corrupted JSON falls back cleanly
  mem.set(SAVE_STORAGE_KEY, '{not-valid-json');
  const fallback = mgr.load();
  assert.equal(fallback.bestScore, 0);
  assert.equal(fallback.language, 'fr');
  assert.equal(fallback.avatarTheme, 'volt');

  const base = createDefaultSaveData();
  const { updated, isNewBestScore } = mgr.recordRun(base, {
    score: 1250,
    distance: 210,
    shards: 34,
    maxCombo: 4,
  });
  assert.equal(isNewBestScore, true);
  assert.equal(updated.bestScore, 1250);
  assert.equal(mgr.load().bestScore, 1250);
  assert.equal(mgr.load().totalShards, 34);
  assert.equal(mgr.load().bestCombo, 4);

  const customPrefs = {
    ...updated,
    language: 'en' as const,
    soundEnabled: false,
    avatarTheme: 'ruby' as const,
    settings: {
      reducedMotion: true,
      screenShake: false,
      showControlHints: false,
    },
  };
  mgr.save(customPrefs);
  assert.equal(mgr.load().avatarTheme, 'ruby');

  const afterReset = mgr.resetRecords(customPrefs);
  assert.equal(afterReset.bestScore, 0);
  assert.equal(afterReset.bestDistance, 0);
  assert.equal(afterReset.totalShards, 0);
  assert.equal(afterReset.bestCombo, 1);
  assert.equal(afterReset.language, 'en');
  assert.equal(afterReset.soundEnabled, false);
  assert.equal(afterReset.avatarTheme, 'ruby');
  assert.equal(afterReset.settings.reducedMotion, true);
  assert.equal(afterReset.settings.screenShake, false);
  assert.equal(afterReset.settings.showControlHints, false);
});

test('i18n returns required French and English terminology and TiMiLi Rift branding', () => {
  const fr = getTranslations('fr');
  const en = getTranslations('en');
  assert.equal(fr.gameTitle, 'TiMiLi Rift');
  assert.equal(en.gameTitle, 'TiMiLi Rift');
  assert.equal(fr.shortTitle, 'TiMiLi');
  assert.equal(en.shortTitle, 'TiMiLi');
  assert.equal(fr.play, 'Jouer');
  assert.equal(fr.overcharge, 'Surcharge');
  assert.equal(en.play, 'Play');
  assert.equal(en.overcharge, 'Overcharge');
  assert.equal(fr.customize, 'Personnaliser');
  assert.equal(en.customize, 'Customize');
  assert.equal(fr.soundOn, 'Audio activé');
  assert.equal(fr.soundOff, 'Son coupé');
  assert.equal(en.soundOn, 'Audio enabled');
  assert.equal(en.soundOff, 'Sound muted');
  assert.equal(fr.playAgain, 'Rejouer');
  assert.equal(en.playAgain, 'Play Again');
});

test('SkylandsTheme transitions gradually across Dawn, Neon Storm, and Eclipse', () => {
  const dawn = getSkylandsEnvironment(0);
  const transition = getSkylandsEnvironment(420);
  const storm = getSkylandsEnvironment(600);
  const eclipse = getSkylandsEnvironment(1200);

  assert.equal(dawn.phase, 'dawn');
  assert.equal(dawn.stormWeight, 0);
  assert.equal(dawn.eclipseWeight, 0);

  assert.ok(transition.stormWeight > 0 && transition.stormWeight < 1);
  assert.equal(storm.phase, 'neon_storm');
  assert.ok(storm.lightningAlpha > 0.5);
  assert.ok(storm.crystalGlowScale > dawn.crystalGlowScale);

  assert.equal(eclipse.phase, 'eclipse');
  assert.ok(eclipse.celestialAlpha > 0.9);
  assert.equal(eclipse.lightningAlpha, 0);
});

test('Avatar themes registry provides 9 themes (2+ variants per lineage) and safe fallback', () => {
  assert.equal(AVATAR_THEMES.length, 9);
  assert.equal(isValidAvatarThemeId('shadow'), true);
  assert.equal(isValidAvatarThemeId('magma'), true);
  assert.equal(isValidAvatarThemeId('unknown_theme'), false);
  assert.equal(getAvatarTheme('emerald').id, 'emerald');
  assert.equal(getAvatarTheme(null).id, 'volt');

  for (const lineage of LINEAGES) {
    const variants = getThemesForLineage(lineage.id);
    assert.ok(variants.length >= 2, `${lineage.id} must have at least 2 cosmetic variants`);
  }
});

test('PWA install detection hides banner when installed or dismissed and supports iOS', () => {
  const iosSafari = detectPlatformCapabilities({
    userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15',
    maxTouchPoints: 5,
    matchMediaStandalone: false,
    navigatorStandalone: false,
  });
  assert.equal(iosSafari.isIOS, true);
  assert.equal(iosSafari.isMobile, true);
  assert.equal(iosSafari.isInstalled, false);

  const installedStandalone = detectPlatformCapabilities({
    userAgent: 'Mozilla/5.0 (Linux; Android 14)',
    maxTouchPoints: 5,
    matchMediaStandalone: true,
    navigatorStandalone: false,
  });
  assert.equal(installedStandalone.isInstalled, true);

  const now = 1_000_000;
  assert.equal(
    shouldAutoShowInstallBanner({
      isInstalled: true,
      canPromptNatively: true,
      isIOS: false,
      sessionDismissed: false,
      cooldownUntil: 0,
      now,
    }),
    false
  );
  assert.equal(
    shouldAutoShowInstallBanner({
      isInstalled: false,
      canPromptNatively: true,
      isIOS: false,
      sessionDismissed: true,
      cooldownUntil: 0,
      now,
    }),
    false
  );
  assert.equal(
    shouldAutoShowInstallBanner({
      isInstalled: false,
      canPromptNatively: true,
      isIOS: false,
      sessionDismissed: false,
      cooldownUntil: now + PWA_DISMISS_COOLDOWN_MS,
      now,
    }),
    false
  );
  assert.equal(
    shouldAutoShowInstallBanner({
      isInstalled: false,
      canPromptNatively: false,
      isIOS: true,
      sessionDismissed: false,
      cooldownUntil: 0,
      now,
    }),
    true
  );
  assert.equal(
    shouldAutoShowInstallBanner({
      isInstalled: false,
      canPromptNatively: false,
      isIOS: false,
      sessionDismissed: false,
      cooldownUntil: 0,
      now,
    }),
    false
  );
});

test('Pseudonym generator and country utilities produce safe, valid values', () => {
  const handle = generatePseudonym(() => 0.25);
  assert.equal(isValidGeneratedPseudonym(handle), true);
  assert.equal(isValidGeneratedPseudonym('bad_name!'), false);

  const options = generatePseudonymOptions(6, handle);
  assert.equal(options.length, 6);
  assert.equal(new Set(options).size, 6);
  assert.equal(options.includes(handle), false);
  for (const option of options) {
    assert.equal(isValidGeneratedPseudonym(option), true);
  }

  assert.equal(isValidCountryCode('fr'), true);
  assert.equal(isValidCountryCode('FRANCE'), false);
  assert.equal(countryCodeToFlag('FR'), '🇫🇷');
  assert.ok(getCountryName('FR', 'fr').length > 0);
});

test('DifficultySystem keeps first 30 seconds gentle then ramps gradually', () => {
  const diff = new DifficultySystem();
  const t0 = diff.getState(0, 0, 0);
  const t15 = diff.getState(110, 600, 15);
  const t30 = diff.getState(250, 1500, 30);
  const t90 = diff.getState(1000, 8000, 90);

  assert.equal(t0.baseSpeed, DifficultySystem.BASE_RUN_SPEED);
  assert.ok(t15.baseSpeed > t0.baseSpeed);
  assert.ok(t30.baseSpeed <= DifficultySystem.EARLY_30S_CAP_SPEED + 0.01);
  assert.ok(t90.baseSpeed > t30.baseSpeed);
  assert.ok(t90.baseSpeed <= DifficultySystem.MAX_RUN_SPEED);
});

test('LocalLeaderboardManager stores top 10 sorted runs, handles storage errors safely, and resets', () => {
  const mem = new Map<string, string>();
  const mockStorage: StorageLike & { removeItem: (k: string) => void } = {
    getItem: (k) => mem.get(k) ?? null,
    setItem: (k, v) => {
      mem.set(k, v);
    },
    removeItem: (k) => {
      mem.delete(k);
    },
  };

  const mgr = new LocalLeaderboardManager(mockStorage);
  assert.deepEqual(mgr.load(), []);

  // Insert 12 runs and verify top 10 sorting + cap
  for (let i = 1; i <= 12; i++) {
    mgr.recordRun({
      score: i * 100,
      distance: i * 15,
      dateIso: new Date(1_700_000_000_000 + i * 1000).toISOString(),
    });
  }

  const top10 = mgr.load();
  assert.equal(top10.length, 10);
  assert.equal(top10[0].score, 1200);
  assert.equal(top10[0].distance, 180);
  assert.equal(top10[9].score, 300);

  // Corrupted storage falls back cleanly
  mem.set(LOCAL_LEADERBOARD_STORAGE_KEY, '{broken-json');
  assert.deepEqual(mgr.load(), []);

  // Throwing storage does not crash
  const throwingMgr = new LocalLeaderboardManager({
    getItem: () => {
      throw new Error('denied');
    },
    setItem: () => {
      throw new Error('quota');
    },
    removeItem: () => {
      throw new Error('denied');
    },
  });
  assert.deepEqual(throwingMgr.load(), []);
  assert.doesNotThrow(() => throwingMgr.recordRun({ score: 500, distance: 80 }));
  assert.deepEqual(throwingMgr.reset(), []);

  // Reset clears entries
  mgr.recordRun({ score: 999, distance: 120 });
  assert.equal(mgr.load().length, 1);
  mgr.reset();
  assert.deepEqual(mgr.load(), []);

  // Verify FR/EN i18n local leaderboard labels
  const fr = getTranslations('fr');
  const en = getTranslations('en');
  assert.equal(fr.leaderboardTitle, 'Classement local');
  assert.equal(en.leaderboardTitle, 'Local Leaderboard');
  assert.equal(fr.leaderboardReset, 'Réinitialiser');
  assert.equal(en.leaderboardReset, 'Reset');
});

test('Elemental lineages unlock thresholds, schema v2 migration, and Aether combo bonuses work cleanly', () => {
  // Verify balanced unlock milestones: 0, 5000, 15000, 30000
  assert.equal(LINEAGE_CONFIGS.volt.unlockScore, 0);
  assert.equal(LINEAGE_CONFIGS.magma.unlockScore, 5000);
  assert.equal(LINEAGE_CONFIGS.cryo.unlockScore, 15000);
  assert.equal(LINEAGE_CONFIGS.aether.unlockScore, 30000);

  assert.equal(isLineageUnlocked('volt', 0), true);
  assert.equal(isLineageUnlocked('magma', 4999), false);
  assert.equal(getRemainingScoreToUnlock('magma', 4200), 800);
  assert.equal(isLineageUnlocked('magma', 5000), true);
  assert.deepEqual(getNewlyUnlockedLineages(4500, 16000), ['magma', 'cryo']);

  // Verify Aether 3.0s combo window & +1 multiplier per crystal during dash
  const combo = new ComboSystem();
  const aetherCfg = LINEAGE_CONFIGS.aether;
  assert.equal(aetherCfg.passive.comboWindowSeconds, 3.0);
  assert.equal(aetherCfg.dash.comboPerCrystalDuringDash, 1);

  const c1 = combo.registerCollection(
    aetherCfg.passive.comboWindowSeconds,
    aetherCfg.dash.comboPerCrystalDuringDash
  );
  assert.equal(c1.multiplier, 2);
  const c2 = combo.registerCollection(
    aetherCfg.passive.comboWindowSeconds,
    aetherCfg.dash.comboPerCrystalDuringDash
  );
  assert.equal(c2.multiplier, 3);
  combo.update(2.5);
  assert.equal(combo.getMultiplier(), 3); // still active past standard 2.0s window
  combo.update(0.7);
  assert.equal(combo.getMultiplier(), 1);

  // Verify v1 -> v2 SaveManager migration and cumulative unlock tracking
  const mem = new Map<string, string>();
  mem.set(SAVE_STORAGE_KEY, JSON.stringify({ version: 1, bestScore: 3200, language: 'fr' }));
  const mgr = new SaveManager({
    getItem: (k) => mem.get(k) ?? null,
    setItem: (k, v) => {
      mem.set(k, v);
    },
  });
  const migrated = mgr.load();
  assert.equal(migrated.version, SAVE_SCHEMA_VERSION);
  assert.equal(migrated.bestScore, 3200);
  assert.equal(migrated.cumulativeScore, 3200);
  assert.equal(migrated.lineage, 'volt');

  const runResult = mgr.recordRun(migrated, {
    score: 2100,
    distance: 310,
    shards: 40,
    maxCombo: 4,
  });
  assert.equal(runResult.updated.cumulativeScore, 5300);
  assert.deepEqual(runResult.newlyUnlockedLineages, ['magma']);

  // Verify FR & EN copy exist for all 4 lineages
  for (const lang of ['fr', 'en'] as const) {
    const t = getTranslations(lang);
    for (const lineage of LINEAGES) {
      assert.ok(t.lineages[lineage.id].name.length > 0);
      assert.ok(t.lineages[lineage.id].passiveLine.length > 0);
      assert.ok(t.lineages[lineage.id].dashLine.length > 0);
    }
    assert.ok(t.storageUnavailableNotice.length > 0);
    assert.ok(t.runtimeErrorTitle.length > 0);
  }
});

test('SaveManager allows playable session without crashing when storage is blocked', () => {
  const blocked = new SaveManager(null);
  assert.equal(blocked.isStorageAvailable(), false);

  const initial = blocked.load();
  assert.equal(initial.bestScore, 0);
  assert.equal(blocked.save(initial), false);

  const run = blocked.recordRun(initial, {
    score: 450,
    distance: 90,
    shards: 5,
    maxCombo: 2,
  });
  assert.equal(run.updated.bestScore, 450);
  assert.equal(run.isNewBestScore, true);

  const reset = blocked.resetRecords(run.updated);
  assert.equal(reset.bestScore, 0);
});

