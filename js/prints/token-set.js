// Tokens as collectible cards (Zack, 2026-12-24). One entry per name, never above Legendary, and one copy covers every token of that name.
import {tokenRows,tokenKeys} from './token-rows.js?v=1087&b=1798252992'
export const tokenTop=3
export const tokens=new Map(tokenRows.map(([name,codes,by,formats])=>[codes[0],{id:codes[0],name,codes,by,formats:formats.split(' ')}]))
const reps=new Map(tokenRows.flatMap(([,codes])=>codes.map(c=>[c,codes[0]])))
export const isToken=id=>tokens.has(+id)
// The set's id for a token in a duel ('tok-sheep', 'tok-29843093'), or undefined
export const tokenRep=id=>typeof id==='string'&&id.startsWith('tok-')?tokenKeys[id]??reps.get(+id.slice(4)):undefined
// Which picture a token in a duel shows: its own, or for a name the engine gives one id (the four Sheep) one after the other
export function tokenFace(id,u){
 const t=tokens.get(tokenRep(id))
 return t?tokenKeys[id]?t.codes[(+u||0)%t.codes.length]:+id.slice(4):undefined
}
// The rarity a player's tokens of this name wear: the one they chose, while they still own it
export const tokenRank=(s,rep)=>{const r=s?.wear?.[rep];return r>0&&r<=tokenTop&&s.owned?.[rep+'.'+r]>0?r:0}
// What the duel room needs from an account: {token id: rarity} for the tokens worn above Common
export function wornTokens(s){
 const out={}
 for(const id of tokens.keys()){const r=tokenRank(s,id);if(r)out[id]=r}
 return out
}
