// Where a guest is while they walk to a chair and sit down, or stand up and walk away. These are plain
// numbers, with no 3D library involved, so they can be tested. The scene turns them into a drawing.
//
// A route has two parts. The guest walks in a straight line from outside the picture to a spot beside
// the chair, then steps sideways into the chair and sits. Leaving is the same route played backwards.
// Time is in seconds along the route: 0 is "outside the picture" and totalSeconds is "sitting".

export const WALK_SPEED = 2.2; // units per second
export const SIT_SECONDS = 0.7;
const SIDE = 0.6; // how far to one side of the chair the guest stops before sitting down

const lerp = (from, to, amount) => from + (to - from) * amount;
const smooth = (amount) => amount * amount * (3 - 2 * amount);

// The route to one chair.
//   angle     which way the chair is from the middle of the table, in radians (0 is towards the front)
//   distance  how far the chair is from the middle of the table
//   far       how far out the guest starts, which should be outside the picture
//   side      1 or -1, which side of the chair the guest comes in from
export function guestRoute({ angle, distance, far, side = 1 }) {
  const out = { x: Math.sin(angle), z: Math.cos(angle) };
  const along = { x: Math.cos(angle) * side, z: -Math.sin(angle) * side };
  const at = (radial, sideways) => ({
    x: out.x * radial + along.x * sideways,
    z: out.z * radial + along.z * sideways,
  });
  const start = at(far, SIDE * 1.5);
  const beside = at(distance, SIDE);
  const seat = at(distance - 0.04, 0);
  const walkSeconds = Math.hypot(beside.x - start.x, beside.z - start.z) / WALK_SPEED;
  return {
    angle,
    start,
    beside,
    seat,
    walkSeconds,
    totalSeconds: walkSeconds + SIT_SECONDS,
    // The way the guest faces while walking in.
    walkHeading: Math.atan2(beside.x - start.x, beside.z - start.z),
  };
}

// Where the guest is "seconds" along the route. Heading is the way they are trying to face, in
// radians (0 faces the front of the picture). Leaving flips it, because they are walking back out.
export function guestPose(route, seconds, { leaving = false } = {}) {
  const t = Math.min(Math.max(seconds, 0), route.totalSeconds);
  if (t < route.walkSeconds) {
    const along = route.walkSeconds === 0 ? 1 : t / route.walkSeconds;
    return {
      x: lerp(route.start.x, route.beside.x, along),
      z: lerp(route.start.z, route.beside.z, along),
      heading: route.walkHeading + (leaving ? Math.PI : 0),
      walking: true,
      sit: 0,
      visible: t > 0,
    };
  }
  const sitting = smooth((t - route.walkSeconds) / SIT_SECONDS);
  return {
    x: lerp(route.beside.x, route.seat.x, sitting),
    z: lerp(route.beside.z, route.seat.z, sitting),
    heading: route.angle + Math.PI, // facing the table
    walking: false,
    sit: sitting,
    visible: true,
  };
}
