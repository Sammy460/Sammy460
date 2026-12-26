{const $=i=>document.getElementById(i),st=(s,err)=>{$('st').textContent=s;$('msg').textContent=s;$('msg').className=err?'err':'';$('msg').hidden=!(err||wait)};let wait=false;
const cfg={ex:'squat',song:'neon',level:1,len:60,title:'REP BEAT',cue:true,seed:1,off:0,nud:0};
const load=d=>{for(const k in cfg)if(d&&typeof d[k]===typeof cfg[k])cfg[k]=d[k];if(!EX[cfg.ex])cfg.ex='squat';if(!SONGS[cfg.song])cfg.song='neon'};
let T=null,own=null,raw=null,G=null,job=0,ac=null,src=null,t0=0,cache={};
const group=(id,key,items)=>{$(id).innerHTML=items.map(([v,n])=>`<label><input type="radio" name="${key}" id="${key}-${v}" value="${v}"${String(cfg[key])==String(v)?' checked':''}><span>${n}</span></label>`).join('');
 $(id).onchange=e=>{const v=e.target.value;cfg[key]=typeof cfg[key]=='number'?+v:v;if(key=='song')$('own').hidden=v!='own';if(key=='song'||key=='len')cfg.seed=cfg.seed;build()}};
const mm=s=>`${Math.floor(s/60)}:${String(Math.floor(s%60)).padStart(2,'0')}`;
const save=()=>{try{localStorage.setItem('repbeat2',JSON.stringify({...cfg,song:cfg.song=='own'?'neon':cfg.song}))}catch{}};
async function getSong(){if(cfg.song=='own')return own;const k=cfg.song+cfg.len;return cache[k]??=await makeSong(cfg.song,cfg.len+4)}
async function build(){const j=++job;stop();save();G=G&&{...G,ex:cfg.ex,title:cfg.title||'REP BEAT',level:cfg.level};
 if(cfg.song=='own'&&!own){st('Wähle eine Musikdatei. Sie bleibt auf deinem Gerät.');lock(true);return}
 lock(true);st('Ablauf wird gebaut …');
 try{const song=await getSong();if(j!=job)return;let L=cfg.len;const avail=song.buf.duration-(cfg.song=='own'?cfg.off:0);if(avail<L)L=Math.max(20,avail);
  const ch=chart(song,{...cfg,len:L,off:cfg.song=='own'?cfg.off:0,nud:cfg.song=='own'?cfg.nud:0});const mix=await mixdown(song,ch,cfg.cue);if(j!=job)return;const eq=await eqOf(mix);if(j!=job)return;
  G={...ch,ex:cfg.ex,title:cfg.title||'REP BEAT',level:cfg.level,mix,eq};lock(false);st(`${ch.notes.length} Wiederholungen in ${Math.round(ch.dur)} Sekunden`)}
 catch(e){console.error(e);if(j==job)st('Das hat nicht geklappt: '+e.message)}}
function lock(v){$('pl').textContent=v?'Song wird geladen …':'Kamera starten';for(const i of['go','play'])$(i).disabled=v}
function stop(){if(src){src.onended=null;try{src.stop()}catch{}src=null}if(wait||T)Tracker.close();wait=false;T=null;if(G)G.track=null;document.body.classList.remove('play');$('go').textContent='Los geht’s'}
async function start(){if(!G||wait)return;ac??=new AudioContext();await ac.resume();
 {wait=true;st('Kamera wird geöffnet … Bitte erlauben.');document.body.classList.add('play');$('go').textContent='Stopp';try{T=await Tracker.open(cfg.ex,G.notes,st);if(!wait){Tracker.close();T=null;return}G.track=T;await T.ready();if(!wait)return;wait=false;st('Tracker läuft.')}catch(e){console.error(e);const m=e.name=='NotAllowedError'?(self.claude?'Kamera gesperrt. In der Claude-App geht sie nicht: Öffne den Link in Chrome oder Safari. Dort erlauben und noch einmal tippen.':'Kamera gesperrt. Tippe oben neben der Adresse auf das Symbol, erlaube die Kamera und lade die Seite neu.'):e.name=='NotFoundError'?'Keine Kamera gefunden. Öffne die Seite in Chrome oder Safari.':e.name=='NotReadableError'?'Die Kamera wird gerade von einer anderen App benutzt. Schließ sie und tippe noch einmal.':'Kamera-Tracker startet nicht: '+e.message;stop();st(m,true);return}}
 src=ac.createBufferSource();src.buffer=G.mix;src.connect(ac.destination);t0=ac.currentTime+.12;src.start(t0);src.onended=()=>{const r=T&&`${T.hits} von ${G.notes.length} erkannt, ${T.points} Punkte`;stop();if(r)st(r)};document.body.classList.add('play');$('go').textContent='Stopp';try{await navigator.wakeLock?.request('screen')}catch{}}
const toggle=()=>src||wait?stop():start();$('go').onclick=$('play').onclick=toggle;
addEventListener('keydown',e=>{if(e.key=='Escape')stop()});
function loop(){requestAnimationFrame(loop);if(!G)return;quality(.6);if(src){const t=Math.max(0,ac.currentTime-t0-(ac.outputLatency||0));T?.step(t);frame(t,G)}else if(wait&&T){T.step(-1);T.setup()}
 else idle()}
// Startbild: ruhig, ohne Ablauf
function idle(){frame(G.beats[G.lead]-1,{...G,notes:[],msgs:[]},true);txt(EX[G.ex].n,540,1330,100,'#fff');txt('Deine Kamera ist das Spielfeld',540,1440,54,'#a9b6da',{w:800})}
async function setFile(f){if(!f)return;stop();lock(true);$('fn').textContent=f.name;st('Song wird gelesen …');
 try{const x=new OfflineAudioContext(2,1,SR);raw=await x.decodeAudioData(await f.arrayBuffer());if(raw.duration<20)throw Error('Der Song ist kürzer als 20 Sekunden.');
  cfg.off=0;cfg.nud=0;$('nud').value=0;$('nudv').textContent='0 ms';await retempo()}catch(e){own=null;console.error(e);st(/20 Sek/.test(e.message)?e.message:'Diese Datei kann der Browser nicht lesen. Nimm MP3 oder WAV.')}}
async function retempo(b){lock(true);stop();own=await analyse(raw,b,p=>st(`Takt wird erkannt … ${Math.round(p*100)} %`));$('tune').hidden=false;$('bpm').textContent=Math.round(own.bpm)+' BPM';$('off').max=Math.max(0,Math.floor(raw.duration-cfg.len));$('off').value=cfg.off;$('offv').textContent=mm(cfg.off);await build()}
$('pick').onclick=()=>$('file').click();$('file').onchange=e=>setFile(e.target.files[0]);
$('half').onclick=()=>own&&own.bpm>50&&retempo(own.bpm/2);$('dbl').onclick=()=>own&&own.bpm<140&&retempo(own.bpm*2);
$('off').oninput=e=>$('offv').textContent=mm(+e.target.value);$('off').onchange=e=>{cfg.off=+e.target.value;build()};
$('nud').oninput=e=>$('nudv').textContent=e.target.value+' ms';$('nud').onchange=e=>{cfg.nud=+e.target.value;build()};
$('title').oninput=e=>{cfg.title=e.target.value.toUpperCase();if(G)G.title=cfg.title||'REP BEAT';save()};$('cue').onchange=e=>{cfg.cue=e.target.checked;build()};$('new').onclick=()=>{cfg.seed++;build()};
addEventListener('dragover',e=>e.preventDefault());addEventListener('drop',e=>{e.preventDefault();const f=e.dataTransfer.files[0];if(f){cfg.song='own';$('song-own').checked=true;$('own').hidden=false;setFile(f)}});
function boot(d){try{load(JSON.parse(localStorage.getItem('repbeat2')||'null'))}catch{}load(d);
 group('exs','ex',Object.entries(EX).map(([k,v])=>[k,v.n]));group('songs','song',[...Object.entries(SONGS).map(([k,v])=>[k,v.n]),['own','Eigener Song']]);group('lvls','level',[[1,'1 – Locker'],[2,'2 – Hart'],[3,'3 – Brutal']]);group('lens','len',[[30,'30 s'],[45,'45 s'],[60,'60 s'],[90,'90 s']]);
 $('title').value=cfg.title;$('cue').checked=cfg.cue;self.claude?.hot?.snapshot?.(()=>({...cfg,song:cfg.song=='own'?'neon':cfg.song}));(document.fonts?.load('900 40px Inter')??Promise.resolve()).catch(()=>{}).then(()=>{build();loop()})}
self.claude?.hot?.ready?self.claude.hot.ready(boot):boot(self.claude?.hot?.data??{})}
