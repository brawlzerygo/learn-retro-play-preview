// Paint the ink and relief once at scan resolution. Only light moves afterwards.
const clamp01=x=>Math.max(0,Math.min(1,x))
function layer(w,h){
 const canvas=document.createElement('canvas')
 canvas.width=w;canvas.height=h
 return canvas.getContext('2d')
}
function lettering(img,t){
 const ctx=layer(421,614)
 ctx.drawImage(img,0,0,421,614)
 const ink=ctx.getImageData(29,33,319,31),a=ink.data
 const mask=layer(319,31)
 // Original scans use white names on spells/traps, dark names on monsters.
 let dark=0,light=0
 for(let i=0;i<a.length;i+=4){
  if(Math.max(a[i],a[i+1],a[i+2])<72)dark++
  if(Math.min(a[i],a[i+1],a[i+2])>200)light++
 }
 const white=light>dark && dark<90
 for(let i=0;i<a.length;i+=4){
  const max=Math.max(a[i],a[i+1],a[i+2]),min=Math.min(a[i],a[i+1],a[i+2])
  a[i+3]=255*clamp01(white?(min-115)/90:(126-max)/68)
 }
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
function emboss(img){
 const ctx=layer(330,330)
 ctx.drawImage(img, img.naturalWidth*.117,img.naturalHeight*.18,img.naturalWidth*.766,img.naturalHeight*.527,0,0,330,330)
 const src=ctx.getImageData(0,0,330,330).data, out=ctx.createImageData(330,330)
 for(let i=330;i<330*329;i++){
  let slope=0
  for(let c=0;c<3;c++)slope+=(src[(i-331)*4+c]-src[(i+331)*4+c])/3
  const ink=slope>0?[255,235,164]:[32,13,6]
  out.data.set([...ink,Math.min(225,Math.abs(slope)*1.85)],i*4)
 }
 ctx.putImageData(out,0,0)
 return ctx.canvas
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
export function paint(img,i){
  if(!i)return img
  if(cache.has(img.src+i))return cache.get(img.src+i)
  const ctx=layer(421,614),{canvas}=ctx
  ctx.drawImage(img,0,0,421,614)
  if(i===4){
   ctx.filter='grayscale(100%) contrast(118%)'
   ctx.drawImage(img,49,111,323,323,49,111,323,323)
   ctx.filter='none'
  }
  const art=ctx.createLinearGradient(55,120,365,435)
  const tint=[null,['#00dcc474','#87fcff12','#48dafa66'],['#c289f48c','#8128be12','#b9a8ff55'],['#ff4d9e4a','#ffffff0d','#d866fb66'],['#f1ffffae','#b1dfff72','#eefbffbb']][i]
  tint.forEach((v,n)=>art.addColorStop(n/2,v))
  ctx.fillStyle=art;ctx.fillRect(49,111,323,323)
  if(i===2){ctx.globalCompositeOperation='hard-light';ctx.drawImage(emboss(img),49,111,323,323)}
  if(i===3){ctx.globalCompositeOperation='screen';ctx.drawImage(pattern(8),49,111,323,323)}
  ctx.globalCompositeOperation='source-over'
  if(i!==1){
   ctx.shadowColor='#241407';ctx.shadowBlur=2;ctx.shadowOffsetY=2
   ctx.drawImage(lettering(img,[0,2,5,8,7][i]),29,33);ctx.shadowColor='transparent'
  }
  const rim=ctx.createLinearGradient(0,0,421,614)
  const [shade,foil,flash]=[null,['#124558',colors[i],'#afffff'],['#562f91',colors[i],'#ebdafa'],['#733390','#fa85cb','#8bffff'],['#51687e',colors[i],'#f3ffff']][i]
  ;[shade,foil,flash,'#fff',shade,foil,flash,shade].forEach((v,n)=>rim.addColorStop([0,.15,.29,.35,.52,.68,.88,1][n],v))
  // Replace the printed dark edge, then polish only the outer bevel.
  ctx.strokeStyle=shade;ctx.lineWidth=14;ctx.strokeRect(7,7,407,600)
  ctx.globalAlpha=.36;ctx.strokeStyle=rim;ctx.strokeRect(7,7,407,600)
  ctx.globalAlpha=1
  const edge=i===1?5:7
  ctx.strokeStyle=rim;ctx.lineWidth=edge
  ctx.strokeRect(edge/2,edge/2,421-edge,614-edge)
  ctx.lineWidth=3;ctx.strokeRect(46,108,329,329)
  if(i===3||i===2){
   ctx.lineWidth=2;ctx.strokeStyle='#35132499'
   for(let x=0;x<421;x+=7){ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x+edge/2,edge);ctx.stroke()}
  }
  if(cache.size>=16)cache.delete(cache.keys().next().value)
  cache.set(img.src+i,canvas)
  return canvas
 }
export function hand(el,p){
 const key=p?p.scan+'/'+p.r:''
 if(el.dataset.foil===key)return
 el.dataset.foil=key
 el.querySelector('.studyPrint')?.remove()
 if(!p)return
 el.dataset.finish=p.r
 const img=new Image()
 img.onload=()=>{
  if(el.dataset.foil!==key||!el.isConnected)return
  const ctx=layer(421,614)
  ctx.drawImage(paint(img,p.r),0,0)
  const wrap=document.createElement('span')
  wrap.className='studyPrint'
  wrap.style.setProperty('--tone',colors[p.r])
  wrap.append(ctx.canvas,document.createElement('i'))
  el.prepend(wrap)
 }
 img.src='img/'+p.scan+'.webp'
}
 const overlays=new Map()
 function sync(table,cam){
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
   if(i<1||!c.up||!c.g.visible||!c.m.visible||Math.cos(c.m.rotation.z)<.98||!c.m.material[2].userData.foil)continue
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
 const previous=table.scene.onAfterRender
 table.scene.onAfterRender=function(...args){previous.apply(this,args);sync(table,args[2])}
}
