// Zeichnet ein Bild des Spiels: frame(t, G). G = {ex, notes, msgs, beats, lead, end, eq, title, level}
const c=document.getElementById('c'),g=c.getContext('2d'),TAU=Math.PI*2;
// Schatten mit der Bildgröße skalieren, damit die Live-Ansicht kleiner gezeichnet werden kann
let Q=1;{const d=Object.getOwnPropertyDescriptor(CanvasRenderingContext2D.prototype,'shadowBlur');Object.defineProperty(g,'shadowBlur',{set(v){d.set.call(g,v*Q)},get(){return d.get.call(g)/Q}})}
function quality(q){if(Q==q&&c.width==1080*q)return;Q=q;c.width=1080*q;c.height=1920*q;g.setTransform(q,0,0,q,0,0)}
const EX={
 squat:{n:'Kniebeugen',l:['LINKS','TIEF','RECHTS'],tip:'Füße breit, Brust raus',f:1,side:1},
 push:{n:'Liegestütze',l:['LINKS','RUNTER','RECHTS'],tip:'Körper gerade halten',f:1.15,side:1},
 jack:{n:'Hampelmann',l:['LINKS','AUF','RECHTS'],tip:'Locker in den Knien',f:.8,side:1},
 box:{n:'Boxen',l:['LINKS','DUCKEN','RECHTS'],tip:'Fäuste hoch, Bauch fest',f:.55,side:0},
 knee:{n:'Knieheber',l:['LINKS','HOCKE','RECHTS'],tip:'Knie bis zur Hüfte',f:.7,side:0}};
const COL={'-1':'#FF6B2C','0':'#3DFFA2','1':'#6F8BFF'};
const cl=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)),mix=(a,b,k)=>a+(b-a)*k,sm=x=>{x=cl(x);return x*x*(3-2*x)};
const HZ=330,HY=1040,K=3.6,AP=2.3,LX=250,S=z=>1/(1+K*z/AP),Y=z=>HZ+(HY-HZ)*S(z),X=(l,z)=>540+l*S(z);
function txt(s,x,y,sz,col='#fff',o={}){g.save();g.translate(x,y);g.font=`${o.w||900} ${sz}px Inter,system-ui,sans-serif`;let k=o.k||1;const w=g.measureText(s).width;if(w>(o.max||1000))k*=(o.max||1000)/w;g.scale(k,k);g.textAlign=o.a||'center';g.textBaseline='middle';g.lineJoin='round';
 if(o.glow){g.shadowColor=o.glow;g.shadowBlur=40}if(o.st){g.lineWidth=o.st;g.strokeStyle='#05070f';g.strokeText(s,0,0)}g.fillStyle=col;g.fillText(s,0,0);g.restore()}
function pill(x,y,s,col,lab,full,glow){g.save();g.shadowColor=col;g.shadowBlur=glow;g.beginPath();g.ellipse(x,y,112*s,40*s,0,0,TAU);g.fillStyle=full?col:'#0a0f1e';g.fill();g.lineWidth=9*s;g.strokeStyle=col;g.stroke();g.restore();
 if(s>.3)txt(lab,x,y+2*s,38*s,full?'#05070f':'#fff',{max:190*s})}
const el=(x,y,a,b,r=0)=>{g.beginPath();g.ellipse(x,y,a,b,r,0,TAU);g.fill()};
function limb(p,w,col){g.lineCap=g.lineJoin='round';g.beginPath();g.moveTo(...p[0]);for(const q of p.slice(1))g.lineTo(...q);g.lineWidth=w;g.strokeStyle=col;g.stroke()}
function ik(a,b,L,s){const dx=b[0]-a[0],dy=b[1]-a[1],q=Math.hypot(dx,dy)||1,h=Math.sqrt(Math.max(0,L*L-q*q/4));return[(a[0]+b[0])/2+s*h*dy/q,(a[1]+b[1])/2-s*h*dx/q]}
const lerp=(a,b,k)=>[mix(a[0],b[0],k),mix(a[1],b[1],k)];
function pose(t,N){let d=0,act=0;for(const n of N){if(n.t-t>.3)break;const v=Math.min(sm((t-n.t+.24)/.24),1-sm((t-(n.e>n.t?n.e:n.t+.07))/.27));if(v>d){d=v;act=n.l}}return{d,act}}
const FY=1745;
// Gelenke je Übung. L/C/R = wie stark links, mitte, rechts gerade aktiv ist
function rig(ex,p,bob){const L=p.act<0?p.d:0,C=p.act?0:p.d,R=p.act>0?p.d:0,d=p.d,l=R-L,r={hx:540,hy:1520+bob,F:175,air:0,foot:[],kn:[],hand:[],el:[],r:[40,40]};
 const fist=(s)=>[r.tx+s*34,r.ty+18];
 if(ex=='squat'){r.hx+=l*125;r.hy+=d*120}
 else if(ex=='box'){r.hx+=l*45;r.hy=1500+C*130+(L+R)*10+bob;r.F=130}
 else if(ex=='knee'){r.hx+=l*-14;r.hy=1500+C*135+bob*(1-L-R);r.F=mix(95,170,C)}
 else if(ex=='jack'){r.hx+=l*18;r.F=mix(70,205,C);r.air=Math.sin(Math.PI*cl(d))*26*(d<1?1:0);r.hy=1498+C*18+bob}
 r.tx=r.hx-(ex=='squat'?l*18:0);r.ty=r.hy-150+(ex=='squat'||C?22*(ex=='squat'?d:C):0);
 if(ex=='push'){r.hx=540+l*95;r.tx=r.hx;r.ty=1470+d*128+bob;r.hy=r.ty+95;r.push=1;
  for(const s of[-1,1]){const h=[540+s*225,FY-8];r.hand.push(h);r.el.push(ik([r.tx+s*132,r.ty-20],h,138,s))}return r}
 for(const s of[-1,1]){const me=s<0?L:R,hip=[r.hx+s*52,r.hy];let f=[540+s*r.F,FY-20-r.air],k;
  if(ex=='jack')f[0]+=s*me*150;k=ik(hip,f,ex=='squat'?119:122,s);
  if(ex=='knee'){f=lerp(f,[r.hx+s*84,r.hy+92],me);k=lerp(k,[r.hx+s*86,r.hy-62],me)}
  r.foot.push(f);r.kn.push(k);
  let h=fist(s),sh=[r.tx+s*132,r.ty-48];
  if(ex=='jack'){const a=Math.PI*(.06+.86*Math.max(C,me));h=[sh[0]+s*Math.sin(a)*225*.8+s*10,sh[1]+Math.cos(a)*225];r.el.push(lerp(sh,h,.5))}
  else if(ex=='box'){h=[r.tx+s*74,r.ty-58];const e=ik(sh,h,96,1*s);const e0=[sh[0]+s*12,sh[1]+112];h=lerp(h,[sh[0]+s*205,sh[1]-40],me);r.el.push(lerp(e0,lerp(sh,h,.5),sm(me)));r.r[s<0?0:1]=mix(52,82,me)}
  else if(ex=='knee'){h=[r.tx+s*mix(120,60,C),r.ty+mix(20,18,C)-(s<0?R:L)*70];r.el.push([sh[0]+s*46,sh[1]+90-d*10])}
  else r.el.push([r.tx+s*178,r.ty+42-d*30]);
  r.hand.push(h)}
 return r}
function hero(t,ex,p,rim,strain,beat){const r=rig(ex,p,(1-p.d)*6*Math.abs(Math.sin(Math.PI*beat)));const sh=strain?Math.sin(t*70)*3:0;r.tx+=sh;const{hx,hy,tx,ty}=r,hyy=ty-135+(ex=='push'?26:p.d*10);
 g.fillStyle='rgba(0,0,0,.5)';el(mix(540,hx,.4),FY+22,ex=='push'?300:r.F+155-r.air,34);
 const fur='#3a4263',skin='#8d7f92';
 const legs=(o,f,sk)=>{if(r.push){for(const s of[-1,1]){limb([[mix(hx,540,.3)+s*46,hy+10],[540+s*52,FY-60]],44+o,f);g.fillStyle=sk;el(540+s*54,FY-44,30+o/2,34+o/2)}return}
  [0,1].forEach(i=>{const s=i*2-1;limb([[hx+s*52,hy],r.kn[i],r.foot[i]],78+o,f);g.fillStyle=sk;el(r.foot[i][0]+s*14,r.foot[i][1]+20,64+o/2,27+o/2)})};
 const body=(o,f,dk)=>{const h=o/2;if(!r.push){g.fillStyle=dk;el(hx,hy-4,98+h,62+h)}g.fillStyle=f;const w=r.push?70:88,by=r.push?hy-10:hy;g.beginPath();g.moveTo(tx-150-h,ty-50);g.bezierCurveTo(tx-150-h,ty-125-h,tx+150+h,ty-125-h,tx+150+h,ty-50);g.bezierCurveTo(tx+140+h,ty+60,hx+w+12+h,by-20,hx+w+h,by+h);g.lineTo(hx-w-h,by+h);g.bezierCurveTo(hx-w-12-h,by-20,tx-140-h,ty+60,tx-150-h,ty-50);g.fill()};
 const head=(o,f)=>{g.fillStyle=f;el(tx,hyy-8,86+o/2,92+o/2);for(const s of[-1,1])el(tx+s*86,hyy+4,22+o/2,22+o/2)};
 const arms=(o,f,sk)=>[0,1].forEach(i=>{const s=i*2-1;limb([[tx+s*132,ty-48],r.el[i],r.hand[i]],70+o,f);g.fillStyle=ex=='box'&&!o?rim:sk;if(r.push)el(r.hand[i][0],r.hand[i][1]+8,56+o/2,28+o/2);else{el(...r.hand[i],r.r[i]+o/2,r.r[i]+o/2);if(ex=='box'&&!o){g.fillStyle='rgba(255,255,255,.35)';el(r.hand[i][0]-r.r[i]*.3,r.hand[i][1]-r.r[i]*.35,r.r[i]*.3,r.r[i]*.2,-.5)}}});
 g.save();g.shadowColor=rim;g.shadowBlur=30;legs(14,rim,rim);body(14,rim,rim);head(14,rim);arms(14,rim,rim);g.restore();
 legs(0,r.push?'#262d49':fur,skin);body(0,fur,'#10162b');g.fillStyle=skin;for(const s of[-1,1])el(tx+s*52,ty-22+(r.push?14:0),54,42,s*.15);
 if(!r.push){g.fillStyle=rim;g.fillRect(hx-86,hy-38,172,12)}
 if(ex=='knee')legs2();
 function legs2(){[0,1].forEach(i=>{const s=i*2-1,me=s==p.act?p.d:0;if(me>.35){limb([[hx+s*52,hy],r.kn[i],r.foot[i]],92,rim);limb([[hx+s*52,hy],r.kn[i],r.foot[i]],78,'#465077');g.fillStyle=skin;el(r.foot[i][0]+s*6,r.foot[i][1]+18,50,28)}})}
 head(0,fur);g.fillStyle='#a99aa9';el(tx-26,hyy-4,36,34);el(tx+26,hyy-4,36,34);el(tx,hyy+38,60,42);
 g.fillStyle=rim;g.beginPath();g.moveTo(tx-84,hyy-58);g.quadraticCurveTo(tx,hyy-34,tx+84,hyy-58);g.lineTo(tx+80,hyy-32);g.quadraticCurveTo(tx,hyy-8,tx-80,hyy-32);g.fill();
 const bl=(t+1)%2.7<.1;for(const s of[-1,1]){g.fillStyle='#fff';el(tx+s*27,hyy+2,14,bl?2:strain?8:14);if(!bl){g.fillStyle='#0b0f1d';el(tx+s*27+p.act*p.d*5,hyy+3,6.5,6.5)}g.fillStyle='#5d5268';el(tx+s*10,hyy+24,5,5)}
 g.strokeStyle='#2a2036';g.lineWidth=6;if(p.d>.4){g.fillStyle='#fff';g.beginPath();g.roundRect(tx-32,hyy+40,64,24,8);g.fill();g.stroke();g.lineWidth=3;for(let i=-1;i<2;i++){g.beginPath();g.moveTo(tx+i*16,hyy+40);g.lineTo(tx+i*16,hyy+64);g.stroke()}}else{g.beginPath();g.arc(tx,hyy+36,24,.3,Math.PI-.3);g.stroke()}
 arms(0,'#465077',skin);
 if(strain){for(let i=0;i<4;i++){const q=(t*1.3+i*.25)%1,s=i%2?1:-1;g.globalAlpha=1-q;g.fillStyle='#9fe6ff';el(tx+s*(95+q*70),hyy-50-Math.sin(q*3)*50+q*60,7,11,s*.5)}g.globalAlpha=1}}
function beatAt(t,B){let a=0,b=B.length-1;if(t<=B[0])return(t-B[0])/(B[1]-B[0]);while(b-a>1){const m=a+b>>1;B[m]<=t?a=m:b=m}return a+(t-B[a])/(B[a+1]-B[a])}
function frame(t,G,demo){const{notes:N,beats:B,lead,end:T1}=G,ex=EX[G.ex],b=beatAt(t,B),end=t>=T1&&!demo,p=end?{d:0,act:0}:pose(t,N),pulse=Math.exp(-6*(((b%1)+1)%1)),ef=Math.min(G.eq.length/28-1,Math.max(0,Math.round(t*30)))*28;
 const hold=N.find(n=>n.e>n.t&&t>=n.t&&t<n.e),fin=hold&&hold.fin,acc=fin?'#FF3B5C':hold?COL[hold.l]:'#27C4E8';
 const bg=g.createLinearGradient(0,0,0,1920);bg.addColorStop(0,'#04060f');bg.addColorStop(.3,'#0a1530');bg.addColorStop(1,'#050814');g.globalAlpha=1;g.fillStyle=bg;g.fillRect(0,0,1080,1920);
 const r=g.createRadialGradient(540,520,20,540,520,760);r.addColorStop(0,acc);r.addColorStop(1,'transparent');g.globalAlpha=(hold?.34:.18)+.1*pulse;g.fillStyle=r;g.fillRect(0,0,1080,1920);
 g.globalAlpha=.35+.25*pulse;g.fillStyle=acc;for(let k=0;k<28;k++){const v=(G.eq[ef+k]||0)*190+3;g.fillRect(k*38.6+5,560-v,29,v)}
 g.globalAlpha=.14;g.strokeStyle=acc;g.lineWidth=2;for(let k=-9;k<10;k++){g.beginPath();g.moveTo(540+k*60,560);g.lineTo(540+k*420,1920);g.stroke()}for(let k=0;k<12;k++){const y=560+1360/(1+(k+1-(((b%1)+1)%1))*.55);g.beginPath();g.moveTo(0,y);g.lineTo(1080,y);g.stroke()}
 const fade=end?.15:1,E=LX*1.5;g.globalAlpha=fade;g.fillStyle='rgba(5,8,18,.82)';g.beginPath();g.moveTo(X(-E,AP),Y(AP));g.lineTo(X(E,AP),Y(AP));g.lineTo(X(E,-.18),Y(-.18));g.lineTo(X(-E,-.18),Y(-.18));g.fill();
 const line=(l,col,w,gl)=>{g.save();g.strokeStyle=col;g.lineWidth=w;if(gl){g.shadowColor=col;g.shadowBlur=25}g.beginPath();g.moveTo(X(l,AP),Y(AP));g.lineTo(X(l,-.18),Y(-.18));g.stroke();g.restore()};
 line(-LX/2,'#2c3657',4);line(LX/2,'#2c3657',4);line(-E,COL[-1],9,1);line(E,COL[1],9,1);
 for(let k=Math.max(0,Math.ceil(b));k<B.length&&B[k]-t<AP;k++){const z=B[k]-t;g.strokeStyle=k%4?'rgba(255,255,255,.07)':'rgba(255,255,255,.22)';g.lineWidth=3;g.beginPath();g.moveTo(X(-E,z),Y(z));g.lineTo(X(E,z),Y(z));g.stroke()}
 for(const l of[-1,0,1])pill(X(l*LX,0),HY,1,COL[l],ex.l[l+1],0,p.d>.75&&p.act==l?45:10+14*pulse);
 if(!end)for(let i=N.length;i--;){const n=N[i],z=n.t-t,z2=n.e-t;if(z>AP||z2<0)continue;const col=COL[n.l],x=n.l*LX;
  if(n.e>n.t){const a=Math.max(z,0),m=Math.min(z2,AP),w=66;g.save();g.globalAlpha=z<=0?.95:.55;g.fillStyle=col;g.shadowColor=col;g.shadowBlur=z<=0?50:12;g.beginPath();g.moveTo(X(x-w,a),Y(a));g.lineTo(X(x-w,m),Y(m));g.lineTo(X(x+w,m),Y(m));g.lineTo(X(x+w,a),Y(a));g.fill();g.restore();pill(X(x,a),Y(a),S(a),col,z<=0?ex.l[n.l+1]:'HALTEN',1,z<=0?50:20)}
  else if(z>=0)pill(X(x,z),Y(z),S(z)*1.04,col,ex.l[n.l+1],1,24)}
 for(const n of N){const q=(t-n.t)/.45;if(q>=0&&q<1){const x=X(n.l*LX,0),col=COL[n.l];g.save();g.globalAlpha=(1-q)*fade;g.strokeStyle=g.fillStyle=g.shadowColor=col;g.lineWidth=12*(1-q)+2;g.shadowBlur=30;g.beginPath();g.ellipse(x,HY,112+q*130,40+q*60,0,0,TAU);g.stroke();for(let k=0;k<12;k++){const an=Math.PI*(1+(k+.5)/12),R=60+q*(150+k*37%90);el(x+Math.cos(an)*R*1.3,HY+Math.sin(an)*R+q*q*90,8*(1-q)+1,8*(1-q)+1)}g.restore()}}
 g.globalAlpha=1;const TR=G.track;if(TR)TR.draw(t,acc);if(TR){g.save();g.translate(790,1420);g.scale(.42,.42);g.translate(-540+140,-1330)}hero(t,G.ex,p,fin?'#FF3B5C':p.d>.3?COL[p.act]:'#27C4E8',hold&&t-hold.t>.4,b);if(TR)g.restore();
 if(hold){const u=(t-hold.t)/(hold.e-hold.t),y=G.ex=='jack'?1150:1168;g.beginPath();g.arc(540,y,54,0,TAU);g.fillStyle='#05070f';g.fill();g.lineWidth=13;g.strokeStyle='#2c3657';g.stroke();g.strokeStyle=acc;g.beginPath();g.arc(540,y,54,-TAU/4,-TAU/4+TAU*(1-u));g.stroke();txt(Math.ceil(hold.e-t-1e-6),540,y+3,62)}
 txt(G.title,540,118,74,'#fff',{k:1+.025*pulse,glow:acc,max:860});txt(`${ex.n.toUpperCase()} · LEVEL ${G.level}`,540,180,32,COL[0],{w:800});
 g.fillStyle='#1c2542';g.beginPath();g.roundRect(140,216,800,10,5);g.fill();g.fillStyle=acc;g.beginPath();g.roundRect(140,216,Math.max(10,800*cl(t/T1)),10,5);g.fill();
 const t0=B[lead],seen=N.filter(n=>t>=n.t).length,reps=TR?TR.hits:seen;
 if((t>=t0-.3||demo)&&!end){txt(`${reps}/${N.length}`,1010,420,46,'#fff',{a:'right'});TR&&TR.hud(t);txt(TR?'TREFFER':'WDH.',1010,376,26,'#9fb0d8',{a:'right',w:800});
  let m;for(const q of G.msgs)if(q.t<=t)m=q;if(m&&(hold||t-m.t<1.7))txt(m.s,540,290,68,fin?'#FF5C78':'#fff',{k:1+.35*Math.exp(-12*(t-m.t)),st:14,max:940})}
 if(t<t0-.3&&!demo){const v=g.createLinearGradient(0,240,0,990);v.addColorStop(0,'transparent');v.addColorStop(.2,'rgba(4,6,15,.75)');v.addColorStop(.8,'rgba(4,6,15,.75)');v.addColorStop(1,'transparent');g.fillStyle=v;g.fillRect(0,240,1080,750);
  const st=G.cstep,q=Math.floor((b-(lead-4*st))/st);
  if(q<0){txt('SCHAFFST DU',540,430,112,'#fff',{st:18});txt(`ALLE ${N.length}?`,540,590,190,COL[0],{st:20,glow:COL[0],k:1+.04*pulse});txt('Mach im Takt mit!',540,740,56,'#fff',{w:800,st:10})}
  else{const w=t-B[lead-4*st+q*st];txt(['3','2','1','LOS!'][q],540,560,q==3?260:360,q==3?COL[0]:'#fff',{k:1+.6*Math.exp(-14*w),st:24,glow:acc});txt(ex.tip,540,800,56,'#fff',{w:800,st:10})}}
 if(end){const q=t-T1;txt('GESCHAFFT!',540,470,140,COL[0],{k:1+.5*Math.exp(-10*q),st:20,glow:COL[0]});if(q>.5){txt(TR?`${TR.hits} von ${N.length} erkannt`:`${N.length} Wiederholungen`,540,630,66,'#fff',{st:12});if(TR){txt(TR.points.toLocaleString('de')+' Punkte',540,745,88,'#FFD84A',{st:14});txt(`Beste Serie: ${TR.best}`,540,840,50,'#fff',{w:800,st:10})}else txt('Stark durchgezogen!',540,740,54,'#FFD84A',{w:800,st:10})}
  const cs=[COL[-1],COL[0],COL[1],'#FFD84A'];for(let k=0;k<90;k++){g.save();g.translate((k*137.5)%1080+Math.sin(q*3+k)*30,-60-(k*71)%700+q*(420+k%7*50));g.rotate(q*4+k);g.fillStyle=cs[k%4];g.fillRect(-9,-5,18,10);g.restore()}}}
