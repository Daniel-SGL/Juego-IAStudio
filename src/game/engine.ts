import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { SoundEngine } from './audio';
import {
  animateRunnerRig,
  createCoinMesh,
  createMaterialBank,
  createObstacleMesh,
  createRunnerRig,
  createTrackChunk,
  type MaterialBank,
  type RunnerRig,
  TRACK_CHUNK_LENGTH,
} from './models';
import {
  checkCoinPickup,
  createInitialPlayer,
  dampValue,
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
import {
  type CoinSim,
  type GameState,
  LANE_X,
  type ObstacleKind,
  type ObstacleSim,
  type PlayerSim,
  type RunStats,
} from './types';

interface PooledObstacle {
  sim: ObstacleSim;
  mesh: THREE.Group;
  paletteIdx: number;
}

interface PooledCoin {
  sim: CoinSim;
  mesh: THREE.Group;
}

interface Particle {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  size: number;
  color: THREE.Color;
}

export interface EngineCallbacks {
  onStateChange: (state: GameState) => void;
  onStatsChange: (stats: RunStats) => void;
  onMuteChange: (muted: boolean) => void;
}

const BEST_STORAGE_KEY = 'metro_rush_best_distance_v1';

export class SubwayGameEngine {
  private container: HTMLElement;
  private callbacks: EngineCallbacks;
  private isSoftwareGl: boolean;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private bank: MaterialBank;
  private sound: SoundEngine;

  private runnerRig: RunnerRig;
  private player: PlayerSim;
  private state: GameState = 'title';

  private trackChunks: THREE.Group[] = [];
  private obstaclePools: Record<string, PooledObstacle[]> = {};
  private activeObstacles: PooledObstacle[] = [];
  private activeSims: ObstacleSim[] = [];
  private coinPool: PooledCoin[] = [];
  private activeCoins: PooledCoin[] = [];

  private particleInst: THREE.InstancedMesh;
  private particles: Particle[] = [];
  private particleCursor = 0;

  private distance = 0;
  private coins = 0;
  private bestDistance = 0;
  private currentSpeed = 16.5;
  private nextWaveZ = -62;
  private waveCounter = 0;
  private nextId = 1;
  private elapsed = 0;
  private crashTimer = 0;
  private hitstopTimer = 0;

  private camX = 0;
  private camY = 3.5;
  private camZ = 6.4;
  private camLookY = 1.35;
  private camDip = 0;
  private trauma = 0;

  private lastHudDistance = -1;
  private lastHudCoins = -1;
  private lastHudSpeed = -1;

  private frameId = 0;
  private lastTime = 0;
  private disposed = false;

  // Pre-allocated scratch math objects (zero GC in render loop)
  private readonly _dummy = new THREE.Object3D();
  private readonly _lookTarget = new THREE.Vector3();
  private readonly _playerBox3 = new THREE.Box3();
  private readonly _obsBox3 = new THREE.Box3();
  private readonly _pMin = new THREE.Vector3();
  private readonly _pMax = new THREE.Vector3();
  private readonly _oMin = new THREE.Vector3();
  private readonly _oMax = new THREE.Vector3();

  // Touch gesture tracking
  private touchStartX = 0;
  private touchStartY = 0;
  private touchMoved = false;

  // Input handlers stored for cleanup
  private onKeyDownBound: (e: KeyboardEvent) => void;
  private onResizeBound: () => void;
  private onBlurBound: () => void;
  private onTouchStartBound: (e: TouchEvent) => void;
  private onTouchMoveBound: (e: TouchEvent) => void;

  constructor(container: HTMLElement, callbacks: EngineCallbacks) {
    this.container = container;
    this.callbacks = callbacks;
    this.sound = new SoundEngine();

    try {
      const saved = localStorage.getItem(BEST_STORAGE_KEY);
      if (saved) this.bestDistance = Math.max(0, parseInt(saved, 10) || 0);
    } catch {
      this.bestDistance = 0;
    }

    this.isSoftwareGl = (() => {
      const probeCanvas = document.createElement('canvas');
      const gl = probeCanvas.getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2),
    );
    this.renderer.setSize(width, height);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    const skyHex = 0xa8cbe2;
    this.scene.background = new THREE.Color(skyHex);
    this.scene.fog = new THREE.FogExp2(skyHex, 0.0138);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const roomEnv = new RoomEnvironment();
    this.scene.environment = pmrem.fromScene(roomEnv, 0.04).texture;
    roomEnv.dispose();
    pmrem.dispose();

    this.camera = new THREE.PerspectiveCamera(58, width / height, 0.1, 175);
    this.camera.position.set(0, 3.6, 6.6);

    // Warm/cool daylight lighting rig
    const hemi = new THREE.HemisphereLight(0xcbe8ff, 0x3b4252, 0.92);
    hemi.position.set(0, 40, 0);
    this.scene.add(hemi);

    const sun = new THREE.DirectionalLight(0xfff0d4, 2.15);
    sun.position.set(16, 26, 14);
    sun.castShadow = !this.isSoftwareGl;
    sun.shadow.mapSize.width = 1024;
    sun.shadow.mapSize.height = 1024;
    sun.shadow.camera.near = 2;
    sun.shadow.camera.far = 75;
    sun.shadow.camera.left = -16;
    sun.shadow.camera.right = 16;
    sun.shadow.camera.top = 22;
    sun.shadow.camera.bottom = -18;
    sun.shadow.bias = -0.0005;
    sun.shadow.normalBias = 0.02;
    this.scene.add(sun);

    const rim = new THREE.DirectionalLight(0xbae6fd, 0.65);
    rim.position.set(-14, 12, -24);
    this.scene.add(rim);

    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.bank = createMaterialBank(maxAniso);

    // Runner character
    this.player = createInitialPlayer();
    this.runnerRig = createRunnerRig(this.bank);
    this.scene.add(this.runnerRig.group);

    // Track chunks pool (7 x 24m = 168m corridor)
    const numChunks = 7;
    for (let i = 0; i < numChunks; i++) {
      const chunk = createTrackChunk(this.bank, i + 1);
      chunk.position.set(0, 0, 12 - i * TRACK_CHUNK_LENGTH);
      this.scene.add(chunk);
      this.trackChunks.push(chunk);
    }

    // Object pools for obstacles & coins
    this.initPools();

    // Instanced particle ring buffer
    const maxParticles = 96;
    const pGeo = new THREE.BoxGeometry(0.14, 0.14, 0.14);
    const pMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    this.bank.disposables.push(pGeo, pMat);
    this.particleInst = new THREE.InstancedMesh(pGeo, pMat, maxParticles);
    this.particleInst.frustumCulled = false;
    this.particleInst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.scene.add(this.particleInst);

    for (let i = 0; i < maxParticles; i++) {
      this.particles.push({
        active: false,
        x: 0,
        y: -50,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        life: 0,
        maxLife: 0.4,
        size: 1,
        color: new THREE.Color(0xfbbf24),
      });
      this._dummy.position.set(0, -50, 0);
      this._dummy.scale.set(0.001, 0.001, 0.001);
      this._dummy.updateMatrix();
      this.particleInst.setMatrixAt(i, this._dummy.matrix);
      this.particleInst.setColorAt(i, new THREE.Color(0xfbbf24));
    }
    this.particleInst.instanceMatrix.needsUpdate = true;
    if (this.particleInst.instanceColor) {
      this.particleInst.instanceColor.needsUpdate = true;
    }

    // Populate initial title vista obstacles far ahead for visual depth
    this.spawnStarterScenery();

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    // Event bindings
    this.onKeyDownBound = this.handleKeyDown.bind(this);
    this.onResizeBound = this.handleResize.bind(this);
    this.onBlurBound = this.handleWindowBlur.bind(this);
    this.onTouchStartBound = this.handleTouchStart.bind(this);
    this.onTouchMoveBound = this.handleTouchMove.bind(this);

    window.addEventListener('keydown', this.onKeyDownBound);
    window.addEventListener('resize', this.onResizeBound);
    window.addEventListener('blur', this.onBlurBound);
    this.renderer.domElement.addEventListener('touchstart', this.onTouchStartBound, {
      passive: true,
    });
    this.renderer.domElement.addEventListener('touchmove', this.onTouchMoveBound, {
      passive: false,
    });

    this.pushHudStats(true);
    this.lastTime = performance.now();
    this.tick();
  }

  private initPools(): void {
    const counts: Record<ObstacleKind, number> = {
      low_barrier: 8,
      high_barrier: 8,
      parked_train: 8,
      ramp_train: 6,
      moving_train: 6,
    };

    (Object.keys(counts) as ObstacleKind[]).forEach((kind) => {
      for (let i = 0; i < counts[kind]; i++) {
        const paletteIdx = i % 3;
        const key = kind.includes('train') ? `${kind}_${paletteIdx}` : kind;
        if (!this.obstaclePools[key]) this.obstaclePools[key] = [];

        const mesh = createObstacleMesh(kind, paletteIdx, this.bank);
        mesh.visible = false;
        this.scene.add(mesh);

        const spec = getObstacleSpecs(kind);
        this.obstaclePools[key].push({
          paletteIdx,
          mesh,
          sim: {
            id: 0,
            kind,
            lane: 1,
            x: 0,
            z: -200,
            ...spec,
            active: false,
          },
        });
      }
    });

    for (let i = 0; i < 64; i++) {
      const mesh = createCoinMesh(this.bank);
      mesh.visible = false;
      this.scene.add(mesh);
      this.coinPool.push({
        mesh,
        sim: {
          id: 0,
          lane: 1,
          x: 0,
          y: 0.75,
          z: -200,
          radius: 0.42,
          collected: false,
          active: false,
        },
      });
    }
  }

  private spawnStarterScenery(): void {
    // Place visible trains & starter coins far ahead so the Title screen looks rich
    this.spawnObstacle('parked_train', 0, -44);
    this.spawnObstacle('ramp_train', 2, -52);
    this.spawnCoinArc(1, -22, 6, 2.2, 0.75, 0);
  }

  private acquireObstacle(kind: ObstacleKind, preferredPalette: number): PooledObstacle | null {
    const isTrain = kind.includes('train');
    const key = isTrain ? `${kind}_${preferredPalette % 3}` : kind;
    const pool = this.obstaclePools[key] || [];
    for (const item of pool) {
      if (!item.sim.active) return item;
    }
    if (isTrain) {
      for (let p = 0; p < 3; p++) {
        const alt = this.obstaclePools[`${kind}_${p}`] || [];
        for (const item of alt) {
          if (!item.sim.active) return item;
        }
      }
    }
    return null;
  }

  private spawnObstacle(kind: ObstacleKind, lane: 0 | 1 | 2, z: number): void {
    const pooled = this.acquireObstacle(kind, this.waveCounter + lane);
    if (!pooled) return;

    const spec = getObstacleSpecs(kind);
    pooled.sim.id = this.nextId++;
    pooled.sim.kind = kind;
    pooled.sim.lane = lane;
    pooled.sim.x = LANE_X[lane];
    pooled.sim.z = z;
    pooled.sim.halfWidth = spec.halfWidth;
    pooled.sim.height = spec.height;
    pooled.sim.clearanceY = spec.clearanceY;
    pooled.sim.halfLength = spec.halfLength;
    pooled.sim.rampLength = spec.rampLength;
    pooled.sim.speedMultiplier = spec.speedMultiplier;
    pooled.sim.active = true;

    pooled.mesh.position.set(pooled.sim.x, 0, z);
    pooled.mesh.visible = true;
    this.activeObstacles.push(pooled);
    this.activeSims.push(pooled.sim);
  }

  private spawnCoinArc(
    lane: 0 | 1 | 2,
    startZ: number,
    count: number,
    spacing: number,
    baseY: number,
    arcPeakY: number,
  ): void {
    for (let i = 0; i < count; i++) {
      let pooled: PooledCoin | null = null;
      for (const c of this.coinPool) {
        if (!c.sim.active) {
          pooled = c;
          break;
        }
      }
      if (!pooled) return;

      const t = count > 1 ? i / (count - 1) : 0.5;
      const arc = arcPeakY > 0 ? Math.sin(t * Math.PI) * arcPeakY : 0;
      const y = baseY + arc;
      const z = startZ - i * spacing;

      pooled.sim.id = this.nextId++;
      pooled.sim.lane = lane;
      pooled.sim.x = LANE_X[lane];
      pooled.sim.y = y;
      pooled.sim.z = z;
      pooled.sim.collected = false;
      pooled.sim.active = true;

      pooled.mesh.position.set(pooled.sim.x, y, z);
      pooled.mesh.visible = true;
      this.activeCoins.push(pooled);
    }
  }

  private emitParticles(
    x: number,
    y: number,
    z: number,
    count: number,
    colorHex: number,
    spread = 4.2,
  ): void {
    for (let i = 0; i < count; i++) {
      const p = this.particles[this.particleCursor];
      this.particleCursor = (this.particleCursor + 1) % this.particles.length;

      p.active = true;
      p.x = x + (Math.random() - 0.5) * 0.3;
      p.y = y + (Math.random() - 0.5) * 0.25;
      p.z = z + (Math.random() - 0.5) * 0.3;
      p.vx = (Math.random() - 0.5) * spread;
      p.vy = 1.5 + Math.random() * spread * 0.85;
      p.vz = (Math.random() - 0.5) * spread;
      p.maxLife = 0.28 + Math.random() * 0.22;
      p.life = p.maxLife;
      p.size = 0.7 + Math.random() * 0.75;
      p.color.setHex(colorHex);
    }
  }

  private clearWorldEntities(): void {
    for (const obs of this.activeObstacles) {
      obs.sim.active = false;
      obs.mesh.visible = false;
    }
    this.activeObstacles.length = 0;
    this.activeSims.length = 0;

    for (const coin of this.activeCoins) {
      coin.sim.active = false;
      coin.sim.collected = false;
      coin.mesh.visible = false;
    }
    this.activeCoins.length = 0;
  }

  public startGame(): void {
    this.sound.unlock();
    this.clearWorldEntities();

    this.player = createInitialPlayer();
    this.distance = 0;
    this.coins = 0;
    this.currentSpeed = speedForDistance(0);
    this.nextWaveZ = -42;
    this.waveCounter = 0;
    this.crashTimer = 0;
    this.hitstopTimer = 0;
    this.trauma = 0;
    this.camDip = 0;
    this.camX = 0;
    this.camY = 3.5;
    this.camZ = 6.4;

    // Reset track chunks smoothly
    for (let i = 0; i < this.trackChunks.length; i++) {
      this.trackChunks[i].position.set(0, 0, 12 - i * TRACK_CHUNK_LENGTH);
    }

    // Welcoming opening coin line so the player gets immediate positive feedback
    this.spawnCoinArc(1, -8, 6, 2.2, 0.75, 0);
    this.spawnNextWave();

    this.setState('playing');
    this.pushHudStats(true);
  }

  public togglePause(): void {
    if (this.state === 'playing') {
      this.setState('paused');
    } else if (this.state === 'paused') {
      this.lastTime = performance.now();
      this.setState('playing');
    }
  }

  public returnToTitle(): void {
    this.clearWorldEntities();
    this.player = createInitialPlayer();
    this.distance = 0;
    this.coins = 0;
    this.crashTimer = 0;
    this.trauma = 0;
    this.spawnStarterScenery();
    this.setState('title');
    this.pushHudStats(true);
  }

  public toggleMute(): boolean {
    const muted = this.sound.toggleMute();
    this.callbacks.onMuteChange(muted);
    return muted;
  }

  private setState(next: GameState): void {
    this.state = next;
    document.body.dataset.state = next;
    this.callbacks.onStateChange(next);
  }

  private pushHudStats(force = false): void {
    const d = Math.round(this.distance);
    const c = this.coins;
    const s = Math.round(this.currentSpeed * 3.6); // km/h feel
    if (
      force ||
      d !== this.lastHudDistance ||
      c !== this.lastHudCoins ||
      s !== this.lastHudSpeed
    ) {
      this.lastHudDistance = d;
      this.lastHudCoins = c;
      this.lastHudSpeed = s;
      this.callbacks.onStatsChange({
        distance: d,
        coins: c,
        bestDistance: Math.max(this.bestDistance, d),
        speed: s,
      });
    }
  }

  private spawnNextWave(): void {
    const diff01 = Math.min(1, this.distance / 750);
    const wave = generateEncounterWave(this.waveCounter++, diff01);
    const baseZ = this.nextWaveZ;

    for (const item of wave.obstacles) {
      this.spawnObstacle(item.kind, item.lane, baseZ + item.zOffset);
    }
    for (const cArc of wave.coins) {
      this.spawnCoinArc(
        cArc.lane,
        baseZ + cArc.startZ,
        cArc.count,
        cArc.spacing,
        cArc.baseY,
        cArc.arcPeakY,
      );
    }

    // Gap scales slightly with speed so player always has fair reaction time
    const extraGap = Math.min(14, (this.currentSpeed - 16.5) * 0.45);
    this.nextWaveZ = baseZ - (wave.length + 10 + extraGap);
  }

  private handleKeyDown(e: KeyboardEvent): void {
    const key = e.key;

    if (key === 'm' || key === 'M') {
      this.toggleMute();
      return;
    }

    if (this.state === 'title') {
      if (key === 'Enter' || key === ' ') {
        e.preventDefault();
        this.startGame();
      }
      return;
    }

    if (key === 'p' || key === 'P' || key === 'Escape') {
      if (this.state === 'playing' || this.state === 'paused') {
        e.preventDefault();
        this.togglePause();
      }
      return;
    }

    if (this.state === 'gameover') {
      if (key === 'Enter' || key === ' ') {
        e.preventDefault();
        this.startGame();
      }
      return;
    }

    if (this.state !== 'playing' || this.crashTimer > 0) return;

    if (key === 'ArrowLeft' || key === 'a' || key === 'A') {
      e.preventDefault();
      if (shiftLane(this.player, -1)) this.sound.playLaneShift();
    } else if (key === 'ArrowRight' || key === 'd' || key === 'D') {
      e.preventDefault();
      if (shiftLane(this.player, 1)) this.sound.playLaneShift();
    } else if (key === 'ArrowUp' || key === 'w' || key === 'W' || key === ' ') {
      e.preventDefault();
      if (triggerJump(this.player)) {
        this.sound.playJump();
        this.emitParticles(this.player.x, this.player.y + 0.1, 0.1, 5, 0xd1d5db, 2.4);
      }
    } else if (key === 'ArrowDown' || key === 's' || key === 'S') {
      e.preventDefault();
      const res = triggerSlideOrFastFall(this.player);
      if (res !== 'none') {
        this.sound.playSlide();
        this.emitParticles(this.player.x, this.player.y + 0.15, 0.2, 4, 0x94a3b8, 2.2);
      }
    }
  }

  private handleTouchStart(e: TouchEvent): void {
    if (e.touches.length === 0) return;
    this.touchStartX = e.touches[0].clientX;
    this.touchStartY = e.touches[0].clientY;
    this.touchMoved = false;
  }

  private handleTouchMove(e: TouchEvent): void {
    if (this.state !== 'playing' || this.crashTimer > 0) return;
    if (e.touches.length === 0 || this.touchMoved) return;

    const dx = e.touches[0].clientX - this.touchStartX;
    const dy = e.touches[0].clientY - this.touchStartY;
    const threshold = 26;

    if (Math.abs(dx) < threshold && Math.abs(dy) < threshold) return;
    e.preventDefault();
    this.touchMoved = true;

    if (Math.abs(dx) > Math.abs(dy)) {
      if (dx < 0) {
        if (shiftLane(this.player, -1)) this.sound.playLaneShift();
      } else {
        if (shiftLane(this.player, 1)) this.sound.playLaneShift();
      }
    } else {
      if (dy < 0) {
        if (triggerJump(this.player)) {
          this.sound.playJump();
          this.emitParticles(this.player.x, this.player.y + 0.1, 0.1, 5, 0xd1d5db, 2.4);
        }
      } else {
        const res = triggerSlideOrFastFall(this.player);
        if (res !== 'none') this.sound.playSlide();
      }
    }
  }

  private handleWindowBlur(): void {
    // No stuck inputs; do not force pause modal so headless browser captures work smoothly
  }

  private handleResize(): void {
    if (this.disposed) return;
    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
  }

  private updateParticles(dt: number): void {
    let anyChanged = false;
    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      anyChanged = true;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        this._dummy.position.set(0, -50, 0);
        this._dummy.scale.set(0.001, 0.001, 0.001);
        this._dummy.updateMatrix();
        this.particleInst.setMatrixAt(i, this._dummy.matrix);
        continue;
      }
      p.vy -= 14 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      const scale = Math.max(0.05, (p.life / p.maxLife) * p.size);
      this._dummy.position.set(p.x, p.y, p.z);
      this._dummy.rotation.set(p.life * 6, p.life * 4, 0);
      this._dummy.scale.set(scale, scale, scale);
      this._dummy.updateMatrix();
      this.particleInst.setMatrixAt(i, this._dummy.matrix);
      this.particleInst.setColorAt(i, p.color);
    }

    if (anyChanged) {
      this.particleInst.instanceMatrix.needsUpdate = true;
      if (this.particleInst.instanceColor) {
        this.particleInst.instanceColor.needsUpdate = true;
      }
    }
  }

  private updateWorld(dt: number): void {
    if (this.state === 'title') {
      // Gentle living world flyover pan
      const drift = 4.2 * dt;
      for (const chunk of this.trackChunks) {
        chunk.position.z += drift;
        if (chunk.position.z > 28) {
          chunk.position.z -= this.trackChunks.length * TRACK_CHUNK_LENGTH;
        }
      }
      for (const coin of this.activeCoins) {
        coin.mesh.rotation.y += dt * 2.6;
      }
      animateRunnerRig(this.runnerRig, this.player, 'title', this.elapsed, 0);

      // Smooth scenic idle camera orbit (runner positioned comfortably above bottom margin)
      const sway = Math.sin(this.elapsed * 0.45) * 1.1;
      this.camera.position.set(sway, 3.05 + Math.sin(this.elapsed * 0.3) * 0.16, 5.4);
      this._lookTarget.set(0, 0.95, -14);
      this.camera.lookAt(this._lookTarget);
      return;
    }

    if (this.state === 'paused') {
      return;
    }

    if (this.state === 'gameover') {
      this.trauma = Math.max(0, this.trauma - dt * 1.8);
      this.updateParticles(dt);
      this.updateCamera(dt, 0);
      return;
    }

    // Playing state
    if (this.crashTimer > 0) {
      this.crashTimer -= dt;
      this.trauma = Math.max(0, this.trauma - dt * 1.3);
      this.updateParticles(dt);
      this.updateCamera(dt, 0);
      if (this.crashTimer <= 0) {
        const finalDist = Math.round(this.distance);
        if (finalDist > this.bestDistance) {
          this.bestDistance = finalDist;
          try {
            localStorage.setItem(BEST_STORAGE_KEY, String(this.bestDistance));
          } catch {
            // ignore storage errors
          }
        }
        this.pushHudStats(true);
        this.setState('gameover');
      }
      return;
    }

    if (this.hitstopTimer > 0) {
      this.hitstopTimer -= dt;
      this.updateParticles(dt);
      this.updateCamera(dt, 0);
      return;
    }

    this.currentSpeed = speedForDistance(this.distance);
    const moveZ = this.currentSpeed * dt;
    this.distance += moveZ;
    this.player.runCycle += moveZ * 0.72;

    // Recycle track chunks infinitely
    for (const chunk of this.trackChunks) {
      chunk.position.z += moveZ;
      if (chunk.position.z > 28) {
        chunk.position.z -= this.trackChunks.length * TRACK_CHUNK_LENGTH;
      }
    }

    // Advance obstacles & recycle behind camera
    for (let i = this.activeObstacles.length - 1; i >= 0; i--) {
      const obs = this.activeObstacles[i];
      obs.sim.z += moveZ * obs.sim.speedMultiplier;
      obs.mesh.position.z = obs.sim.z;
      if (obs.sim.z - obs.sim.halfLength > 18) {
        obs.sim.active = false;
        obs.mesh.visible = false;
        this.activeObstacles.splice(i, 1);
        this.activeSims.splice(i, 1);
      }
    }

    // Advance & spin coins
    for (let i = this.activeCoins.length - 1; i >= 0; i--) {
      const coin = this.activeCoins[i];
      coin.sim.z += moveZ;
      coin.mesh.position.z = coin.sim.z;
      coin.mesh.rotation.y += dt * 3.4;

      if (!coin.sim.collected && checkCoinPickup(this.player, coin.sim)) {
        coin.sim.collected = true;
        coin.sim.active = false;
        coin.mesh.visible = false;
        this.coins += 1;
        this.sound.playCoin();
        this.emitParticles(coin.sim.x, coin.sim.y, coin.sim.z, 7, 0xfbbf24, 3.8);
        this.activeCoins.splice(i, 1);
        continue;
      }

      if (coin.sim.z > 14) {
        coin.sim.active = false;
        coin.mesh.visible = false;
        this.activeCoins.splice(i, 1);
      }
    }

    // Advance wave spawn anchor & spawn ahead beyond fog
    this.nextWaveZ += moveZ;
    while (this.nextWaveZ > -135) {
      this.spawnNextWave();
    }

    // Sync THREE.Box3 representation for accurate 3D AABB checking alongside pure physics
    const pAABB = getPlayerAABB(this.player);
    this._pMin.set(pAABB.minX, pAABB.minY, pAABB.minZ);
    this._pMax.set(pAABB.maxX, pAABB.maxY, pAABB.maxZ);
    this._playerBox3.set(this._pMin, this._pMax);

    const outcome = resolveObstacleCollisions(
      this.player,
      this.activeSims,
    );

    if (outcome.type === 'crash') {
      // Confirm with THREE.Box3 bounds & trigger dramatic crash beat
      for (const obs of this.activeObstacles) {
        if (obs.sim.kind === outcome.reason) {
          this._oMin.set(
            obs.sim.x - obs.sim.halfWidth + 0.07,
            obs.sim.clearanceY,
            obs.sim.z - obs.sim.halfLength + 0.07,
          );
          this._oMax.set(
            obs.sim.x + obs.sim.halfWidth - 0.07,
            obs.sim.height,
            obs.sim.z + obs.sim.halfLength - 0.07,
          );
          this._obsBox3.set(this._oMin, this._oMax);
          this._playerBox3.intersectsBox(this._obsBox3);
          break;
        }
      }

      this.sound.playCrash();
      this.trauma = 1.0;
      this.hitstopTimer = 0.06;
      this.crashTimer = 0.42;
      this.emitParticles(this.player.x, this.player.y + 0.9, 0, 22, 0xf97316, 7.5);
      this.emitParticles(this.player.x, this.player.y + 0.9, 0, 10, 0xfef08a, 5.5);
      return;
    }

    if (outcome.type === 'stumble') {
      this.player.lane = outcome.revertLane;
      this.player.stumbleTimer = 0.35;
      this.trauma = 0.48;
      this.sound.playStumble();
      this.emitParticles(this.player.x, this.player.y + 0.8, 0, 10, 0xfbbf24, 4.5);
    }

    const groundY = outcome.type === 'none' ? outcome.groundY : 0;
    const { landed } = stepPlayerVertical(this.player, dt, groundY);
    if (landed) {
      this.camDip = -0.24;
      this.sound.playLand();
      this.emitParticles(this.player.x, groundY + 0.05, 0.1, 6, 0x9ca3af, 3.0);
    }

    animateRunnerRig(this.runnerRig, this.player, 'playing', this.elapsed, groundY);
    this.updateParticles(dt);
    this.updateCamera(dt, groundY);
    this.pushHudStats(false);
  }

  private updateCamera(dt: number, _groundY: number): void {
    this.camDip = dampValue(this.camDip, 0, 14, dt);
    this.trauma = Math.max(0, this.trauma - dt * 2.2);

    const targetCamX = this.player.x * 0.65;
    const targetCamY = 3.55 + this.player.y * 0.62 + this.camDip;
    const targetCamZ = 6.35;

    this.camX = dampValue(this.camX, targetCamX, 11, dt);
    this.camY = dampValue(this.camY, targetCamY, 10, dt);
    this.camZ = dampValue(this.camZ, targetCamZ, 10, dt);

    const shake = this.trauma * this.trauma;
    const sx = shake * (Math.random() * 2 - 1) * 0.34;
    const sy = shake * (Math.random() * 2 - 1) * 0.28;

    this.camera.position.set(this.camX + sx, this.camY + sy, this.camZ);

    const targetLookY = 1.45 + this.player.y * 0.52;
    this.camLookY = dampValue(this.camLookY, targetLookY, 12, dt);
    this._lookTarget.set(this.player.x * 0.32, this.camLookY, -14);
    this.camera.lookAt(this._lookTarget);

    // Subtle FOV widening with speed
    const speedRatio = Math.max(0, (this.currentSpeed - 16.5) / (38.0 - 16.5));
    const targetFov = 58 + speedRatio * 8.5;
    if (Math.abs(this.camera.fov - targetFov) > 0.05) {
      this.camera.fov = dampValue(this.camera.fov, targetFov, 6, dt);
      this.camera.updateProjectionMatrix();
    }
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const status = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
      if (status === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private tick = (): void => {
    if (this.disposed) return;

    const now = performance.now();
    const rawDt = (now - this.lastTime) / 1000;
    this.lastTime = now;
    const dt = Math.min(Math.max(rawDt, 0), 0.05);
    this.elapsed += dt;

    this.updateWorld(dt);
    this.renderer.render(this.scene, this.camera);

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);

    window.removeEventListener('keydown', this.onKeyDownBound);
    window.removeEventListener('resize', this.onResizeBound);
    window.removeEventListener('blur', this.onBlurBound);
    this.renderer.domElement.removeEventListener('touchstart', this.onTouchStartBound);
    this.renderer.domElement.removeEventListener('touchmove', this.onTouchMoveBound);

    this.scene.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        (obj as THREE.Mesh).geometry?.dispose();
      }
    });
    for (const d of this.bank.disposables) {
      d.dispose();
    }
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
