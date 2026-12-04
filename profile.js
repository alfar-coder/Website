const viewport = document.querySelector('.profile-viewport');
const profile = viewport.querySelector('.profile');
const portrait = profile.querySelector('.portrait');
const identityCopy = document.querySelector('.identity-copy');
const triggers = [...profile.querySelectorAll('.panel-trigger')];
const layoutItems = [portrait, identityCopy, ...triggers];
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

const panel = document.querySelector('.profile-panel');
const panelInner = panel.querySelector('.panel-inner');
const panelTitle = panel.querySelector('#panel-title');
const closeButton = panel.querySelector('.panel-close');
const panels = [...panel.querySelectorAll('.panel-content')];

let layoutAnimations = [];
let panelAnimations = [];
let opener;
let closing = false;
let swipeStart;
let lastSwipe = -Infinity;
let wheelTravel = 0;
let wheelTime = 0;

function setStacked(stacked) {
  if (panel.open || profile.classList.contains('is-stacked') === stacked) return;

  const first = layoutItems.map(item => ({
    rect: item.getBoundingClientRect(),
    opacity: getComputedStyle(item).opacity,
  }));
  layoutAnimations.forEach(animation => animation.cancel());

  if (!stacked && identityCopy.contains(document.activeElement)) portrait.focus({ preventScroll: true });
  profile.classList.toggle('is-stacked', stacked);
  portrait.setAttribute('aria-expanded', String(stacked));
  portrait.setAttribute('aria-label', stacked ? 'Hide profile' : 'Show profile');
  identityCopy.inert = !stacked;

  if (reducedMotion.matches) return;
  layoutAnimations = layoutItems.map((item, index) => {
    const last = item.getBoundingClientRect();
    const { rect, opacity } = first[index];
    return item.animate([
      { transform: `translate(${rect.x - last.x}px, ${rect.y - last.y}px)`, opacity },
      { transform: 'translate(0, 0)', opacity: getComputedStyle(item).opacity },
    ], { duration: 360, easing: 'cubic-bezier(.22, 1, .36, 1)' });
  });
}

portrait.addEventListener('click', () => setStacked(!profile.classList.contains('is-stacked')));

viewport.addEventListener('pointerdown', event => {
  if (!event.isPrimary || event.button !== 0) return;
  swipeStart = { id: event.pointerId, x: event.clientX, y: event.clientY };
});

viewport.addEventListener('pointerup', event => {
  if (swipeStart?.id !== event.pointerId) return;
  const dx = event.clientX - swipeStart.x;
  const dy = event.clientY - swipeStart.y;
  swipeStart = undefined;
  if (Math.abs(dx) < 45 || Math.abs(dx) <= 1.25 * Math.abs(dy)) return;

  lastSwipe = performance.now();
  setStacked(dx < 0);
});

viewport.addEventListener('pointercancel', () => { swipeStart = undefined; });
viewport.addEventListener('click', event => {
  if (event.detail && performance.now() - lastSwipe < 220) {
    event.preventDefault();
    event.stopPropagation();
  }
}, { capture: true });

viewport.addEventListener('wheel', event => {
  if (event.ctrlKey || event.metaKey) return;
  const delta = Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : event.deltaY;
  if (event.timeStamp - wheelTime > 180 || Math.sign(delta) !== Math.sign(wheelTravel)) wheelTravel = 0;
  wheelTime = event.timeStamp;
  wheelTravel += delta * (event.deltaMode === 0 ? 1 : 16);

  if (Math.abs(wheelTravel) >= 24) {
    setStacked(wheelTravel > 0);
    wheelTravel = 0;
  }
}, { passive: true });

const forwardKeys = ['ArrowRight', 'ArrowDown', 'PageDown'];
const backKeys = ['ArrowLeft', 'ArrowUp', 'PageUp'];
window.addEventListener('keydown', event => {
  if (panel.open || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
  if (forwardKeys.includes(event.key) || backKeys.includes(event.key)) {
    event.preventDefault();
    setStacked(forwardKeys.includes(event.key));
  }
});

function positionPanel() {
  panel.style.removeProperty('--panel-inner-width');
  const { width, height } = panel.getBoundingClientRect();
  panel.style.setProperty('--panel-inner-width', `${panel.clientWidth}px`);

  const first = triggers[0].getBoundingClientRect();
  const last = triggers[1].getBoundingClientRect();
  const groupCenter = (first.left + last.right) / 2;
  const left = Math.min(Math.max(groupCenter - width / 2, 16), innerWidth - width - 16);
  const top = Math.min(Math.max(opener.getBoundingClientRect().top, 16), innerHeight - height - 16);

  panel.style.setProperty('--panel-left', `${left}px`);
  panel.style.setProperty('--panel-top', `${top}px`);
  return panel.getBoundingClientRect();
}

function animatePanel(start, end, direction = 'normal') {
  const shape = panel.animate([
    {
      transform: `translate(${start.x - end.x}px, ${start.y - end.y}px)`,
      width: `${start.width}px`,
      height: `${start.height}px`,
      borderRadius: '999px',
      boxShadow: '0 0 0 transparent',
    },
    {
      transform: 'translate(0, 0)',
      width: `${end.width}px`,
      height: `${end.height}px`,
      borderRadius: '26px',
      boxShadow: '0 10px 45px rgb(0 0 0 / 7%)',
    },
  ], { duration: 300, easing: 'cubic-bezier(.22, 1, .36, 1)', fill: 'both', direction });

  const content = panelInner.animate([
    { opacity: 0, transform: 'translateY(6px)', offset: 0 },
    { opacity: 0, transform: 'translateY(6px)', offset: 0.21 },
    { opacity: 1, transform: 'translateY(0)', offset: 0.83 },
    { opacity: 1, transform: 'translateY(0)', offset: 1 },
  ], { duration: 300, fill: 'both', direction });
  return [shape, content];
}

function openPanel(trigger) {
  if (panel.open) return;
  opener = trigger;
  const start = trigger.getBoundingClientRect();
  panelTitle.textContent = trigger.textContent;
  panels.forEach(content => { content.hidden = content.id !== 'panel-' + trigger.dataset.panel; });
  trigger.setAttribute('aria-expanded', 'true');
  profile.classList.add('has-panel');
  panel.showModal();

  const end = positionPanel();
  if (!reducedMotion.matches) panelAnimations = animatePanel(start, end);
}

function finishClose() {
  panelAnimations.forEach(animation => animation.cancel());
  panelAnimations = [];
  profile.classList.remove('has-panel');
  panel.close();
  opener.setAttribute('aria-expanded', 'false');
  opener.focus({ preventScroll: true });
  opener = undefined;
  closing = false;
}

async function closePanel() {
  if (!panel.open || closing) return;
  closing = true;
  if (reducedMotion.matches) {
    finishClose();
    return;
  }

  if (panelAnimations.length) panelAnimations.forEach(animation => animation.reverse());
  else panelAnimations = animatePanel(opener.getBoundingClientRect(), panel.getBoundingClientRect(), 'reverse');
  await Promise.allSettled(panelAnimations.map(animation => animation.finished));
  finishClose();
}

triggers.forEach(trigger => trigger.addEventListener('click', () => openPanel(trigger)));
closeButton.addEventListener('click', closePanel);
panel.addEventListener('cancel', event => {
  event.preventDefault();
  closePanel();
});
panel.addEventListener('click', event => {
  if (event.target === panel && !panelInner.contains(event.target)) closePanel();
});

window.addEventListener('resize', () => {
  if (!panel.open || closing) return;
  panelAnimations.forEach(animation => animation.cancel());
  panelAnimations = [];
  positionPanel();
});

reducedMotion.addEventListener('change', () => {
  if (!reducedMotion.matches) return;
  layoutAnimations.forEach(animation => animation.cancel());
  if (!closing) {
    panelAnimations.forEach(animation => animation.cancel());
    panelAnimations = [];
  }
});

const email = document.querySelector('[data-email]');
const emailValue = email.querySelector('.email-value');
let copiedTimeout;
email.addEventListener('click', async () => {
  const address = email.dataset.email;
  try {
    await navigator.clipboard.writeText(address);
    emailValue.textContent = 'Copied';
    clearTimeout(copiedTimeout);
    copiedTimeout = setTimeout(() => { emailValue.textContent = address; }, 1600);
  } catch {
    window.location.href = 'mailto:' + address;
  }
});
