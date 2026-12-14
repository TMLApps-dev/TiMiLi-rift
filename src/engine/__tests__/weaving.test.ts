import test from 'node:test';
import assert from 'node:assert/strict';
import { Unicorn } from '../../entities/Unicorn';
import { WeavePath } from '../../weaving/WeavePath';
import { AnchorSystem } from '../../weaving/AnchorSystem';
import { WeavePhysics } from '../../weaving/WeavePhysics';
import { RiftZoneManager } from '../../weaving/RiftZoneManager';
import { WEAVE_CONFIG } from '../../weaving/WeaveTypes';
import {
  SaveManager,
  SAVE_SCHEMA_VERSION,
  SAVE_STORAGE_KEY,
  createDefaultSaveData,
} from '../../storage/SaveManager';
import { getTranslations } from '../../localization/i18n';

test('WeavePath builds smooth arc-length path and interpolates without teleportation', () => {
  const path = new WeavePath();
  path.buildFromControlPoints(
    [
      { x: 100, y: 0 },
      { x: 200, y: -120 },
      { x: 320, y: -160 },
      { x: 460, y: 0 },
    ],
    10
  );

  assert.equal(path.isEmpty(), false);
  const total = path.getTotalLength();
  assert.ok(total > 360);

  const sample = { x: 0, y: 0, tx: 1, ty: 0 };
  path.sampleAtDistance(0, sample);
  assert.ok(Math.abs(sample.x - 100) < 0.01);
  assert.ok(Math.abs(sample.y - 0) < 0.01);

  let prevX = sample.x;
  let prevY = sample.y;
  for (let s = 20; s <= total; s += 20) {
    path.sampleAtDistance(s, sample);
    const stepJump = Math.hypot(sample.x - prevX, sample.y - prevY);
    assert.ok(stepJump <= 22, `Continuous step jump ${stepJump} must stay <= 22px`);
    prevX = sample.x;
    prevY = sample.y;
  }

  path.sampleAtDistance(total, sample);
  assert.ok(Math.abs(sample.x - 460) < 0.01);
  assert.ok(Math.abs(sample.y - 0) < 0.01);
});

test('AnchorSystem validates sequential order, ignores revisits, and detects wrong-order skips', () => {
  const mgr = new RiftZoneManager();
  const seg = mgr.spawnRiftZoneSegment(1000, 20, () => 0.25);
  const zone = seg.zone;
  const sys = new AnchorSystem();

  assert.equal(zone.anchors.length, 3);
  assert.equal(sys.getNextExpectedOrder(zone), 1);

  // Touching anchor 2 before anchor 1 triggers wrongOrderAnchor
  const wrongFirst = sys.processStrokeSegment(
    zone,
    { x: zone.anchors[1].x, y: zone.anchors[1].y - 60 },
    { x: zone.anchors[1].x, y: zone.anchors[1].y },
    1.0
  );
  assert.equal(wrongFirst.wrongOrderAnchor?.order, 2);
  assert.equal(sys.getActivatedCount(zone), 0);

  // Connect 1 -> 2 -> 3 cleanly (with slight curve offset inside generous hitbox)
  const step1 = sys.processStrokeSegment(
    zone,
    zone.startPoint,
    { x: zone.anchors[0].x + 12, y: zone.anchors[0].y - 10 },
    1.1
  );
  assert.equal(step1.activatedAnchor?.order, 1);
  assert.equal(sys.getNextExpectedOrder(zone), 2);

  // Revisit anchor 1 during curve: must NOT fail
  const revisit1 = sys.processStrokeSegment(
    zone,
    { x: zone.anchors[0].x + 12, y: zone.anchors[0].y - 10 },
    { x: zone.anchors[0].x - 8, y: zone.anchors[0].y + 8 },
    1.15
  );
  assert.equal(revisit1.wrongOrderAnchor, null);

  const step2 = sys.processStrokeSegment(
    zone,
    { x: zone.anchors[0].x, y: zone.anchors[0].y },
    { x: zone.anchors[1].x, y: zone.anchors[1].y },
    1.2
  );
  assert.equal(step2.activatedAnchor?.order, 2);

  const step3 = sys.processStrokeSegment(
    zone,
    { x: zone.anchors[1].x, y: zone.anchors[1].y },
    { x: zone.anchors[2].x, y: zone.anchors[2].y },
    1.3
  );
  assert.equal(step3.activatedAnchor?.order, 3);
  assert.equal(step3.allAnchorsActivated, true);

  // Releasing right after connecting all 3 anchors completes cleanly
  assert.equal(
    sys.canCompleteOnRelease(zone, { x: zone.anchors[2].x + 10, y: zone.anchors[2].y }),
    true
  );
});

test('RiftZoneManager cycles through Bridge, Spiral, and Star patterns and executes full state machine', () => {
  const mgr = new RiftZoneManager();
  const unicorn = new Unicorn();
  unicorn.reset(0, 0);

  // Spawn all 3 patterns sequentially and inspect distinct themes & geometry
  const bridge = mgr.spawnRiftZoneSegment(1200, 18, () => 0.5);
  assert.equal(bridge.zone.pattern, 'bridge');
  assert.equal(bridge.zone.theme, 'turquoise');
  // Bridge has 2 islands separated by gap
  assert.equal(bridge.platforms.length, 2);
  assert.ok(bridge.crystals.length >= 4);

  // Reset queued state by spawning next (simulating progression)
  const mgr2 = new RiftZoneManager();
  mgr2.spawnRiftZoneSegment(1200, 18, () => 0.5);
  const spiral = mgr2.spawnRiftZoneSegment(3000, 50, () => 0.5);
  assert.equal(spiral.zone.pattern, 'spiral');
  assert.equal(spiral.zone.theme, 'gold');
  assert.ok(spiral.obstacles.length >= 3);

  const star = mgr2.spawnRiftZoneSegment(5000, 110, () => 0.5);
  assert.equal(star.zone.pattern, 'star');
  assert.equal(star.zone.theme, 'star');
  // Advanced tier (>=105s) uses 4 anchors on Star Weave
  assert.equal(star.zone.anchors.length, 4);

  // Full state machine walk on Bridge Weave
  const flowMgr = new RiftZoneManager();
  const seg = flowMgr.spawnRiftZoneSegment(1000, 20, () => 0.3);
  assert.equal(flowMgr.getState(), 'NORMAL_RUN');

  // Reach warning lead
  unicorn.x = seg.zone.warningX + 5;
  const evWarn = flowMgr.update(1 / 60, unicorn, 360, seg.obstacles, 18);
  assert.equal(evWarn.enteredWarning, true);
  assert.equal(flowMgr.getState(), 'RIFT_WARNING');

  // Reach weave trigger
  unicorn.x = seg.zone.weaveTriggerX + 5;
  const evWeave = flowMgr.update(1 / 60, unicorn, 360, seg.obstacles, 19);
  assert.equal(evWeave.enteredWeaving, true);
  assert.equal(flowMgr.getState(), 'WEAVING_MODE');

  // Wrong stroke -> FAILED_WEAVE -> automatic retry recovery back to WEAVING_MODE
  const badStart = flowMgr.beginStroke(
    { x: seg.zone.anchors[2].x, y: seg.zone.anchors[2].y },
    unicorn,
    19.1
  );
  assert.equal(badStart.failed, true);
  assert.equal(flowMgr.getState(), 'FAILED_WEAVE');
  assert.equal(flowMgr.getHudState().feedbackKind, 'retry');

  // Advance retry timer
  for (let i = 0; i < 30; i++) {
    flowMgr.update(1 / 60, unicorn, 360, seg.obstacles, 19.2 + i / 60);
  }
  assert.equal(flowMgr.getState(), 'WEAVING_MODE');

  // Complete anchors 1 -> 2 -> 3 -> finish
  flowMgr.beginStroke({ x: seg.zone.startPoint.x, y: seg.zone.startPoint.y }, unicorn, 20.0);
  for (const a of seg.zone.anchors) {
    flowMgr.extendStroke({ x: a.x, y: a.y }, unicorn, 360, 20.1);
  }
  const endRes = flowMgr.endStroke(
    { x: seg.zone.finishPoint.x, y: seg.zone.finishPoint.y },
    unicorn,
    360,
    false
  );
  assert.equal(endRes.completed, true);
  assert.equal(flowMgr.getState(), 'UNICORN_PATH_FOLLOWING');

  // Step WeavePhysics until completion
  let completedRift = false;
  let rewardScore = 0;
  for (let i = 0; i < 180; i++) {
    const tick = flowMgr.update(1 / 60, unicorn, 360, seg.obstacles, 20.2 + i / 60);
    if (tick.completedRift) {
      completedRift = true;
      rewardScore = tick.reward?.scoreBonus ?? 0;
      break;
    }
  }
  assert.equal(completedRift, true);
  assert.ok(rewardScore >= 180);
  assert.equal(flowMgr.getState(), 'RIFT_COMPLETION');
  assert.equal(flowMgr.getRiftsCompletedThisRun(), 1);
  assert.equal(unicorn.y, 0);
  assert.equal(unicorn.grounded, true);

  // Completion fades back to NORMAL_RUN
  for (let i = 0; i < Math.ceil(WEAVE_CONFIG.completionDisplaySeconds * 60) + 5; i++) {
    flowMgr.update(1 / 60, unicorn, 360, seg.obstacles, 22 + i / 60);
  }
  assert.equal(flowMgr.getState(), 'NORMAL_RUN');
});

test('RiftZoneManager timeout triggers safe hop instead of unfair instant death', () => {
  const mgr = new RiftZoneManager();
  const unicorn = new Unicorn();
  unicorn.reset(0, 0);
  const seg = mgr.spawnRiftZoneSegment(1000, 20, () => 0.4);

  unicorn.x = seg.zone.warningX + 5;
  mgr.update(1 / 60, unicorn, 360, seg.obstacles, 18);
  unicorn.x = seg.zone.weaveTriggerX + 5;
  mgr.update(1 / 60, unicorn, 360, seg.obstacles, 19);
  assert.equal(mgr.getState(), 'WEAVING_MODE');

  let safeHopTriggered = false;
  for (let i = 0; i < 500; i++) {
    const ev = mgr.update(1 / 60, unicorn, 360, seg.obstacles, 19 + i / 60);
    if (ev.emergedWithSafeHop) {
      safeHopTriggered = true;
      break;
    }
  }
  assert.equal(safeHopTriggered, true);
  assert.equal(unicorn.defeated, false);
  assert.ok(unicorn.x >= seg.zone.exitX);
  assert.equal(mgr.getState(), 'NORMAL_RUN');
  assert.equal(mgr.getRiftsCompletedThisRun(), 0);
});

test('SaveManager persists riftsRestored counter across schema v3 and translates FR/EN Rift Weaving copy', () => {
  const mem = new Map<string, string>();
  const mgr = new SaveManager({
    getItem: (k) => mem.get(k) ?? null,
    setItem: (k, v) => {
      mem.set(k, v);
    },
  });

  // Migrate v2 save safely
  mem.set(SAVE_STORAGE_KEY, JSON.stringify({ version: 2, bestScore: 2400, language: 'fr' }));
  const loaded = mgr.load();
  assert.equal(loaded.version, SAVE_SCHEMA_VERSION);
  assert.equal(loaded.riftsRestored, 0);

  const afterRun = mgr.recordRun(loaded, {
    score: 900,
    distance: 180,
    shards: 22,
    maxCombo: 3,
    riftsRestored: 2,
  });
  assert.equal(afterRun.updated.riftsRestored, 2);
  assert.equal(mgr.load().riftsRestored, 2);

  const afterReset = mgr.resetRecords(afterRun.updated);
  assert.equal(afterReset.riftsRestored, 0);
  assert.equal(createDefaultSaveData().riftsRestored, 0);

  const fr = getTranslations('fr');
  const en = getTranslations('en');
  assert.equal(en.riftDetected, 'RIFT DETECTED');
  assert.equal(en.weaveTheMagic, 'WEAVE THE MAGIC');
  assert.equal(en.dragThroughAnchors, 'DRAG THROUGH THE ANCHORS');
  assert.equal(en.riftRestored, 'RIFT RESTORED!');
  assert.equal(en.tryAgainWeave, 'TRY AGAIN');
  assert.ok(fr.riftDetected.length > 0);
  assert.ok(fr.weaveTheMagic.length > 0);
  assert.ok(fr.riftRestored.length > 0);
});

test('WeavePhysics moves unicorn cleanly through the path at constant speed', () => {
  const path = new WeavePath();
  path.buildFromControlPoints(
    [
      { x: 0, y: 0 },
      { x: 150, y: -120 },
      { x: 300, y: 0 },
    ],
    10
  );
  const phys = new WeavePhysics();
  phys.beginRide(540);
  const u = new Unicorn();
  u.reset(0, 0);

  let steps = 0;
  let done = false;
  while (steps < 120 && !done) {
    const res = phys.step(u, path, 1 / 60);
    done = res.completed;
    steps++;
  }
  assert.equal(done, true);
  assert.ok(Math.abs(u.x - 300) < 2);
  assert.equal(u.y, 0);
  assert.equal(u.grounded, true);
});
