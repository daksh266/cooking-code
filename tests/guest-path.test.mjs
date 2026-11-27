import { test } from 'node:test';
import assert from 'node:assert/strict';
import { guestPose, guestRoute, SIT_SECONDS, WALK_SPEED } from '../js/features/tablepreview/guest-path.js';

const route = guestRoute({ angle: 0, distance: 1.5, far: 5 });
const distanceFromMiddle = ({ x, z }) => Math.hypot(x, z);

test('a guest starts outside the picture and is not shown yet', () => {
  const pose = guestPose(route, 0);
  assert.ok(distanceFromMiddle(pose) >= 5);
  assert.equal(pose.visible, false);
  assert.equal(pose.walking, true);
  assert.equal(pose.sit, 0);
});

test('a guest walking in is visible, upright and facing the way they walk', () => {
  const pose = guestPose(route, route.walkSeconds / 2);
  assert.equal(pose.visible, true);
  assert.equal(pose.sit, 0);
  assert.equal(pose.heading, route.walkHeading);
  assert.ok(distanceFromMiddle(pose) < 5);
});

test('walking time follows the distance and the walking speed', () => {
  const length = Math.hypot(route.beside.x - route.start.x, route.beside.z - route.start.z);
  assert.ok(Math.abs(route.walkSeconds - length / WALK_SPEED) < 1e-9);
  assert.ok(Math.abs(route.totalSeconds - route.walkSeconds - SIT_SECONDS) < 1e-9);
});

test('at the end of the route the guest is on the chair, sitting and facing the table', () => {
  const pose = guestPose(route, route.totalSeconds);
  assert.equal(pose.sit, 1);
  assert.equal(pose.walking, false);
  assert.ok(Math.abs(pose.x - route.seat.x) < 1e-9);
  assert.ok(Math.abs(pose.z - route.seat.z) < 1e-9);
  // The chair is at the front (angle 0), so the guest looks towards the back, which is heading pi.
  assert.ok(Math.abs(pose.heading - Math.PI) < 1e-9);
});

test('the guest sits down gradually after they stop walking', () => {
  const start = guestPose(route, route.walkSeconds);
  const middle = guestPose(route, route.walkSeconds + SIT_SECONDS / 2);
  assert.equal(start.sit, 0);
  assert.ok(middle.sit > 0.4 && middle.sit < 0.6);
  assert.equal(middle.walking, false);
});

test('the seat is where the chair is, a little towards the table', () => {
  const chair = guestRoute({ angle: Math.PI / 2, distance: 2, far: 5 });
  // Angle 90 degrees is to the right of the table, so the chair is on the +x side.
  assert.ok(chair.seat.x > 1.9 && chair.seat.x < 2);
  assert.ok(Math.abs(chair.seat.z) < 1e-9);
});

test('time outside the route is held at its ends', () => {
  assert.deepEqual(guestPose(route, -3), guestPose(route, 0));
  assert.deepEqual(guestPose(route, 99), guestPose(route, route.totalSeconds));
});

test('a guest leaving faces the other way while walking out', () => {
  const coming = guestPose(route, route.walkSeconds / 2);
  const going = guestPose(route, route.walkSeconds / 2, { leaving: true });
  assert.ok(Math.abs(going.heading - coming.heading - Math.PI) < 1e-9);
  assert.equal(going.x, coming.x);
});

test('the two sides come in from opposite sides of the chair', () => {
  const left = guestRoute({ angle: 0, distance: 1.5, far: 5, side: 1 });
  const right = guestRoute({ angle: 0, distance: 1.5, far: 5, side: -1 });
  assert.ok(left.beside.x > 0);
  assert.ok(right.beside.x < 0);
});
