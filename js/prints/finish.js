// Paint the ink and relief once at scan resolution. Only light moves afterwards.
const clamp01=x=>Math.max(0,Math.min(1,x))
function layer(w,h,readback=false){
 const canvas=document.createElement('canvas')
 canvas.width=w;canvas.height=h
 return canvas.getContext('2d',readback?{willReadFrequently:true}:undefined)
}
// Reads may be denied or return a placeholder. Never stamp those pixels
// over the original, or let an exception interrupt a texture's ready promise.
function readRegion(ctx,x,y,w,h){
 let image
 try{image=ctx.getImageData(x,y,w,h)}catch{return null}
 const a=image.data
 let edges=0,detail=0
 for(let i=4;i<a.length;i+=4){
  if(a[i+3]!==255)return null
  const diff=Math.abs(a[i]-a[i-4])+Math.abs(a[i+1]-a[i-3])+Math.abs(a[i+2]-a[i-2])
  if(diff>18)detail++
  if(diff>135)edges++
 }
 return detail<32||edges>w*h*.6?null:image
}
// Limit Epic to the ink itself. Never fill a rectangle using source-in:
// some mobile canvases rendered the entire fill when compositing failed.
function epicName(img){
 const w=319,h=31,ctx=layer(w,h,true)
 if(!ctx)return null
 ctx.drawImage(img,-29,-33,421,614)
 const ink=readRegion(ctx,0,0,w,h)
 if(!ink)return null
 const a=ink.data
 let light=0,dark=0
 for(let i=0;i<a.length;i+=4){
  if(Math.min(a[i],a[i+1],a[i+2])>200)light++
  if(Math.max(a[i],a[i+1],a[i+2])<72)dark++
 }
 const white=light>dark&&light<w*h*.5
 let count=0,rows=0
 for(let y=0;y<h;y++){
  const gleam=Math.max(0,1-Math.abs(y-12)/12)
  let row=0,run=0
  for(let x=0;x<w;x++){
   const i=4*(y*w+x)
   const hi=Math.max(a[i],a[i+1],a[i+2]),lo=Math.min(a[i],a[i+1],a[i+2])
   const alpha=clamp01(white?(lo-146)/75:(124-hi)/70)
   if(alpha>.3){
    if(++run>65||++row>w*.58)return null
    count++
   }else run=0
   a[i]=255;a[i+1]=180+71*gleam;a[i+2]=30+142*gleam;a[i+3]=alpha>.3?255*alpha:0
  }
  if(row>2)rows++
 }
 if(count<60||count>w*h*.38||rows<8)return null
 try{ctx.putImageData(ink,0,0)}catch{return null}
 return ctx.canvas
}
function lettering(img,t){
 const ctx=layer(421,614,true)
 ctx.drawImage(img,0,0,421,614)
 const ink=readRegion(ctx,29,33,319,31)
 if(!ink)return null
 const a=ink.data
 const mask=layer(319,31)
 // Original scans use white names on spells/traps, dark names on monsters.
 let dark=0,light=0
 for(let i=0;i<a.length;i+=4){
  if(Math.max(a[i],a[i+1],a[i+2])<72)dark++
  if(Math.min(a[i],a[i+1],a[i+2])>200)light++
 }
 const white=light>dark && dark<90
 let coverage=0
 for(let i=0;i<a.length;i+=4){
  const max=Math.max(a[i],a[i+1],a[i+2]),min=Math.min(a[i],a[i+1],a[i+2])
  a[i+3]=255*clamp01(white?(min-115)/90:(126-max)/68)
  coverage+=a[i+3]
 }
 if(coverage>255*319*31*.58)return null
 mask.putImageData(ink,0,0)
 mask.globalCompositeOperation='source-in'
 const colors=[1,7,8].includes(t)?['#f7ffff','#a3bcdd','#fff','#c6d6e5']:
 t===4?['#81e7ff','#fff8c5','#ffabe8','#befaff','#fff']:
 ['#ffef94','#fffbd5','#ffba24','#fff3aa','#ffc93d']
 const grad=mask.createLinearGradient(0,0,13,33)
 colors.forEach((c,i)=>grad.addColorStop(i/(colors.length-1),c))
 mask.fillStyle=grad;mask.fillRect(0,0,319,31)
 mask.canvas.className='letters'
 return mask.canvas
}
// A single transparent die shared by every Epic. Bake it into the artwork
// once per texture, leaving just the existing transform sweep in motion.
let epicDie
function epicFacets(){
 if(epicDie)return epicDie
 const ctx=layer(323,323)
 for(let j=-1;j<22;j++)for(let i=-1;i<16;i++){
  const x=i*24+(j&1)*12,y=j*16
  const phase=(x+.57*y)/28
  const edge=Math.min(1,Math.hypot(x-161,y-161)/158)
  ctx.globalAlpha=(.25+.75*edge)*(.45+.55*Math.cos(phase)**2)
  ctx.fillStyle=Math.sin(phase)>.72?'#ffdd88':Math.sin(phase)<-.2?'#ab88ff':'#f1caff'
  ctx.beginPath()
  ctx.moveTo(x,y-16);ctx.lineTo(x+12,y);ctx.lineTo(x,y+16);ctx.closePath()
  ctx.fill()
  ctx.strokeStyle='#fff5d4';ctx.lineWidth=.9
  ctx.beginPath();ctx.moveTo(x-12,y);ctx.lineTo(x,y-16);ctx.lineTo(x+12,y);ctx.stroke()
 }
 epicDie=ctx.canvas
 return epicDie
}
function pattern(t){
 const ctx=layer(420,420)
 let seed=715
 const rnd=()=>((seed=seed*16807%2147483647)/2147483647)
 if(t===6){
  // Irregular foil facets, clustered into bands rather than a full-card grid.
  for(let i=0;i<2400;i++){
   const x=rnd()*420,y=rnd()*420,d=2+rnd()*8
   const hue=(x*.65+y*.42+300+rnd()*50)%360
   ctx.fillStyle='hsla('+hue+',100%,72%,'+(rnd()**2*.74)+')'
   ctx.fillRect(x,y,d,d)
  }
 }
 if(t===8||t===6){
  for(let i=0;i<(t===8?430:70);i++){
   const x=rnd()*420,y=rnd()*420,d=1.2+rnd()**6*(t===8?16:9)
   ctx.fillStyle=i%3?'#fff':'#96faff'
   ctx.beginPath()
   for(let k=0;k<8;k++){
    const a=k*Math.PI/4,l=k%2?d*.14:d
    ctx.lineTo(x+l*Math.cos(a),y+l*Math.sin(a))
   }
   ctx.fill()
  }
 }
 return ctx.canvas
}
 const colors=['#d9cbb4','#5fc4b8','#b28ae8','#d98bfc','#c7dff3']
const cache=new Map()
export function paint(img,i,retain=true){
  if(!i)return img
  if(retain&&cache.has(img.src+i))return cache.get(img.src+i)
  const ctx=layer(421,614,i===4),{canvas}=ctx
  ctx.drawImage(img,0,0,421,614)
  if(i===4){
   // Canvas filters aren't reliable in every mobile WebView. Convert once
   // during paint, never in animation frames, and leave the card frame intact.
   const art=readRegion(ctx,48,110,325,325)
   if(art){
    const pixels=art.data
    for(let n=0;n<pixels.length;n+=4){
     const luma=(54*pixels[n]+183*pixels[n+1]+19*pixels[n+2])/256
     pixels[n]=pixels[n+1]=pixels[n+2]=(luma-128)*1.18+128
    }
    ctx.putImageData(art,48,110)
   }else{
    // Desaturate the existing drawing without reading or replacing its detail.
    ctx.save()
    ctx.globalCompositeOperation='saturation'
    if(ctx.globalCompositeOperation==='saturation'){
     ctx.fillStyle='#808080'
     ctx.fillRect(48,110,325,325)
    }
    ctx.restore()
   }
  }
  const art=ctx.createLinearGradient(55,120,365,435)
  // Keep Epic violet across the center even between sweeps. Translucent
  // source-over ink preserves the scan without relying on pixel readback.
  const tint=[null,['#00dcc474','#87fcff12','#48dafa66'],['#a34afc28','#8324ed2e','#a64aff28'],['#ff4d9e4a','#ffffff0d','#d866fb66'],['#ffffffae','#dadada72','#fafafabb']][i]
  tint.forEach((v,n)=>art.addColorStop(n/2,v))
  ctx.fillStyle=art;ctx.fillRect(49,111,323,323)
  if(i===2){
   ctx.globalAlpha=.06;ctx.drawImage(epicFacets(),49,111);ctx.globalAlpha=1
  }
  // Keep hard-light emboss off Epic artwork.
  if(i===3){ctx.globalCompositeOperation='screen';ctx.drawImage(pattern(8),49,111,323,323)}
  ctx.globalCompositeOperation='source-over'
  if(i!==1){
   const letters=i===2?epicName(img):lettering(img,[0,2,5,8,7][i])
   if(letters){
    ctx.shadowColor='#241407';ctx.shadowBlur=2;ctx.shadowOffsetY=2
    ctx.drawImage(letters,29,33);ctx.shadowColor='transparent'
   }
  }
  const rim=ctx.createLinearGradient(0,0,421,614)
  const [shade,foil,flash]=[null,['#124558',colors[i],'#afffff'],['#562f91','#bf91ff','#ffe9a9'],['#733390','#fa85cb','#8bffff'],['#51687e',colors[i],'#f3ffff']][i]
  ;[shade,foil,flash,'#fff',shade,foil,flash,shade].forEach((v,n)=>rim.addColorStop([0,.15,.29,.35,.52,.68,.88,1][n],v))
  // Replace the printed dark edge, then polish only the outer bevel.
  ctx.strokeStyle=shade;ctx.lineWidth=14;ctx.strokeRect(7,7,407,600)
  ctx.globalAlpha=.36;ctx.strokeStyle=rim;ctx.strokeRect(7,7,407,600)
  ctx.globalAlpha=1
  const edge=i===1?5:7
  ctx.strokeStyle=rim;ctx.lineWidth=edge
  ctx.strokeRect(edge/2,edge/2,421-edge,614-edge)
  ctx.lineWidth=3;ctx.strokeRect(46,108,329,329)
  if(i===3){
   ctx.lineWidth=2;ctx.strokeStyle='#35132499'
   for(let x=0;x<421;x+=7){ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x+edge/2,edge);ctx.stroke()}
  }
  if(!retain)return canvas
  if(cache.size>=8)cache.delete(cache.keys().next().value)
  cache.set(img.src+i,canvas)
  return canvas
 }
function mountFinish(el,canvas,r){
 const wrap=document.createElement('span')
 wrap.className='studyPrint'
 if(+r===2)wrap.dataset.finish='2'
 wrap.style.setProperty('--tone',colors[r])
 wrap.append(canvas,document.createElement('i'))
 el.prepend(wrap)
}

// Exchange reuses the decoded thumbnail. Keep only near-screen canvases and
// spread the relief and foil work over frames instead of blocking a filter tap.
export function finishGrid(grid,retained=new Map()){
 const key=el=>el.dataset.finish+':'+el.querySelector('img').getAttribute('src')
 function restore(el){
   const id=key(el),wrap=retained.get(id)
   if(!wrap)return false
   retained.delete(id)
   el.prepend(wrap)
   return true
 }
 function save(el){
   const wrap=el.querySelector('.studyPrint')
   if(!wrap)return
   // Detached thumbnails only. Never retain a grid, page or full-size scan.
   wrap.remove()
   if(retained.size>=36)retained.delete(retained.keys().next().value)
   retained.set(key(el),wrap)
 }
 const pending=new Set(), visible=new Set()
 let frame=0,disposed=false
 function render(){
  frame=0
  for(const el of pending){
   pending.delete(el)
   if((!visible.has(el)&&el.dataset.finish!=='4')||!el.isConnected)continue
   const img=el.querySelector('img'),r=+el.dataset.finish
   const ctx=layer(img.naturalWidth,img.naturalHeight)
   const source=paint(img,r,false)
   ctx.drawImage(source,0,0,ctx.canvas.width,ctx.canvas.height)
   source.width=0
   mountFinish(el,ctx.canvas,r)
   break
  }
  if(pending.size)frame=requestAnimationFrame(render)
 }
 function ready(el){
  if(disposed||(!visible.has(el)&&el.dataset.finish!=='4')||el.querySelector('.studyPrint'))return
  pending.add(el)
  if(!frame)frame=requestAnimationFrame(render)
 }
 const observer=new IntersectionObserver(entries=>{
  if(disposed)return
  for(const {target:el,isIntersecting} of entries){
   if(!isIntersecting){
    visible.delete(el);if(el.dataset.finish!=='4')pending.delete(el)
    if(el.dataset.finish!=='4')save(el)
    continue
   }
   visible.add(el)
   if(restore(el))continue
   const img=el.querySelector('img')
   if(img.complete&&img.naturalWidth)ready(el)
   else img.onload=()=>ready(el)
  }
 },{root:grid.closest('main'),rootMargin:'360px 0px'})
 // Rendering can start before a tile is visible. Motion should not.
 const motion=new IntersectionObserver(entries=>{
   if(!disposed)for(const e of entries)e.target.classList.toggle('foilPaused',!e.isIntersecting)
 },{root:grid.closest('main')})
 for(const el of grid.querySelectorAll('.lc-face:not([data-finish="0"])')){
   el.classList.add('foilPaused')
   motion.observe(el)
   if(restore(el)){observer.observe(el);continue}
   // Only 24 Mythics exist. Keep their small canvases mounted for this grid.
   if(el.dataset.finish==='4'){
     const img=el.querySelector('img')
     img.loading='eager'
     if(img.complete&&img.naturalWidth)ready(el)
     else img.onload=()=>ready(el)
   }
   observer.observe(el)
 }
 return ()=>{
  if(disposed)return
  disposed=true
  observer.disconnect();motion.disconnect()
  for(const el of grid.querySelectorAll('.lc-face:has(.studyPrint)'))save(el)
  cancelAnimationFrame(frame)
  pending.clear();visible.clear()
 }
}
export function hand(el,p){
 const key=p?p.scan+'/'+p.r:''
 if(el.dataset.foil===key)return
 el.dataset.foil=key
 el.querySelector('.studyPrint')?.remove()
 if(!p){delete el.dataset.finish;return}
 el.dataset.finish=p.r
 const img=new Image()
 img.onload=()=>{
  if(el.dataset.foil!==key||!el.isConnected)return
  const ctx=layer(421,614)
  ctx.drawImage(paint(img,p.r),0,0)
  mountFinish(el,ctx.canvas,p.r)
 }
 img.src='img/'+p.scan+'.webp'
}
 function sync(table,cam,overlays){
  const {w,h,ox,oy}=table.V
  const point=cam.position.clone()
  for(const [u,node] of overlays){
   const c=table.cards.get(u)
   if(!c?.up||!c.g.visible||!c.m.visible||Math.cos(c.m.rotation.z)<.98||!c.m.material[2].userData.foil){
    node.remove();overlays.delete(u)
   }
  }

  for(const [u,c] of table.cards){
   const i=c.m.material[2].userData.foil
   if(!i||!c.up||!c.g.visible||!c.m.visible||Math.cos(c.m.rotation.z)<.98||!c.m.material[2].userData.foil)continue
   let node=overlays.get(u)
   if(!node){
    node=document.createElement('span')
    node.className='studyPrint studyField'
    node.append(document.createElement('i'))
    table.renderer.domElement.after(node)
    overlays.set(u,node)
   }
   if(node.dataset.finish!==String(i)){
    node.dataset.finish=i;node.style.setProperty('--tone',colors[i])
   }
   const project=(x,z)=>{
    point.set(x*table.CW,.004,z*table.CH).applyMatrix4(c.m.matrixWorld).project(cam)
    return [ox+(1+point.x)*w/2,oy+(1-point.y)*h/2]
   }
   const [x,y]=project(-.5,-.5),[a,b]=project(.5,-.5),[d,e]=project(-.5,.5)
   const transform='matrix('+[(a-x)/100,(b-y)/100,(d-x)/146,(e-y)/146,x,y].join(',')+')'
   if(node._last!==transform){node.style.transform=transform;node._last=transform}
  }
 }
const watched=new WeakSet()
export function track(table){
 if(watched.has(table))return
 watched.add(table)
 const overlays=new Map()
 table.clearFoils=()=>{for(const node of overlays.values())node.remove();overlays.clear()}
 const previous=table.scene.onAfterRender
 table.scene.onAfterRender=function(...args){previous.apply(this,args);sync(table,args[2],overlays)}
}
