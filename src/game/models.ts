import * as THREE from 'three';
import {
  createBallastTextures,
  createBuildingTexture,
  createContactShadowTexture,
  createHazardTexture,
  createRampTexture,
  createTrainFrontTexture,
  createTrainSideTexture,
  createWallTexture,
  createWoodTexture,
  TRAIN_PALETTES,
} from './textures';
import { LANE_X, type GameState, type ObstacleKind, type PlayerSim } from './types';

export interface MaterialBank {
  ballastMat: THREE.MeshStandardMaterial;
  bermMat: THREE.MeshStandardMaterial;
  woodMat: THREE.MeshStandardMaterial;
  railMat: THREE.MeshStandardMaterial;
  wallMat: THREE.MeshStandardMaterial;
  concreteMat: THREE.MeshStandardMaterial;
  steelDarkMat: THREE.MeshStandardMaterial;
  steelBrightMat: THREE.MeshStandardMaterial;
  hazardMat: THREE.MeshStandardMaterial;
  rampMat: THREE.MeshStandardMaterial;
  beaconAmberMat: THREE.MeshStandardMaterial;
  headlightOnMat: THREE.MeshStandardMaterial;
  headlightOffMat: THREE.MeshStandardMaterial;
  headlightBeamMat: THREE.MeshBasicMaterial;
  coinMat: THREE.MeshStandardMaterial;
  coinRimMat: THREE.MeshStandardMaterial;
  shadowMat: THREE.MeshBasicMaterial;
  buildingMats: THREE.MeshStandardMaterial[];
  trainSideMats: THREE.MeshStandardMaterial[];
  trainFrontMats: THREE.MeshStandardMaterial[];
  trainRoofMats: THREE.MeshStandardMaterial[];
  disposables: { dispose: () => void }[];
}

export function createMaterialBank(anisotropy: number): MaterialBank {
  const disposables: { dispose: () => void }[] = [];
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  const ballastTex = createBallastTextures(anisotropy);
  track(ballastTex.map);
  track(ballastTex.bumpMap);

  const woodTex = track(createWoodTexture(anisotropy));
  const wallTex = createWallTexture(anisotropy);
  track(wallTex.map);
  track(wallTex.bumpMap);

  const hazardTex = track(createHazardTexture(anisotropy));
  const rampTex = track(createRampTexture(anisotropy));
  const shadowTex = track(createContactShadowTexture());

  const ballastMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: ballastTex.map,
      bumpMap: ballastTex.bumpMap,
      bumpScale: 0.04,
      roughness: 0.92,
      metalness: 0.04,
    }),
  );

  const bermMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x353b45,
      roughness: 0.95,
      metalness: 0.02,
    }),
  );

  const woodMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: woodTex,
      roughness: 0.86,
      metalness: 0.05,
    }),
  );

  const railMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x9aa4b2,
      roughness: 0.24,
      metalness: 0.88,
    }),
  );

  const wallMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: wallTex.map,
      bumpMap: wallTex.bumpMap,
      bumpScale: 0.03,
      roughness: 0.84,
      metalness: 0.05,
    }),
  );

  const concreteMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x5c636e,
      roughness: 0.88,
      metalness: 0.05,
    }),
  );

  const steelDarkMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x222831,
      roughness: 0.42,
      metalness: 0.78,
    }),
  );

  const steelBrightMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xcbd5e1,
      roughness: 0.26,
      metalness: 0.86,
    }),
  );

  const hazardMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: hazardTex,
      roughness: 0.52,
      metalness: 0.18,
    }),
  );

  const rampMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: rampTex,
      roughness: 0.58,
      metalness: 0.35,
    }),
  );

  const beaconAmberMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: 0xd97706,
      emissiveIntensity: 1.4,
      roughness: 0.2,
      metalness: 0.1,
    }),
  );

  const headlightOnMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xfffbeb,
      emissive: 0xfef08a,
      emissiveIntensity: 2.8,
      roughness: 0.15,
      metalness: 0.1,
    }),
  );

  const headlightOffMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x64748b,
      roughness: 0.25,
      metalness: 0.6,
    }),
  );

  const headlightBeamMat = track(
    new THREE.MeshBasicMaterial({
      color: 0xfef9c3,
      transparent: true,
      opacity: 0.16,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );

  const coinMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      emissive: 0x78350f,
      emissiveIntensity: 0.22,
      roughness: 0.18,
      metalness: 0.92,
    }),
  );

  const coinRimMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xfde68a,
      emissive: 0x92400e,
      emissiveIntensity: 0.2,
      roughness: 0.14,
      metalness: 0.95,
    }),
  );

  const shadowMat = track(
    new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.72,
    }),
  );

  const buildingTex = track(createBuildingTexture(anisotropy));
  const buildingColors = [0xcbd5e1, 0x94a3b8, 0xb0bac9, 0xd8dee9];
  const buildingMats = buildingColors.map((c) =>
    track(
      new THREE.MeshStandardMaterial({
        color: c,
        map: buildingTex,
        roughness: 0.86,
        metalness: 0.08,
      }),
    ),
  );

  const trainSideMats = TRAIN_PALETTES.map((p) => {
    const tex = track(createTrainSideTexture(p, anisotropy));
    return track(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: tex,
        roughness: 0.36,
        metalness: 0.58,
      }),
    );
  });

  const trainFrontMats = TRAIN_PALETTES.map((p) => {
    const tex = track(createTrainFrontTexture(p, anisotropy));
    return track(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: tex,
        roughness: 0.34,
        metalness: 0.56,
      }),
    );
  });

  const trainRoofMats = TRAIN_PALETTES.map((p) =>
    track(
      new THREE.MeshStandardMaterial({
        color: p.roof,
        roughness: 0.62,
        metalness: 0.42,
      }),
    ),
  );

  return {
    ballastMat,
    bermMat,
    woodMat,
    railMat,
    wallMat,
    concreteMat,
    steelDarkMat,
    steelBrightMat,
    hazardMat,
    rampMat,
    beaconAmberMat,
    headlightOnMat,
    headlightOffMat,
    headlightBeamMat,
    coinMat,
    coinRimMat,
    shadowMat,
    buildingMats,
    trainSideMats,
    trainFrontMats,
    trainRoofMats,
    disposables,
  };
}

export interface RunnerRig {
  group: THREE.Group;
  bodyPivot: THREE.Group;
  torsoGroup: THREE.Group;
  headGroup: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  shadowMesh: THREE.Mesh;
}

export function createRunnerRig(bank: MaterialBank): RunnerRig {
  const group = new THREE.Group();
  const bodyPivot = new THREE.Group();
  group.add(bodyPivot);

  const jacketMat = new THREE.MeshStandardMaterial({
    color: 0xe11d48,
    roughness: 0.72,
    metalness: 0.05,
  });
  const stripeMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    roughness: 0.55,
    metalness: 0.08,
  });
  const pantsMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.85,
    metalness: 0.04,
  });
  const skinMat = new THREE.MeshStandardMaterial({
    color: 0xe6b89c,
    roughness: 0.68,
    metalness: 0.02,
  });
  const capMat = new THREE.MeshStandardMaterial({
    color: 0x0284c7,
    roughness: 0.65,
    metalness: 0.08,
  });
  const shoeMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    roughness: 0.35,
    metalness: 0.12,
  });
  const shoeAccentMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    roughness: 0.4,
    metalness: 0.15,
  });
  const packMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.58,
    metalness: 0.18,
  });
  bank.disposables.push(
    jacketMat,
    stripeMat,
    pantsMat,
    skinMat,
    capMat,
    shoeMat,
    shoeAccentMat,
    packMat,
  );

  // Torso group pivoted near hips (y = 0.78)
  const torsoGroup = new THREE.Group();
  torsoGroup.position.set(0, 0.78, 0);
  bodyPivot.add(torsoGroup);

  const chest = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.5, 0.24), jacketMat);
  chest.position.set(0, 0.25, 0);
  chest.castShadow = true;
  torsoGroup.add(chest);

  const chestBand = new THREE.Mesh(new THREE.BoxGeometry(0.43, 0.08, 0.25), stripeMat);
  chestBand.position.set(0, 0.3, 0);
  torsoGroup.add(chestBand);

  const backpack = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.38, 0.14), packMat);
  backpack.position.set(0, 0.26, 0.17);
  backpack.castShadow = true;
  torsoGroup.add(backpack);

  const packAccent = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.05, 0.15), shoeAccentMat);
  packAccent.position.set(0, 0.36, 0.175);
  torsoGroup.add(packAccent);

  // Folded hoodie collar at back of neck
  const hoodCollar = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.1, 0.18), jacketMat);
  hoodCollar.position.set(0, 0.52, 0.08);
  torsoGroup.add(hoodCollar);

  // Head + hair + cap + headphones
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.54, 0);
  torsoGroup.add(headGroup);

  const head = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.28, 0.28), skinMat);
  head.position.set(0, 0.14, 0);
  head.castShadow = true;
  headGroup.add(head);

  const hairMat = new THREE.MeshStandardMaterial({
    color: 0x271c19,
    roughness: 0.9,
    metalness: 0.02,
  });
  bank.disposables.push(hairMat);
  const hairBack = new THREE.Mesh(new THREE.BoxGeometry(0.29, 0.16, 0.1), hairMat);
  hairBack.position.set(0, 0.14, 0.11);
  headGroup.add(hairBack);

  const capDome = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.12, 0.3), capMat);
  capDome.position.set(0, 0.26, 0);
  capDome.castShadow = true;
  headGroup.add(capDome);

  const capVisor = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.04, 0.14), capMat);
  capVisor.position.set(0, 0.22, -0.18);
  headGroup.add(capVisor);

  // Over-ear headphones visible from rear & side
  for (const sx of [-0.16, 0.16]) {
    const earcup = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.045, 10), shoeAccentMat);
    earcup.rotation.z = Math.PI / 2;
    earcup.position.set(sx, 0.15, 0);
    headGroup.add(earcup);
  }
  const headband = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.04, 0.05), packMat);
  headband.position.set(0, 0.33, 0);
  headGroup.add(headband);

  // Arms
  const makeArm = (side: -1 | 1) => {
    const arm = new THREE.Group();
    arm.position.set(side * 0.28, 0.45, 0);
    const upper = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.38, 0.12), jacketMat);
    upper.position.set(0, -0.17, 0);
    upper.castShadow = true;
    arm.add(upper);

    const hand = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.1, 0.11), skinMat);
    hand.position.set(0, -0.38, 0);
    arm.add(hand);
    torsoGroup.add(arm);
    return arm;
  };
  const leftArm = makeArm(-1);
  const rightArm = makeArm(1);

  // Legs
  const makeLeg = (side: -1 | 1) => {
    const leg = new THREE.Group();
    leg.position.set(side * 0.12, 0.76, 0);
    const thigh = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.62, 0.16), pantsMat);
    thigh.position.set(0, -0.31, 0);
    thigh.castShadow = true;
    leg.add(thigh);

    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.14, 0.26), shoeMat);
    shoe.position.set(0, -0.68, -0.04);
    shoe.castShadow = true;
    leg.add(shoe);

    const sole = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.04, 0.27), shoeAccentMat);
    sole.position.set(0, -0.74, -0.04);
    leg.add(sole);

    bodyPivot.add(leg);
    return leg;
  };
  const leftLeg = makeLeg(-1);
  const rightLeg = makeLeg(1);

  const shadowMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 0.95), bank.shadowMat);
  shadowMesh.rotation.x = -Math.PI / 2;
  shadowMesh.position.set(0, 0.02, 0);
  group.add(shadowMesh);

  return {
    group,
    bodyPivot,
    torsoGroup,
    headGroup,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    shadowMesh,
  };
}

export function animateRunnerRig(
  rig: RunnerRig,
  player: PlayerSim,
  state: GameState,
  elapsed: number,
  groundY: number,
): void {
  rig.group.position.set(player.x, player.y, 0);
  rig.bodyPivot.rotation.z = player.tilt;
  rig.bodyPivot.scale.set(player.squashX, player.squashY, player.squashX);

  // Keep contact shadow anchored on the supporting floor directly underneath
  const heightAboveFloor = Math.max(0, player.y - groundY);
  rig.shadowMesh.position.set(0, -heightAboveFloor + 0.025, 0);
  const shadowScale = Math.max(0.4, 1 - heightAboveFloor * 0.18);
  rig.shadowMesh.scale.set(shadowScale, shadowScale, 1);

  if (state === 'title') {
    const breath = Math.sin(elapsed * 2.6) * 0.03;
    rig.torsoGroup.position.y = 0.78 + breath;
    rig.torsoGroup.rotation.x = 0.06;
    rig.leftArm.rotation.x = -0.15 + breath;
    rig.rightArm.rotation.x = 0.15 - breath;
    rig.leftLeg.rotation.x = 0.06;
    rig.rightLeg.rotation.x = -0.06;
    rig.leftLeg.position.y = 0.76;
    rig.rightLeg.position.y = 0.76;
    return;
  }

  if (player.sliding) {
    // Low baseball slide pose
    rig.torsoGroup.position.y = 0.28;
    rig.torsoGroup.rotation.x = 0.92;
    rig.leftArm.rotation.x = -1.1;
    rig.rightArm.rotation.x = -0.8;
    rig.leftLeg.position.y = 0.22;
    rig.rightLeg.position.y = 0.22;
    rig.leftLeg.rotation.x = -1.38;
    rig.rightLeg.rotation.x = -1.15;
    return;
  }

  if (!player.grounded) {
    // Athletic mid-air jump tuck
    rig.torsoGroup.position.y = 0.8;
    rig.torsoGroup.rotation.x = -0.12;
    rig.leftArm.rotation.x = -0.9;
    rig.rightArm.rotation.x = 0.65;
    rig.leftLeg.position.y = 0.78;
    rig.rightLeg.position.y = 0.78;
    rig.leftLeg.rotation.x = 0.65;
    rig.rightLeg.rotation.x = -0.48;
    return;
  }

  // Distance-synced running gait
  const swing = Math.sin(player.runCycle);
  const bob = Math.abs(Math.cos(player.runCycle)) * 0.08;
  rig.torsoGroup.position.y = 0.76 + bob;
  rig.torsoGroup.rotation.x = -0.16;
  rig.leftLeg.position.y = 0.76 + bob * 0.5;
  rig.rightLeg.position.y = 0.76 + bob * 0.5;

  rig.leftLeg.rotation.x = swing * 0.95;
  rig.rightLeg.rotation.x = -swing * 0.95;
  rig.leftArm.rotation.x = -swing * 0.85;
  rig.rightArm.rotation.x = swing * 0.85;
}

export function createTrainMesh(
  kind: 'parked_train' | 'ramp_train' | 'moving_train',
  paletteIdx: number,
  bank: MaterialBank,
): THREE.Group {
  const group = new THREE.Group();
  const idx = paletteIdx % bank.trainSideMats.length;
  const sideMat = bank.trainSideMats[idx];
  const frontMat = bank.trainFrontMats[idx];
  const roofMat = bank.trainRoofMats[idx];

  const width = 1.96;
  const bodyH = 2.15;
  const length = kind === 'moving_train' ? 14.4 : 14.0;
  const wheelY = 0.22;
  const chassisY = 0.44;

  // Undercarriage frame
  const chassis = new THREE.Mesh(
    new THREE.BoxGeometry(width - 0.14, 0.22, length - 0.2),
    bank.steelDarkMat,
  );
  chassis.position.set(0, chassisY, 0);
  chassis.castShadow = true;
  chassis.receiveShadow = true;
  group.add(chassis);

  // 4 wheel bogies (2 axles front, 2 rear)
  const wheelGeo = new THREE.CylinderGeometry(0.22, 0.22, 0.12, 12);
  wheelGeo.rotateZ(Math.PI / 2);
  const axleOffsets = [-length * 0.36, -length * 0.24, length * 0.24, length * 0.36];
  for (const az of axleOffsets) {
    for (const sx of [-0.66, 0.66]) {
      const wheel = new THREE.Mesh(wheelGeo, bank.steelBrightMat);
      wheel.position.set(sx, wheelY, az);
      group.add(wheel);
    }
  }

  // Main carriage body (multi-material box: +x, -x, +y, -y, +z, -z)
  const hullGeo = new THREE.BoxGeometry(width, bodyH, length);
  const hullMaterials = [
    sideMat,
    sideMat,
    roofMat,
    bank.steelDarkMat,
    frontMat,
    frontMat,
  ];
  const hull = new THREE.Mesh(hullGeo, hullMaterials);
  hull.position.set(0, chassisY + bodyH / 2 + 0.06, 0);
  hull.castShadow = true;
  hull.receiveShadow = true;
  group.add(hull);

  // Walkable roof cap (y = 2.65 top surface!)
  const roofDeck = new THREE.Mesh(
    new THREE.BoxGeometry(width - 0.18, 0.08, length - 0.3),
    roofMat,
  );
  roofDeck.position.set(0, 2.61, 0);
  roofDeck.receiveShadow = true;
  group.add(roofDeck);

  // Low-profile rooftop HVAC units
  for (const hz of [-3.6, 3.6]) {
    const hvac = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.12, 2.2), bank.steelBrightMat);
    hvac.position.set(0, 2.68, hz);
    group.add(hvac);
  }

  // Front coupler / bumper (+Z face points toward player)
  const bumper = new THREE.Mesh(
    new THREE.BoxGeometry(width + 0.04, 0.2, 0.22),
    bank.steelDarkMat,
  );
  bumper.position.set(0, 0.56, length / 2 + 0.06);
  group.add(bumper);

  // Headlights on +Z face
  const isMoving = kind === 'moving_train';
  const lensMat = isMoving ? bank.headlightOnMat : bank.headlightOffMat;
  for (const hx of [-0.62, 0.62]) {
    const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.08, 12), lensMat);
    lamp.rotation.x = Math.PI / 2;
    lamp.position.set(hx, 0.92, length / 2 + 0.02);
    group.add(lamp);

    if (isMoving) {
      const beam = new THREE.Mesh(
        new THREE.ConeGeometry(0.95, 7.5, 14, 1, true),
        bank.headlightBeamMat,
      );
      beam.rotation.x = -Math.PI / 2;
      beam.position.set(hx, 0.85, length / 2 + 3.85);
      group.add(beam);
    }
  }

  // Optional front maintenance ramp for ramp_train
  if (kind === 'ramp_train') {
    const rampLen = 4.8;
    const rampHeight = 2.65;
    const hyp = Math.sqrt(rampLen * rampLen + rampHeight * rampHeight);
    const angle = Math.atan2(rampHeight, rampLen);

    const rampMesh = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.16, hyp), bank.rampMat);
    rampMesh.position.set(0, rampHeight / 2 - 0.05, length / 2 + rampLen / 2);
    rampMesh.rotation.x = angle;
    rampMesh.castShadow = true;
    rampMesh.receiveShadow = true;
    group.add(rampMesh);

    // Side structural support trusses under ramp
    for (const sx of [-0.88, 0.88]) {
      const strut = new THREE.Mesh(
        new THREE.BoxGeometry(0.08, 1.35, 0.14),
        bank.steelDarkMat,
      );
      strut.position.set(sx, 0.68, length / 2 + rampLen * 0.42);
      group.add(strut);
    }
  }

  return group;
}

export function createLowBarrierMesh(bank: MaterialBank): THREE.Group {
  const group = new THREE.Group();

  // Concrete feet
  for (const sx of [-0.78, 0.78]) {
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.14, 0.56), bank.concreteMat);
    foot.position.set(sx, 0.07, 0);
    foot.castShadow = true;
    foot.receiveShadow = true;
    group.add(foot);

    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.96, 0.08), bank.steelDarkMat);
    leg.position.set(sx, 0.54, 0);
    leg.castShadow = true;
    group.add(leg);
  }

  // Main hazard crossbar
  const board = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.46, 0.12), bank.hazardMat);
  board.position.set(0, 0.78, 0);
  board.castShadow = true;
  board.receiveShadow = true;
  group.add(board);

  // Top amber beacons
  for (const sx of [-0.78, 0.78]) {
    const beacon = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.08, 0.12, 10), bank.beaconAmberMat);
    beacon.position.set(sx, 1.07, 0);
    group.add(beacon);
  }

  return group;
}

export function createHighBarrierMesh(bank: MaterialBank): THREE.Group {
  const group = new THREE.Group();

  // Side gantry columns spanning outside player slide path
  for (const sx of [-0.94, 0.94]) {
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.22, 0.56), bank.concreteMat);
    base.position.set(sx, 0.11, 0);
    base.castShadow = true;
    base.receiveShadow = true;
    group.add(base);

    const post = new THREE.Mesh(new THREE.BoxGeometry(0.11, 2.38, 0.11), bank.steelBrightMat);
    post.position.set(sx, 1.3, 0);
    post.castShadow = true;
    group.add(post);
  }

  // Elevated overhead barrier beam (leaves 1.05m clearance underneath)
  const beam = new THREE.Mesh(new THREE.BoxGeometry(2.08, 0.68, 0.18), bank.hazardMat);
  beam.position.set(0, 1.44, 0);
  beam.castShadow = true;
  beam.receiveShadow = true;
  group.add(beam);

  // Upper truss header
  const topTruss = new THREE.Mesh(new THREE.BoxGeometry(2.14, 0.22, 0.24), bank.steelDarkMat);
  topTruss.position.set(0, 2.35, 0);
  topTruss.castShadow = true;
  group.add(topTruss);

  // Twin warning lights
  for (const sx of [-0.65, 0.65]) {
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 10), bank.beaconAmberMat);
    lamp.position.set(sx, 2.52, 0);
    group.add(lamp);
  }

  return group;
}

export function createObstacleMesh(
  kind: ObstacleKind,
  paletteIdx: number,
  bank: MaterialBank,
): THREE.Group {
  switch (kind) {
    case 'low_barrier':
      return createLowBarrierMesh(bank);
    case 'high_barrier':
      return createHighBarrierMesh(bank);
    case 'parked_train':
    case 'ramp_train':
    case 'moving_train':
      return createTrainMesh(kind, paletteIdx, bank);
  }
}

export function createCoinMesh(bank: MaterialBank): THREE.Group {
  const group = new THREE.Group();

  const discGeo = new THREE.CylinderGeometry(0.36, 0.36, 0.08, 20);
  discGeo.rotateX(Math.PI / 2);
  const disc = new THREE.Mesh(discGeo, bank.coinMat);
  disc.castShadow = true;
  group.add(disc);

  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.045, 8, 20), bank.coinRimMat);
  group.add(rim);

  const emblem = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.22, 0.11), bank.coinRimMat);
  emblem.rotation.z = Math.PI / 4;
  group.add(emblem);

  return group;
}

export const TRACK_CHUNK_LENGTH = 24;

export function createTrackChunk(bank: MaterialBank, seed: number): THREE.Group {
  const group = new THREE.Group();

  // Wide outer ground berm so no floating edges exist
  const berm = new THREE.Mesh(
    new THREE.PlaneGeometry(72, TRACK_CHUNK_LENGTH),
    bank.bermMat,
  );
  berm.rotation.x = -Math.PI / 2;
  berm.position.set(0, -0.04, 0);
  berm.receiveShadow = true;
  group.add(berm);

  // Crushed stone ballast bed covering 3 tracks
  const ballast = new THREE.Mesh(
    new THREE.PlaneGeometry(11.6, TRACK_CHUNK_LENGTH),
    bank.ballastMat,
  );
  ballast.rotation.x = -Math.PI / 2;
  ballast.position.set(0, 0.0, 0);
  ballast.receiveShadow = true;
  group.add(ballast);

  // Wooden sleepers & steel rails across all 3 lanes
  const sleeperGeo = new THREE.BoxGeometry(1.78, 0.07, 0.22);
  const sleeperCount = 20;
  const sleeperInst = new THREE.InstancedMesh(
    sleeperGeo,
    bank.woodMat,
    sleeperCount * 3,
  );
  sleeperInst.receiveShadow = true;

  const dummy = new THREE.Object3D();
  let idx = 0;
  for (let l = 0; l < 3; l++) {
    const lx = LANE_X[l];
    for (let s = 0; s < sleeperCount; s++) {
      const sz = -TRACK_CHUNK_LENGTH / 2 + (s + 0.5) * (TRACK_CHUNK_LENGTH / sleeperCount);
      dummy.position.set(lx, 0.035, sz);
      dummy.updateMatrix();
      sleeperInst.setMatrixAt(idx++, dummy.matrix);
    }

    // Left & right steel rails per lane
    for (const rx of [-0.62, 0.62]) {
      const rail = new THREE.Mesh(
        new THREE.BoxGeometry(0.08, 0.09, TRACK_CHUNK_LENGTH),
        bank.railMat,
      );
      rail.position.set(lx + rx, 0.09, 0);
      rail.receiveShadow = true;
      group.add(rail);
    }
  }
  sleeperInst.instanceMatrix.needsUpdate = true;
  sleeperInst.computeBoundingSphere();
  group.add(sleeperInst);

  // Urban concrete retaining walls on left & right sides
  for (const side of [-1, 1]) {
    const wall = new THREE.Mesh(
      new THREE.BoxGeometry(0.55, 3.6, TRACK_CHUNK_LENGTH),
      bank.wallMat,
    );
    wall.position.set(side * 6.05, 1.8, 0);
    wall.receiveShadow = true;
    wall.castShadow = true;
    group.add(wall);

    const coping = new THREE.Mesh(
      new THREE.BoxGeometry(0.72, 0.22, TRACK_CHUNK_LENGTH),
      bank.concreteMat,
    );
    coping.position.set(side * 6.05, 3.68, 0);
    group.add(coping);

    // Streetlamp / catenary mast every 12m (2 per 24m chunk)
    for (const pz of [-6, 6]) {
      const pole = new THREE.Mesh(
        new THREE.CylinderGeometry(0.08, 0.11, 6.8, 8),
        bank.steelDarkMat,
      );
      pole.position.set(side * 5.65, 3.4, pz);
      pole.castShadow = true;
      group.add(pole);

      const arm = new THREE.Mesh(
        new THREE.BoxGeometry(1.5, 0.09, 0.09),
        bank.steelDarkMat,
      );
      arm.position.set(side * 4.95, 6.65, pz);
      group.add(arm);

      const lamp = new THREE.Mesh(
        new THREE.BoxGeometry(0.45, 0.1, 0.22),
        bank.headlightOnMat,
      );
      lamp.position.set(side * 4.35, 6.56, pz);
      group.add(lamp);
    }

    // Background urban skyline buildings outside the corridor walls
    for (let b = 0; b < 2; b++) {
      const h = 11 + ((seed * 7 + b * 5 + (side > 0 ? 3 : 0)) % 14);
      const w = 6.5 + ((seed + b) % 3) * 1.5;
      const d = 10.5;
      const bMat = bank.buildingMats[(seed + b + (side > 0 ? 1 : 0)) % bank.buildingMats.length];
      const building = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), bMat);
      building.position.set(side * (11.5 + w * 0.5), h / 2 - 0.05, -6 + b * 12);
      group.add(building);

      // Subtle rooftop cornice
      const roofTrim = new THREE.Mesh(
        new THREE.BoxGeometry(w + 0.3, 0.35, d + 0.3),
        bank.concreteMat,
      );
      roofTrim.position.set(side * (11.5 + w * 0.5), h + 0.1, -6 + b * 12);
      group.add(roofTrim);
    }
  }

  return group;
}
