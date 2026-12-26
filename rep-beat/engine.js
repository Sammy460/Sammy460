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
// Scheibe mit dickem weißem Rand. full: Note, sonst Ziel
function pill(x,y,s,col,lab,full,glow){const a=108*s,b=74*s;g.save();g.shadowColor=col;g.shadowBlur=glow;g.beginPath();g.ellipse(x,y,a,b,0,0,TAU);if(full){const v=g.createRadialGradient(x,y-b*.4,2,x,y,a);v.addColorStop(0,col);v.addColorStop(1,'#0a0f1e');g.fillStyle=col;g.fill();g.shadowBlur=0;g.globalAlpha*=.55;g.fillStyle=v;g.fill();g.globalAlpha/=.55}else{g.fillStyle='rgba(6,8,20,.45)';g.fill()}g.shadowBlur=0;g.lineWidth=(full?13:6)*s;g.strokeStyle='#fff';if(!full)g.globalAlpha*=.8;g.stroke();if(!full){g.globalAlpha/=.8;g.lineWidth=5*s;g.strokeStyle=col;g.beginPath();g.ellipse(x,y,a-11*s,b-11*s,0,0,TAU);g.stroke()}g.restore();
 if(s>.3)txt(lab,x,y+2*s,(String(lab).length<3?76:36)*s,'#fff',{max:180*s,st:7*s})}
const el=(x,y,a,b,r=0)=>{g.beginPath();g.ellipse(x,y,a,b,r,0,TAU);g.fill()};
function pose(t,N){let d=0,act=0;for(const n of N){if(n.t-t>.3)break;const v=Math.min(sm((t-n.t+.24)/.24),1-sm((t-(n.e>n.t?n.e:n.t+.07))/.27));if(v>d){d=v;act=n.l}}return{d,act}}
function beatAt(t,B){let a=0,b=B.length-1;if(t<=B[0])return(t-B[0])/(B[1]-B[0]);while(b-a>1){const m=a+b>>1;B[m]<=t?a=m:b=m}return a+(t-B[a])/(B[a+1]-B[a])}
function frame(t,G,demo){const{notes:N,beats:B,lead,end:T1}=G,ex=EX[G.ex],b=beatAt(t,B),end=t>=T1&&!demo,p=end?{d:0,act:0}:pose(t,N),pulse=Math.exp(-6*(((b%1)+1)%1)),ef=Math.min(G.eq.length/28-1,Math.max(0,Math.round(t*30)))*28;
 const hold=N.find(n=>n.e>n.t&&t>=n.t&&t<n.e),fin=hold&&hold.fin,acc=fin?'#FF3B5C':hold?COL[hold.l]:'#27C4E8';
 const bg=g.createLinearGradient(0,0,0,1920);bg.addColorStop(0,'#04060f');bg.addColorStop(.3,'#0a1530');bg.addColorStop(1,'#050814');g.globalAlpha=1;g.fillStyle=bg;g.fillRect(0,0,1080,1920);
 const r=g.createRadialGradient(540,520,20,540,520,760);r.addColorStop(0,acc);r.addColorStop(1,'transparent');g.globalAlpha=(hold?.34:.18)+.1*pulse;g.fillStyle=r;g.fillRect(0,0,1080,1920);
 g.globalAlpha=.35+.25*pulse;g.fillStyle=acc;for(let k=0;k<28;k++){const v=(G.eq[ef+k]||0)*190+3;g.fillRect(k*38.6+5,560-v,29,v)}
 g.globalAlpha=.14;g.strokeStyle=acc;g.lineWidth=2;for(let k=-9;k<10;k++){g.beginPath();g.moveTo(540+k*60,560);g.lineTo(540+k*420,1920);g.stroke()}for(let k=0;k<12;k++){const y=560+1360/(1+(k+1-(((b%1)+1)%1))*.55);g.beginPath();g.moveTo(0,y);g.lineTo(1080,y);g.stroke()}
 const TR=G.track;if(TR)TR.back();
 const fade=end?.15:1,E=LX*1.5;g.globalAlpha=fade;g.fillStyle=TR?'rgba(5,8,18,.12)':'rgba(5,8,18,.82)';g.beginPath();g.moveTo(X(-E,AP),Y(AP));g.lineTo(X(E,AP),Y(AP));g.lineTo(X(E,-.18),Y(-.18));g.lineTo(X(-E,-.18),Y(-.18));g.fill();
 const line=(l,col,w,gl)=>{g.save();g.strokeStyle=col;g.lineWidth=w;if(gl){g.shadowColor=col;g.shadowBlur=25}g.beginPath();g.moveTo(X(l,AP),Y(AP));g.lineTo(X(l,-.18),Y(-.18));g.stroke();g.restore()};
 line(-LX/2,'#2c3657',4);line(LX/2,'#2c3657',4);line(-E,COL[-1],9,1);line(E,COL[1],9,1);
 for(let k=Math.max(0,Math.ceil(b));k<B.length&&B[k]-t<AP;k++){const z=B[k]-t;g.strokeStyle=k%4?'rgba(255,255,255,.07)':'rgba(255,255,255,.22)';g.lineWidth=3;g.beginPath();g.moveTo(X(-E,z),Y(z));g.lineTo(X(E,z),Y(z));g.stroke()}
 for(const l of[-1,0,1])pill(X(l*LX,0),HY,1,COL[l],ex.l[l+1],TR?TR.on[l<0?'L':l?'R':'C']:0,p.d>.75&&p.act==l?45:10+14*pulse);
 if(!end&&!TR?.mods.hid)for(const n of N){const z=n.t-t;if(z>.9)break;if(z>0){const k=1+1.3*z/.9;g.save();g.globalAlpha=cl((.9-z)/.3);g.lineWidth=7;g.strokeStyle=COL[n.l];g.beginPath();g.ellipse(X(n.l*LX,0),HY,108*k,74*k,0,0,TAU);g.stroke();g.restore()}}
 if(!end)for(let i=N.length;i--;){const n=N[i],z=n.t-t,z2=n.e-t;if(z>AP||z2<0)continue;g.globalAlpha=TR?.mods.hid&&z>0?cl((z-.5)/.6):1;const col=COL[n.l],x=n.l*LX;
  if(n.e>n.t){const a=Math.max(z,0),m=Math.min(z2,AP),w=66;g.save();g.globalAlpha=z<=0?.95:.55;g.fillStyle=col;g.shadowColor=col;g.shadowBlur=z<=0?50:12;g.beginPath();g.moveTo(X(x-w,a),Y(a));g.lineTo(X(x-w,m),Y(m));g.lineTo(X(x+w,m),Y(m));g.lineTo(X(x+w,a),Y(a));g.fill();g.restore();pill(X(x,a),Y(a),S(a),col,z<=0?ex.l[n.l+1]:'HALTEN',1,z<=0?50:20)}
  else if(z>=0)pill(X(x,z),Y(z),S(z)*1.04,col,i%4+1,1,18)}
 for(const n of N){const q=(t-n.t)/.45;if(q>=0&&q<1){const x=X(n.l*LX,0),col=COL[n.l];g.save();g.globalAlpha=(1-q)*fade;g.strokeStyle=g.fillStyle=g.shadowColor=col;g.lineWidth=12*(1-q)+2;g.shadowBlur=30;g.beginPath();g.ellipse(x,HY,108+q*70,74+q*48,0,0,TAU);g.stroke();for(let k=0;k<12;k++){const an=Math.PI*(1+(k+.5)/12),R=60+q*(150+k*37%90);el(x+Math.cos(an)*R*1.3,HY+Math.sin(an)*R+q*q*90,8*(1-q)+1,8*(1-q)+1)}g.restore()}}
 g.globalAlpha=1;if(TR)TR.draw(t);
 if(TR)for(const n of N){const q=n.st?t-n.jt:9;if(q>=0&&q<.6){g.save();g.globalAlpha=1-q/.6;txt(n.w[0],cl(X(n.l*LX,0),250,830),HY-q*50,n.g?84:120,n.w[1],{st:14,k:1+.4*Math.exp(-16*q)});g.restore()}}
 if(hold){const u=(t-hold.t)/(hold.e-hold.t),y=1168;g.beginPath();g.arc(540,y,54,0,TAU);g.fillStyle='#05070f';g.fill();g.lineWidth=13;g.strokeStyle='#2c3657';g.stroke();g.strokeStyle=acc;g.beginPath();g.arc(540,y,54,-TAU/4,-TAU/4+TAU*(1-u));g.stroke();txt(Math.ceil(hold.e-t-1e-6),540,y+3,62)}
 if(!TR||t<B[lead]-.3){txt(G.title,540,118,56,'#fff',{k:1+.025*pulse,glow:acc,max:960});txt(`${ex.n.toUpperCase()} · ${['LEICHT','NORMAL','SCHWER','EXTREM'][G.level-1]}`,540,180,32,COL[0],{w:800});
 g.fillStyle='#1c2542';g.beginPath();g.roundRect(140,216,800,10,5);g.fill();g.fillStyle=acc;g.beginPath();g.roundRect(140,216,Math.max(10,800*cl(t/T1)),10,5);g.fill();}
 const t0=B[lead],seen=N.filter(n=>t>=n.t).length,reps=TR?TR.hits:seen;
 if(t>=t0-.3&&!end&&!demo){TR&&TR.hud(t,(t-t0)/(T1-t0));
  let m;for(const q of G.msgs)if(q.t<=t)m=q;if(m&&(hold||t-m.t<1.7))txt(m.s,540,250,46,fin?'#FF5C78':'#fff',{w:800,st:10,max:900})}
 if(t<t0-.3&&!demo){const v=g.createLinearGradient(0,240,0,990);v.addColorStop(0,'transparent');v.addColorStop(.2,'rgba(4,6,15,.75)');v.addColorStop(.8,'rgba(4,6,15,.75)');v.addColorStop(1,'transparent');g.fillStyle=v;g.fillRect(0,240,1080,750);
  const st=G.cstep,q=Math.floor((b-(lead-4*st))/st);
  if(q<0){txt('SCHAFFST DU',540,430,112,'#fff',{st:18});txt(`ALLE ${N.length}?`,540,590,190,COL[0],{st:20,glow:COL[0],k:1+.04*pulse});txt('Mach im Takt mit!',540,740,56,'#fff',{w:800,st:10})}
  else{const w=t-B[lead-4*st+q*st];txt(['3','2','1','LOS!'][q],540,560,q==3?260:360,q==3?COL[0]:'#fff',{k:1+.6*Math.exp(-14*w),st:24,glow:acc});txt(ex.tip,540,800,56,'#fff',{w:800,st:10})}}
 if(end){const q=t-T1;txt('GESCHAFFT!',540,760,140,COL[0],{k:1+.5*Math.exp(-10*q),st:20,glow:COL[0]});
  const cs=[COL[-1],COL[0],COL[1],'#FFD84A'];for(let k=0;k<90;k++){g.save();g.translate((k*137.5)%1080+Math.sin(q*3+k)*30,-60-(k*71)%700+q*(420+k%7*50));g.rotate(q*4+k);g.fillStyle=cs[k%4];g.fillRect(-9,-5,18,10);g.restore()}}}
