const opener = document.querySelector('.open-work');
const folder = document.querySelector('#folder');
const shellPanel = folder.querySelector('.panel');
const home = folder.querySelector('.home');
const portrait = document.querySelector('.portrait');
const viewer = folder.querySelector('.viewer');
const media = folder.querySelector('.media');
const shots = [...media.children];
const label = folder.querySelector('.project');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');

let index = 0;
function videoFor(shot) {
  return shot.matches('video') ? shot : shot.querySelector('video');
}
function play() {
  const video = videoFor(shots[index]);
  video?.play().catch(error => {
    if (error.name !== 'AbortError') video.controls = true;
  });
}
function updateLabel(title, direction) {
  const width = label.offsetWidth;
  const text = label.firstElementChild;
  text.textContent = title;
  if (reduced.matches) return;
  label.animate([{width:width+'px'}, {width:label.offsetWidth+'px'}],
    {duration: 320, easing:'cubic-bezier(.2,.8,.2,1)'});
  text.animate([{opacity:0,filter:'blur(4px)',transform:'translateY('+direction*9+'px)'},
    {opacity:1,filter:'blur(0)',transform:'none'}],{duration:280,easing:'ease-out'});
}

let leaving;
function step(direction) {
  leaving?.finish();
  const old = shots[index];
  videoFor(old)?.pause();
  index = (index + direction + shots.length) % shots.length;
  const next = shots[index];
  next.hidden = false;
  if (next.dataset.title !== old.dataset.title) updateLabel(next.dataset.title, direction);
  play();
  if (reduced.matches) {
    old.hidden = true;
    return;
  }
  const style = getComputedStyle(old);
  const from = {transform:style.transform, opacity:style.opacity, filter:style.filter};
  old.getAnimations().forEach(a => a.cancel());
  const forward = direction > 0;
  const near = 'scale(1.055)', far = 'scale(.91)';
  old.style.zIndex = '1';
  old.setAttribute('aria-hidden','true');
  const exit = old.animate([from, {
    opacity:0, transform:forward ? near : far, filter:'blur(3.75px)'
  }], {duration:old.matches('.motion-phone, .trim-pair, img[data-title="Optivolt"]') ? 75 : 125, easing:'ease-out',fill:'forwards'});
  const finish = () => {
    if (leaving?.finish !== finish) return;
    leaving = null;
    old.hidden = true;
    old.style.zIndex = '';
    old.removeAttribute('aria-hidden');
    exit.cancel();
  };
  leaving = {finish};
  exit.onfinish = finish;
  next.animate([
    {transform:forward ? far : near, opacity:1-Number(from.opacity), filter:'blur(5px)', easing:'cubic-bezier(.19,.66,.3,1)'},
    {opacity:1, offset:.38},
    {opacity:1, transform:forward ? 'scale(1.009)' : 'scale(.993)', filter:'blur(0px)', offset:.57, easing:'cubic-bezier(.3,0,.25,1)'},
    {transform:'none', opacity:1, filter:'blur(0px)'}
  ], {duration:340, easing:'linear'});
}

let lastWheel = 0, travel = 0, locked = false;
folder.addEventListener('wheel', event => {
  if (event.ctrlKey || event.metaKey || !event.deltaY || Math.abs(event.deltaX)>Math.abs(event.deltaY)) return;
  event.preventDefault();
  const now = performance.now();
  const delta = event.deltaY * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? innerHeight : 1);
  if (now-lastWheel > 160 || delta*travel < 0) {
    locked = false;
    travel = 0;
  }
  lastWheel = now;
  if (locked) return;
  travel += delta;
  if (Math.abs(travel) >= 20) {
    locked = true;
    step(Math.sign(travel));
  }
}, {passive:false});

async function morph(opening) {
  if (folder.classList.contains('leaving')) return;
  const origin = opener.getBoundingClientRect();
  folder.className = opening ? 'entering' : 'leaving';
  if (opening) {
    home.append(portrait);
    folder.showModal();
    folder.focus({preventScroll:true});
    play();
  }
  const box = folder.getBoundingClientRect();
  const dx = origin.left + origin.width/2 - box.left - box.width/2;
  const dy = origin.top + origin.height/2 - box.top - box.height/2;
  const duration = reduced.matches ? 0 : opening ? 540 : 370;
  const opts = {duration, easing:'cubic-bezier(.22,.82,.22,1)', fill:'both'};
  const circle = {
    transform: 'translate('+dx+'px,'+dy+'px) scale('+origin.width/box.width+','+origin.height/box.height+')',
    borderRadius: '50%'
  };
  const panel = {transform:'none', borderRadius:getComputedStyle(shellPanel).borderRadius};
  if (opening) folder.className = '';
  const target = home.getBoundingClientRect();
  const atIntro = {transform: 'translateY(' + (origin.top + origin.height/2 - target.top - target.height/2) +
    'px) scale(' + origin.width/target.width + ')'};
  const atTop = {transform:'none'};
  const flight = home.animate(opening ? [atIntro,atTop] : [atTop,atIntro], opts);
  const shell = shellPanel.animate(opening ? [circle,panel] : [panel,circle], opts);
  const content = viewer.animate({opacity: opening ? [0,1] : [1,0]}, {...opts,
    duration: duration * (opening ? .52 : .23), delay: opening ? duration * .48 : 0});
  await shell.finished;
  flight.cancel();
  if (opening && folder.classList.contains("leaving")) {
    shell.cancel();
    content.cancel();
    return;
  }
  if (!opening) {
    videoFor(shots[index])?.pause();
    opener.append(portrait);
    folder.close();
    opener.focus({preventScroll:true});
  }
  shell.cancel();
  content.cancel();
  folder.className = '';
}
opener.onclick = () => morph(true);
home.onclick = () => morph(false);
folder.oncancel = e => { e.preventDefault(); morph(false); };
folder.onclick = e => { if (e.target === folder) morph(false); };
folder.onkeydown = e => {
  if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
  e.preventDefault();
  folder.focus({preventScroll: true});
  step(e.key === 'ArrowRight' ? 1 : -1);
};
// Use the dominant axis, and consume the synthetic click after a drag.
let gesture;
let swiped = false;
folder.addEventListener('pointerdown', e => {
  gesture = null;
  swiped = false;
  if (!e.isPrimary || e.button !== 0 || e.target.controls) return;
  gesture = {id:e.pointerId, x:e.clientX, y:e.clientY};
  if (media.contains(e.target)) e.target.setPointerCapture(e.pointerId);
});
folder.addEventListener('pointercancel', () => { gesture = null; });
folder.addEventListener('pointerup', e => {
  if (!gesture || gesture.id !== e.pointerId) return;
  const dx = e.clientX - gesture.x;
  const dy = e.clientY - gesture.y;
  gesture = null;
  const travel = Math.abs(dy) > Math.abs(dx) ? dy : dx;
  swiped = Math.abs(travel) > 10;
  if (Math.abs(travel) >= 30) step(travel < 0 ? 1 : -1);
});
folder.addEventListener('click', e => {
  if (swiped && e.detail) {
    e.stopImmediatePropagation();
    e.preventDefault();
    swiped = false;
  }
}, true);
media.onclick = e => {
  if (e.target === media) morph(false);
  else if (!e.target.controls) step(e.clientX < innerWidth / 2 ? -1 : 1);
};
