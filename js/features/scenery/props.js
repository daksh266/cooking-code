// The furniture of the little dining room. The table on the booking page and the floor plan on the
// Tables page are both built from these pieces, so they always match. This file only draws: where
// things go is worked out in floorplan/layout.js, and their colours come from shared/palette.js.
import * as THREE from 'three';
import { PALETTE } from '../../shared/palette.js';
import { CHAIR_GAP } from '../floorplan/layout.js';
import { lightingFor } from '../floorplan/lighting.js';

export const TABLE_TOP = 0.75; // the height of the middle of a table top
export const CHAIR_SEAT = 0.42; // the height of a chair seat

// The shapes are the same for every chair and table, so they are made once.
const shapes = {
  seat: new THREE.BoxGeometry(0.42, 0.07, 0.4),
  cushion: new THREE.BoxGeometry(0.34, 0.04, 0.3),
  back: new THREE.BoxGeometry(0.42, 0.3, 0.06),
  rail: new THREE.CapsuleGeometry(0.04, 0.38, 4, 10).rotateZ(Math.PI / 2),
  chairLeg: new THREE.CylinderGeometry(0.026, 0.022, CHAIR_SEAT - 0.035, 8),
  tableLeg: new THREE.CylinderGeometry(0.07, 0.1, TABLE_TOP - 0.08, 14),
  tableFoot: new THREE.CylinderGeometry(0.3, 0.34, 0.05, 28),
  candle: new THREE.CylinderGeometry(0.045, 0.05, 0.17, 12),
  holder: new THREE.CylinderGeometry(0.085, 0.1, 0.03, 16),
  flame: new THREE.SphereGeometry(0.055, 12, 10),
  pot: new THREE.CylinderGeometry(0.24, 0.17, 0.36, 9),
  potRim: new THREE.CylinderGeometry(0.27, 0.27, 0.07, 9),
  leaf: new THREE.IcosahedronGeometry(1, 0),
};

const materials = {
  walnut: new THREE.MeshStandardMaterial({ color: PALETTE.walnut, roughness: 0.7 }),
  cushion: new THREE.MeshStandardMaterial({ color: PALETTE.candle, roughness: 0.95 }),
  candle: new THREE.MeshStandardMaterial({ color: PALETTE.candle, roughness: 0.6, emissive: 0xffd9a0, emissiveIntensity: 0 }),
  brass: new THREE.MeshStandardMaterial({ color: PALETTE.honey, roughness: 0.4, metalness: 0.3 }),
  pot: new THREE.MeshStandardMaterial({ color: PALETTE.terracotta, roughness: 0.85, flatShading: true }),
  leafLight: new THREE.MeshStandardMaterial({ color: PALETTE.sprig, roughness: 0.8, flatShading: true }),
  leafDark: new THREE.MeshStandardMaterial({ color: PALETTE.leaf, roughness: 0.8, flatShading: true }),
};

function mesh(geometry, material, x = 0, y = 0, z = 0) {
  const part = new THREE.Mesh(geometry, material);
  part.position.set(x, y, z);
  part.castShadow = true;
  part.receiveShadow = true;
  return part;
}

// A chair facing -z, so turning it by a chair's angle from layout.js makes it face its table. Its back
// is at +z, away from the table. "material" colours the seat and back, so a scene can recolour them.
export function createChair(material) {
  const chair = new THREE.Group();
  const backZ = CHAIR_GAP / 2 - 0.02;
  chair.add(
    mesh(shapes.seat, material, 0, CHAIR_SEAT, 0),
    mesh(shapes.cushion, materials.cushion, 0, CHAIR_SEAT + 0.05, -0.02),
    mesh(shapes.back, material, 0, CHAIR_SEAT + 0.2, backZ),
    mesh(shapes.rail, material, 0, CHAIR_SEAT + 0.37, backZ),
  );
  const legY = (CHAIR_SEAT - 0.035) / 2;
  for (const [x, z] of [[-0.17, -0.16], [0.17, -0.16], [-0.17, 0.16], [0.17, 0.16]]) {
    chair.add(mesh(shapes.chairLeg, materials.walnut, x, legY, z));
  }
  return chair;
}

// A round table with a pedestal and a candle. The top is drawn one unit wide, so a scene stretches
// "top" to the size it needs. "lift" holds everything that rises when the pointer is over the table.
// Returns { group, lift, top, flame, flameMaterial, glow, candleMaterial }.
export function createTable(topMaterial) {
  const group = new THREE.Group();
  const lift = new THREE.Group();

  // A slightly narrower underside gives the top a soft, chunky edge.
  const top = mesh(new THREE.CylinderGeometry(1, 0.93, 0.12, 48), topMaterial, 0, TABLE_TOP, 0);
  const leg = mesh(shapes.tableLeg, materials.walnut, 0, (TABLE_TOP - 0.08) / 2 + 0.02, 0);
  const foot = mesh(shapes.tableFoot, materials.walnut, 0, 0.025, 0);

  const candleMaterial = materials.candle.clone();
  const holder = mesh(shapes.holder, materials.brass, 0, TABLE_TOP + 0.075, 0);
  const candle = mesh(shapes.candle, candleMaterial, 0, TABLE_TOP + 0.17, 0);
  const flameMaterial = new THREE.MeshBasicMaterial({ color: 0xffb14a, transparent: true, opacity: 0 });
  const flame = new THREE.Mesh(shapes.flame, flameMaterial);
  flame.position.y = TABLE_TOP + 0.31;
  flame.scale.set(1, 1.5, 1);
  // A warm glow around the candle that grows as the evening goes on.
  const glow = new THREE.PointLight(0xffb66b, 0, 3.4, 2);
  glow.position.y = TABLE_TOP + 0.6;

  lift.add(top, leg, holder, candle, flame, glow);
  group.add(lift, foot);
  return { group, lift, top, flame, flameMaterial, glow, candleMaterial };
}

// Sets how brightly a table's candle burns, from 0 (out) to 1 (full), with a little flicker.
export function lightCandle(table, level, flicker = 1) {
  table.flame.scale.set(flicker, 1.5 * flicker, flicker);
  table.flameMaterial.opacity = level;
  table.flame.visible = level > 0.02;
  table.glow.intensity = level * 2.2;
  table.candleMaterial.emissiveIntensity = level * 0.35;
}

// A low-poly potted plant. "seed" turns and sizes the leaves a little differently each time.
export function createPlant(seed = 0) {
  const plant = new THREE.Group();
  plant.add(mesh(shapes.pot, materials.pot, 0, 0.18, 0), mesh(shapes.potRim, materials.pot, 0, 0.36, 0));
  const leaves = [
    [0, 0.72, 0, 0.3, materials.leafDark],
    [0.14, 0.58, 0.1, 0.22, materials.leafLight],
    [-0.13, 0.6, -0.06, 0.21, materials.leafLight],
    [0.02, 0.92, 0.04, 0.18, materials.leafLight],
  ];
  for (const [x, y, z, size, material] of leaves) {
    const leaf = mesh(shapes.leaf, material, x, y, z);
    leaf.scale.setScalar(size * (1 + 0.08 * Math.sin(seed * 3.1 + y * 10)));
    leaf.rotation.set(seed + y, seed * 1.7 + x * 5, z * 4);
    plant.add(leaf);
  }
  plant.rotation.y = seed * 1.3;
  return plant;
}

// An invisible floor that only shows the shadows falling on it, so 3D things look as if they are
// standing on the page itself.
export function createShadowCatcher(size, opacity = 0.2) {
  const catcher = new THREE.Mesh(
    new THREE.PlaneGeometry(size, size),
    new THREE.ShadowMaterial({ color: 0x4a2c18, opacity, depthWrite: false }),
  );
  catcher.rotation.x = -Math.PI / 2;
  catcher.receiveShadow = true;
  return catcher;
}

// A soft round shadow drawn on a flat card, for a gentle glow of shade under something big.
export function createSoftShadow(width, depth, strength = 0.32) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const context = canvas.getContext('2d');
  const gradient = context.createRadialGradient(64, 64, 4, 64, 64, 64);
  gradient.addColorStop(0, `rgba(74, 44, 24, ${strength})`);
  gradient.addColorStop(0.55, `rgba(74, 44, 24, ${strength * 0.55})`);
  gradient.addColorStop(1, 'rgba(74, 44, 24, 0)');
  context.fillStyle = gradient;
  context.fillRect(0, 0, 128, 128);
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(width, depth),
    new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(canvas), transparent: true, depthWrite: false }),
  );
  shadow.rotation.x = -Math.PI / 2;
  return shadow;
}

// The lights both scenes share: a sky-and-floor fill light and a low sun that casts soft shadows. They
// follow the time of day from floorplan/lighting.js. Call target(time) when the time changes, and
// step(speed) every frame to ease towards it; "candle" is how brightly the candles should burn.
export function createRoomLights({ shadowSize = 6, mapSize = 1024, sunAt = [-4, 9, 5] } = {}) {
  const hemi = new THREE.HemisphereLight(0xffffff, 0xb59274, 1);
  const sun = new THREE.DirectionalLight(0xffffff, 1);
  sun.position.set(...sunAt);
  sun.castShadow = true;
  sun.shadow.mapSize.set(mapSize, mapSize);
  sun.shadow.radius = 4;
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.02;
  Object.assign(sun.shadow.camera, { left: -shadowSize, right: shadowSize, top: shadowSize, bottom: -shadowSize, near: 1, far: 40 });

  // The underside of things picks up the warm colour of the wooden floor.
  const floorTint = new THREE.Color(0x9c7a5c);
  const goal = { sky: new THREE.Color(), ground: new THREE.Color(), sun: new THREE.Color(), skyLevel: 1, sunLevel: 1, candle: 0 };
  const easeTo = (from, to, speed) => from + (to - from) * speed;

  const lights = {
    hemi,
    sun,
    candle: 0,

    target(time) {
      const light = lightingFor(time);
      goal.sky.setHex(light.ambient);
      goal.ground.copy(goal.sky).lerp(floorTint, 0.55);
      goal.sun.setHex(light.sun);
      goal.skyLevel = light.ambientLevel;
      goal.sunLevel = light.sunLevel;
      goal.candle = light.candle;
    },

    // Returns true while the light is still changing.
    step(speed) {
      hemi.color.lerp(goal.sky, speed);
      hemi.groundColor.lerp(goal.ground, speed);
      sun.color.lerp(goal.sun, speed);
      hemi.intensity = easeTo(hemi.intensity, goal.skyLevel, speed);
      sun.intensity = easeTo(sun.intensity, goal.sunLevel, speed);
      lights.candle = easeTo(lights.candle, goal.candle, speed);
      return Math.abs(lights.candle - goal.candle) > 0.001 || Math.abs(sun.intensity - goal.sunLevel) > 0.001;
    },
  };
  return lights;
}
