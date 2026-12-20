import test from 'node:test';
import assert from 'node:assert/strict';
import {
  checkCoinPickup,
  computeSupportFloorY,
  createInitialPlayer,
  generateEncounterWave,
  getObstacleSpecs,
  getPlayerAABB,
  resolveObstacleCollisions,
  shiftLane,
  speedForDistance,
  stepPlayerVertical,
  triggerJump,
  triggerSlideOrFastFall,
} from './physics';
import { LANE_X, type CoinSim, type ObstacleSim } from './types';

function makeObstacle(
  kind: ObstacleSim['kind'],
  lane: 0 | 1 | 2,
  z: number,
  id = 1,
): ObstacleSim {
  const spec = getObstacleSpecs(kind);
  return {
    id,
    kind,
    lane,
    x: LANE_X[lane],
    z,
    ...spec,
    active: true,
  };
}

test('lane shifting clamps strictly within 3 lanes [-2.5, 0, 2.5]', () => {
  const p = createInitialPlayer();
  assert.equal(p.lane, 1);
  assert.equal(shiftLane(p, -1), true);
  assert.equal(p.lane, 0);
  assert.equal(shiftLane(p, -1), false);
  assert.equal(p.lane, 0);
  assert.equal(shiftLane(p, 1), true);
  assert.equal(shiftLane(p, 1), true);
  assert.equal(p.lane, 2);
  assert.equal(shiftLane(p, 1), false);
});

test('jump rises above low_barrier height and lands back cleanly', () => {
  const p = createInitialPlayer();
  assert.equal(triggerJump(p), true);
  assert.equal(p.grounded, false);

  let maxY = 0;
  for (let i = 0; i < 60; i++) {
    stepPlayerVertical(p, 1 / 60, 0);
    if (p.y > maxY) maxY = p.y;
  }
  const lowBarrier = getObstacleSpecs('low_barrier');
  assert.ok(maxY > lowBarrier.height + 0.8, `Peak ${maxY} should clear barrier ${lowBarrier.height}`);
  assert.equal(p.grounded, true);
  assert.equal(p.y, 0);
});

test('sliding reduces player hitbox height below high_barrier clearance', () => {
  const p = createInitialPlayer();
  const standingBox = getPlayerAABB(p);
  const highBarrier = makeObstacle('high_barrier', 1, 0);

  // Standing player hits high_barrier
  const standingOutcome = resolveObstacleCollisions(p, [highBarrier]);
  assert.equal(standingOutcome.type, 'crash');

  // Sliding player passes cleanly under high_barrier
  const mode = triggerSlideOrFastFall(p);
  assert.equal(mode, 'slide');
  const slidingBox = getPlayerAABB(p);
  assert.ok(slidingBox.maxY < standingBox.maxY);
  assert.ok(slidingBox.maxY < highBarrier.clearanceY);

  const slidingOutcome = resolveObstacleCollisions(p, [highBarrier]);
  assert.equal(slidingOutcome.type, 'none');
});

test('fast-fall drops airborne player rapidly', () => {
  const p = createInitialPlayer();
  triggerJump(p);
  stepPlayerVertical(p, 0.25, 0);
  assert.ok(p.y > 1.0);
  const mode = triggerSlideOrFastFall(p);
  assert.equal(mode, 'fastfall');
  assert.equal(p.fastFalling, true);
  for (let i = 0; i < 20; i++) {
    stepPlayerVertical(p, 1 / 60, 0);
  }
  assert.equal(p.grounded, true);
  assert.equal(p.y, 0);
});

test('parked_train supports player walking on roof without crashing, while head-on crashes', () => {
  const train = makeObstacle('parked_train', 1, 0);

  // Head-on at ground level
  const groundPlayer = createInitialPlayer();
  const crashOutcome = resolveObstacleCollisions(groundPlayer, [train]);
  assert.equal(crashOutcome.type, 'crash');

  // Elevated on train roof
  const roofPlayer = createInitialPlayer();
  roofPlayer.y = train.height;
  roofPlayer.prevY = train.height;
  const floorY = computeSupportFloorY(roofPlayer, [train]);
  assert.equal(floorY, train.height);

  const roofOutcome = resolveObstacleCollisions(roofPlayer, [train]);
  assert.equal(roofOutcome.type, 'none');
  assert.equal(roofOutcome.groundY, train.height);
});

test('ramp_train elevates player smoothly along its front ramp', () => {
  const rampTrain = makeObstacle('ramp_train', 1, -9.4);
  // ramp starts at z = -9.4 + 7.0 + 4.8 = +2.4 and ends at -2.4
  // at player z = 0, progress t = (2.4 - 0) / 4.8 = 0.5 -> height = 1.325
  const p = createInitialPlayer();
  p.y = 1.25;
  p.prevY = 1.25;
  const floorY = computeSupportFloorY(p, [rampTrain]);
  assert.ok(Math.abs(floorY - rampTrain.height * 0.5) < 0.05);
});

test('coin pickup detects proximity accurately and ignores collected coins', () => {
  const p = createInitialPlayer();
  const coin: CoinSim = {
    id: 1,
    lane: 1,
    x: 0,
    y: 0.8,
    z: 0.1,
    radius: 0.42,
    collected: false,
    active: true,
  };
  assert.equal(checkCoinPickup(p, coin), true);
  coin.collected = true;
  assert.equal(checkCoinPickup(p, coin), false);
});

test('speed ramps monotonically and caps at maxSpeed', () => {
  const s0 = speedForDistance(0);
  const s1 = speedForDistance(400);
  const s2 = speedForDistance(10000);
  assert.ok(s1 > s0);
  assert.ok(s2 >= s1);
  assert.equal(s2, 38.0);
});

test('encounter wave generator never creates impossible 3-lane solid walls', () => {
  for (let seed = 0; seed < 50; seed++) {
    const wave = generateEncounterWave(seed, (seed % 10) / 10);
    // Count lanes with unjumpable/unslideable full-height trains without ramps at overlapping z
    const trainLanes = new Set(
      wave.obstacles
        .filter((o) => o.kind === 'parked_train' || o.kind === 'moving_train')
        .map((o) => o.lane),
    );
    assert.ok(
      trainLanes.size < 3,
      `Pattern seed ${seed} blocked all 3 lanes with non-ramp trains`,
    );
  }
});
