// Eingebaute Songs, Takterkennung, Ablauf und fertige Tonmischung
const SR=44100;
const SONGS={neon:{n:'Neon 120',bpm:120,r:[45,41,48,43],c:[[57,60,64],[57,60,65],[55,60,64],[55,59,62]],s:'saw'},
 stamp:{n:'Stampfer 145',bpm:145,r:[40,40,43,38],c:[[52,55,59],[52,55,59],[55,59,62],[54,57,62]],s:'hard'},
 funk:{n:'Locker 100',bpm:100,r:[38,43,41,45],c:[[57,60,65],[55,59,65],[57,60,64],[55,61,64]],s:'funk'}};
const hz=m=>440*2**((m-69)/12);
async function makeSong(id,dur){const B=60/SONGS[id].bpm,n=Math.ceil(dur/B/8),out=new AudioBuffer({numberOfChannels:2,length:SR*dur|0,sampleRate:SR});
 const parts=[];for(let i=0;i<n;i+=4)parts.push(...await Promise.all([0,1,2,3].filter(j=>i+j<n).map(j=>part(id,(i+j)*8,dur))));for(let ch=0;ch<2;ch++){const d=out.getChannelData(ch);parts.forEach((p,i)=>{const s=p.getChannelData(ch),a=Math.round(i*8*B*SR);for(let k=0;k<s.length&&a+k<d.length;k++)d[a+k]+=s[k]});for(let k=0;k<d.length;k++)d[k]=Math.tanh(d[k]*.8)}
 return{buf:out,beats:Array.from({length:Math.ceil(dur/B)+40},(_,i)=>i*B),bpm:SONGS[id].bpm,down:0}}
// 8 Beats am Stück, getrennt gerendert, damit nie zu viele Klangknoten gleichzeitig laufen
async function part(id,b0,dur){const o=SONGS[id],B=60/o.bpm,x=new OfflineAudioContext(2,Math.ceil((8*B+1.2)*SR),SR),bus=x.createGain(),dry=x.createGain(),nb=x.createBuffer(1,SR*2,SR),nd=nb.getChannelData(0);let sd=7;for(let i=0;i<nd.length;i++){sd=(sd*16807)%2147483647;nd[i]=sd/1073741823.5-1}
 bus.connect(x.destination);dry.connect(x.destination);
 const env=(p,t,a,v,d)=>{p.setValueAtTime(0,t);p.linearRampToValueAtTime(v,t+a);p.exponentialRampToValueAtTime(.0006,t+d)};
 const noise=(t,f,type,v,d)=>{const s=x.createBufferSource(),q=x.createBiquadFilter(),w=x.createGain();s.buffer=nb;q.type=type;q.frequency.value=f;env(w.gain,t,.001,v,d);s.connect(q).connect(w).connect(dry);s.start(t,(t*7.3)%1.5,Math.min(d+.05,.49))};
 const kick=(t,v)=>{const s=x.createOscillator(),w=x.createGain();s.frequency.setValueAtTime(o.s=='hard'?230:165,t);s.frequency.exponentialRampToValueAtTime(48,t+.09);env(w.gain,t,.002,v,.34);if(o.s=='hard'){const sh=x.createWaveShaper();sh.curve=Float32Array.from({length:257},(_,i)=>Math.tanh((i/128-1)*4)*.7);s.connect(sh).connect(w)}else s.connect(w);w.connect(dry);s.start(t);s.stop(t+.4);bus.gain.setValueAtTime(.25,t);bus.gain.linearRampToValueAtTime(1,t+Math.min(.28,B*.8))};
 const tone=(t,f,d,v,cut,type='sawtooth',pan=0,det=[0])=>{const w=x.createGain(),q=x.createBiquadFilter(),p=x.createStereoPanner();q.frequency.value=cut;p.pan.value=pan;env(w.gain,t,.006,v,d);w.connect(q).connect(p).connect(bus);for(const e of det){const s=x.createOscillator();s.type=type;s.frequency.value=f;s.detune.value=e;s.connect(w);s.start(t);s.stop(t+d+.02)}};
 for(let b=b0;b<b0+8&&b*B<dur-.6;b++){const t=(b-b0)*B,bar=b>>2,ch=o.c[bar%4],R=o.r[bar%4],sec=b%32,intro=b<8,brk=!intro&&sec>=28&&b>32,hot=(b>>5)%2;
  if(!brk&&(b>=4)&&(o.s!='funk'||[0,2,3].includes(b%4)))kick(t,.9);if(o.s=='funk'&&b%4==1)kick(t+B/2,.7);
  if(!intro){if(b%2){noise(t,1700,'bandpass',.8,.16);if(o.s=='funk')noise(t,4000,'highpass',.2,.1)}if(!brk)for(let q=0;q<4;q++)noise(t+q*B/4,8000,'highpass',q==2?.2:.09,q==2?.14:.04)}
  if(brk)for(let q=0;q<4;q++)noise(t+q*B/4,1800,'bandpass',.1+.09*(sec-28)+.02*q,.09);
  if(!intro&&!brk)for(const q of o.s=='funk'?[0,1.5,2.5,3]:o.s=='hard'?[1,2,3]:[1,2,3])tone(t+q*B/4,hz(R-12+(q==3&&o.s!='hard'?12:0)),.16,.5,o.s=='hard'?1100:750,o.s=='funk'?'square':'sawtooth',0,[0,9]);
  if(b%4==0)ch.forEach((m,j)=>tone(t,hz(m),4*B,.09,intro||brk?900:1500,'sawtooth',(j-1)*.6,[-9,0,9]));
  if(!intro){const P=o.s=='funk'?[0,-1,2,1,-1,2,0,-1]:[0,2,1,2,0,1,2,1];for(let q=0;q<2;q++){const i=P[(b*2+q)%8];if(i>=0){const f=hz(ch[i]+12+(hot&&(b*2+q)%4==3?12:0));tone(t+q*B/2,f,.24,.16,hot?3600:2200,o.s=='hard'?'square':'sawtooth',-.3,[-6,6]);tone(t+q*B/2+B*.75,f,.18,.05,2000,'sawtooth',.6)}}}
  if(b>=8&&sec==0||b==8)noise(t,5000,'highpass',.3,.45)}
 return x.startRendering()}
// ---- Analyse
function fft(re,im){const n=re.length;for(let i=1,j=0;i<n;i++){let b=n>>1;for(;j&b;b>>=1)j^=b;j^=b;if(i<j){[re[i],re[j]]=[re[j],re[i]];[im[i],im[j]]=[im[j],im[i]]}}
 for(let l=2;l<=n;l<<=1){const h=l>>1,wr=Math.cos(TAU/l),wi=-Math.sin(TAU/l);for(let i=0;i<n;i+=l){let a=1,b=0;for(let k=i;k<i+h;k++){const q=k+h,x=re[q]*a-im[q]*b,y=re[q]*b+im[q]*a;re[q]=re[k]-x;im[q]=im[k]-y;re[k]+=x;im[k]+=y;const z=a*wr-b*wi;b=a*wi+b*wr;a=z}}}}
async function mono(buf,rate){const x=new OfflineAudioContext(1,Math.ceil(buf.duration*rate),rate),s=x.createBufferSource();s.buffer=buf;s.connect(x.destination);s.start();return(await x.startRendering()).getChannelData(0)}
const tick=()=>new Promise(r=>setTimeout(r));
async function analyse(buf,force,prog=()=>{}){const R=22050,H=256,W=1024,y=await mono(buf,R),n=Math.floor(y.length/H),win=Float64Array.from({length:W},(_,i)=>.5-.5*Math.cos(TAU*i/W)),ed=Array.from({length:41},(_,i)=>Math.max(i+1,Math.round(1.5*(300)**(i/40))));
 let pv=new Float32Array(40);const on=new Float32Array(n),lo=new Float32Array(n),en=new Float32Array(n);
 for(let f=0;f<n;f++){const re=new Float64Array(W),im=new Float64Array(W),a=f*H-W/2;let e=0;for(let i=0;i<W;i++){const v=y[a+i]||0;e+=v*v;re[i]=v*win[i]}fft(re,im);const cur=new Float32Array(40);let s=0;
  for(let k=0;k<40;k++){let m=0;for(let q=ed[k];q<Math.max(ed[k+1],ed[k]+1);q++)m+=Math.hypot(re[q],im[q]);cur[k]=Math.log1p(8*m/Math.max(1,ed[k+1]-ed[k]));const d=Math.max(0,cur[k]-pv[k]);s+=d;if(k<6)lo[f]+=d}on[f]=s;en[f]=e;pv=cur;if(f%2500==0){prog(f/n);await tick()}}
 const fr=R/H,w=Math.round(fr*.5),nv=new Float32Array(n);let run=0;for(let i=0;i<n+w;i++){if(i<n)run+=on[i];if(i>=2*w+1)run-=on[i-2*w-1];const j=i-w;if(j>=0&&j<n)nv[j]=Math.max(0,on[j]-run/(2*w+1))}
 let sd=0;for(const v of nv)sd+=v*v;sd=Math.sqrt(sd/n)||1;for(let i=0;i<n;i++)nv[i]/=sd;
 const M=Math.ceil(fr*2.6),ac=new Float32Array(M+1);for(let L=10;L<=M;L++){let s=0;for(let i=L;i<n;i++)s+=nv[i]*nv[i-L];ac[L]=s/(n-L)}
 const at=L=>{const i=Math.floor(L);return i+1>M?0:ac[i]+(ac[i+1]-ac[i])*(L-i)};
 let per=0,best=-1e9;if(force)per=60*fr/force;else for(let b=70;b<=185;b+=.25){const L=60*fr/b,s=(at(L)+.5*at(2*L)+.25*at(4*L)+.3*at(L/2))*Math.exp(-.5*(Math.log2(b/122)/.55)**2);if(s>best){best=s;per=L}}
 // dynamische Programmierung: Beats folgen auch leicht schwankendem Tempo
 const sc=new Float32Array(n),bk=new Int32Array(n).fill(-1),a0=Math.round(per*.6),a1=Math.round(per*1.6),lg=Array.from({length:a1+1},(_,d)=>d?-160*Math.log(d/per)**2:0);
 for(let i=0;i<n;i++){let m=-1e9,j=-1;for(let d=a0;d<=a1&&i-d>=0;d++){const v=sc[i-d]+lg[d];if(v>m){m=v;j=i-d}}const o=nv[i]*.6+((nv[i-1]||0)+(nv[i+1]||0))*.3;if(j>=0&&m>0){sc[i]=o+m;bk[i]=j}else sc[i]=o}
 let e=n-1;for(let i=Math.max(0,n-a1);i<n;i++)if(sc[i]>sc[e])e=i;const id=[];for(let i=e;i>=0;i=bk[i])id.unshift(i);
 let bt=id.map(i=>i/fr);const P=per/fr;while(bt[0]-P>0)bt.unshift(bt[0]-P);while(bt[bt.length-1]+P<buf.duration)bt.push(bt[bt.length-1]+P);
 bt=bt.map((v,i)=>{let s=0,q=0;for(let k=-4;k<=4;k++)if(bt[i+k]!=null){const u=5-Math.abs(k);s+=u*(bt[i+k]-k*P);q+=u}return s/q});
 const ph=[0,0,0,0];bt.forEach((v,i)=>{const f=Math.round(v*fr);ph[i%4]+=Math.max(lo[f-1]||0,lo[f]||0,lo[f+1]||0)});
 const el=bt.map((v,i)=>{let s=0,f=Math.round(v*fr),z=Math.round(((bt[i+1]??v+P))*fr);for(let k=f;k<z&&k<n;k++)s+=en[k];return Math.sqrt(s/Math.max(1,z-f))});
 return{buf,beats:bt,bpm:60*fr/per,down:ph.indexOf(Math.max(...ph)),el}}
async function eqOf(buf){const R=22050,y=await mono(buf,R),W=1024,n=Math.ceil(buf.duration*30),out=new Float32Array(n*28),pv=new Float32Array(28);for(let f=0;f<n;f++){const re=new Float64Array(W),im=new Float64Array(W),a=Math.round(f*R/30)-W/2;for(let i=0;i<W;i++)re[i]=(y[a+i]||0)*(.5-.5*Math.cos(TAU*i/W));fft(re,im);let lo=2;for(let k=0;k<28;k++){const hi=Math.max(lo+1,Math.round(2*210**((k+1)/28)));let m=0;for(let q=lo;q<hi;q++)m=Math.max(m,Math.hypot(re[q],im[q]));lo=hi;pv[k]=Math.max(cl(Math.log10(m*(1+k*.12)+1)/2.3),pv[k]*.78);out[f*28+k]=pv[k]}if(f%600==0)await tick()}return out}
// ---- Ablauf: Muster zu je 16 Beats, ruhige Songstellen werden Halte-Teile
function rng(s){return()=>{s|=0;s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
function chart(song,cfg){const ex=EX[cfg.ex],R=rng(cfg.seed*97+cfg.level),off=cfg.off||0,nud=(cfg.nud||0)/1000;let s0=song.beats.findIndex(v=>v>=off-.02);if(s0<0)s0=0;while(((s0-song.down)%4+4)%4&&s0<song.beats.length-8)s0++;
 const st=song.beats[s0],B=song.beats.slice(s0).map(v=>v-st+nud);const el=song.el?.slice(s0);const P=(B[Math.min(32,B.length-1)]-B[0])/Math.min(32,B.length-1);while(B.length<8||B[B.length-1]<cfg.len+12)B.push(B[B.length-1]+P);
 const cstep=P<.42?2:1,lead=8*cstep;const min=[1.75,1.2,.92,.74][cfg.level-1]*ex.f;let G=1;while(G<8&&G*P<min*.92)G*=2;
 const finS=[5,7,8,10][cfg.level-1],T1w=cfg.len-3.5;let kEnd=B.findIndex(v=>v>=T1w);kEnd-=(kEnd-lead)%4;let fk=kEnd-Math.ceil(finS/P/4)*4;const N=[],M=[],U=ex.l.map(s=>s+'!');let k=lead,ph=0,last='',flip=R()<.5?-1:1;const md=el?[...el.slice(lead,fk)].sort((a,b)=>a-b)[(fk-lead)>>1]:0;
 const add=(b,l,h=0)=>N.push({t:B[b],e:h?B[b+h]:B[b],l}),msg=(b,s)=>M.push({t:Math.max(0,B[b]-.25),s});const hb=Math.max(4,Math.ceil(1.9/P/2)*2);
 while(k<fk-4){const room=fk-4-k,len=Math.min(16,room);let calm=0;if(el){let s=0;for(let i=0;i<len;i++)s+=el[k+i]||0;calm=s/len<md*.8}
  let o=ph==0?['mid']:ph==1?['side']:calm?['hold','hside']:[['mid','side','hold','hside'],['mid','side','hold','mix','fast'],['mid','side','hold','mix','fast'],['mid','side','mix','fast']][cfg.level-1];o=o.filter(v=>v!=last&&(v!='hside'||ex.side||0));let q=o[Math.floor(R()*o.length)]||'mix';if(len<12)q='mix';last=q;ph++;
  if(q=='mid'){msg(k,U[1]);for(let i=0;i<len-G/2;i+=G)add(k+i,0)}
  else if(q=='side'){msg(k,'SEITEN!');for(let i=0;i<len-G/2;i+=G,flip*=-1)add(k+i,flip)}
  else if(q=='mix'){msg(k,cfg.level>1&&ph>4?'VOLLGAS!':'WEITER!');let i=0,j=0;const pt=[[0,0,flip,-flip],[flip,0,-flip,0]][R()*2|0];for(;i<len-G/2;i+=G)add(k+i,pt[j++%4])}
  else if(q=='fast'&&G>1){const f=Math.max(1,G/2);msg(k,'SCHNELL!');for(let i=0;i<len-4;){for(let j=0;j<3&&i<len-4;j++,i+=f)add(k+i,0);i+=f}msg(k+len-3,'DURCHATMEN')}
  else if(q=='fast'){msg(k,'VOLLGAS!');for(let i=0;i<len;i++)add(k+i,0)}
  else if(q=='hold'){add(k,0);add(k+G,0);const h=Math.min(hb,len-2*G-2);if(h>1){msg(k+2*G,'HALTEN!');add(k+2*G,0,h);msg(k+2*G+h,'DURCHATMEN')}}
  else{let i=0;for(const s of[flip,-flip]){if(i+hb+2>len)break;msg(k+i,(s<0?ex.l[0]:ex.l[2])+' HALTEN!');add(k+i,s,hb);i+=Math.ceil((hb+1)/4)*4}msg(k+Math.min(i,len-1),'WEITER!')}
  k+=len}
 msg(fk-4,'GLEICH KOMMT’S …');msg(fk,'FINALE: HALTEN!');msg(fk+Math.round((kEnd-fk)/2),'NICHT AUFGEBEN!');add(fk,0,kEnd-fk);N[N.length-1].fin=1;M.sort((a,b)=>a.t-b.t);
 return{notes:N,msgs:M,beats:B,lead,cstep,end:B[kEnd],dur:B[kEnd]+3.5,start:st}}
async function mixdown(song,ch,cue){const x=new OfflineAudioContext(2,Math.ceil(ch.dur*SR),SR),s=x.createBufferSource(),v=x.createGain(),lim=x.createDynamicsCompressor();lim.threshold.value=-6;lim.ratio.value=12;lim.attack.value=.002;lim.connect(x.destination);
 let pk=0,sq=0,cn=0;const d=song.buf.getChannelData(0);for(let i=Math.max(0,ch.start*SR|0);i<Math.min(d.length,(ch.start+ch.dur)*SR);i+=7){sq+=d[i]*d[i];cn++;pk=Math.max(pk,Math.abs(d[i]))}const gain=Math.min(4,.2/(Math.sqrt(sq/Math.max(1,cn))||.2));
 s.buffer=song.buf;v.gain.setValueAtTime(gain,0);v.gain.setValueAtTime(gain,ch.dur-1.3);v.gain.linearRampToValueAtTime(0,ch.dur-.02);s.connect(v).connect(lim);s.start(0,Math.max(0,ch.start));
 const bip=(t,f,a,d,pan=0)=>{if(t<0)return;const p=x.createStereoPanner(),w=x.createGain();p.pan.value=pan;w.gain.setValueAtTime(0,t);w.gain.linearRampToValueAtTime(a,t+.003);w.gain.exponentialRampToValueAtTime(.0005,t+d);for(const[m,q]of[[1,1],[2,.35]]){const o=x.createOscillator(),z=x.createGain();o.frequency.value=f*m;z.gain.value=q;o.connect(z).connect(w);o.start(t);o.stop(t+d)}w.connect(p).connect(lim)};
 for(let q=0;q<4;q++)bip(ch.beats[ch.lead-4*ch.cstep+q*ch.cstep],q<3?660:1320,.4,q<3?.22:.5);
 if(cue)for(const n of ch.notes){bip(n.t,{'-1':784,0:1047,1:1319}[n.l],.3,.24,n.l*.4);if(n.e>n.t)bip(n.e,1568,.26,.4)}
 return x.startRendering()}
