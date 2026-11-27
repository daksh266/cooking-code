// The 3D floor plan: the whole dining room as a miniature diorama on a wooden plinth. The canvas is
// see-through, so the page's window and its sky show around the plinth. This file only draws. Which
// tables are booked, how many guests are at each, and whether the restaurant is open are decided by
// the booking rules and handed in through update(), so the tests never need a 3D library.
import * as THREE from 'three';
import { PALETTE } from '../../shared/palette.js';
import { createGuest } from '../tablepreview/guest.js';
import {
  CHAIR_SEAT,
  createChair,
  createPlant,
  createRoomLights,
  createShadowCatcher,
  createSoftShadow,
  createTable,
  lightCandle,
  TABLE_TOP,
} from '../scenery/props.js';
import { CHAIR_GAP, floorSize, layoutTables } from './layout.js';

const FREE = new THREE.Color(PALETTE.leaf);
const BOOKED = new THREE.Color(PALETTE.tomato);
const PLINTH = 0.34; // how thick the wooden base is
const BEVEL = 0.06;

const easeTo = (from, to, speed) => from + (to - from) * speed;
const smooth = (amount) => amount * amount * (3 - 2 * amount);
// Overshoots a little, so guests pop into their seats.
const popOut = (amount) => 1 + 2.4 * (amount - 1) ** 3 + 1.4 * (amount - 1) ** 2;

// A rectangle with rounded corners, centred on the middle, as a flat shape.
function roundedRect(width, depth, radius) {
  const shape = new THREE.Shape();
  const w = width / 2;
  const d = depth / 2;
  shape.moveTo(-w + radius, -d);
  shape.lineTo(w - radius, -d);
  shape.absarc(w - radius, -d + radius, radius, -Math.PI / 2, 0);
  shape.lineTo(w, d - radius);
  shape.absarc(w - radius, d - radius, radius, 0, Math.PI / 2);
  shape.lineTo(-w + radius, d);
  shape.absarc(-w + radius, d - radius, radius, Math.PI / 2, Math.PI);
  shape.lineTo(-w, -d + radius);
  shape.absarc(-w + radius, -d + radius, radius, Math.PI, Math.PI * 1.5);
  return shape;
}

// Honey-coloured floorboards, painted once onto a canvas. The texture covers 4 by 4 units.
function floorboards(renderer) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 512;
  const context = canvas.getContext('2d');
  const shades = ['#c29469', '#b98a5e', '#c69a6f', '#b58559', '#bf8f63'];
  const plank = 64; // half a unit
  for (let row = 0; row < 8; row++) {
    const offset = (row % 2) * 160 + (row % 3) * 48;
    for (let x = -offset; x < 512; x += 320) {
      context.fillStyle = shades[(row * 3 + Math.round(x / 320) + 5) % shades.length];
      context.fillRect(x, row * plank, 320, plank);
      context.fillStyle = 'rgba(122, 82, 50, 0.55)';
      context.fillRect(x, row * plank, 2, plank); // the joint between two boards
    }
    context.fillStyle = 'rgba(122, 82, 50, 0.5)';
    context.fillRect(0, row * plank, 512, 2);
    // A few faint lines of grain.
    context.fillStyle = 'rgba(255, 240, 215, 0.08)';
    for (let line = 1; line < 4; line++) context.fillRect(0, row * plank + line * 15 + (row % 2) * 4, 512, 1.5);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(0.25, 0.25);
  texture.anisotropy = renderer.capabilities.getMaxAnisotropy();
  return texture;
}

// Builds the floor plan inside "host" and returns { update, select, destroy }.
//   tables    the list of tables from data/tables.json
//   onHover   called with (tableId or null, { x, y }) when the pointer moves over a table
//   onSelect  called with a tableId when a table is clicked or tapped
export function createFloorPlan(host, tables, { onHover = () => {}, onSelect = () => {} } = {}) {
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const layout = layoutTables(tables);
  const size = floorSize(layout);

  // ---- The renderer, the scene, and the camera ----
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setClearColor(0x000000, 0);
  renderer.shadowMap.enabled = true;
  host.append(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 100);
  const lights = createRoomLights({ shadowSize: Math.max(size.width, size.depth) / 2 + 2, mapSize: 2048, sunAt: [-5, 11, 6] });
  lights.target('12:00');
  lights.step(1);
  scene.add(lights.hemi, lights.sun);

  // ---- The diorama: a wooden plinth with floorboards on top, a rug, and a plant in each corner ----
  const base = new THREE.ExtrudeGeometry(roundedRect(size.width, size.depth, 0.9), {
    depth: PLINTH,
    bevelEnabled: true,
    bevelThickness: BEVEL,
    bevelSize: BEVEL,
    bevelSegments: 3,
    curveSegments: 16,
  }).rotateX(-Math.PI / 2);
  const plinth = new THREE.Mesh(base, [
    new THREE.MeshStandardMaterial({ map: floorboards(renderer), roughness: 0.8 }),
    new THREE.MeshStandardMaterial({ color: PALETTE.walnut, roughness: 0.75 }),
  ]);
  plinth.position.y = -(PLINTH + BEVEL);
  plinth.receiveShadow = true;
  plinth.castShadow = true;

  const rug = new THREE.Group();
  const rugEdge = new THREE.Mesh(
    new THREE.ShapeGeometry(roundedRect(size.width * 0.8, size.depth * 0.74, 0.7), 12).rotateX(-Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: 0xd2b48e, roughness: 1 }),
  );
  const rugMiddle = new THREE.Mesh(
    new THREE.ShapeGeometry(roundedRect(size.width * 0.8 - 0.3, size.depth * 0.74 - 0.3, 0.56), 12).rotateX(-Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: PALETTE.rug, roughness: 1 }),
  );
  rugEdge.position.y = 0.006;
  rugMiddle.position.y = 0.012;
  rugEdge.receiveShadow = rugMiddle.receiveShadow = true;
  rug.add(rugEdge, rugMiddle);

  const corner = { x: size.width / 2 - 0.6, z: size.depth / 2 - 0.6 };
  const plants = [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([sx, sz], index) => {
    const plant = createPlant(index + 1);
    plant.position.set(sx * corner.x, 0, sz * corner.z);
    return plant;
  });

  // Shade under the plinth, so the little room looks as if it is resting on the page.
  const bottom = -(PLINTH + 2 * BEVEL) - 0.002;
  const catcher = createShadowCatcher(80, 0.24);
  catcher.position.y = bottom;
  const softShadow = createSoftShadow(size.width * 1.3, size.depth * 1.45, 0.34);
  softShadow.position.set(0.25, bottom - 0.001, 0.35);
  scene.add(plinth, rug, ...plants, catcher, softShadow);

  // ---- The tables, chairs, and guests ----
  const chairMaterial = new THREE.MeshStandardMaterial({ color: PALETTE.honey, roughness: 0.6 });
  const pickable = []; // invisible discs over each table, which are what the pointer can hit
  let guestIndex = 0;
  const items = layout.map((spot, index) => {
    const topMaterial = new THREE.MeshStandardMaterial({ color: PALETTE.leaf, roughness: 0.55 });
    const table = createTable(topMaterial);
    table.group.position.set(spot.x, 0, spot.z);
    table.top.scale.set(spot.radius, 1, spot.radius);
    scene.add(table.group);

    const hit = new THREE.Mesh(
      new THREE.CylinderGeometry(spot.radius + CHAIR_GAP + 0.25, spot.radius + CHAIR_GAP + 0.25, 1.4, 24),
      new THREE.MeshBasicMaterial({ visible: false }),
    );
    hit.position.set(spot.x, 0.7, spot.z);
    hit.userData.tableId = spot.id;
    pickable.push(hit);
    scene.add(hit);

    // A chair for every seat, its back away from the table, and a guest ready to sit on it.
    const seats = spot.chairs.map((place, seat) => {
      const chair = createChair(chairMaterial);
      chair.position.set(place.x, 0, place.z);
      chair.rotation.y = place.angle;
      scene.add(chair);

      const guest = createGuest(guestIndex++);
      const toSeat = spot.radius + CHAIR_GAP - 0.04;
      guest.group.position.set(spot.x + Math.sin(place.angle) * toSeat, 0, spot.z + Math.cos(place.angle) * toSeat);
      guest.group.rotation.y = place.angle + Math.PI; // facing the table
      guest.pose({ sit: 1, walking: false, seconds: 0 });
      scene.add(guest.group);

      // Up on the table: the seat resting on the top near the edge, the back hanging over it.
      const onTable = spot.radius - 0.12;
      return {
        chair,
        guest,
        seat,
        home: { x: place.x, z: place.z },
        table: { x: spot.x + Math.sin(place.angle) * onTable, z: spot.z + Math.cos(place.angle) * onTable },
        up: 0,
        presence: 0,
        wantGuest: false,
        wait: 0,
      };
    });

    return { id: spot.id, index, spot, table, topMaterial, seats, color: FREE.clone(), booked: false, height: 0, targetHeight: 0 };
  });
  const byId = Object.fromEntries(items.map((item) => [item.id, item]));

  // ---- Showing the picked table: a honey ring on the floor and a little marker bobbing above it ----
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.92, 1, 64),
    new THREE.MeshBasicMaterial({ color: PALETTE.honey, transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false }),
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.03;
  const marker = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.17, 0),
    new THREE.MeshStandardMaterial({ color: PALETTE.honey, roughness: 0.35, flatShading: true, emissive: PALETTE.honey, emissiveIntensity: 0.2 }),
  );
  marker.scale.set(1, 1.5, 1);
  marker.castShadow = true;
  ring.visible = marker.visible = false;
  scene.add(ring, marker);
  let pickedId = null;
  let closed = false;
  let hoveredId = null;

  // ---- Fitting the camera to the size of the box ----
  function resize() {
    const width = host.clientWidth || 600;
    const height = host.clientHeight || 360;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;

    // Far enough back that the whole plinth fits with a margin, whether the box is wide or narrow.
    const tilt = (32 * Math.PI) / 180; // how far from straight down the camera looks
    const vertical = (camera.fov * Math.PI) / 180;
    const horizontal = 2 * Math.atan(Math.tan(vertical / 2) * camera.aspect);
    const seenDepth = size.depth * Math.cos(tilt) + 1.4 * Math.sin(tilt);
    const distance = Math.max((size.width / 2) / Math.tan(horizontal / 2), (seenDepth / 2) / Math.tan(vertical / 2)) * 1.12;
    camera.position.set(0, distance * Math.cos(tilt), distance * Math.sin(tilt));
    camera.lookAt(0, -0.15, 0);
    camera.updateProjectionMatrix();
    draw();
  }

  // ---- Frames ----
  // Moves everything a little way towards where it is heading, "seconds" being the time since the last
  // step. With reduced motion it jumps there.
  function step(speed, seconds) {
    const jump = speed >= 1;
    for (const item of items) {
      item.color.lerp(item.booked ? BOOKED : FREE, speed);
      item.topMaterial.color.copy(item.color);
      item.height = easeTo(item.height, item.targetHeight, speed);
      item.table.lift.position.y = item.height;

      for (const place of item.seats) {
        // Chairs go up on the tables, one after another, when the restaurant closes.
        if (place.wait > 0 && !jump) place.wait -= seconds;
        else place.up = jump ? Number(closed) : easeTo(place.up, Number(closed), speed * 0.9);
        const k = smooth(Math.min(1, Math.max(0, place.up)));
        place.chair.position.set(
          place.home.x + (place.table.x - place.home.x) * k,
          k * (TABLE_TOP + 0.06 + CHAIR_SEAT + 0.07) + Math.sin(k * Math.PI) * 0.4,
          place.home.z + (place.table.z - place.home.z) * k,
        );
        place.chair.rotation.z = Math.PI * k;

        // Guests pop into their seats when a booking starts, and out again when it ends.
        const want = place.wantGuest && !closed;
        place.presence = jump ? Number(want) : easeTo(place.presence, Number(want), speed * 1.3);
        const scale = want ? popOut(Math.min(1, place.presence)) : place.presence;
        place.guest.group.visible = place.presence > 0.02;
        place.guest.group.scale.setScalar(Math.max(scale, 0.001));
        if (place.guest.group.visible) place.guest.pose({ sit: 1, walking: false, seconds });
      }
    }
    lights.step(speed);
  }

  function draw(seconds = 0) {
    for (const item of items) {
      const flicker = reduceMotion ? 1 : 1 + 0.14 * Math.sin(seconds * 9 + item.index * 2.1) + 0.06 * Math.sin(seconds * 23 + item.index);
      lightCandle(item.table, lights.candle, flicker);
    }
    if (pickedId) {
      const bob = reduceMotion ? 0 : Math.sin(seconds * 2.6) * 0.08;
      marker.position.y = 2.05 + bob;
      marker.rotation.y = reduceMotion ? 0 : seconds * 1.4;
      const pulse = reduceMotion ? 1 : 1 + Math.sin(seconds * 3) * 0.025;
      const reach = byId[pickedId].spot.radius + CHAIR_GAP + 0.42;
      ring.scale.set(reach * pulse, reach * pulse, 1);
    }
    renderer.render(scene, camera);
  }

  let frameId = 0;
  let onScreen = true;
  let lastTime = 0;
  function loop(now) {
    frameId = requestAnimationFrame(loop);
    const seconds = Math.min((now - lastTime) / 1000, 0.05);
    lastTime = now;
    step(0.1, seconds);
    draw(now / 1000);
  }
  function start() {
    if (reduceMotion || frameId || !onScreen) return;
    lastTime = performance.now();
    frameId = requestAnimationFrame(loop);
  }
  function stop() {
    cancelAnimationFrame(frameId);
    frameId = 0;
  }

  // With reduced motion there is no loop. Everything jumps straight to where it is heading and the
  // scene is drawn once per change.
  function refresh() {
    if (reduceMotion) {
      step(1, 0);
      draw();
    }
  }

  // Only animate while the floor plan is on screen, so it does not use power in the background.
  const visibility = new IntersectionObserver(([entry]) => {
    onScreen = entry.isIntersecting;
    if (onScreen) start();
    else stop();
  });
  visibility.observe(host);

  const resizer = new ResizeObserver(resize);
  resizer.observe(host);

  // ---- The pointer ----
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();

  function tableAt(event) {
    const box = renderer.domElement.getBoundingClientRect();
    pointer.set(((event.clientX - box.left) / box.width) * 2 - 1, -((event.clientY - box.top) / box.height) * 2 + 1);
    raycaster.setFromCamera(pointer, camera);
    return raycaster.intersectObjects(pickable, false)[0]?.object.userData.tableId ?? null;
  }

  function hover(id, event) {
    if (hoveredId && byId[hoveredId]) byId[hoveredId].targetHeight = 0;
    hoveredId = id;
    if (id) byId[id].targetHeight = 0.12;
    renderer.domElement.style.cursor = id ? 'pointer' : '';
    onHover(id, event ? { x: event.clientX, y: event.clientY } : null);
    refresh();
  }

  const onMove = (event) => {
    const id = tableAt(event);
    if (id !== hoveredId || id) hover(id, event);
  };
  const onLeave = () => hover(null, null);
  const onClick = (event) => {
    const id = tableAt(event);
    if (!id) return;
    api.select(id);
    onSelect(id);
    hover(id, event); // on a touch screen a tap is the only way to ask about a table
  };
  renderer.domElement.addEventListener('pointermove', onMove);
  renderer.domElement.addEventListener('pointerleave', onLeave);
  renderer.domElement.addEventListener('click', onClick);

  // ---- What the page can ask for ----
  const api = {
    // booked is { tableId: true } for every booked table, and party is { tableId: guests } for the
    // number of guests sitting at each. time is "HH:MM", and sets the lighting. closed puts the chairs
    // up on the tables.
    update({ booked = {}, party = {}, time = '12:00', closed: isClosed = false }) {
      if (isClosed !== closed) {
        closed = isClosed;
        let order = 0;
        for (const item of items) for (const place of item.seats) place.wait = order++ * 0.025;
      }
      for (const item of items) {
        item.booked = Boolean(booked[item.id]);
        const guests = item.booked ? party[item.id] ?? item.seats.length : 0;
        for (const place of item.seats) place.wantGuest = place.seat < guests;
      }
      lights.target(time);
      start();
      refresh();
    },

    // Marks a table with the honey ring and marker, or clears them when given null.
    select(id) {
      pickedId = byId[id] ? id : null;
      ring.visible = marker.visible = Boolean(pickedId);
      if (pickedId) {
        const { spot } = byId[pickedId];
        ring.position.set(spot.x, 0.03, spot.z);
        marker.position.set(spot.x, 2.05, spot.z);
      }
      refresh();
    },

    destroy() {
      stop();
      visibility.disconnect();
      resizer.disconnect();
      renderer.domElement.removeEventListener('pointermove', onMove);
      renderer.domElement.removeEventListener('pointerleave', onLeave);
      renderer.domElement.removeEventListener('click', onClick);
      scene.traverse((object) => {
        object.geometry?.dispose();
        const materials = Array.isArray(object.material) ? object.material : [object.material];
        for (const material of materials) {
          material?.map?.dispose();
          material?.dispose();
        }
      });
      renderer.dispose();
      renderer.domElement.remove();
    },
  };

  resize();
  start();
  return api;
}
