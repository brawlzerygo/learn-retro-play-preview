import {collectionRoom} from './clubhouse.js'
// Preview-only adapter. No account grants or network transactions.
import {read,save,credit} from './wallet.js'
import {catalog,describe,canonical} from './pool.js'
import {artworks} from '../alternate-art.js?v=1040&b=1798150295'
import {paint,hand,track} from './finish.js'

const pool=catalog(window.FORMATS,artworks)
const style=document.createElement('link')
style.rel='stylesheet';style.href='css/print-faces.css';document.head.append(style)
const roomStyle=document.createElement('link')
roomStyle.rel='stylesheet';roomStyle.href='css/clubhouse.css';document.head.append(roomStyle)
let current,slots=[],receipt
const instances=new Map()
function forCopy(u,id,owner){
 const game=window.__lr?.D
 if(!game||game.online||owner!==0||!id||u==null)return
 if(game!==current){
  current=game;instances.clear()
  slots=read().slots.map(k=>describe(pool,k))
 }
 if(!instances.has(u)){
  const i=slots.findIndex(p=>p.id===canonical(id))
  if(i!==-1)instances.set(u,slots.splice(i,1)[0])
 }
 const item=instances.get(u)
 return item?.id===canonical(id)?item:null
}
function open(page='binder',done){
 if(document.getElementById('print-panel'))return
 const dlg=document.createElement('dialog'),frame=document.createElement('iframe')
 dlg.id='print-panel'
 dlg.style.cssText='position:fixed;inset:0;margin:0;max-width:none;max-height:none;width:100%;height:100%;padding:0;border:0;background:#130e0b;overflow:hidden'
 frame.style.cssText='border:0;width:100%;height:100%;display:block'
 frame.src='js/prints/panel.html?'+page;frame.title='Binders'
 dlg.append(frame);document.body.append(dlg)
 dlg.onclose=()=>{dlg.remove();done?.()}
 dlg.showModal()
}
function result(d,facts){
 receipt=null
 if(!d||d.rewound||d.practice||d.online||d.gx||facts.gaveUp||!['win','loss'].includes(facts.result))return
 if(facts.practice&&!new URLSearchParams(location.search).has('printTrial'))return
 if(facts.result==='loss'&&facts.yourTurns<5)return
 const s=read()
 receipt=credit(s,facts.result==='win'?'CPU':'Loss')
 save(s)
}
addEventListener('lr:show',e=>{
 if(e.detail!=='results')return
 document.querySelector('#printReceipt')?.remove()
 if(!receipt)return
 const b=document.createElement('button')
 b.className='gb';b.id='printReceipt'
 b.textContent='+'+(receipt.base+receipt.bonus)+' tickets · Exchange'
 b.onclick=()=>open('exchange')
 b.style.cssText='display:flex;align-items:center;justify-content:center;order:0;flex:none;width:100%;min-height:48px;border-radius:12px;border:1px solid #da7735;background:#342011;color:#ffc069;font:700 17px "Space Grotesk",sans-serif;cursor:pointer'
 document.querySelector('#s-results').append(b)
})
window.lrPrints={
 open,result,read,pool,collectionRoom,
 hand(el,c){hand(el,forCopy(c.u,c.id,0))},
 material(table,c,u,opts){
  const item=forCopy(u,opts.id,opts.owner??(c.side===1?0:1))
  if(!item)return
  track(table)
  c.m.material[2]=table.faceMat('foil/'+item.scan+'/'+item.r)
 },
 paint
}
