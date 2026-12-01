import { el } from '../../shared/ui/dom.js';
import { icon } from '../../shared/ui/icons.js';
import { toast } from '../../shared/ui/toast.js';
import { CARD_HEIGHT, CARD_WIDTH, ticketCardSvg } from './card.js';

// Saves a booking's ticket as a PNG picture. The ticket is drawn as SVG (see card.js), painted onto a
// canvas, and handed to the browser as a download. Nothing is sent anywhere.

const FONT_FILES = {
  fraunces: new URL('../../../fonts/fraunces-latin.woff2', import.meta.url),
  nunito: new URL('../../../fonts/nunito-latin.woff2', import.meta.url),
};

function asDataUrl(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

// The site's two fonts as data URLs, loaded once. A picture cannot fetch fonts on its own.
let fonts = null;
function loadFonts() {
  fonts ??= Promise.all(
    Object.entries(FONT_FILES).map(async ([name, url]) => {
      const response = await fetch(url);
      if (!response.ok) throw new Error(`Could not load ${url}`);
      return [name, await asDataUrl(await response.blob())];
    }),
  ).then(Object.fromEntries);
  // If the fonts fail, try again next time, and draw this ticket with system fonts.
  return fonts.catch(() => {
    fonts = null;
    return null;
  });
}

async function paint(svgText) {
  const url = URL.createObjectURL(new Blob([svgText], { type: 'image/svg+xml' }));
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const canvas = document.createElement('canvas');
    canvas.width = CARD_WIDTH;
    canvas.height = CARD_HEIGHT;
    canvas.getContext('2d').drawImage(image, 0, 0, CARD_WIDTH, CARD_HEIGHT);
    return await new Promise((resolve, reject) =>
      canvas.toBlob((png) => (png ? resolve(png) : reject(new Error('The ticket could not be drawn.'))), 'image/png'),
    );
  } finally {
    URL.revokeObjectURL(url);
  }
}

function save(blob, fileName) {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = fileName;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(link.href), 10000);
}

// Measures text in the same fonts the ticket's name uses, so a name with wide letters still fits.
async function nameMeasurer() {
  const family = "'Fraunces', Georgia, serif";
  await document.fonts.load(`700 78px ${family}`).catch(() => {});
  const context = document.createElement('canvas').getContext('2d');
  return (text, size) => {
    context.font = `700 ${size}px ${family}`;
    return context.measureText(text).width;
  };
}

// Draws the ticket for one booking and saves it as "cooking-code-CC-4F7K.png".
export async function downloadTicket({ booking, table }) {
  const [fonts, measure] = await Promise.all([loadFonts(), nameMeasurer()]);
  const svgText = ticketCardSvg({ booking, table, fonts, measure });
  save(await paint(svgText), `cooking-code-${booking.ref}.png`);
}

// A "Download ticket" button for one booking. "label" is what a screen reader hears, when the
// button sits in a list of bookings and needs to say which one it is for.
export function downloadButton({ booking, table, className = 'button secondary', label = null }) {
  const text = el('span', {}, 'Download ticket');
  const button = el('button', { class: className, type: 'button', 'aria-label': label }, icon('download'), text);
  button.addEventListener('click', async () => {
    button.disabled = true;
    text.textContent = 'Saving…';
    try {
      await downloadTicket({ booking, table });
    } catch (error) {
      console.warn('The ticket could not be saved.', error);
      toast('Sorry, the ticket could not be saved. Please try again.', { iconName: 'x' });
    } finally {
      button.disabled = false;
      text.textContent = 'Download ticket';
    }
  });
  return button;
}
