const anchor = document.querySelector('.anchor');
const magnet = anchor.querySelector('button');
const folder = document.querySelector('#folder');
const viewer = folder.querySelector('.viewer');
const media = folder.querySelector('.media');
const shots = [...media.children];
const label = folder.querySelector('.controls span');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');

// Measure from the stationary anchor so the moving button never feeds back into the spring.
let x = 0, y = 0, vx = 0, vy = 0, tx = 0, ty = 0, frame, last;
function spring(now) {
  const dt = Math.min((now - last) / 1000, .032);
  last = now;
  const decay = Math.exp(-22 * dt);
  vx = vx * decay + (tx - x) * (1 - decay) * 16;
  vy = vy * decay + (ty - y) * (1 - decay) * 16;
  x += vx * dt;
  y += vy * dt;
  const stretch = Math.min(.65, Math.hypot(x, y) / 42);
  magnet.style.setProperty('--offset', 'translate(' + x + 'px,' + y + 'px)');
  magnet.style.setProperty('--pull', 'rotate(' + Math.atan2(y,x) + 'rad) scale(' +
    (1 + stretch) + ',' + (1 - stretch * .32) + ')');
  frame = Math.hypot(tx-x, ty-y, vx, vy) > .03 ? requestAnimationFrame(spring) : 0;
}
function aim(a = 0, b = 0) {
  tx = a;
  ty = b;
  if (!frame && (x !== tx || y !== ty)) {
    last = performance.now();
    frame = requestAnimationFrame(spring);
  }
}
window.addEventListener('pointermove', e => {
  if (folder.open || e.pointerType === 'touch' || reduced.matches) return aim();
  const rect = anchor.getBoundingClientRect();
  const dx = e.clientX - rect.left - rect.width / 2;
  const dy = e.clientY - rect.top - rect.height / 2;
  const t = Math.min(1, Math.max(0, (Math.hypot(dx,dy) - 22) / 78));
  const pull = .72 * (1 - t*t*(3 - 2*t));
  aim(dx * pull, dy * pull);
});
document.documentElement.addEventListener('pointerleave', () => aim());
window.addEventListener('blur', () => aim());

let index = 0;
function play() {
  const shot = shots[index];
  if (shot instanceof HTMLVideoElement) shot.play().catch(() => { shot.controls = true; });
}
function step(direction) {
  const old = shots[index];
  if (old instanceof HTMLVideoElement) old.pause();
  old.hidden = true;
  index = (index + direction + shots.length) % shots.length;
  const next = shots[index];
  next.hidden = false;
  label.textContent = next.dataset.title;
  play();
  if (!reduced.matches) next.animate([
    {opacity: 0, transform: 'translateX(' + direction * 16 + 'px) scale(.97)'},
    {opacity: 1, transform: 'none'}
  ], {duration: 320, easing: 'cubic-bezier(.2,.75,.25,1)'});
}

async function morph(opening) {
  if (folder.classList.contains('leaving')) return;
  const from = anchor.getBoundingClientRect();
  folder.className = opening ? 'entering' : 'leaving';
  if (opening) {
    folder.showModal();
    aim();
    play();
  }
  const box = folder.getBoundingClientRect();
  const dx = (opening ? x : 0) + from.left + from.width/2 - box.left - box.width/2;
  const dy = (opening ? y : 0) + from.top + from.height/2 - box.top - box.height/2;
  const duration = reduced.matches ? 0 : opening ? 540 : 370;
  const opts = {duration, easing:'cubic-bezier(.22,.82,.22,1)', fill:'both'};
  const circle = {
    transform: 'translate('+dx+'px,'+dy+'px) scale('+32/box.width+','+32/box.height+')',
    borderRadius: '50%'
  };
  const panel = {transform:'none', borderRadius:getComputedStyle(folder).borderRadius};
  if (opening) folder.className = '';
  const shell = folder.animate(opening ? [circle,panel] : [panel,circle], opts);
  const content = viewer.animate({opacity: opening ? [0,1] : [1,0]}, {...opts,
    duration: duration * (opening ? .52 : .23), delay: opening ? duration * .48 : 0});
  await shell.finished;
  if (opening && folder.classList.contains("leaving")) {
    shell.cancel();
    content.cancel();
    return;
  }
  if (!opening) {
    media.querySelector('video').pause();
    folder.close();
    magnet.focus({preventScroll:true});
  }
  shell.cancel();
  content.cancel();
  folder.className = '';
}
magnet.onclick = () => morph(true);
folder.querySelector('.close').onclick = () => morph(false);
folder.oncancel = e => { e.preventDefault(); morph(false); };
folder.onclick = e => { if (e.target === folder) morph(false); };
folder.onkeydown = e => {
  if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') step(e.key === 'ArrowRight' ? 1 : -1);
};
folder.querySelector('.controls button:first-child').onclick = () => step(-1);
folder.querySelector('.controls button:last-child').onclick = () => step(1);
let start;
media.onpointerdown = e => { start = e.clientX; };
media.onpointerup = e => {
  if (start != null && !e.target.controls) step(e.clientX - start > 30 ? -1 : 1);
  start = null;
};
