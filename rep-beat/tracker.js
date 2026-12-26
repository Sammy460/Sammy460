// Körpererkennung (MediaPipe Pose, läuft nur im Browser) und Wertung gegen die Noten
const Tracker=(()=>{let lm=null,video=null,stream=null,last=-1,lastT=0;
const BONES=[[11,12],[11,13],[13,15],[12,14],[14,16],[11,23],[12,24],[23,24],[23,25],[25,27],[24,26],[26,28]];
// Baut aus den beiden Modelldateien das Paket, das MediaPipe erwartet (Zip ohne Kompression)
function bundle(files){const T=Array.from({length:256},(_,n)=>{for(let k=0;k<8;k++)n=n&1?0xEDB88320^n>>>1:n>>>1;return n>>>0}),crc=b=>{let r=~0;for(let i=0;i<b.length;i++)r=T[(r^b[i])&255]^r>>>8;return~r>>>0};
 const parts=[],cd=[];let off=0,cs=0;for(const[n,b]of files){const nm=new TextEncoder().encode(n),C=crc(b),pad=(4-(off+30+nm.length)%4)%4,mk=(size,f)=>{const d=new DataView(new ArrayBuffer(size));f(d);return new Uint8Array(d.buffer)};
  parts.push(mk(30,d=>{d.setUint32(0,0x04034b50,1);d.setUint16(4,20,1);d.setUint16(12,33,1);d.setUint32(14,C,1);d.setUint32(18,b.length,1);d.setUint32(22,b.length,1);d.setUint16(26,nm.length,1);d.setUint16(28,pad,1)}),nm,new Uint8Array(pad),b);
  cd.push(mk(46,d=>{d.setUint32(0,0x02014b50,1);d.setUint16(4,20,1);d.setUint16(6,20,1);d.setUint16(14,33,1);d.setUint32(16,C,1);d.setUint32(20,b.length,1);d.setUint32(24,b.length,1);d.setUint16(28,nm.length,1);d.setUint32(42,off,1)}),nm);off+=30+nm.length+pad+b.length;cs+=46+nm.length}
 const e=new DataView(new ArrayBuffer(22));e.setUint32(0,0x06054b50,1);e.setUint16(8,files.length,1);e.setUint16(10,files.length,1);e.setUint32(12,cs,1);e.setUint32(16,off,1);
 const all=[...parts,...cd,new Uint8Array(e.buffer)],out=new Uint8Array(all.reduce((a,b)=>a+b.length,0));let o=0;for(const p of all){out.set(p,o);o+=p.length}return out}
async function get(u,prog){const r=await fetch(u);if(!r.ok)throw Error('Modell fehlt ('+r.status+')');const rd=r.body.getReader(),ch=[];let n=0;for(;;){const{done,value}=await rd.read();if(done)break;ch.push(value);n+=value.length;prog(value.length)}const o=new Uint8Array(n);let p=0;for(const k of ch){o.set(k,p);p+=k.length}return o}
async function model(say){if(lm)return lm;let got=0;const pr=n=>{got+=n;say(`Körpererkennung wird geladen … ${(got/1e6).toFixed(0)} von 20 MB`)};
 const[mp,,a,b]=await Promise.all([import(new URL('pose/vision_bundle.mjs',document.baseURI)),get('pose/vision_wasm_internal.wasm',pr),get('pose/pose_detector.tflite',pr),get('pose/pose_landmarks_detector.tflite',pr)]);
 const buf=bundle([['pose_detector.tflite',a],['pose_landmarks_detector.tflite',b]]);
 const mk=d=>mp.PoseLandmarker.createFromOptions({wasmLoaderPath:new URL('pose/vision_wasm_internal.js',document.baseURI).href,wasmBinaryPath:new URL('pose/vision_wasm_internal.wasm',document.baseURI).href},{baseOptions:{modelAssetBuffer:buf.slice(),delegate:d},runningMode:'VIDEO',numPoses:1});
 try{lm=await mk('GPU')}catch(e){console.warn('GPU geht nicht, nehme CPU',e);lm=await mk('CPU')}return lm}
const D=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y),mid=(a,b)=>({x:(a.x+b.x)/2,y:(a.y+b.y)/2});
const ang=(a,b,c)=>{const u=[a.x-b.x,a.y-b.y,a.z-b.z],v=[c.x-b.x,c.y-b.y,c.z-b.z],d=u.reduce((s,q,i)=>s+q*v[i],0);return Math.acos(cl(d/(Math.hypot(...u)*Math.hypot(...v)||1),-1,1))*180/Math.PI};
const NEED={squat:[11,12,23,24,27,28],push:[11,12,15,16],jack:[11,12,15,16,23,24],box:[0,11,12,15,16,23,24],knee:[11,12,23,24,25,26]};
/* Misst, wie weit jede Bewegung ausgeführt ist: ab 1 zählt sie, unter 0,5 ist sie wieder gelöst.
   p: Bildpunkte in gleichen Einheiten für x und y, w: 3D-Punkte, base: Größe im Stand (wächst mit). */
function measure(ex,p,w,base){const sh=mid(p[11],p[12]),hip=mid(p[23],p[24]),torso=base.torso=Math.max(D(sh,hip),(base.torso||0)*.999),sw=base.sw=Math.max(D(p[11],p[12]),(base.sw||0)*.999);
 const top=(k,v)=>base[k]=Math.max(v,(base[k]??v)*.9995);
 if(ex=='squat'){const an=mid(p[27],p[28]),leg=an.y-hip.y,drop=1-leg/top('leg',leg),wd=Math.max(Math.abs(p[27].x-p[28].x),sw*.8),dir=Math.sign(p[27].x-p[28].x)||1,shift=(hip.x-an.x)/wd*dir;return{C:Math.min(drop/.2,(.24-Math.abs(shift))/.09),L:Math.min(drop/.1,shift/.13),R:Math.min(drop/.1,-shift/.13)}}
 if(ex=='push'){const wr=mid(p[15],p[16]),h=wr.y-sh.y,drop=1-h/top('h',h),wd=Math.max(Math.abs(p[15].x-p[16].x),sw*.8),dir=Math.sign(p[15].x-p[16].x)||1,s=(sh.x-wr.x)/wd*dir;return{C:Math.min(drop/.3,(.17-Math.abs(s))/.07),L:Math.min(drop/.2,s/.1),R:Math.min(drop/.2,-s/.1)}}
 if(ex=='jack'){const up=i=>cl((p[i-4].y-p[i].y)/torso/.35+.6,0,2),L=up(15),R=up(16);return{C:Math.min(L,R),L:R<1?L:0,R:L<1?R:0}}
 const y=ex=='box'?p[0].y:hip.y,ref=base.y=base.y==null?y:Math.min(y,base.y+(y-base.y)*.004),C=(y-ref)/torso/(ex=='box'?.3:.28);
 if(ex=='box'){const f=(s,e,h)=>p[h].y<hip.y-.35*torso?cl((ang(w[s],w[e],w[h])-95)/45,0,2):0;return{C,L:f(11,13,15),R:f(12,14,16)}}
 const k=(h,n)=>cl(1.5-(p[n].y-p[h].y)/torso/.8,0,2);return{C,L:k(23,25),R:k(24,26)}}
class Track{constructor(ex,notes){this.ex=ex;this.N=notes.map(n=>({...n,st:0,on:0}));this.base={};this.on={L:0,C:0,R:0};this.ev=[];this.hits=this.points=this.combo=this.best=0;this.msg=null;this.p=null;this.m=null;this.ok=0;this.pt=-1}
 feed(t,p,w){this.p=p;const good=p&&NEED[this.ex].every(i=>(p[i].visibility??1)>.45);if(!good){this.ok=0;this.m=null;this.on={L:0,C:0,R:0};this.pt=t;return}this.ok++;
  const raw=measure(this.ex,p,w,this.base),m=this.m=this.m?Object.fromEntries(Object.entries(raw).map(([k,v])=>[k,mix(this.m[k],v,.65)])):raw;
  for(const k in m){if(!this.on[k]&&m[k]>=1){this.on[k]=1;if(t>=0)this.ev.push({k,t,u:0})}else if(this.on[k]&&m[k]<.5)this.on[k]=0}
  if(t>=0&&this.pt>=0)for(const n of this.N)if(n.e>n.t&&t>n.t&&this.pt<n.e&&this.on[this.key(n)])n.on+=t-this.pt;this.pt=t;if(t>=0)this.judge(t)}
 key(n){return n.l<0?'L':n.l?'R':'C'}
 judge(t){this.N.forEach((n,i)=>{if(n.st)return;const a=i?this.N[i-1].t:-9,b=this.N[i+1]?.t??1e9,hold=n.e>n.t,w0=Math.min(.6,Math.max(.22,(n.t-a)*.55)),w1=Math.min(.6,Math.max(.22,(b-n.t)*.45));
   if(!hold){const e=this.ev.find(e=>!e.u&&e.k==this.key(n)&&e.t>n.t-w0&&e.t<n.t+w1);if(e){e.u=1;this.good(n,Math.abs(e.t-n.t),t)}else if(t>n.t+w1)this.miss(n,t)}
   else if(t>=n.e){const q=n.on/(n.e-n.t);if(q>.55)this.good(n,q>.85?0:.25,t,Math.round(q*300));else this.miss(n,t)}})}
 good(n,d,t,x=0){n.st=1;this.hits++;this.best=Math.max(this.best,++this.combo);const r=d<.17?['PERFEKT!',100,'#3DFFA2']:d<.34?['GUT!',70,'#FFD84A']:['OKAY',40,'#fff'];this.points+=r[1]+x+Math.min(50,this.combo*2);this.msg={s:r[0],c:r[2],t}}
 miss(n,t){n.st=-1;this.combo=0;this.msg={s:'VERPASST',c:'#FF5C78',t}}
 step(t){if(!video||video.readyState<2||video.currentTime==last)return;const now=performance.now();if(now-lastT<38)return;last=video.currentTime;lastT=now;const r=lm.detectForVideo(video,now),a=video.videoWidth/video.videoHeight,p=r.landmarks[0]?.map(q=>({x:q.x*a,y:q.y,z:q.z,visibility:q.visibility}));
  this.feed(t<0?-1:Math.max(0,t-.09),p,r.worldLandmarks[0])}
 ready(){return new Promise((res,rej)=>{const s=performance.now();const q=()=>{if(!stream)return rej(Error('abgebrochen'));if(this.ok>=20){this.base={torso:this.base.torso,sw:this.base.sw};return res()}setTimeout(q,60)};q()})}
 // Kamerabild gespiegelt über die ganze Fläche. Querformat wird unten angelegt, damit der Körper im Bild bleibt.
 back(){if(!video?.videoWidth)return;const vw=video.videoWidth,vh=video.videoHeight,k=vw>vh?1330/vh:Math.max(1080/vw,1920/vh),w=vw*k,h=vh*k,x=540-w/2,y=vw>vh?1920-h:(1920-h)/2;this.box={x,y,w,h};
  g.save();g.globalAlpha=1;g.translate(x+w,y);g.scale(-1,1);g.drawImage(video,0,0,w,h);g.restore();g.globalAlpha=1;
  const f=(a,b,c0,c1)=>{const v=g.createLinearGradient(0,a,0,b);v.addColorStop(0,c0);v.addColorStop(1,c1);g.fillStyle=v;g.fillRect(0,a,1080,b-a)};if(y>1)f(y-1,y+200,'#081027','transparent');else f(0,560,'rgba(4,6,15,.85)','transparent')}
 draw(col){const b=this.box;if(!b||!this.p)return;const P=i=>[b.x+b.w-this.p[i].x*b.h,b.y+this.p[i].y*b.h],v=i=>(this.p[i].visibility??1)>.4;g.save();g.lineCap='round';g.lineWidth=14;g.strokeStyle=g.shadowColor=col;g.shadowBlur=24;for(const[q,r]of BONES)if(v(q)&&v(r)){g.beginPath();g.moveTo(...P(q));g.lineTo(...P(r));g.stroke()}g.shadowBlur=0;g.fillStyle='#fff';for(const i of new Set(BONES.flat()))if(v(i))el(...P(i),12,12);g.restore()}
 hud(t){const m=this.msg,n=m&&t-m.t<.7;txt('PUNKTE',70,376,26,'#fff',{a:'left',w:800,st:6});txt(this.points.toLocaleString('de'),70,440,84,'#FFD84A',{a:'left',st:12,k:n&&m.c!='#FF5C78'?1+.25*Math.exp(-10*(t-m.t)):1});if(this.combo>2)txt(`${this.combo}er Serie`,70,515,42,'#fff',{a:'left',st:8});if(n)txt(m.s,540,900,104,m.c,{st:18,k:1+.3*Math.exp(-14*(t-m.t))});if(!this.ok)txt('Ganzer Körper ins Bild!',540,1240,60,'#FF5C78',{st:12})}
 setup(){g.globalAlpha=1;g.fillStyle='#070c1b';g.fillRect(0,0,1080,1920);this.back();this.draw(this.ok?'#3DFFA2':'#6F8BFF');txt(EX[this.ex].n,540,150,96,'#fff',{st:14});txt(this.ok?'Erkannt, gleich geht’s los':'Stell dich ganz ins Bild',540,265,60,this.ok?'#3DFFA2':'#fff',{w:800,st:10});txt(this.ex=='push'?'Geh in die Liegestützposition':'Steh gerade, Blick zur Kamera',540,1840,48,'#fff',{w:800,st:10})}}
async function open(ex,notes,say){if(!navigator.mediaDevices?.getUserMedia)throw Object.assign(Error('keine Kamera'),{name:'NotFoundError'});say('Kamera wird geöffnet …');const s=await navigator.mediaDevices.getUserMedia({video:{facingMode:'user',width:{ideal:640},height:{ideal:480},frameRate:{ideal:30}}});close();stream=s;video=document.createElement('video');video.muted=video.playsInline=true;video.srcObject=s;await video.play();await model(say);say('Stell dich ganz ins Bild.');return new Track(ex,notes)}
function close(){stream?.getTracks().forEach(t=>t.stop());stream=null;video=null;last=-1}
return{open,close,Track,measure}})();
