const viewport = document.querySelector('.profile-viewport');
const profile = viewport.querySelector('.profile');
const portrait = profile.querySelector('.portrait');
const identityCopy = document.querySelector('.identity-copy');
const expanders = [...profile.querySelectorAll('.expander')];
const layoutItems = [portrait, identityCopy, ...expanders];
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const compact = matchMedia('(max-width: 859px)');
const appearances = ['light', 'dark', 'borderless', 'editorial'];

const splash = document.querySelector('.brand-splash');

function dismissSplash() {
  splash.hidden = true;
  document.removeEventListener('keydown', skipSplash);
}

function skipSplash(event) {
  if (event.key === 'Escape' || event.key === 'Tab') dismissSplash();
}

splash.addEventListener('click', dismissSplash);
splash.addEventListener('animationend', event => {
  if (event.target === splash) dismissSplash();
});
document.addEventListener('keydown', skipSplash);

let layoutAnimations = [];
let active;
let activationMode;
let closeTimer;
let swipeStart;
let lastSwipe = -Infinity;
let wheelTravel = 0;
let wheelTime = 0;
let waitForPointerMove = false;

function setStacked(stacked, animate = true) {
  if (active || profile.dataset.appearance === 'editorial' || profile.classList.contains('is-stacked') === stacked) return;

  const first = animate && !reducedMotion.matches ? layoutItems.map(item => ({
    rect: item.getBoundingClientRect(),
    opacity: getComputedStyle(item).opacity,
  })) : null;
  layoutAnimations.forEach(animation => animation.cancel());

  if (!stacked && identityCopy.contains(document.activeElement)) portrait.focus({ preventScroll: true });
  profile.classList.toggle('is-stacked', stacked);
  identityCopy.inert = !stacked;

  if (!first) return;
  layoutAnimations = layoutItems.map((item, index) => {
    const last = item.getBoundingClientRect();
    const { rect, opacity } = first[index];
    return item.animate([
      { transform: `translate(${rect.x - last.x}px, ${rect.y - last.y}px)`, opacity },
      { transform: 'translate(0, 0)', opacity: getComputedStyle(item).opacity },
    ], { duration: 360, easing: 'cubic-bezier(.22, 1, .36, 1)' });
  });
}

portrait.addEventListener('click', event => {
  const next = (appearances.indexOf(profile.dataset.appearance) + 1) % appearances.length;
  const appearance = appearances[next];
  const label = `Switch to ${appearances[(next + 1) % appearances.length]} style`;

  waitForPointerMove = event.detail > 0;
  closeExpansion();
  setStacked(false, false);
  profile.dataset.appearance = appearance;
  portrait.setAttribute('aria-label', label);
  portrait.title = label;
  if (appearance === 'dark') openExpansion(expanders[0], 'press');
});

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
  if (active || profile.dataset.appearance === 'editorial' || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
  if (forwardKeys.includes(event.key) || backKeys.includes(event.key)) {
    event.preventDefault();
    setStacked(forwardKeys.includes(event.key));
  }
});

function sizeExpansion(item) {
  const content = item.querySelector('.expander-content');
  if (profile.dataset.appearance === 'editorial') {
    item.style.setProperty('--expanded-height', `${content.offsetHeight}px`);
    return;
  }

  const { top, left, width } = item.getBoundingClientRect();
  const circleHeight = item.querySelector('.panel-trigger').offsetHeight;
  const expandedHeight = content.offsetHeight + 2;
  const expandedWidth = content.offsetWidth + 2;
  const stacked = profile.classList.contains('is-stacked');
  const compactDark = compact.matches && profile.dataset.appearance === 'dark' && !stacked;
  const center = compactDark ? innerWidth / 2 : left + width / 2;
  const targetLeft = Math.min(Math.max(center - expandedWidth / 2, 16), innerWidth - expandedWidth - 16);
  const alignedTop = stacked ? top : top + (circleHeight - expandedHeight) / 2;
  const targetTop = compactDark ? top : Math.max(16, Math.min(alignedTop, innerHeight - expandedHeight - 16));

  item.style.setProperty('--expanded-height', `${expandedHeight}px`);
  item.style.setProperty('--expanded-x', `${targetLeft + expandedWidth / 2 - center}px`);
  item.style.setProperty('--expanded-y', `${targetTop - top}px`);
}

function closeExpansion(restoreFocus = false) {
  clearTimeout(closeTimer);
  if (!active) return;

  const item = active;
  const trigger = item.querySelector('.panel-trigger');
  item.classList.remove('is-open');
  trigger.setAttribute('aria-expanded', 'false');
  if (restoreFocus) trigger.focus({ preventScroll: true });
  item.querySelector('.expander-content').inert = true;
  active = undefined;
}

function openExpansion(item, mode) {
  if (active === item && activationMode !== 'hover') return;
  clearTimeout(closeTimer);
  if (active !== item) {
    closeExpansion();
    sizeExpansion(item);
    item.classList.add('is-open');
    item.querySelector('.panel-trigger').setAttribute('aria-expanded', 'true');
    item.querySelector('.expander-content').inert = false;
    active = item;
  }
  activationMode = mode;
}

function hoverExpansion(item, event) {
  if (event.pointerType !== 'mouse' || swipeStart || waitForPointerMove) return;
  if (active && active !== item && active.contains(document.activeElement)) return;
  openExpansion(item, 'hover');
}

viewport.addEventListener('pointermove', event => {
  if (!waitForPointerMove || event.pointerType !== 'mouse') return;
  waitForPointerMove = false;
  const item = event.target.closest('.expander');
  if (item) hoverExpansion(item, event);
});

for (const item of expanders) {
  const trigger = item.querySelector('.panel-trigger');

  item.addEventListener('pointerenter', event => hoverExpansion(item, event));

  item.addEventListener('pointerleave', event => {
    if (event.pointerType !== 'mouse' || active !== item || activationMode !== 'hover') return;
    closeTimer = setTimeout(() => {
      if (active === item && !item.contains(document.activeElement)) closeExpansion();
    }, 100);
  });

  trigger.addEventListener('click', event => {
    if (active === item) {
      if (!event.detail || activationMode !== 'hover') closeExpansion();
      return;
    }
    openExpansion(item, 'press');
  });

  item.addEventListener('focusout', event => {
    if (active === item && !item.contains(event.relatedTarget) && !item.matches(':hover')) {
      closeExpansion();
    }
  });
}

document.addEventListener('pointerdown', event => {
  if (active && !active.contains(event.target) && !event.target.closest('.profile-button')) closeExpansion();
});

window.addEventListener('keydown', event => {
  if (event.key !== 'Escape' || !active) return;
  event.preventDefault();
  closeExpansion(active.contains(document.activeElement));
});

window.addEventListener('resize', () => { if (active) sizeExpansion(active); });
document.fonts.ready.then(() => { if (active) sizeExpansion(active); });
reducedMotion.addEventListener('change', () => {
  if (reducedMotion.matches) layoutAnimations.forEach(animation => animation.cancel());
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
