// The loading screen. Each page starts behind it (see the <style> block at the top of each page),
// and lifts it once the page is ready, so nothing pops in or stutters while it is still loading.

// Never keep someone waiting longer than this, even if something is slow or stuck.
const MAX_WAIT_MS = 10000;
// Keep the steaming cup up at least this long, counted from when the page started opening, so the
// screen does not just flash. Skipped when the visitor has asked for less motion.
const MIN_SHOW_MS = 1000;

const nextFrame = () => new Promise((resolve) => requestAnimationFrame(() => resolve()));
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// "work" is the page's start-up. When it is done, the fonts are in, and the cup has been up long
// enough, the screen fades away and the page's entrance animations begin.
export async function revealWhenReady(work) {
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const minimum = reduceMotion ? 0 : Math.max(0, MIN_SHOW_MS - performance.now());
  try {
    await Promise.race([Promise.all([work, document.fonts?.ready, pause(minimum)]), pause(MAX_WAIT_MS)]);
    // Two frames, so the first picture of a 3D scene has been drawn before the screen lifts.
    await nextFrame();
    await nextFrame();
  } catch (error) {
    console.error('The page did not finish starting up.', error);
  } finally {
    reveal();
  }
}

function reveal() {
  const loader = document.querySelector('.loader');
  loader?.classList.add('is-leaving');
  document.documentElement.classList.remove('is-loading');
  setTimeout(() => loader?.remove(), 500);
}
