// The table preview on the booking page: one round table that grows and gains chairs as the party
// gets bigger, with a little guest walking in to sit on each taken chair. The canvas is see-through,
// so the page's window and its sky show behind the table, and the shadows fall on the page itself.
// This file only draws. Which table and how many guests is decided by seating.js and handed in
// through update(), and where a guest walks is worked out in guest-path.js.
import * as THREE from 'three';
import { PALETTE } from '../../shared/palette.js';
import { CHAIR_GAP, tableRadius } from '../floorplan/layout.js';
import { createChair, createRoomLights, createShadowCatcher, createTable, lightCandle } from '../scenery/props.js';
import { createGuest } from './guest.js';
import { guestPose, guestRoute } from './guest-path.js';

const TAKEN = new THREE.Color(PALETTE.honey);
const SPARE = new THREE.Color(0xd9ccb6);
const CHEER_SECONDS = 1.6;

// Builds the preview inside "host" and returns { update, celebrate, destroy }.
//   maxSeats  the most chairs any table has, so that many chairs are made up front
export function createTablePreview(host, { maxSeats }) {
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setClearColor(0x000000, 0);
  renderer.shadowMap.enabled = true;
  host.append(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 60);
  const lights = createRoomLights({ shadowSize: 5 });
  scene.add(lights.hemi, lights.sun, createShadowCatcher(30, 0.22));

  // ---- A round rug under the table, drawn one unit wide and stretched with the table ----
  const rug = new THREE.Group();
  const rugEdge = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 0.02, 64), new THREE.MeshStandardMaterial({ color: 0xd2b48e, roughness: 1 }));
  const rugMiddle = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.9, 0.024, 64), new THREE.MeshStandardMaterial({ color: PALETTE.rug, roughness: 1 }));
  rugEdge.position.y = 0.01;
  rugMiddle.position.y = 0.012;
  rugEdge.receiveShadow = rugMiddle.receiveShadow = true;
  rug.add(rugEdge, rugMiddle);
  scene.add(rug);

  // ---- The table. The top is drawn one unit wide and stretched to the size the table needs. ----
  const table = createTable(new THREE.MeshStandardMaterial({ color: PALETTE.leaf, roughness: 0.55 }));
  scene.add(table.group);

  // ---- The chairs: enough for the biggest table, each one sliding in or out as needed. ----
  const chairs = Array.from({ length: maxSeats }, () => {
    const material = new THREE.MeshStandardMaterial({ color: SPARE.getHex(), roughness: 0.6 });
    const group = createChair(material);
    group.visible = false;
    scene.add(group);
    return { group, material, angle: 0, scale: 0, color: SPARE.clone() };
  });

  // ---- The guests: one for each chair, walking in from outside the picture when they are needed. ----
  // "seconds" is how far along the walk-and-sit route the guest is. "wait" staggers the guests, so a
  // group does not move in step.
  const guests = chairs.map((chair, index) => {
    const guest = createGuest(index);
    scene.add(guest.group);
    return { ...guest, seconds: 0, wait: 0, seated: false, want: false };
  });
  // Far enough out to be outside the picture, whichever way the guest comes from.
  const farOut = tableRadius(maxSeats) + CHAIR_GAP + 2.6;

  // ---- What everything is heading towards ----
  // "seats" is what the party needs, but the table keeps its size until guests who are leaving have
  // gone, so nobody walks off a chair that has already vanished.
  const goal = { seats: 2, guests: 0, party: 2 };
  const now = { seats: 2, radius: tableRadius(2) };
  let cheer = 0; // seconds of celebrating left
  lights.target('18:00');
  lights.step(1);

  const easeTo = (from, to, speed) => from + (to - from) * speed;

  // Moves everything a little way towards where it is heading, "seconds" being the time since the last
  // step. With reduced motion, and the first time, it jumps there.
  function step(speed, seconds, jump = false) {
    // The table has as many seats as the party needs, or more while someone is still on their way out.
    const lastGuest = guests.reduce((last, guest, index) => (guest.seconds > 0 ? index : last), -1);
    now.seats = Math.max(goal.seats, lastGuest + 1);
    now.radius = easeTo(now.radius, tableRadius(now.seats), speed);
    table.top.scale.set(now.radius, 1, now.radius);
    rug.scale.set(now.radius + CHAIR_GAP + 0.62, 1, now.radius + CHAIR_GAP + 0.62);

    chairs.forEach((chair, index) => {
      const present = index < now.seats;
      chair.scale = easeTo(chair.scale, present ? 1 : 0, speed);
      // The first chair is at the back of the table, so the first guest faces the camera.
      const targetAngle = Math.PI + (2 * Math.PI * index) / now.seats;
      // A chair that is not showing yet is moved into place first, so it grows there and does not swing round.
      chair.angle = present && chair.scale < 0.08 ? targetAngle : present ? easeTo(chair.angle, targetAngle, speed) : chair.angle;
      const distance = now.radius + CHAIR_GAP;
      chair.group.position.set(Math.sin(chair.angle) * distance, 0, Math.cos(chair.angle) * distance);
      chair.group.rotation.y = chair.angle;
      chair.group.scale.setScalar(Math.max(chair.scale, 0.001));
      chair.group.visible = chair.scale > 0.02;
      chair.color.lerp(index < goal.party ? TAKEN : SPARE, speed);
      chair.material.color.copy(chair.color);
    });

    cheer = Math.max(0, cheer - seconds);
    const cheering = cheer / CHEER_SECONDS;

    guests.forEach((guest, index) => {
      const chair = chairs[index];
      const route = guestRoute({ angle: chair.angle, distance: now.radius + CHAIR_GAP, far: farOut, side: index % 2 === 0 ? 1 : -1 });

      // Walk along the route to the chair, or back along it to leave. Someone who is already sitting
      // stays on the chair even if the table is still growing and the route is changing.
      if (jump) guest.seconds = guest.want ? route.totalSeconds : 0;
      else if (guest.wait > 0) guest.wait -= seconds;
      else if (guest.want && !guest.seated) guest.seconds += seconds;
      else if (!guest.want) guest.seconds -= seconds;
      guest.seconds = guest.seated && guest.want ? route.totalSeconds : Math.min(Math.max(guest.seconds, 0), route.totalSeconds);
      guest.seated = guest.want && guest.seconds >= route.totalSeconds;

      const pose = guestPose(route, guest.seconds, { leaving: !guest.want });
      // A seated guest bounces in their chair while the party celebrates, each a little out of step.
      const hop = guest.seated && cheering > 0 ? Math.abs(Math.sin((CHEER_SECONDS - cheer) * 9 + index)) * 0.13 * cheering : 0;
      guest.group.visible = pose.visible && chair.scale > 0.5;
      guest.group.position.set(pose.x, hop, pose.z);
      // Turn the short way round towards where the guest wants to face.
      const turn = Math.atan2(Math.sin(pose.heading - guest.state.heading), Math.cos(pose.heading - guest.state.heading));
      guest.state.heading = jump ? pose.heading : guest.state.heading + Math.sign(turn) * Math.min(Math.abs(turn), seconds * 9);
      guest.group.rotation.y = guest.state.heading;
      guest.pose({ sit: pose.sit, walking: pose.walking && !jump, seconds, cheer: guest.seated ? Math.min(1, cheering * 2.5) : 0 });
    });

    lights.step(speed);
  }

  function draw(seconds = 0) {
    lightCandle(table, lights.candle, reduceMotion ? 1 : 1 + 0.14 * Math.sin(seconds * 9) + 0.06 * Math.sin(seconds * 23));
    renderer.render(scene, camera);
  }

  // ---- Fitting the camera so the biggest table and its rug always fit ----
  function resize() {
    const width = host.clientWidth || 320;
    const height = host.clientHeight || 200;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    const reach = tableRadius(maxSeats) + CHAIR_GAP + 0.75;
    const vertical = (camera.fov * Math.PI) / 180;
    const horizontal = 2 * Math.atan(Math.tan(vertical / 2) * camera.aspect);
    // Seen from this angle the table looks squashed, so it takes less height than width.
    const distance = Math.max(reach / Math.tan(horizontal / 2), (reach * 0.95) / Math.tan(vertical / 2));
    const tilt = (40 * Math.PI) / 180;
    camera.position.set(0, distance * Math.cos(tilt) + 0.4, distance * Math.sin(tilt));
    camera.lookAt(0, 0.3, 0);
    camera.updateProjectionMatrix();
    refresh();
  }

  let frameId = 0;
  let onScreen = true;
  let lastTime = 0;
  let shown = false; // whether update() has been called yet
  function loop(time) {
    frameId = requestAnimationFrame(loop);
    // A long gap, such as coming back to the tab, counts as a short one so nobody teleports.
    const seconds = Math.min((time - lastTime) / 1000, 0.05);
    lastTime = time;
    step(0.12, seconds);
    draw(time / 1000);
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
  // With reduced motion there is no loop, so everything jumps into place and is drawn once.
  function refresh() {
    if (!reduceMotion) return;
    step(1, 0, true);
    draw();
  }

  const visibility = new IntersectionObserver(([entry]) => {
    onScreen = entry.isIntersecting;
    if (onScreen) start();
    else stop();
  });
  visibility.observe(host);
  const resizer = new ResizeObserver(resize);
  resizer.observe(host);

  const api = {
    // seats is how many chairs the table has, party is how many of them are taken, and time is
    // "HH:MM", which sets the lighting.
    update({ seats, party, time = '18:00' }) {
      goal.seats = Math.max(1, seats);
      goal.party = party;
      goal.guests = Math.min(party, goal.seats);

      // Guests who need to move wait a little in turn, so a group arrives one after another.
      let queued = 0;
      guests.forEach((guest, index) => {
        const want = index < goal.guests;
        if (want === guest.want) return;
        guest.want = want;
        guest.seated = false;
        guest.wait = queued++ * 0.2;
      });

      lights.target(time);
      // The first time, the guests who are needed are already sitting, so the page opens on a table
      // with people at it instead of an empty room.
      if (!shown) {
        shown = true;
        guests.forEach((guest) => (guest.wait = 0));
        step(1, 0, true);
        draw();
      }
      start();
      refresh();
    },

    // The guests at the table bounce and throw their arms up, for when the booking is made.
    celebrate() {
      if (reduceMotion) return;
      cheer = CHEER_SECONDS;
      start();
    },

    destroy() {
      stop();
      visibility.disconnect();
      resizer.disconnect();
      scene.traverse((object) => {
        object.geometry?.dispose();
        const materials = Array.isArray(object.material) ? object.material : [object.material];
        for (const material of materials) material?.dispose();
      });
      renderer.dispose();
      renderer.domElement.remove();
    },
  };

  resize();
  start();
  return api;
}
