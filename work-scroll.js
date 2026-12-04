const work = document.querySelector('.work');
const frame = work.querySelector('.work-frame');
const slides = [...frame.querySelectorAll('.work-slide')];
const motion = matchMedia('(prefers-reduced-motion: reduce)');
const track = document.createElement('div');
track.className = 'work-scroll-track';
track.setAttribute('aria-hidden', 'true');

const stops = slides.map(() => {
  const stop = document.createElement('div');
  stop.className = 'work-stop';
  return stop;
});

track.append(...stops);
work.append(track);

let activeIndex;
let scrollTarget;
let renderFrame;
let wheelDirection = 0;
let wheelDistance = 0;
let wheelTimer;
const playingOnRequest = new Set();
const pausedOnRequest = new Set();

function syncPlayback() {
  slides.forEach((slide, index) => {
    const video = slide.querySelector('video');
    if (!video) return;

    const shouldPlay = index === activeIndex && !document.hidden
      && !pausedOnRequest.has(video) && (!motion.matches || playingOnRequest.has(video));

    if (shouldPlay) video.play().catch(() => {});
    else video.pause();
  });
}

for (const video of frame.querySelectorAll('video')) {
  const toggle = document.createElement('button');
  toggle.type = 'button';
  toggle.className = 'video-toggle';
  const updateToggle = () => { toggle.textContent = video.paused ? 'Play video' : 'Pause video'; };
  updateToggle();
  video.addEventListener('play', updateToggle);
  video.addEventListener('pause', updateToggle);
  toggle.addEventListener('click', () => {
    if (video.paused) {
      playingOnRequest.add(video);
      pausedOnRequest.delete(video);
    } else {
      playingOnRequest.delete(video);
      pausedOnRequest.add(video);
    }
    syncPlayback();
  });
  video.removeAttribute('controls');
  video.after(toggle);
}

function render() {
  renderFrame = undefined;
  const height = stops[0].getBoundingClientRect().height;
  const position = -track.getBoundingClientRect().top / height;
  const index = Math.min(Math.max(Math.round(position), 0), slides.length - 1);

  if (scrollTarget !== undefined && Math.abs(position - scrollTarget) * height < 1) {
    scrollTarget = undefined;
  }
  if (activeIndex === index) return;

  if (slides[activeIndex]?.contains(document.activeElement)) frame.focus({ preventScroll: true });
  slides[activeIndex]?.classList.remove('is-active');
  slides[index].classList.add('is-active');
  activeIndex = index;
  syncPlayback();
}

function queueRender() {
  if (renderFrame === undefined) renderFrame = requestAnimationFrame(render);
}

function step(direction) {
  const current = scrollTarget ?? activeIndex;
  const next = Math.min(Math.max(current + direction, 0), stops.length - 1);
  if (next === current) return;
  scrollTarget = next;
  stops[next].scrollIntoView({ behavior: motion.matches ? 'instant' : 'smooth' });
}

window.addEventListener('wheel', event => {
  const { deltaY, deltaX, deltaMode } = event;
  if (event.ctrlKey || event.shiftKey || !event.cancelable || !deltaY || Math.abs(deltaX) > Math.abs(deltaY)) return;

  event.preventDefault();
  clearTimeout(wheelTimer);
  wheelTimer = setTimeout(() => { wheelDirection = 0; wheelDistance = 0; }, 180);

  const direction = Math.sign(deltaY);
  if (direction === wheelDirection) return;
  if (Math.sign(wheelDistance) !== direction) wheelDistance = 0;
  const multiplier = deltaMode === 1 ? 16 : deltaMode === 2 ? window.innerHeight : 1;
  wheelDistance += deltaY * multiplier;
  if (Math.abs(wheelDistance) < 24) return;

  wheelDirection = direction;
  wheelDistance = 0;
  step(direction);
}, { passive: false });

const keyDirections = { ArrowDown: 1, PageDown: 1, ArrowUp: -1, PageUp: -1 };
window.addEventListener('keydown', event => {
  if (event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
  const direction = keyDirections[event.key];
  if (direction) {
    event.preventDefault();
    step(direction);
  } else if (event.key === 'Home' || event.key === 'End') {
    scrollTarget = undefined;
  }
});

window.addEventListener('touchstart', () => { scrollTarget = undefined; }, { passive: true });
window.addEventListener('scroll', queueRender, { passive: true });
window.addEventListener('resize', () => { scrollTarget = undefined; queueRender(); }, { passive: true });
document.addEventListener('visibilitychange', syncPlayback);
motion.addEventListener('change', syncPlayback);

work.classList.add('is-ready');
render();
