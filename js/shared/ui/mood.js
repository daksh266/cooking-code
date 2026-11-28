import { lightingFor, MOODS, moodFor } from '../../features/floorplan/lighting.js';
import { toCss } from '../palette.js';
import { el, fill } from './dom.js';
import { icon } from './icons.js';

// Lights a part of the page the same way as the 3D room at a time such as "18:30". It sets the sky
// colour and how brightly the candles glow as CSS variables, and the mood ("day", "golden", "dusk",
// or "night") as data-mood, so the CSS can fade the window behind the 3D scene in step with it.
export function setMood(element, time) {
  const light = lightingFor(time);
  element.style.setProperty('--sky', toCss(light.sky));
  element.style.setProperty('--candle-level', light.candle.toFixed(3));
  element.dataset.mood = moodFor(time);
}

// Fills a label such as "Golden hour 18:30" with the right icon. Leave out the time with
// { showTime: false }, for when the guest has not picked one yet.
export function renderMoodChip(chip, time, { showTime = true } = {}) {
  const mood = MOODS[moodFor(time)];
  fill(chip, icon(mood.icon), el('span', {}, mood.label), showTime ? el('span', { class: 'mood-time' }, time) : null);
}
