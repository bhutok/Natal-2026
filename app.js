const $=id=>document.getElementById(id), XMAS=new Date(2026,11,25), two=n=>String(n).padStart(2,'0');
const wishes=["Damai Natal memenuhi rumahmu.","Semoga sehat selalu, kamu dan keluarga.","Semoga rezekimu lancar di tahun baru.","Terima kasih sudah jadi bagian cerita tahun ini.","Semoga harapanmu satu per satu terwujud.","Selamat Natal dan Tahun Baru 2027!"];
const C={pink:'#ff4f6d',yellow:'#ffd23f',green:'#3ee08f',cyan:'#4fd2f2',cream:'#f6f0dc',panel:'#2b2870',deep:'#0a0822',wood:'#a8663c'};
let playing=false,tab='home';

/* ikon pixel gambar sendiri (font pixel tidak punya glyph ♪ ▶ ▲, jadi dulu tampil miring) */
const ICONS={
 play:['X....','XX...','XXX..','XXXX.','XXXXX','XXXX.','XXX..','XX...','X....'],
 pause:['XX.XX','XX.XX','XX.XX','XX.XX','XX.XX','XX.XX','XX.XX'],
 next:['X...X..','XX..XX.','XXX.XXX','XX..XX.','X...X..'],
 prev:['..X...X','.XX..XX','XXX.XXX','.XX..XX','..X...X'],
 note:['..XXXXXX','..XXXXXX','..X....X','..X....X','..X....X','XXX..XXX','XXX..XXX']
};
function icon(name,scale=2){
  const g=ICONS[name],w=g[0].length,h=g.length,NS='http://www.w3.org/2000/svg';
  let d='';g.forEach((row,y)=>[...row].forEach((c,x)=>{if(c==='X')d+='M'+x+' '+y+'h1v1h-1z'}));
  const svg=document.createElementNS(NS,'svg'),p=document.createElementNS(NS,'path');
  svg.setAttribute('viewBox','0 0 '+w+' '+h);svg.setAttribute('width',w*scale);svg.setAttribute('height',h*scale);
  svg.setAttribute('aria-hidden','true');svg.setAttribute('class','ico');p.setAttribute('d',d);svg.append(p);return svg;
}
$('prev').append(icon('prev',3));$('next').append(icon('next',3));

/* hitung mundur */
function set(id,v){const e=$(id);if(e.textContent!==v){e.textContent=v;e.classList.remove('pop');void e.offsetWidth;e.classList.add('pop')}}
function tick(){
  const now=new Date(), left=Math.max(0,XMAS-now), t=Math.floor(left/1000), days=Math.floor(t/86400);
  set('h',two(Math.floor(t/3600)%24));set('m',two(Math.floor(t/60)%60));set('s',two(t%60));set('d',String(days));
  const dec=new Date(2026,11,1), pc=Math.min(100,Math.max(0,(now-dec)/(XMAS-dec)*100));
  $('p').style.width=pc+'%';$('pt').textContent=Math.floor(pc)+'%';
  $('date').textContent=now.toLocaleDateString('id-ID',{weekday:'long',day:'numeric',month:'long'});
  const is=left===0, home=tab==='home';  // 25 Des 00:00: tampilan otomatis berganti ke pohon Natal
  $('wait').hidden=!home||is;$('xmas').hidden=!home||!is;
  const navHome=document.querySelector('[data-go=home]'),lbl=is?'NATAL':'WAKTU';  // tombol menu pertama ikut berubah saat hari Natal
  if(navHome.textContent!==lbl)navHome.textContent=lbl;
}
function go(name){
  tab=name;
  document.querySelectorAll('[data-tab]').forEach(e=>e.hidden=e.dataset.tab!==name);
  document.querySelectorAll('[data-go]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.go===name)));
  tick();scrollTo(0,0);
}
document.querySelectorAll('[data-go]').forEach(b=>b.onclick=()=>go(b.dataset.go));
tick();setInterval(tick,1000);

/* HP: papan ketik menutupi dock tetap, jadi sembunyikan dock saat mengetik */
$('user').addEventListener('focus',()=>document.body.classList.add('typing'));
$('user').addEventListener('blur',()=>document.body.classList.remove('typing'));

/* lampu hias */
const hues=[C.pink,C.yellow,C.green,C.cyan];
for(let i=0;i<14;i++){const e=document.createElement('i');e.style.setProperty('--c',hues[i%4]);e.style.animationDelay=(i%4)*.4+'s';$('garland').append(e)}

/* pohon pixel */
const tc=$('tree').getContext('2d'), on=new Set();
const lamps=[[[14,7],[16,9]],[[12,12],[18,11]],[[10,16],[15,14]],[[20,17],[12,19]],[[8,22],[17,21]],[[22,23],[14,24]]];
let blink=0;
function tree(){
  tc.clearRect(0,0,30,32);
  const r=(x,y,w,h,c)=>{tc.fillStyle=c;tc.fillRect(x,y,w,h)};
  for(const [top,rows,base] of [[5,7,1],[10,8,2],[16,10,3]]) for(let i=0;i<rows;i++){const half=base+i;r(15-half,top+i,half*2,1,'#1f8a5f');r(15-half,top+i,2,1,C.green)}
  r(13,26,4,4,C.wood);r(9,30,12,2,C.pink);
  const s=on.size===6?C.yellow:'#55508f';r(14,0,2,6,s);r(12,2,6,2,s);
  lamps.forEach((g,i)=>g.forEach(([x,y],j)=>r(x,y,2,2,on.has(i)?((blink+j+i)%3?hues[(i+j)%4]:C.cream):C.deep)));
}
lamps.forEach((g,i)=>{const b=document.createElement('button');b.textContent='LAMPU '+(i+1);b.setAttribute('aria-pressed','false');
  b.onclick=()=>{on.add(i);b.setAttribute('aria-pressed','true');$('wish').textContent=wishes[i]+' ('+on.size+'/6)';tree()};$('mods').append(b)});
tree();setInterval(()=>{blink++;tree()},500);

/* musik: 3 melodi domain publik yang disintesis di browser + 2 lagu dari file di folder audio/ */
const songs=[
 {n:'Jingle Bells',bpm:200,s:'E5 1 E5 1 E5 2 E5 1 E5 1 E5 2 E5 1 G5 1 C5 1.5 D5 .5 E5 4 F5 1 F5 1 F5 1.5 F5 .5 F5 1 E5 1 E5 1 E5 .5 E5 .5 E5 1 D5 1 D5 1 E5 1 D5 2 G5 2 E5 1 E5 1 E5 2 E5 1 E5 1 E5 2 E5 1 G5 1 C5 1.5 D5 .5 E5 4 F5 1 F5 1 F5 1.5 F5 .5 F5 1 E5 1 E5 1 E5 .5 E5 .5 G5 1 G5 1 F5 1 D5 1 C5 4'},
 {n:'Silent Night',bpm:100,s:'G4 1.5 A4 .5 G4 1 E4 3 G4 1.5 A4 .5 G4 1 E4 3 D5 2 D5 1 B4 3 C5 2 C5 1 G4 3 A4 2 A4 1 C5 1.5 B4 .5 A4 1 G4 1.5 A4 .5 G4 1 E4 3 A4 2 A4 1 C5 1.5 B4 .5 A4 1 G4 1.5 A4 .5 G4 1 E4 3 D5 2 D5 1 F5 1.5 D5 .5 B4 1 C5 3 E5 3 C5 1.5 G4 .5 E4 1 G4 1.5 F4 .5 D4 1 C4 5'},
 {n:'We Wish You a Merry Christmas',bpm:150,s:'G4 1 C5 1 C5 .5 D5 .5 C5 .5 B4 .5 A4 1 A4 1 A4 1 D5 1 D5 .5 E5 .5 D5 .5 C5 .5 B4 1 G4 1 G4 1 E5 1 E5 .5 F5 .5 E5 .5 D5 .5 C5 1 A4 1 G4 .5 G4 .5 A4 1 D5 1 B4 1 C5 3'},
 {n:'All I Want For Christmas Is You',src:'audio/all-i-want-for-christmas-is-you.mp3'},
 {n:'Merry Christmas (I Miss You)',src:'audio/merry-christmas-i-miss-you.mp3'}
];
const semi={C:-9,D:-7,E:-5,F:-4,G:-2,A:0,B:2};
songs.forEach(x=>{if(x.src)return;const a=x.s.split(' ');x.notes=[];for(let i=0;i<a.length;i+=2)x.notes.push([440*2**((semi[a[i][0]]+(a[i][1]-4)*12)/12),+a[i+1]])});

let ac,gain,an,timer,cur=0,idx=0,at=0,live=[],drawing=false;
function init(){
  if(ac)return;
  ac=new (window.AudioContext||window.webkitAudioContext)();
  gain=ac.createGain();an=ac.createAnalyser();an.fftSize=64;
  gain.gain.value=$('vol').value;gain.connect(an);an.connect(ac.destination);
}
function note(f,t,dur){
  const o=ac.createOscillator(),g=ac.createGain();o.type='square';o.frequency.value=f;
  g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(.16,t+.01);g.gain.exponentialRampToValueAtTime(.001,t+dur);
  o.connect(g);g.connect(gain);o.start(t);o.stop(t+dur+.02);
  live.push(o);o.onended=()=>{live=live.filter(x=>x!==o)};
}
function schedule(){
  const x=songs[cur];
  if(at<ac.currentTime)at=ac.currentTime+.05; // timer tertahan di tab latar: jangan jadwalkan nada yang sudah lewat
  while(at<ac.currentTime+.25){
    const [f,b]=x.notes[idx],dur=b*60/x.bpm;note(f,at,dur);at+=dur;
    if(++idx>=x.notes.length){idx=0;at+=1.2}
  }
}
/* lagu dari file: elemen audio dibuat saat pertama diputar, lalu disambung ke volume + visualizer */
function fileEl(x){
  if(x.el)return x.el;
  const el=new Audio(x.src);el.preload='auto';el.onended=()=>skip(1);x.el=el;
  // dibuka langsung dari file:// peramban membisukan Web Audio, jadi di sana pakai volume elemen saja
  if(location.protocol==='file:'){x.direct=true;el.volume=+$('vol').value}else ac.createMediaElementSource(el).connect(gain);
  return el;
}
function halt(){clearInterval(timer);live.forEach(o=>{try{o.stop()}catch(e){}});live=[];songs.forEach(x=>x.el&&x.el.pause())}
function ui(){
  const name=songs[cur].n,label=document.createElement('span');label.textContent=name;
  $('play').textContent=playing?'JEDA':'PUTAR';
  $('start').replaceChildren(icon(playing?'pause':'play'));
  $('now').replaceChildren(...(playing?[icon('note')]:[]),label);
  $('track').textContent=name;
  $('state').textContent='lagu '+(cur+1)+' dari '+songs.length;
}
async function play(){
  try{
    init();await ac.resume();halt();playing=true;
    const x=songs[cur];
    if(x.src)await fileEl(x).play();else{at=ac.currentTime+.05;schedule();timer=setInterval(schedule,80)}
    draw();
  }catch(e){playing=false;ui();$('state').textContent='audio tidak bisa diputar';return}
  ui();
}
function pause(){playing=false;halt();ui()}
function skip(step){
  halt();if(songs[cur].el)songs[cur].el.currentTime=0;cur=(cur+step+songs.length)%songs.length;
  idx=0;playing?play():ui();
}
const toggle=()=>playing?pause():play();
$('play').onclick=toggle;$('start').onclick=toggle;
$('next').onclick=()=>skip(1);$('prev').onclick=()=>skip(-1);
$('vol').oninput=e=>{if(gain)gain.gain.value=e.target.value;songs.forEach(x=>{if(x.direct)x.el.volume=+e.target.value})};
function draw(){
  if(drawing)return;drawing=true;
  const c=$('viz').getContext('2d'),data=new Uint8Array(32);
  (function frame(){
    if(an)an.getByteFrequencyData(data);
    c.clearRect(0,0,160,40);
    for(let i=0;i<16;i++){const n=Math.max(1,Math.round((playing?data[i]:0)/255*8));for(let k=0;k<n;k++){c.fillStyle=k>5?C.pink:k>3?C.yellow:C.green;c.fillRect(i*10+1,36-k*5,8,4)}}
    if(playing)requestAnimationFrame(frame);else drawing=false;
  })();
}
ui();draw();
