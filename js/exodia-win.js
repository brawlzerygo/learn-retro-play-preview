// The Exodia win (1.98.1; Zack approved the clips 2026-12-22, mockups/five-seals/seals.js): the winner's own five cards fly out of the hand and lock
// onto a five-pointed star, it cracks and the light comes through. The game's own card files and our own light; one canvas, gone at the end.
const cl=x=>Math.max(0,Math.min(1,x)),k=(t,a,b)=>cl((t-a)/(b-a)),out=x=>1-(1-x)**3,inn=x=>x**3,soft=x=>x*x*(3-2*x),mix=(a,b,x)=>a+(b-a)*x,rnd=n=>{const x=Math.sin(n*127.1+3.7)*43758.5;return x-Math.floor(x)};
export const K={fly:.5,step:.26,full:2.2,crack:2.5,open:3.25,flood:3.7,word:3.85,end:5.3};
const C=(w,h)=>{const c=document.createElement('canvas');c.width=Math.ceil(w);c.height=Math.ceil(h);return c};
// order: crown, arm (screen left), leg (left), leg (right), arm (right). Arms sit above legs.
const ANG=[-90,-162,126,54,-18].map(a=>a*Math.PI/180);
// order: head, right arm, right leg, left leg, left arm, so each limb's picture joins the body: his right side is on our left
export const IDS=[33396948,70903634,8124921,44519536,7902349];
async function make(W,H,d,hand,pics,say){
 const CARD=await Promise.all(pics.map(s=>{const m=new Image();m.src=s;return m.decode().then(()=>m)}));
 const M=W<700,cv=C(W*d,H*d);cv.style.cssText='position:absolute;inset:0;width:100%;height:100%;z-index:71;touch-action:manipulation';const x=cv.getContext('2d');
 const cx=W/2,cy=M?H*.43:H*.47,R=M?Math.min(W*.33,H*.2):H*.29,sw=M?W*.125:H*.105;
 const orb=C(256,256),o=orb.getContext('2d');let g=o.createRadialGradient(128,128,0,128,128,128);g.addColorStop(0,'#fffaf0');g.addColorStop(.2,'#ffd9a8');g.addColorStop(.48,'#ff7a2a88');g.addColorStop(1,'#ff5a1000');o.fillStyle=g;o.fillRect(0,0,256,256);
 const beam=C(900,900),b=beam.getContext('2d');b.translate(450,450);for(let i=0;i<26;i++){const a=i/26*6.283+rnd(i)*.2,w=.02+rnd(i+50)*.06;b.beginPath();b.moveTo(0,0);b.arc(0,0,450,a,a+w);b.closePath();b.fillStyle=`rgba(255,190,130,${.2+rnd(i+9)*.4})`;b.fill()}b.globalCompositeOperation='destination-in';g=b.createRadialGradient(0,0,20,0,0,450);g.addColorStop(0,'#000');g.addColorStop(1,'#0000');b.fillStyle=g;b.fillRect(-450,-450,900,900);
 const P=ANG.map(a=>[cx+Math.cos(a)*R,cy+Math.sin(a)*R]),SEQ=[0,2,4,1,3],go=i=>K.fly+SEQ.indexOf(i)*K.step,lock=i=>go(i)+.36,IN=R*.42;
 const glow=(X,Y,s,a)=>{if(a<=0||s<=0)return;x.globalAlpha=cl(a);x.drawImage(orb,X-s/2,Y-s/2,s,s);x.globalAlpha=1};
 const draw=t=>{
  x.setTransform(d,0,0,d,0,0);x.clearRect(0,0,W,H);x.globalAlpha=1;x.globalCompositeOperation='source-over';
  const cr=k(t,K.crack,K.open),fl=k(t,K.open,K.flood),sh=(cr*5*(1-fl)+k(t,K.open,K.open+.05)*(1-k(t,K.open,K.open+.4))*10)*(M?.5:1),f=Math.floor(t*30);x.translate((rnd(f)-.5)*sh,(rnd(f+99)-.5)*sh);
  x.globalAlpha=soft(k(t,0,.55))*.9;g=x.createRadialGradient(cx,cy,0,cx,cy,Math.max(W,H)*.75);g.addColorStop(0,'#33190f');g.addColorStop(.5,'#150b08');g.addColorStop(1,'#070403');x.fillStyle=g;x.fillRect(-20,-20,W+40,H+40);x.globalAlpha=1;
  // the star: cards lock in the star's own drawing order, each line runs on to the next card, the last one closes it
  const push=1+soft(fl)*.9;x.save();x.translate(cx,cy);x.scale(push,push);x.translate(-cx,-cy);x.globalCompositeOperation='lighter';x.lineCap='round';
  for(const[w,c]of[[M?8:18,'rgba(255,96,20,.28)'],[M?2:4.5,'rgba(255,222,184,.95)']]){x.lineWidth=w;x.strokeStyle=c;x.globalAlpha=1-fl;for(let j=0;j<5;j++){const a=SEQ[j],e=SEQ[(j+1)%5],u=soft(k(t,lock(a),j<4?lock(e):K.full));if(!u)continue;x.beginPath();x.moveTo(...P[a]);x.lineTo(mix(P[a][0],P[e][0],u),mix(P[a][1],P[e][1],u));x.stroke()}
   const ring=soft(k(t,lock(0),K.full));if(ring){x.beginPath();x.arc(cx,cy,R,-Math.PI/2,-Math.PI/2+ring*Math.PI*2);x.stroke()}}
  // cracks run out from the hub, then the light comes through
  if(cr>0){x.lineWidth=M?2:4;x.strokeStyle='#fff3e2';x.globalAlpha=1-fl;for(let i=0;i<11;i++){let a=i/11*6.283+rnd(i)*.3,r=0,X=cx,Y=cy;const L=R*(.7+rnd(i+30)*.9)*out(cr);x.beginPath();x.moveTo(X,Y);for(let j=0;j<5;j++){r+=L/5;a+=(rnd(i*9+j)-.5)*.5;x.lineTo(cx+Math.cos(a)*r,cy+Math.sin(a)*r)}x.stroke()}}
  x.restore();x.globalAlpha=1;x.globalCompositeOperation='lighter';
  const full=k(t,K.full-.15,K.full+.2);glow(cx,cy,R*(.5+full*.7+cr*1.6+Math.sin(t*30)*.04*cr),k(t,lock(0),K.full)*.9*(1-.55*k(t,K.word,K.word+.6)));
  if(cr>0){x.save();x.translate(cx,cy);x.rotate(t*.15);x.globalAlpha=cr*.8*(1-.72*k(t,K.word+.1,K.word+.7));const z=Math.hypot(W,H)*(.5+cr*.9);x.drawImage(beam,-z/2,-z/2,z,z);x.restore();x.globalAlpha=1}
  x.globalCompositeOperation='source-over';
  // the seals: out of the hand, a curved flight, a hard lock, then pushed outward when it opens
  for(let i=0;i<5;i++){const h=hand[i],up=out(k(t,.05+i*.04,.45)),u=soft(k(t,go(i),lock(i))),hit=k(t,lock(i)-.02,lock(i)+.3),far=1+inn(fl)*2.2;if(fl>=1)break;
   const px=cx+(P[i][0]-cx)*far,py=cy+(P[i][1]-cy)*far,X=mix(h.x,px,u),Y=mix(h.y-up*(M?26:50),py,u)-Math.sin(u*Math.PI)*(M?26:60),s=mix(h.w,sw*1.5,u)*(1+(hit>0?(1-hit)*.25:0));
   x.globalCompositeOperation='lighter';glow(X,Y,s*2.5,(.4*up+.3*u)*(1-fl));x.globalCompositeOperation='source-over';x.save();x.translate(X,Y);x.rotate((h.r||0)*(1-u)+Math.sin(u*Math.PI)*(i<3?-.4:.4)+fl*(i<3?-.6:.6));x.globalAlpha=1-fl;x.drawImage(CARD[i],-s/2,-s*.729,s,s*1.458);if(hit>0&&hit<1){x.globalAlpha=(1-hit)*.7;x.fillStyle='#ffe6c8';x.fillRect(-s/2,-s*.729,s,s*1.458)}x.restore();x.globalAlpha=1;
   if(hit>0&&hit<1){x.globalCompositeOperation='lighter';x.strokeStyle=`rgba(255,196,140,${1-hit})`;x.lineWidth=(M?3:6)*(1-hit);x.beginPath();x.arc(P[i][0],P[i][1],s*(.4+out(hit)*.6),0,7);x.stroke();for(let j=0;j<8;j++){const a=rnd(i*20+j)*6.28,D=s*(.3+out(hit)*(.7+rnd(j+i)*.5));glow(P[i][0]+Math.cos(a)*D,P[i][1]+Math.sin(a)*D,(M?8:16)*(1-hit*.6),1-hit)}x.globalCompositeOperation='source-over'}}
  // the flood, then VICTORY
  if(fl>0){x.globalCompositeOperation='lighter';glow(cx,cy,Math.hypot(W,H)*3*inn(fl)+R,1-k(t,K.flood,K.flood+.7));x.globalCompositeOperation='source-over';const w=k(t,K.open+.2,K.flood)*(1-k(t,K.flood,K.flood+.7));x.globalAlpha=w*.8;x.fillStyle='#ffd2a0';x.fillRect(-20,-20,W+40,H+40);x.globalAlpha=1}
  const v=k(t,K.word,K.word+.4);if(v>0){const z=M?W*.185:H*.24;x.save();x.translate(cx,cy);x.scale(mix(1.25,1,out(v)),mix(1.25,1,out(v)));x.globalAlpha=out(v);x.font=`700 ${z}px "Space Grotesk"`;x.textAlign='center';x.textBaseline='middle';x.shadowColor='#ff6a1f';x.shadowBlur=z*.25*d;x.fillStyle=say==='DEFEAT'?'#dce6f2':'#fff1dc';x.fillText(say,0,0);x.shadowBlur=0;x.font=`600 ${Math.max(16,z*.2)}px "Space Grotesk"`;x.globalAlpha=out(k(t,K.word+.25,K.word+.6));x.fillStyle='#fff1dc';x.fillText('All five pieces',0,z*.8);x.restore()}
 };return{cv,draw};
}

/* o: { host, W, H, scale, hand: [{x,y,w,r} for each of IDS], pics, win, still, play(sound), word() } Resolves when it is over or skipped; fade() takes the canvas away. */
export async function exodia(o){
 const S=await make(o.W,o.H,Math.min(2,Math.max(1,(devicePixelRatio||1)*o.scale)),o.hand,o.pics,o.win?'VICTORY':'DEFEAT');
 if(o.gone())return ()=>{};
 o.host.append(S.cv);
 const fade=()=>{const a=S.cv.animate([{opacity:1},{opacity:0}],{duration:260,fill:'forwards'});a.onfinish=()=>S.cv.remove();S.cv.style.pointerEvents='none'};
 const cues=[...[0,1,2,3,4].map(i=>[K.fly+i*K.step+.34,'place']),[K.full-.05,'activate'],[K.crack,'destroy'],[K.open,'tribute']];
 await new Promise(done=>{
  let raf=0,t0=0,said=false;const end=()=>{cancelAnimationFrame(raf);removeEventListener('keydown',key,true);clearInterval(watch);if(!said&&!o.gone())o.word();done()};
  const key=e=>{if(e.metaKey||e.ctrlKey||e.altKey||['Shift','Tab'].includes(e.key))return;e.preventDefault();e.stopImmediatePropagation();if(!e.repeat)end()},watch=setInterval(()=>{if(o.gone())end()},200);
  addEventListener('keydown',key,true);S.cv.addEventListener('pointerdown',e=>{e.preventDefault();e.stopPropagation();end()});
  if(o.still){S.draw(K.full+.2);setTimeout(end,1600);return}
  const tick=now=>{t0||=now;const t=(now-t0)/1000;while(cues.length&&t>=cues[0][0])o.play(cues.shift()[1]);if(!said&&t>=K.word-.1){said=true;o.word()}if(t>=K.end)return end();S.draw(t);raf=requestAnimationFrame(tick)};
  raf=requestAnimationFrame(tick);
 });
 return fade;
}
