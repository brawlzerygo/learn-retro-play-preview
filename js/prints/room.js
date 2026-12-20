// Pixel art for both rooms, on a shared 195-unit grid.
export function room(cards=false,web=false){
 let seed=907,rand=n=>(seed=seed*16807%2147483647)%n
 let s='<svg aria-hidden="true" class="clubScene" style="width:100%!important;height:100%!important;stroke:none!important" viewBox="0 0 195 ' +(cards?182:395)+'" preserveAspectRatio="none" shape-rendering="crispEdges"><defs><linearGradient id="clubDusk" x2="0" y2="1"><stop stop-color="#664678"/><stop offset=".43" stop-color="#e88282"/><stop offset="1" stop-color="#ffcb77"/></linearGradient></defs>'
 const box=(x,y,w,h,c)=>s+='<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" fill="'+c+'"/>'
 const ink='#412039',shadow='#814048',wood='#c66b40',light='#ffd17e',rose='#de685f',cream='#ffe4ac'
 box(0,0,195,395,'#df905a')
 for(let x=0;x<195;x+=12)box(x,0,2,395,'#eb995c')
 box(8,0,179,114,ink);box(12,0,171,110,'url(#clubDusk)')
 for(let i=0;i<72;i++)box(13+rand(169),rand(55),1,1,cream)
 s+='<ellipse cx="140" cy="49" rx="'+(web?12:20)+'" ry="20" fill="#ffda87"/>'
 for(let i=0;i<14;i++){let x=14+rand(136),y=13+rand(51);box(x,y,13+rand(14),2,'#ffb294');box(x+4,y-2,7,2,'#ffb294')}
 for(let j=0;j<2;j++)for(let x=13;x<179;){
 const w=7+rand(10),y=55+rand(28)+j*19,col=j?'#4b365c':'#955578'
 box(x,y,Math.min(w,183-x),110-y,col);box(x+2,y-3,4,3,col)
 for(let dx=x+2;dx<Math.min(x+w-1,182);dx+=4)for(let dy=y+4;dy<109;dy+=6)if(rand(3))box(dx,dy,2,3,rand(2)?'#e79573':'#ffd79c')
 x+=w
 }
 for(let x of [12,93,179]){box(x,0,4,110,ink);box(x,0,1,110,wood)}
 box(13,42,170,3,ink)
 for(let i=0;i<2;i++){
 let x=i?5:186
 box(x,0,4,114,shadow)
 for(let d=0;d<6;d++)box(i?x+3*d:x-3*d,0,3,90-14*d,d%2?'#a74343':'#c95845')
 }
 function plank(y,h){box(0,y,195,h,ink);box(0,y+2,195,h-5,wood);box(0,y+2,195,2,light);box(0,y+h-6,195,3,shadow);for(let j=0;j<24;j++)box(rand(195),y+4+rand(h-10),rand(8)+2,1,shadow)}
 function plant(x,y){
 box(x-7,y-12,14,12,ink);box(x-6,y-10,12,9,rose);box(x-8,y-13,16,3,shadow);box(x-4,y-9,2,6,light)
 box(x,y-37,2,24,'#30504b')
 for(let j=0;j<26;j++){let a=x+rand(21)-11,b=y-35+rand(18);box(a,b,7,4,'#244447');box(a+1,b-2,5,4,rand(2)?'#598159':'#7da34e');box(a+2,b-2,3,1,'#d5bf58')}
 }
 plant(167,111);plant(31,111)
 for(let i=0;i<15;i++){let y=8+Math.round(11*Math.sin(i/14*Math.PI)),x=12+12*i;box(x,y,12,1,ink);box(x,y,3,6,ink);box(x-1,y+4,5,5,light);box(x,y+4,3,3,'#fff5c8')}
 plank(110,12)
 box(0,122,195,191,ink)
 for(let x of [4,66,130]){box(x,122,60,49,shadow);box(x+2,127,56,44,'#673249')}
 plank(170,12);box(0,182,195,121,'#532c44')
 if(cards)return s+'</svg>'
 {
 for(let x=12;x<123;x+=6){let h=17+rand(13);box(x,231-h,5,h,['#97507c','#e46b56','#7a94a6','#d59748'][rand(4)]);box(x,235-h,5,2,cream)}
 for(let i=0;i<3;i++){let x=132+i*17,y=226;box(x,y-16,14,15,ink);box(x+2,y-14,10,11,['#db7359','#75ad9d','#f9b34a'][i]);box(x+4,y-12,6,5,cream)}
 plank(229,12);box(0,241,195,66,wood)
 for(let i=0;i<36;i++)box(rand(193),242+rand(54),12,1,shadow)
 }
 if(!cards){const x=97
 box(x-5,149,10,15,light);box(x-10,162,20,5,ink);box(x-8,161,16,3,'#ffbd44');box(x-13,137,26,11,'#ffbd44');box(x-9,147,18,6,'#e5982a');box(x-10,139,4,8,'#fff29d');box(x-15,135,30,3,light)}
 if(!cards){box(92,251,13,22,ink);box(94,253,9,17,cream);box(94,256,9,5,'#ba644b');box(104,256,4,10,light)}
 plank(301,14);box(0,315,195,80,'#8c4843')
 for(let x=0;x<190;x+=39){box(x,317,38,43,ink);box(x+2,319,34,40,wood);box(x+14,322,10,3,light)}
 return s+'</svg>'
}

const star='<path d="M0 -12Q1 -1 10 0Q1 1 0 12Q-1 1-10 0Q-1-1 0-12" fill="#fff1c4" stroke="none"/>'
export const orbit='<svg aria-hidden="true" class="orbit" preserveAspectRatio="none" viewBox="0 0 510 440"><g transform="translate(255 220)"><g opacity=".62"><circle r="166"/><circle r="171"/><circle r="196" stroke-dasharray="1 9"/><ellipse rx="235" ry="88" transform="rotate(-29)"/><ellipse rx="235" ry="88" transform="rotate(29)"/>'+Array.from({length:72},(_,i)=>'<path transform="rotate('+5*i+')" d="M0 -177v'+(i%6?4:12)+'"/>').join('')+'</g>'+[12,50,91,132,166,215,239,306].map((n,i)=>'<g transform="rotate('+n+') translate(0 -168) rotate(-'+n+') scale('+(i%3?.8:1.55)+')">'+star+'</g>').join('')+'</g></svg>'
