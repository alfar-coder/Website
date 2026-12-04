const panels = [...document.querySelectorAll('.snap-panel')];
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const wheelThreshold = 24;
const gesturePause = 180;

let scrollTarget = null;
let wheelTravel = 0;
let lastDirection = 0;
let gestureTimeout;

function nearestPanel() {
  return panels.reduce((nearest, panel, index) =>
    Math.abs(panel.getBoundingClientRect().top) < Math.abs(panels[nearest].getBoundingClientRect().top)
      ? index
      : nearest, 0);
}

function endWheelGesture() {
  wheelTravel = 0;
  lastDirection = 0;
}

window.addEventListener('wheel', event => {
  const { deltaX, deltaY, deltaMode } = event;
  if (event.ctrlKey || event.shiftKey || !event.cancelable || !deltaY || Math.abs(deltaX) > Math.abs(deltaY)) return;

  event.preventDefault();
  clearTimeout(gestureTimeout);
  gestureTimeout = setTimeout(endWheelGesture, gesturePause);

  const direction = Math.sign(deltaY);
  if (direction === lastDirection) {
    wheelTravel = 0;
    return;
  }
  if (wheelTravel && Math.sign(wheelTravel) !== direction) wheelTravel = 0;
  const multiplier = deltaMode === 1 ? 16 : deltaMode === 2 ? window.innerHeight : 1;
  wheelTravel += deltaY * multiplier;
  if (Math.abs(wheelTravel) < wheelThreshold) return;

  lastDirection = direction;
  wheelTravel = 0;
  const current = scrollTarget ?? nearestPanel();
  const next = Math.min(Math.max(current + direction, 0), panels.length - 1);
  if (next === current) return;

  scrollTarget = next;
  panels[next].scrollIntoView({ behavior: reducedMotion.matches ? 'instant' : 'smooth' });
}, { passive: false });

window.addEventListener('scroll', () => {
  if (scrollTarget !== null && Math.abs(panels[scrollTarget].getBoundingClientRect().top) < 1) {
    scrollTarget = null;
  }
}, { passive: true });

// Keyboard and touch scroll natively and may interrupt a wheel transition.
document.addEventListener('keydown', () => { scrollTarget = null; });
document.addEventListener('touchstart', () => { scrollTarget = null; }, { passive: true });
