export const enabled=typeof location!=='undefined'&&['127.0.0.1','localhost','preview-play.learnretro.com'].includes(location.hostname)&&new URLSearchParams(location.search).has('prints')
export const key='lr:collection:preview:2'
export const first=()=>({wallet:1225,xp:0,goal:'70095154.4.0',owned:{'14898066.2.0':2,'57116033.1.0':1,'73580471.4.0':1},slots:[],packs:1,points:4,wins:0,cup:false,day:false,history:[],listings:[],serial:0})
export function read(){return JSON.parse(localStorage.getItem(key))||first()}
export function save(s){localStorage.setItem(key,JSON.stringify(s))}
export function credit(s,type){
 const win=type!=='Loss', bonus=win&&!s.day?15:0, base=type==='Online'?15:win?10:5
 s.wallet+=base+bonus;s.points+=win?2:1
 if(win){s.day=true;s.wins++}
 const pack=+(s.points>=6)+ +(bonus>0)
 s.packs+=pack;s.points%=6
 s.history.unshift(type+' · +'+(base+bonus)+' tickets');s.history.length=Math.min(s.history.length,20)
 return {win,bonus,base,pack,type}
}
