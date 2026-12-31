/* Ruby (5) and Black Diamond (6), the looks of a member's or supporter's upgraded card: a gem-cut foil, a rim of cut stones and a foil name, all drawn over
   the card's own scan by one shader. The approved pictures: Zack, 2026-12-28 ("Cut gem"; Black Diamond foil is white and ice blue only).
   Small cards (the table, the hand, lists) get one still, painted once, so they cost nothing per frame. Only the big card view moves. */
import * as T from '../../vendor/three.module.min.js'
import {artBase} from '../card-art.js'
export const W=421,H=614
const TYPES=['monster','ritual','fusion','synchro','xyz','spell','trap']
// What the paint needs to know about a card: its frame, and how many stars keep their color
let facts
export function factsOf(id){
 if(!facts){
  facts=new Map()
  for(const f of Object.values(globalThis.FORMATS||{}))for(const c of f?.cards||[])if(!facts.has(c.id)){
   const type=c.k==='spell'||c.k==='trap'?c.k:TYPES.includes(c.k)?c.k:'monster'
   facts.set(c.id,{type,level:type==='spell'||type==='trap'?0:c.lv||0})
  }
  if(!facts.size){facts=null;return {type:'monster',level:0}}
 }
 return facts.get(artBase(id))||{type:'monster',level:0}
}
const FS=`precision highp float;varying vec2 v;uniform sampler2D tex;uniform float kind,type,level,power,lin;uniform vec2 tilt;
vec2 L;
float h1(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
vec2 h2(vec2 p){float n=h1(p);return vec2(n,h1(p+n+7.1));}
float spec(vec2 r,float w){vec2 n=(r-.5)*2.;float d=dot(n-L,n-L);return exp(-d/(w*w));}
float into(float a,float x,float b){return step(a,x)*step(x,b);}
vec3 scan(vec2 p){vec3 c=texture2D(tex,vec2(p.x/421.,1.-p.y/614.)).rgb;return mix(c*12.92,1.055*pow(max(c,vec3(0.)),vec3(1./2.4))-.055,step(.0031308,c));}
vec2 fleck(vec2 p,float s,float w,float dens){vec2 g=floor(p/s),f=fract(p/s)-.5;vec2 r=h2(g),j=(h2(g+31.)-.5)*.55;if(h1(g+77.)>dens)return vec2(0.);vec2 q=abs(f-j);
 float dotb=smoothstep(.34,.03,length(f-j)),star=smoothstep(.05,0.,q.x*q.y*9.)*smoothstep(.5,.0,q.x+q.y);return vec2(max(dotb*.8,star)*spec(r,w),r.x);}
vec3 facet(vec2 p,float s){vec2 a=vec2(p.x/s,p.y/(s*1.25));vec2 q=vec2(a.x+a.y,a.x-a.y),c=floor(q),f=fract(q)-.5;
 float t=abs(f.x)>abs(f.y)?(f.x>0.?0.:1.):(f.y>0.?2.:3.);float tab=step(max(abs(f.x),abs(f.y)),.24);if(tab>.5)t=4.;
 vec2 dir=t<.5?vec2(.8,0.):t<1.5?vec2(-.8,0.):t<2.5?vec2(0.,.8):t<3.5?vec2(0.,-.8):vec2(0.);vec2 n=dir*.55+(h2(c+t*3.1)-.5)*.9;
 float e=min(min(.5-abs(f.x),.5-abs(f.y)),abs(max(abs(f.x),abs(f.y))-.24));if(tab<.5)e=min(e,abs(abs(f.x)-abs(f.y))*.7);
 return vec3(exp(-dot(n-L,n-L)/.16),smoothstep(.035,.0,e),h1(c+t));}
// how much of this spot is the printed name: dark letters, or white ones on Spells, Traps and Xyz Monsters
float ink(vec2 p){if(p.x<29.||p.x>348.||p.y<33.||p.y>60.)return 0.;vec3 c=scan(p)*255.;float a=type>3.5?(min(c.r,min(c.g,c.b))-146.)/75.:(124.-max(c.r,max(c.g,c.b)))/70.;return a>.3?min(a,1.):0.;}
vec3 over(vec3 b,vec4 c){return mix(b,c.rgb,c.a);}
vec4 mix3(vec4 a,vec4 b,vec4 c,float t){return t<.5?mix(a,b,t*2.):mix(b,c,t*2.-1.);}
void main(){vec2 uv=vec2(v.x,1.-v.y),p=uv*vec2(421.,614.);vec3 b=scan(p);L=tilt+(uv-.5)*vec2(1.15,.95);
 bool dia=kind>5.5,mon=type<4.5;
 float ed=min(min(p.x,421.-p.x),min(p.y,614.-p.y)),art=into(48.,p.x,373.)*into(110.,p.y,435.),box=into(28.,p.x,393.)*into(455.,p.y,580.);
 if(dia){ // black and white, with a trace of the frame's own color so card types stay apart. The attribute and the stars keep theirs
  float l=dot(b,vec3(.21,.72,.07))*255.,on=into(352.,p.x,396.)*into(28.,p.y,72.);
  if(mon&&level>.5&&p.y>74.&&p.y<104.){float xyz=step(3.5,type)*step(type,4.5),n=xyz>.5?(p.x-56.)/26.7:(365.-p.x)/26.7;n=clamp(floor(n+.5),0.,level-1.);if(distance(p,vec2(xyz>.5?56.+n*26.7:365.-n*26.7,88.5))<12.2)on=1.;}
  if(on<.5){
   if(art>.5){float x=clamp((l-128.)*1.32+92.,0.,255.);b=x*vec3(.97,.98,1.04)/255.;}
   else{vec3 trace=type<.5?vec3(1.03,1.,.96):type<1.5?vec3(.74,.95,1.26):type<2.5?vec3(1.02,.82,1.2):type<3.5?vec3(1.,1.,1.02):type<4.5?vec3(.98,.98,1.04):type<5.5?vec3(.8,1.06,1.):vec3(1.1,.84,1.06);
    float lift=type>2.5&&type<3.5?(p.y<74.?.34:.68):type>3.5&&type<4.5?.40:.52,x=box>.5?l*.9+6.:l*lift+4.;
    if(box<.5){ // small print turns light on the dark frame
     if(type>3.5&&type<4.5){if(l>120.&&(p.y<104.||p.y>437.))x=l*.92;}
     else if(l<(type>5.5?36.:70.)&&p.x>24.&&p.x<397.&&(p.y>74.&&p.y<104.||p.y>437.&&p.y<452.||p.y>581.&&p.y<597.))x=198.-l*1.1;}
    b=clamp(clamp(x,0.,255.)*(1.+(trace-1.)*(box>.5?.4:1.)),0.,255.)/255.;}}
 }
 if(into(49.,p.x,372.)*into(111.,p.y,434.)>.5){float t=clamp(dot(p-vec2(55.,120.),vec2(310.,315.))/dot(vec2(310.,315.),vec2(310.,315.)),0.,1.);
  b=over(b,dia?mix3(vec4(.04,.047,.07,.36),vec4(1.,1.,1.,.063),vec4(.04,.047,.07,.4),t):mix3(vec4(1.,.12,.24,.36),vec4(.77,0.,.12,.15),vec4(1.,.19,.31,.36),t));}
 // a soft dark edge behind the name
 if(p.x>26.&&p.x<351.&&p.y>30.&&p.y<66.){vec2 q=p-vec2(0.,dia?0.:1.);float s=0.;for(int i=0;i<8;i++){float a=float(i)*.785;s+=ink(q+vec2(cos(a),sin(a))*1.5);}b=mix(b,dia?vec3(0.):mon?vec3(.17,.01,.03):vec3(.3,0.,.05),min(1.,s/8.)*(dia?.7:.55));}
 // the line around the artwork
 {vec2 d=abs(p-vec2(210.5,272.5))-164.5;if(abs(max(d.x,d.y))<1.75){float t=dot(p,vec2(421.,614.))/554237.;vec3 s=dia?vec3(.03,.035,.05):vec3(.36,.015,.07),f=dia?vec3(.29,.31,.36):vec3(.89,.1,.23),l=dia?vec3(.96,.97,1.):vec3(1.,.7,.74);
  b=t<.15?mix(s,f,t/.15):t<.29?mix(f,l,(t-.15)/.14):t<.33?mix(l,vec3(1.),(t-.29)/.04):t<.5?mix(vec3(1.),s,(t-.33)/.17):t<.68?mix(s,f,(t-.5)/.18):t<.86?mix(f,l,(t-.68)/.18):mix(l,s,(t-.86)/.14);}}
 // the foil
 float rim=step(ed,15.),icon=into(350.,p.x,398.)*into(26.,p.y,74.),line=into(74.,p.y,106.);
 float m=mix(.55,1.,art);m=mix(m,.10,box);m=mix(m,.22,max(icon,line*(1.-art)));m*=1.-rim;
 float lum=dot(b,vec3(.3,.6,.1));vec3 stone=dia?vec3(.74,.88,1.):vec3(1.,.07,.22);
 if(!dia)b=mix(b,b*vec3(1.12,.72,.80)+vec3(.05,0.,.01),art*.55);b=mix(b,(b-.5)*1.14+.5,art);
 vec3 f=facet(p,64.),g=facet(p+17.,30.);vec2 a=fleck(p,9.,.35,.5);float I=f.x*.95+g.x*.30+a.x*.9,edge=f.y*(.20+f.x*1.1),hue=f.z;
 float band=exp(-pow(dot(L,normalize(vec2(1.,.55))),2.)*2.1);I=min(I*(.62+.95*band),.72);
 vec3 fire=dia?mix(vec3(.34,.70,1.),vec3(.90,.97,1.),smoothstep(.15,.75,fract(hue*3.))):mix(vec3(1.,.10,.26),vec3(1.,.42,.30),fract(hue*3.));
 vec3 lc=mix(fire,vec3(1.),smoothstep(.45,1.05,I));if(!dia)lc=mix(lc,vec3(1.,.80,.84),.42*smoothstep(.12,.6,I));
 vec3 em=lc*(I+edge)*m*power*(dia?1.22:1.)*(.80-.25*lum)+stone*band*m*.10,col=1.-(1.-clamp(b,0.,1.))*(1.-min(em,1.));
 if(rim>.5){float hor=(p.y<15.||p.y>599.)?1.:0.,along=hor>.5?p.x:p.y,n=floor(along/16.),q=fract(along/16.),k=h1(vec2(n,hor*5.+step(210.,p.x)*3.+step(300.,p.y)*7.)),y=ed/15.;
  float fac=abs(q-.5)*2.>y*1.3?0.:1.;vec2 r=vec2(fract(k*7.3),fract(k*3.7)),nn=(r-.5)*1.5+(fac>.5?vec2(0.,.3):vec2(q>.5?.5:-.5,0.));float s=exp(-dot(nn-L,nn-L)/.22);
  vec3 dk=dia?vec3(.05,.055,.07):vec3(.34,.0,.06),md=dia?vec3(.42,.45,.52):vec3(.86,.05,.17);
  col=mix(dk,md,.25+.55*fac*(1.-y*.4)+.2*k);col+=mix(stone,vec3(1.),.6)*s*1.25;col*=smoothstep(0.,.09,min(q,1.-q))*.6+.4;col+=vec3(.9)*smoothstep(.10,0.,abs(y-.96))*.5;}
 float ia=ink(p);if(ia>0.){float w=exp(-pow((L.x+.25*L.y)*2.2,2.))*(power<.95?.12:1.);
  vec3 nc=dia?mix(vec3(.80,.84,.92),vec3(1.),w):type>3.5||type>1.5&&type<2.5?mix(vec3(1.,.86,.89),vec3(1.),w):mix(vec3(.62,.0,.10),vec3(1.,.93,.94),w);col=mix(col,nc,ia)+ia*w*.35*stone;}
 col=clamp(col,0.,1.);if(lin>.5)col=mix(col/12.92,pow((col+.055)/1.055,vec3(2.4)),step(.04045,col));
 gl_FragColor=vec4(col,1.);}`
const VS='varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}'
let stage,sure=false
function setup(){
 if(stage)return stage
 const u={tex:{value:null},kind:{value:5},type:{value:0},level:{value:0},power:{value:.8},lin:{value:0},tilt:{value:new T.Vector2}}
 const mat=new T.ShaderMaterial({uniforms:u,vertexShader:VS,fragmentShader:FS,depthTest:false,depthWrite:false,toneMapped:false}),scene=new T.Scene
 const mesh=new T.Mesh(new T.PlaneGeometry(2,2),mat);mesh.frustumCulled=false;scene.add(mesh)
 return stage={u,scene,cam:new T.Camera}
}
const STILL=[.55,.38,.8]
function aim(tex,r,id,[x,y,power],lin){
 const {u}=setup(),f=factsOf(id)
 u.tex.value=tex;u.kind.value=r;u.type.value=TYPES.indexOf(f.type);u.level.value=f.level;u.power.value=power;u.lin.value=lin;u.tilt.value.set(x,y)
}
/* The table: painted on the table's own renderer, straight from the scan it loaded, so no picture is copied between canvases (some browsers lose it).
   Returns a texture that frees everything when it is disposed. `again` repaints it after the graphics card was reset. */
export function gemTexture(renderer,tex,r,id,anisotropy=1){
 const rt=new T.WebGLRenderTarget(W,H,{depthBuffer:false,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter,colorSpace:T.SRGBColorSpace,anisotropy})
 const out=rt.texture,free=out.dispose
 out.again=()=>{
  const was=renderer.getRenderTarget(),shadows=renderer.shadowMap.autoUpdate,need=renderer.shadowMap.needsUpdate
  renderer.shadowMap.autoUpdate=false;renderer.shadowMap.needsUpdate=false
  aim(tex,r,id,STILL,1);renderer.setRenderTarget(rt);renderer.render(stage.scene,stage.cam);renderer.setRenderTarget(was)
  renderer.shadowMap.autoUpdate=shadows;renderer.shadowMap.needsUpdate=need
  tex.dispose()   // the scan leaves the graphics card; it goes back up only to repaint
 }
 out.dispose=()=>{free.call(out);rt.dispose();tex.dispose()}
 const gl=renderer.getContext();if(!sure)gl.getError()
 out.again()
 if(!sure){if(gl.getError()){out.dispose();throw Error('gem')}sure=true}   // a graphics card that can't draw it keeps the plain scan, never a black card
 return out
}
// Everywhere else: one small renderer, let go of after a while without work
let own,idle
function renderer(){
 clearTimeout(idle);idle=setTimeout(function rest(){
  if(live.size){idle=setTimeout(rest,20000);return}
  own?.dispose();own?.forceContextLoss();own=null
 },20000)
 if(own&&!own.getContext().isContextLost())return own
 own=new T.WebGLRenderer({alpha:true,antialias:false,preserveDrawingBuffer:true});own.outputColorSpace=T.LinearSRGBColorSpace;own.setPixelRatio(1)
 return own
}
const texOf=img=>{const t=new T.Texture(img);t.colorSpace=T.SRGBColorSpace;t.needsUpdate=true;t.minFilter=T.LinearMipmapLinearFilter;t.generateMipmaps=true;return t}
function shoot(tex,r,id,light,canvas){
 const R=renderer();R.setSize(canvas.width,canvas.height,false);aim(tex,r,id,light,0);R.render(stage.scene,stage.cam)
 const c=canvas.getContext('2d');c.clearRect(0,0,canvas.width,canvas.height);c.drawImage(R.domElement,0,0)
}
const sheet=(w,h)=>Object.assign(document.createElement('canvas'),{width:w,height:h})
const kept=new Map()
// one still, drawn at full size and scaled down, so thin gem edges stay smooth on small cards
export function still(img,r,id,width=W){
 const w=Math.min(W,Math.max(60,Math.ceil(width/20)*20)),key=img.src+r+'/'+w
 if(kept.has(key)){const c=kept.get(key);kept.delete(key);kept.set(key,c);return copy(c)}
 const big=sheet(W,H),tex=texOf(img);try{shoot(tex,r,id,STILL,big)}finally{tex.dispose()}
 let c=big;while(c.width/2>w)c=scale(c,c.width/2);if(c.width!==w)c=scale(c,w)
 if(kept.size>=48)kept.delete(kept.keys().next().value)
 kept.set(key,c);return copy(c)
}
function scale(c,w){const s=sheet(Math.round(w),Math.round(w*H/W)),x=s.getContext('2d');x.imageSmoothingQuality='high';x.drawImage(c,0,0,s.width,s.height);return s}
const copy=c=>scale(c,c.width)
/* The big card view: the light goes round once every 7 seconds. Stops by itself when the card leaves the page or the tab is hidden. */
const live=new Set()
export function moving(img,r,id,width){
 const w=Math.min(W,Math.round(width)),canvas=sheet(w,Math.round(w*H/W)),tex=texOf(img),me={}
 live.add(me);let t0=0,last=0,seen=false
 const stop=()=>{live.delete(me);tex.dispose()}
 function frame(t){
  if(canvas.isConnected)seen=true;else if(seen||t-t0>4000&&t0){stop();return}
  t0||=t
  if(!document.hidden&&canvas.isConnected&&t-last>31){last=t;const a=(t-t0)/7000*Math.PI*2+.6;try{shoot(tex,r,id,[Math.sin(a),.62*Math.cos(a),1],canvas)}catch{stop();return}}
  requestAnimationFrame(frame)
 }
 shoot(tex,r,id,[Math.sin(.6),.62*Math.cos(.6),1],canvas);requestAnimationFrame(frame)
 return canvas
}
