export type GameState = 'title' | 'playing' | 'paused' | 'gameover';

export type LaneIndex = 0 | 1 | 2;

export const LANE_X: readonly [number, number, number] = [-2.5, 0, 2.5];

export const PLAYER_CONSTANTS = {
  halfWidth: 0.28,
  halfDepth: 0.24,
  standingHeight: 1.62,
  slidingHeight: 0.72,
  slideDuration: 0.65,
  jumpVelocity: 12.8,
  gravity: -35.0,
  fastFallGravity: -78.0,
  laneDamp: 16.0,
  baseSpeed: 16.5,
  maxSpeed: 38.0,
  speedRampPerMeter: 0.011,
} as const;

export type ObstacleKind =
  | 'low_barrier'
  | 'high_barrier'
  | 'parked_train'
  | 'ramp_train'
  | 'moving_train';

export interface AABB {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  minZ: number;
  maxZ: number;
}

export interface ObstacleSim {
  id: number;
  kind: ObstacleKind;
  lane: LaneIndex;
  x: number;
  z: number; // Center Z of the main obstacle body
  halfWidth: number;
  height: number; // Main body / top height
  clearanceY: number; // Bottom clearance (e.g. 1.05 for high_barrier)
  halfLength: number; // Half length along Z of main body
  rampLength: number; // > 0 for ramp_train (extends forward in +Z from z + halfLength)
  speedMultiplier: number; // 1.0 for static, > 1.0 for oncoming moving trains
  active: boolean;
}

export interface CoinSim {
  id: number;
  lane: LaneIndex;
  x: number;
  y: number;
  z: number;
  radius: number;
  collected: boolean;
  active: boolean;
}

export interface PlayerSim {
  lane: LaneIndex;
  prevLane: LaneIndex;
  x: number;
  y: number;
  prevY: number;
  vy: number;
  grounded: boolean;
  sliding: boolean;
  slideTimer: number;
  fastFalling: boolean;
  tilt: number;
  runCycle: number;
  squashX: number;
  squashY: number;
  stumbleTimer: number;
}

export interface RunStats {
  distance: number;
  coins: number;
  bestDistance: number;
  speed: number;
}

export type CollisionOutcome =
  | { type: 'none'; groundY: number }
  | { type: 'stumble'; revertLane: LaneIndex }
  | { type: 'crash'; reason: ObstacleKind };
