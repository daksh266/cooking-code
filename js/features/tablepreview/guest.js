// One little guest for the table preview: a round head, a body, two arms and two legs that can walk
// and sit. This file only draws. Where the guest is comes from guest-path.js.
import * as THREE from 'three';
import { guestLook } from '../../shared/palette.js';

const TROUSERS = 0x34445c;

const STAND_HIP = 0.58; // how high the hips are when standing
const SIT_HIP = 0.52; // and when sitting on a chair
const THIGH = 0.28;

// The shapes are the same for every guest, so they are made once.
const shapes = {
  thigh: new THREE.CylinderGeometry(0.065, 0.058, THIGH, 10),
  shin: new THREE.CylinderGeometry(0.055, 0.05, THIGH, 10),
  shoe: new THREE.BoxGeometry(0.11, 0.06, 0.18),
  body: new THREE.CapsuleGeometry(0.14, 0.14, 4, 12),
  arm: new THREE.CapsuleGeometry(0.046, 0.2, 4, 8),
  head: new THREE.SphereGeometry(0.17, 20, 16),
  hair: new THREE.SphereGeometry(0.18, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.55),
  eye: new THREE.SphereGeometry(0.022, 8, 8),
};
const eyeMaterial = new THREE.MeshBasicMaterial({ color: 0x1d1612 });
const shoeMaterial = new THREE.MeshStandardMaterial({ color: 0x2a2220, roughness: 0.8 });

function mesh(geometry, material, x = 0, y = 0, z = 0) {
  const part = new THREE.Mesh(geometry, material);
  part.position.set(x, y, z);
  part.castShadow = true;
  return part;
}

// A leg hangs from the hip. The thigh swings from the hip and the shin swings from the knee.
function makeLeg(x, trousers) {
  const thigh = new THREE.Group();
  thigh.position.set(x, 0, 0);
  thigh.add(mesh(shapes.thigh, trousers, 0, -THIGH / 2, 0));
  const shin = new THREE.Group();
  shin.position.y = -THIGH;
  shin.add(mesh(shapes.shin, trousers, 0, -THIGH / 2, 0), mesh(shapes.shoe, shoeMaterial, 0, -THIGH + 0.01, 0.04));
  thigh.add(shin);
  return { thigh, shin };
}

// An arm hangs from the shoulder.
function makeArm(x, shirt) {
  const arm = new THREE.Group();
  arm.position.set(x, 0.36, 0);
  arm.add(mesh(shapes.arm, shirt, 0, -0.15, 0));
  return arm;
}

// Makes guest number "index", who looks a little different from the others. The guest faces +z.
export function createGuest(index) {
  // The chair picker on the booking page draws guest number "index" in the same colours.
  const look = guestLook(index);
  const shirt = new THREE.MeshStandardMaterial({ color: look.shirt, roughness: 0.75 });
  const skin = new THREE.MeshStandardMaterial({ color: look.skin, roughness: 0.8 });
  const hairColor = new THREE.MeshStandardMaterial({ color: look.hair, roughness: 0.9 });
  const trousers = new THREE.MeshStandardMaterial({ color: TROUSERS, roughness: 0.85 });

  const group = new THREE.Group();
  group.visible = false;

  // Everything that moves with the hips hangs from "hips", which goes up and down as the guest walks or sits.
  const hips = new THREE.Group();
  const legLeft = makeLeg(-0.085, trousers);
  const legRight = makeLeg(0.085, trousers);
  const armLeft = makeArm(-0.2, shirt);
  const armRight = makeArm(0.2, shirt);
  const head = new THREE.Group();
  head.position.y = 0.58;
  head.add(mesh(shapes.head, skin), mesh(shapes.hair, hairColor, 0, 0.005, -0.015));
  head.add(mesh(shapes.eye, eyeMaterial, -0.06, 0.02, 0.16), mesh(shapes.eye, eyeMaterial, 0.06, 0.02, 0.16));
  hips.add(legLeft.thigh, legRight.thigh, mesh(shapes.body, shirt, 0, 0.22, 0), armLeft, armRight, head);
  group.add(hips);

  const state = { heading: 0, walk: 0, phase: 0, clock: index * 1.7 };

  return {
    group,
    state,

    // Puts the guest in a pose.
    //   sit      0 is standing and 1 is sitting on the chair
    //   walking  true while the legs should swing
    //   seconds  time since the last call, which drives the swing and the little nods
    //   cheer    0 to 1, how far the arms are thrown up in celebration
    pose({ sit, walking, seconds, cheer = 0 }) {
      state.clock += seconds;
      state.walk += ((walking ? 1 : 0) - state.walk) * Math.min(1, seconds * 12);
      state.phase += seconds * 10 * state.walk;

      const swing = Math.sin(state.phase) * 0.75 * state.walk;
      const bend = (angle) => 0.9 * state.walk * Math.max(0, -Math.sin(angle));
      const lift = Math.abs(Math.sin(state.phase)) * 0.035 * state.walk;
      const sat = Math.PI / 2 * sit;

      hips.position.y = STAND_HIP + (SIT_HIP - STAND_HIP) * sit + lift;
      legLeft.thigh.rotation.x = -sat + swing;
      legRight.thigh.rotation.x = -sat - swing;
      legLeft.shin.rotation.x = sat + bend(state.phase);
      legRight.shin.rotation.x = sat + bend(state.phase + Math.PI);
      // Arms swing against the legs while walking and rest on the table when sitting.
      armLeft.rotation.x = (-swing * 1.1 * (1 - sit) - 1.15 * sit) * (1 - cheer) - 2.7 * cheer;
      armRight.rotation.x = (swing * 1.1 * (1 - sit) - 1.15 * sit) * (1 - cheer) - 2.7 * cheer;
      armLeft.rotation.z = -0.35 * cheer;
      armRight.rotation.z = 0.35 * cheer;
      // A small nod now and then while sitting.
      head.rotation.x = sit * 0.07 * Math.sin(state.clock * 1.9);
    },
  };
}
