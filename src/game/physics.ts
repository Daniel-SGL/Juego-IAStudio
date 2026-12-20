import {
  type AABB,
  type CollisionOutcome,
  type CoinSim,
  LANE_X,
  type LaneIndex,
  type ObstacleKind,
  type ObstacleSim,
  PLAYER_CONSTANTS,
  type PlayerSim,
} from './types';

export function createInitialPlayer(): PlayerSim {
  return {
    lane: 1,
    prevLane: 1,
    x: LANE_X[1],
    y: 0,
    prevY: 0,
    vy: 0,
    grounded: true,
    sliding: false,
    slideTimer: 0,
    fastFalling: false,
    tilt: 0,
    runCycle: 0,
    squashX: 1,
    squashY: 1,
    stumbleTimer: 0,
  };
}

export function speedForDistance(distanceMeters: number): number {
  const raw =
    PLAYER_CONSTANTS.baseSpeed +
    Math.max(0, distanceMeters) * PLAYER_CONSTANTS.speedRampPerMeter;
  return Math.min(PLAYER_CONSTANTS.maxSpeed, raw);
}

export function dampValue(
  current: number,
  target: number,
  lambda: number,
  dt: number,
): number {
  return current + (target - current) * (1 - Math.exp(-lambda * dt));
}

export function shiftLane(player: PlayerSim, delta: -1 | 1): boolean {
  const next = player.lane + delta;
  if (next < 0 || next > 2) return false;
  player.prevLane = player.lane;
  player.lane = next as LaneIndex;
  return true;
}

export function triggerJump(player: PlayerSim): boolean {
  if (!player.grounded) return false;
  player.vy = PLAYER_CONSTANTS.jumpVelocity;
  player.grounded = false;
  player.sliding = false;
  player.slideTimer = 0;
  player.fastFalling = false;
  player.squashX = 0.84;
  player.squashY = 1.2;
  return true;
}

export function triggerSlideOrFastFall(player: PlayerSim): 'slide' | 'fastfall' | 'none' {
  if (!player.grounded) {
    if (!player.fastFalling) {
      player.fastFalling = true;
      if (player.vy > -6) {
        player.vy = -8.5;
      }
      player.sliding = true;
      player.slideTimer = PLAYER_CONSTANTS.slideDuration;
      return 'fastfall';
    }
    return 'none';
  }
  player.sliding = true;
  player.slideTimer = PLAYER_CONSTANTS.slideDuration;
  player.squashX = 1.2;
  player.squashY = 0.72;
  return 'slide';
}

export function getPlayerAABB(player: PlayerSim): AABB {
  const height = player.sliding
    ? PLAYER_CONSTANTS.slidingHeight
    : PLAYER_CONSTANTS.standingHeight;
  return {
    minX: player.x - PLAYER_CONSTANTS.halfWidth,
    maxX: player.x + PLAYER_CONSTANTS.halfWidth,
    minY: player.y,
    maxY: player.y + height,
    minZ: -PLAYER_CONSTANTS.halfDepth,
    maxZ: PLAYER_CONSTANTS.halfDepth,
  };
}

export function aabbIntersects(a: AABB, b: AABB): boolean {
  return (
    a.minX < b.maxX &&
    a.maxX > b.minX &&
    a.minY < b.maxY &&
    a.maxY > b.minY &&
    a.minZ < b.maxZ &&
    a.maxZ > b.minZ
  );
}

export function getObstacleSpecs(kind: ObstacleKind): {
  halfWidth: number;
  height: number;
  clearanceY: number;
  halfLength: number;
  rampLength: number;
  speedMultiplier: number;
} {
  switch (kind) {
    case 'low_barrier':
      return {
        halfWidth: 0.96,
        height: 1.05,
        clearanceY: 0,
        halfLength: 0.28,
        rampLength: 0,
        speedMultiplier: 1.0,
      };
    case 'high_barrier':
      return {
        halfWidth: 1.02,
        height: 2.55,
        clearanceY: 1.02,
        halfLength: 0.28,
        rampLength: 0,
        speedMultiplier: 1.0,
      };
    case 'parked_train':
      return {
        halfWidth: 0.98,
        height: 2.65,
        clearanceY: 0,
        halfLength: 7.0,
        rampLength: 0,
        speedMultiplier: 1.0,
      };
    case 'ramp_train':
      return {
        halfWidth: 0.98,
        height: 2.65,
        clearanceY: 0,
        halfLength: 7.0,
        rampLength: 4.8,
        speedMultiplier: 1.0,
      };
    case 'moving_train':
      return {
        halfWidth: 0.98,
        height: 2.65,
        clearanceY: 0,
        halfLength: 7.2,
        rampLength: 0,
        speedMultiplier: 1.55,
      };
  }
}

export function stepPlayerVertical(
  player: PlayerSim,
  dt: number,
  floorY: number,
): { landed: boolean } {
  player.prevY = player.y;

  if (player.sliding) {
    player.slideTimer -= dt;
    if (player.slideTimer <= 0) {
      player.sliding = false;
      player.slideTimer = 0;
    }
  }

  if (player.stumbleTimer > 0) {
    player.stumbleTimer = Math.max(0, player.stumbleTimer - dt);
  }

  const targetX = LANE_X[player.lane];
  const prevX = player.x;
  player.x = dampValue(player.x, targetX, PLAYER_CONSTANTS.laneDamp, dt);

  const lateralVel = dt > 0.0001 ? (player.x - prevX) / dt : 0;
  const targetTilt = Math.max(-0.28, Math.min(0.28, -lateralVel * 0.022));
  player.tilt = dampValue(player.tilt, targetTilt, 14, dt);

  player.squashX = dampValue(player.squashX, 1, 12, dt);
  player.squashY = dampValue(player.squashY, 1, 12, dt);

  const gravity = player.fastFalling
    ? PLAYER_CONSTANTS.fastFallGravity
    : PLAYER_CONSTANTS.gravity;

  if (!player.grounded || player.y > floorY + 0.02) {
    player.vy += gravity * dt;
    player.y += player.vy * dt;
    player.grounded = false;
  }

  let landed = false;
  if (player.y <= floorY) {
    if (!player.grounded && player.vy < -2) {
      landed = true;
      player.squashX = 1.2;
      player.squashY = 0.8;
    }
    player.y = floorY;
    player.vy = 0;
    player.grounded = true;
    player.fastFalling = false;
  }

  return { landed };
}

/**
 * Computes walkable ground height beneath the player (0 on track,
 * sloped on ramp_train ramp, or 2.65m on top of any train roof).
 */
export function computeSupportFloorY(
  player: PlayerSim,
  obstacles: readonly ObstacleSim[],
): number {
  let maxFloor = 0;
  const pMinX = player.x - PLAYER_CONSTANTS.halfWidth * 0.7;
  const pMaxX = player.x + PLAYER_CONSTANTS.halfWidth * 0.7;
  const pMinZ = -PLAYER_CONSTANTS.halfDepth;
  const pMaxZ = PLAYER_CONSTANTS.halfDepth;

  for (let i = 0; i < obstacles.length; i++) {
    const obs = obstacles[i];
    if (!obs.active) continue;

    if (
      obs.kind !== 'parked_train' &&
      obs.kind !== 'ramp_train' &&
      obs.kind !== 'moving_train'
    ) {
      continue;
    }

    const oMinX = obs.x - obs.halfWidth + 0.05;
    const oMaxX = obs.x + obs.halfWidth - 0.05;
    if (pMaxX <= oMinX || pMinX >= oMaxX) continue;

    const bodyMinZ = obs.z - obs.halfLength;
    const bodyMaxZ = obs.z + obs.halfLength;

    // Main roof deck
    if (pMaxZ > bodyMinZ && pMinZ < bodyMaxZ) {
      if (player.prevY >= obs.height - 0.35 || player.y >= obs.height - 0.25) {
        if (obs.height > maxFloor) {
          maxFloor = obs.height;
        }
      }
    }

    // Inclined ramp in front (+Z side) of ramp_train
    if (obs.rampLength > 0) {
      const rampStartZ = bodyMaxZ + obs.rampLength;
      const rampEndZ = bodyMaxZ;
      if (pMinZ < rampStartZ && pMaxZ > rampEndZ) {
        // Player center z = 0; compute progress t in [0, 1] from bottom to top
        const clampedZ = Math.max(rampEndZ, Math.min(rampStartZ, 0));
        const t = (rampStartZ - clampedZ) / obs.rampLength;
        const rampY = t * obs.height;
        if (player.prevY >= rampY - 0.45 || player.y >= rampY - 0.4) {
          if (rampY > maxFloor) {
            maxFloor = rampY;
          }
        }
      }
    }
  }

  return maxFloor;
}

export function resolveObstacleCollisions(
  player: PlayerSim,
  obstacles: readonly ObstacleSim[],
): CollisionOutcome {
  const floorY = computeSupportFloorY(player, obstacles);
  const pBox = getPlayerAABB(player);

  for (let i = 0; i < obstacles.length; i++) {
    const obs = obstacles[i];
    if (!obs.active) continue;

    const inset = 0.07;
    const obsBox: AABB = {
      minX: obs.x - obs.halfWidth + inset,
      maxX: obs.x + obs.halfWidth - inset,
      minY: obs.clearanceY,
      maxY: obs.height - (obs.kind.includes('train') ? 0.16 : 0.04),
      minZ: obs.z - obs.halfLength + inset,
      maxZ: obs.z + obs.halfLength - inset,
    };

    if (!aabbIntersects(pBox, obsBox)) continue;

    // If player is safely supported on top of the train roof, no crash
    if (obs.kind.includes('train') && floorY >= obs.height - 0.05) {
      continue;
    }

    // If riding up the ramp smoothly onto the train roof, don't crash on front edge
    if (
      obs.kind === 'ramp_train' &&
      player.y >= obs.height - 0.48 &&
      pBox.maxZ > obs.z + obs.halfLength - 0.65
    ) {
      continue;
    }

    // Check for side-graze while switching lanes alongside a train
    const lateralDistFromLane = Math.abs(player.x - LANE_X[obs.lane]);
    const frontFaceDist = Math.abs(obsBox.maxZ - pBox.minZ);
    if (
      obs.kind.includes('train') &&
      player.lane === obs.lane &&
      player.prevLane !== player.lane &&
      lateralDistFromLane > 0.32 &&
      frontFaceDist > 1.05
    ) {
      return { type: 'stumble', revertLane: player.prevLane };
    }

    return { type: 'crash', reason: obs.kind };
  }

  return { type: 'none', groundY: floorY };
}

export function checkCoinPickup(player: PlayerSim, coin: CoinSim): boolean {
  if (!coin.active || coin.collected) return false;
  const pBox = getPlayerAABB(player);
  const cx = Math.max(pBox.minX, Math.min(coin.x, pBox.maxX));
  const cy = Math.max(pBox.minY, Math.min(coin.y, pBox.maxY));
  const cz = Math.max(pBox.minZ, Math.min(coin.z, pBox.maxZ));

  const dx = coin.x - cx;
  const dy = coin.y - cy;
  const dz = coin.z - cz;
  const hitR = coin.radius + 0.22;
  return dx * dx + dy * dy + dz * dz <= hitR * hitR;
}

export interface WaveItemSpec {
  kind: ObstacleKind;
  lane: LaneIndex;
  zOffset: number;
}

export interface CoinArcSpec {
  lane: LaneIndex;
  startZ: number;
  count: number;
  spacing: number;
  baseY: number;
  arcPeakY: number;
}

export interface EncounterWave {
  obstacles: WaveItemSpec[];
  coins: CoinArcSpec[];
  length: number;
}

/**
 * Generates varied, always-passable 3-lane obstacle patterns.
 * Guarantees at least one lane is navigable (open, jumpable, slideable, or rampable).
 */
export function generateEncounterWave(
  patternSeed: number,
  difficulty01: number,
): EncounterWave {
  const pattern = Math.abs(patternSeed) % 7;
  const obstacles: WaveItemSpec[] = [];
  const coins: CoinArcSpec[] = [];

  if (pattern === 0) {
    // Two parked trains + one open lane or low barrier with coin arc
    const openLane = (patternSeed % 3) as LaneIndex;
    const rampLane = ((openLane + 1) % 3) as LaneIndex;
    const blockedLane = ((openLane + 2) % 3) as LaneIndex;

    obstacles.push({ kind: 'ramp_train', lane: rampLane, zOffset: -10 });
    obstacles.push({ kind: 'parked_train', lane: blockedLane, zOffset: -10 });
    if (difficulty01 > 0.25) {
      obstacles.push({ kind: 'low_barrier', lane: openLane, zOffset: -6 });
      coins.push({
        lane: openLane,
        startZ: -3.2,
        count: 5,
        spacing: 1.4,
        baseY: 0.75,
        arcPeakY: 1.85,
      });
    } else {
      coins.push({
        lane: openLane,
        startZ: -4,
        count: 5,
        spacing: 2.2,
        baseY: 0.75,
        arcPeakY: 0,
      });
    }
    // Coins on the ramp train roof
    coins.push({
      lane: rampLane,
      startZ: -6,
      count: 6,
      spacing: 1.8,
      baseY: 3.45,
      arcPeakY: 0,
    });
    return { obstacles, coins, length: 28 };
  }

  if (pattern === 1) {
    // Low barrier + high overhead barrier + open lane
    const l0 = (patternSeed % 3) as LaneIndex;
    const l1 = ((l0 + 1) % 3) as LaneIndex;
    const l2 = ((l0 + 2) % 3) as LaneIndex;

    obstacles.push({ kind: 'low_barrier', lane: l0, zOffset: -4 });
    obstacles.push({ kind: 'high_barrier', lane: l1, zOffset: -4 });
    if (difficulty01 > 0.35) {
      obstacles.push({ kind: 'moving_train', lane: l2, zOffset: -16 });
    }
    coins.push({
      lane: l0,
      startZ: -1.2,
      count: 5,
      spacing: 1.3,
      baseY: 0.75,
      arcPeakY: 1.85,
    });
    coins.push({
      lane: l1,
      startZ: -1.2,
      count: 4,
      spacing: 1.6,
      baseY: 0.52,
      arcPeakY: 0,
    });
    return { obstacles, coins, length: 24 };
  }

  if (pattern === 2) {
    // Oncoming moving train in one lane, ramp train in another, open/high barrier in third
    const movingLane = ((patternSeed + 1) % 3) as LaneIndex;
    const rampLane = ((movingLane + 1) % 3) as LaneIndex;
    const thirdLane = ((movingLane + 2) % 3) as LaneIndex;

    obstacles.push({ kind: 'moving_train', lane: movingLane, zOffset: -18 });
    obstacles.push({ kind: 'ramp_train', lane: rampLane, zOffset: -11 });
    obstacles.push({ kind: 'high_barrier', lane: thirdLane, zOffset: -6 });
    coins.push({
      lane: rampLane,
      startZ: -6,
      count: 6,
      spacing: 1.9,
      baseY: 3.45,
      arcPeakY: 0,
    });
    coins.push({
      lane: thirdLane,
      startZ: -3.5,
      count: 4,
      spacing: 1.5,
      baseY: 0.55,
      arcPeakY: 0,
    });
    return { obstacles, coins, length: 30 };
  }

  if (pattern === 3) {
    // Slalom barriers staggered across lanes
    const l0 = (patternSeed % 3) as LaneIndex;
    const l1 = ((l0 + 1) % 3) as LaneIndex;
    const l2 = ((l0 + 2) % 3) as LaneIndex;

    obstacles.push({ kind: 'low_barrier', lane: l0, zOffset: -3 });
    obstacles.push({ kind: 'high_barrier', lane: l1, zOffset: -11 });
    obstacles.push({ kind: 'low_barrier', lane: l2, zOffset: -19 });
    coins.push({
      lane: l1,
      startZ: -1,
      count: 4,
      spacing: 1.8,
      baseY: 0.75,
      arcPeakY: 0,
    });
    coins.push({
      lane: l2,
      startZ: -16.5,
      count: 5,
      spacing: 1.25,
      baseY: 0.75,
      arcPeakY: 1.85,
    });
    return { obstacles, coins, length: 28 };
  }

  if (pattern === 4) {
    // Twin parked trains side by side with one ramp -> roof hop!
    const rampLane = (patternSeed % 3) as LaneIndex;
    const roofLane = ((rampLane + 1) % 3) as LaneIndex;
    const openLane = ((rampLane + 2) % 3) as LaneIndex;

    obstacles.push({ kind: 'ramp_train', lane: rampLane, zOffset: -10 });
    obstacles.push({ kind: 'parked_train', lane: roofLane, zOffset: -14 });
    if (difficulty01 > 0.2) {
      obstacles.push({ kind: 'low_barrier', lane: openLane, zOffset: -12 });
    }
    coins.push({
      lane: rampLane,
      startZ: -5,
      count: 4,
      spacing: 1.8,
      baseY: 3.45,
      arcPeakY: 0,
    });
    coins.push({
      lane: roofLane,
      startZ: -11,
      count: 5,
      spacing: 1.8,
      baseY: 3.45,
      arcPeakY: 0,
    });
    return { obstacles, coins, length: 30 };
  }

  if (pattern === 5) {
    // Two oncoming moving trains staggered, one clean escape lane with coins
    const safeLane = ((patternSeed + 2) % 3) as LaneIndex;
    const m1 = ((safeLane + 1) % 3) as LaneIndex;
    const m2 = ((safeLane + 2) % 3) as LaneIndex;

    obstacles.push({ kind: 'moving_train', lane: m1, zOffset: -14 });
    obstacles.push({ kind: 'moving_train', lane: m2, zOffset: -24 });
    coins.push({
      lane: safeLane,
      startZ: -3,
      count: 6,
      spacing: 2.0,
      baseY: 0.75,
      arcPeakY: 0,
    });
    return { obstacles, coins, length: 30 };
  }

  // Pattern 6: triple hurdle mix (high + low + open)
  const freeLane = (patternSeed % 3) as LaneIndex;
  const lowLane = ((freeLane + 1) % 3) as LaneIndex;
  const highLane = ((freeLane + 2) % 3) as LaneIndex;
  obstacles.push({ kind: 'low_barrier', lane: lowLane, zOffset: -5 });
  obstacles.push({ kind: 'high_barrier', lane: highLane, zOffset: -5 });
  coins.push({
    lane: freeLane,
    startZ: -2,
    count: 5,
    spacing: 1.8,
    baseY: 0.75,
    arcPeakY: 0,
  });
  return { obstacles, coins, length: 24 };
}
