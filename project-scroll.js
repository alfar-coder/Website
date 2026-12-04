const reel = document.querySelector('.project-reel');
const projects = [...reel.querySelectorAll('.project-screen')];
const stops = [...reel.querySelectorAll('.project-track .snap-panel')];
const panels = [document.querySelector('.intro'), ...stops];
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const wheelThreshold = 24;
const gesturePause = 180;

let scrollTarget = null;
let wheelTravel = 0;
let lastDirection = 0;
let gestureTimeout;
let renderFrame = 0;
let renderedProgress = null;
let activeProject = null;

function renderProjects() {
  renderFrame = 0;
  const first = stops[0].getBoundingClientRect();
  const distance = stops[1].getBoundingClientRect().top - first.top;
  const progress = Math.min(1, Math.max(0, -first.top / distance));
  const position = reducedMotion.matches ? Math.round(progress) : progress;
  if (position === renderedProgress) return;
  renderedProgress = position;

  const mix = position * position * (3 - 2 * position);
  reel.style.setProperty('--backdrop-mix', mix);

  const nextActive = Math.round(position);
  if (activeProject !== nextActive) {
    if (projects[activeProject]?.contains(document.activeElement)) {
      reel.focus({ preventScroll: true });
    }
    projects.forEach((project, index) => { project.inert = index !== nextActive; });
    activeProject = nextActive;
  }

  projects.forEach((project, index) => {
    const offset = index - position;
    const opacity = index === 0 ? 1 - mix : mix;
    project.style.setProperty('--card-opacity', opacity);
    project.style.setProperty('--card-visibility', opacity === 0 ? 'hidden' : 'visible');
    project.style.setProperty('--card-offset', `${offset * 64}px`);
    project.style.setProperty('--card-scale', 1 - Math.abs(offset) * 0.02);
  });
}

function queueRender() {
  if (!renderFrame) renderFrame = requestAnimationFrame(renderProjects);
}

reel.classList.add('is-ready');
renderProjects();
window.addEventListener('resize', queueRender, { passive: true });
reducedMotion.addEventListener('change', queueRender);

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
  queueRender();
  if (scrollTarget !== null && Math.abs(panels[scrollTarget].getBoundingClientRect().top) < 1) {
    scrollTarget = null;
  }
}, { passive: true });

// Keyboard and touch scroll natively and may interrupt a wheel transition.
document.addEventListener('keydown', () => { scrollTarget = null; });
document.addEventListener('touchstart', () => { scrollTarget = null; }, { passive: true });
