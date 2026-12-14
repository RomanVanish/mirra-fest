'use strict';
const album = document.getElementById('album');
const viewer = document.getElementById('viewer');
const stage = document.getElementById('stage');
const save = document.getElementById('save');
const positionText = document.getElementById('position');
const base = 'img/gallery/';
const fromDisk = location.protocol === 'file:';
if(fromDisk){
  save.target = '_blank';
  save.rel = 'noopener';
  save.removeAttribute('download');
  save.title = 'Открыть файл в новой вкладке для сохранения';
  save.setAttribute('aria-label',save.title);
  save.lastChild.textContent = 'Открыть файл';
  save.firstElementChild.innerHTML = '<path d="M13 4h7v7m0-7L10 14m-1-9H4v15h15v-5"/>';
}
history.scrollRestoration = 'manual';
const ratios = photos.map(([,w,h]) => w/h);
document.getElementById('total').textContent = photos.length + ' фото';
let current = 0;
const tiles = photos.map(([file,w,h], i) => {
  const link = document.createElement('a');
  link.href = base + file;
  link.className = 'tile';
  link.style.flex = ratios[i] + ' 1 0%';
  link.setAttribute('aria-haspopup','dialog');
  const img = new Image(w,h);
  img.alt = 'Фотография ' + (i+1) + ' с фестиваля «От Страха к Любви»';
  img.loading = i < 3 ? 'eager' : 'lazy';
  img.decoding = 'async';
  img.src = base + 'thumb/' + file;
  link.append(img);
  link.addEventListener('click', event => {
    if(event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    show(i);
    viewer.showModal();
    history.pushState({viewer:true}, '', '#photo-' + (i+1));
  });
  return link;
});

// Подбираем границы рядов по пропорциям снимков, сохраняя порядок и весь кадр.
let lastWidth = 0;
function layout(){
  const width = album.clientWidth;
  if(!width || width === lastWidth) return;
  lastWidth = width;
  const focus = document.activeElement;
  const gap = parseFloat(getComputedStyle(album).gap);
  const target = width < 550 ? width * .50 : width < 940 ? width * .32 : width * .222;
  const cost = [], end = [];
  cost[photos.length] = 0;
  for(let i=photos.length-1;i>=0;i--){
    cost[i] = Infinity;
    let sum = 0;
    for(let j=i;j<Math.min(photos.length,i+8);j++){
      sum += ratios[j];
      const height = (width-gap*(j-i))/sum;
      const score = Math.log(height/target)**2 + cost[j+1];
      if(score < cost[i]){cost[i]=score; end[i]=j+1;}
    }
  }
  // На широком экране три фотографии с обложки открывают альбом одним рядом.
  if(width >= 900) end[0] = 3;
  const rows = document.createDocumentFragment();
  for(let i=0;i<photos.length;i=end[i]){
    const row = document.createElement('div');
    row.className = 'row';
    row.append(...tiles.slice(i,end[i]));
    rows.append(row);
  }
  album.replaceChildren(rows);
  if(tiles.includes(focus)) focus.focus({preventScroll:true});
}
layout();
new ResizeObserver(layout).observe(album);

function show(index){
  current = (index + photos.length) % photos.length;
  const file = photos[current][0];
  positionText.textContent = (current+1) + ' / ' + photos.length;
  save.href = base + file;
  if(!fromDisk) save.download = file;
  const preview = new Image();
  preview.alt = tiles[current].firstChild.alt;
  preview.src = base + 'thumb/' + file;
  stage.replaceChildren(preview);
  const full = new Image();
  full.alt = preview.alt;
  full.onload = () => preview.replaceWith(full);
  full.onerror = () => {
    if(stage.contains(preview)) positionText.textContent += ' · Превью';
  };
  full.src = base + file;
}
function step(offset){
  show(current + offset);
  history.replaceState(history.state, '', '#photo-' + (current+1));
}
function closeViewer(){
  if(history.state?.viewer) history.back();
  else {
    history.replaceState(null, '', location.pathname + location.search);
    syncViewer();
  }
}
function syncViewer(){
  const match = /^#photo-(\d+)$/.exec(location.hash);
  if(match && +match[1] > 0 && +match[1] <= photos.length){
    show(+match[1] - 1);
    if(!viewer.open) viewer.showModal();
  } else if(viewer.open){
    viewer.close();
    stage.replaceChildren();
    tiles[current].focus({preventScroll:true});
    requestAnimationFrame(() => tiles[current].scrollIntoView({block:'nearest'}));
  }
}
window.addEventListener('popstate',syncViewer);
syncViewer();
document.getElementById('close').onclick = closeViewer;
document.getElementById('next').onclick = () => step(1);
document.getElementById('prev').onclick = () => step(-1);
viewer.addEventListener('cancel',e => {e.preventDefault(); closeViewer();});
viewer.addEventListener('keydown',e => {
  if(e.altKey || e.ctrlKey || e.metaKey) return;
  if(e.key==='ArrowRight') step(1);
  if(e.key==='ArrowLeft') step(-1);
});
let start;
stage.addEventListener('touchstart',e => {
  start = e.touches.length===1 ? e.touches[0] : null;
},{passive:true});
stage.addEventListener('touchcancel',() => {start=null;});
stage.addEventListener('touchend',e => {
  if(!start) return;
  const dx = e.changedTouches[0].clientX - start.clientX;
  const dy = e.changedTouches[0].clientY - start.clientY;
  start = null;
  if(window.visualViewport?.scale > 1.05) return;
  if(Math.abs(dx)>44 && Math.abs(dx)>1.5*Math.abs(dy)) step(dx<0 ? 1 : -1);
},{passive:true});
