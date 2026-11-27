import { toMinutes } from '../booking/rules/time.js';

// How the room looks at different times of day: bright daylight at lunch, golden light as evening
// begins, and a dim room lit by candles late on. Colours are numbers such as 0xffffff, and
// "candle" says how brightly the candles glow, from 0 (off) to 1 (full).
const KEYFRAMES = [
  { at: 12 * 60, sky: 0xf6efe3, ambient: 0xffffff, ambientLevel: 1.7, sun: 0xfff4e0, sunLevel: 2.6, candle: 0 },
  { at: 17 * 60, sky: 0xf2d7ae, ambient: 0xffead0, ambientLevel: 1.5, sun: 0xffc98a, sunLevel: 2.2, candle: 0.3 },
  { at: 19 * 60, sky: 0xc98f7e, ambient: 0xffdcb5, ambientLevel: 1.15, sun: 0xffb878, sunLevel: 1.5, candle: 0.7 },
  { at: 21 * 60, sky: 0x1f1a2b, ambient: 0xffd9a8, ambientLevel: 0.85, sun: 0xff9f55, sunLevel: 0.9, candle: 1 },
];

const lerp = (from, to, amount) => from + (to - from) * amount;

// A colour part way between two colours: 0 gives the first, 1 gives the second.
export function mixColor(from, to, amount) {
  const channel = (color, shift) => (color >> shift) & 255;
  const mixed = [16, 8, 0].map((shift) => Math.round(lerp(channel(from, shift), channel(to, shift), amount)));
  return (mixed[0] << 16) | (mixed[1] << 8) | mixed[2];
}

// The lighting for a time such as "18:30". Times before the first or after the last keyframe use that
// keyframe, and times in between blend the two on either side.
export function lightingFor(time) {
  const minutes = toMinutes(time);
  const last = KEYFRAMES.length - 1;
  if (minutes <= KEYFRAMES[0].at) return { ...KEYFRAMES[0] };
  if (minutes >= KEYFRAMES[last].at) return { ...KEYFRAMES[last] };

  const after = KEYFRAMES.findIndex((frame) => frame.at >= minutes);
  const a = KEYFRAMES[after - 1];
  const b = KEYFRAMES[after];
  const amount = (minutes - a.at) / (b.at - a.at);
  return {
    at: minutes,
    sky: mixColor(a.sky, b.sky, amount),
    ambient: mixColor(a.ambient, b.ambient, amount),
    ambientLevel: lerp(a.ambientLevel, b.ambientLevel, amount),
    sun: mixColor(a.sun, b.sun, amount),
    sunLevel: lerp(a.sunLevel, b.sunLevel, amount),
    candle: lerp(a.candle, b.candle, amount),
  };
}

// The four moods of the room, used to label the light and to dress the page around the 3D scene.
export const MOODS = {
  day: { label: 'Daylight', icon: 'sun' },
  golden: { label: 'Golden hour', icon: 'sunset' },
  dusk: { label: 'Dusk', icon: 'moon' },
  night: { label: 'Candlelight', icon: 'candle' },
};

// Which mood the room is in at a time such as "18:30": daylight until 16:30, golden hour until 18:30,
// dusk until 20:15, and candlelight after that.
export function moodFor(time) {
  const minutes = toMinutes(time);
  if (minutes < 16 * 60 + 30) return 'day';
  if (minutes < 18 * 60 + 30) return 'golden';
  if (minutes < 20 * 60 + 15) return 'dusk';
  return 'night';
}
