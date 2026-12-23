const O='#2A1A12',Y='#FFD23F',YS='#F0A41F',YH='#FFEE9C',B='#FF8A1F',BS='#D9600B',R='#D7262B',RS='#8F1118',S='#B4BECd',SS='#6E7A90',SH='#EDF2F8',G='#F6BC45',GS='#B9791A',K='#262B36',KS='#151821',KH='#465063'
const p=(d,f,o={})=>`<path d="${d}" fill="${f}" stroke="${o.s??O}" stroke-width="${o.w??6}" stroke-linejoin="round" stroke-linecap="round"${o.o?` opacity="${o.o}"`:''}/>`
const n=(d,f,op=1)=>`<path d="${d}" fill="${f}" opacity="${op}"/>`
const l=(d,w=5,s=O)=>p(d,'none',{w,s})
const e=(x,y,a,b,f,r=0,w=6)=>`<ellipse cx="${x}" cy="${y}" rx="${a}" ry="${b}" fill="${f}" stroke="${O}" stroke-width="${w}" transform="rotate(${r} ${x} ${y})"/>`
const ne=(x,y,a,b,f,r=0,op=1)=>`<ellipse cx="${x}" cy="${y}" rx="${a}" ry="${b}" fill="${f}" opacity="${op}" transform="rotate(${r} ${x} ${y})"/>`
const mir=c=>c+`<g transform="translate(400,0) scale(-1,1)">${c}</g>`
const wrap=(c,bg='')=>`<svg xmlns="http://www.w3.org/2000/svg" viewBox="-30 -6 460 446">${bg}${c}</svg>`
const shadow=w=>ne(200,420,w,11,'#000',0,.28)
// foot at x, ankle y
const foot=(x,y=410,k=1)=>p(`M${x-5*k} ${y-14*k} L${x-20*k} ${y+4*k} Q${x-18*k} ${y+10*k} ${x-8*k} ${y+6*k} L${x} ${y+9*k} L${x+10*k} ${y+7*k} Q${x+24*k} ${y+10*k} ${x+24*k} ${y+2*k} L${x+6*k} ${y-14*k} Z`,B,{w:5})
const cuteEye=(x,y,r)=>ne(x,y,r,r*1.18,O)+ne(x+r*.3,y-r*.42,r*.4,r*.44,'#fff')+ne(x-r*.35,y+r*.45,r*.2,r*.2,'#fff')

function s1(){ // recien salido
  let c=shadow(62)
  c+=mir(l('M218 372 L220 402',7,BS)+foot(222,410,.8))
  c+=mir(p('M262 312 Q300 306 296 336 Q280 350 258 340 Z',Y))
  c+=e(200,318,70,64,Y)+n('M136 336 Q150 384 204 382 Q258 380 266 330 Q240 366 200 364 Q160 362 136 336Z',YS)
  c+=ne(200,338,38,30,YH,0,.75)
  c+=e(200,238,74,68,Y)+n('M130 252 Q144 306 202 306 Q258 304 270 250 Q246 288 200 288 Q152 286 130 252Z',YS,.8)
  c+=mir(cuteEye(228,240,13)+ne(250,264,11,7,'#FF8F6B',0,.65))
  c+=p('M184 256 Q200 246 216 256 Q208 274 200 276 Q192 274 184 256Z',B,{w:5})
  // cascaron
  c+=p('M126 214 Q130 142 200 138 Q270 142 274 214 L254 200 L238 218 L220 198 L200 218 L180 198 L162 218 L146 200 Z','#FBF6EA')
  c+=n('M134 200 Q142 152 196 146 Q160 160 152 200 L146 194Z','#fff')+n('M266 204 Q262 160 226 148 Q250 168 250 194Z','#DDD2BC')
  c+=l('M214 142 L206 158 L218 168',4,'#A99C82')
  return wrap(c)}

function dumbbell(x,y,k=1,r=0){return `<g transform="translate(${x} ${y}) rotate(${r}) scale(${k})">`+p('M-30 -5 H30 V5 H-30Z',S,{w:4})+p('M-40 -17 H-26 V17 H-40Z M26 -17 H40 V17 H26Z',K,{w:4})+p('M-48 -11 H-40 V11 H-48Z M40 -11 H48 V11 H40Z',KH,{w:4})+'</g>'}

function s2(){ // empieza a entrenar
  let c=shadow(72)
  c+=mir(p('M210 360 L212 396 L228 396 L232 356Z',YS,{w:5})+foot(222,410,.95))
  // brazo izq caido, der con mancuerna
  c+=p('M140 268 Q108 284 112 326 Q122 340 134 328 Q134 304 152 292Z',Y)
  c+=e(200,308,62,68,Y)+n('M142 326 Q152 376 202 376 Q252 374 260 316 Q240 354 200 356 Q162 354 142 326Z',YS)
  // short
  c+=p('M144 336 Q200 354 256 336 L254 372 Q230 384 208 376 L200 364 L192 376 Q170 384 146 372Z','#2E4A7D')+l('M146 346 Q200 364 254 346',4,'#fff')
  c+=p('M250 268 Q304 280 322 246 Q328 226 312 220 Q298 224 296 244 Q272 252 248 252Z',Y)+dumbbell(314,214,.95,-12)+e(313,218,15,14,Y,0,5)
  c+=e(200,208,72,66,Y)+n('M132 222 Q146 274 202 274 Q256 272 268 220 Q244 256 200 256 Q154 254 132 222Z',YS,.8)
  // plumitas
  c+=p('M184 148 Q172 116 188 104 Q194 122 200 128 Q202 106 220 100 Q216 122 220 146Z',Y)
  // banda
  c+=p('M130 192 Q200 164 270 192 L271 172 Q200 144 131 172Z',R)+p('M270 178 Q300 168 308 184 Q290 186 274 188Z M272 184 Q296 196 296 212 Q280 202 270 192Z',R,{w:5})
  c+=mir(cuteEye(228,218,12)+l('M214 200 L242 194',6))
  c+=p('M182 232 Q200 222 218 232 Q210 250 200 252 Q190 250 182 232Z',B,{w:5})+l('M188 238 Q200 242 214 236',3.5,BS)
  c+=n('M262 160 q8 10 0 16 q-8 -6 0 -16Z','#8FD8FF')
  return wrap(c)}

// cuerpo humanoide
function chadHead(cx,y,k,o={}){ // y = barbilla
  let h=''
  // cresta tipo copete
  h+=p('M-40 -92 Q-58 -128 -36 -142 Q-30 -126 -20 -122 Q-22 -152 4 -164 Q2 -144 12 -136 Q22 -158 48 -156 Q36 -144 38 -130 Q54 -136 66 -126 Q48 -116 44 -92Z',o.comb??R)
  h+=n('M-30 -96 Q-34 -112 -28 -122 Q-10 -110 -2 -98Z M10 -98 Q12 -122 30 -138 Q24 -118 34 -100Z','#FF6A57',.8)
  // cabeza con mandibula
  h+=p('M-48 -84 Q-46 -114 0 -116 Q46 -114 48 -84 L47 -44 Q44 -18 22 -4 Q0 4 -22 -4 Q-44 -18 -47 -44Z',Y)
  h+=n('M-44 -46 Q-42 -20 -21 -7 Q0 0 21 -7 Q42 -20 44 -46 Q34 -28 16 -22 Q0 -18 -16 -22 Q-34 -28 -44 -46Z',YS)
  h+=n('M-38 -88 Q-32 -106 -4 -108 Q-24 -98 -28 -82Z',YH)
  // ojos
  for(const m of [1,-1]) h+=`<g transform="scale(${m},1)">`+p('M9 -66 Q22 -76 36 -68 Q32 -56 20 -56 Q12 -58 9 -66Z','#fff',{w:4})+`</g>`+ne(m*21-(-1.5),-64,5.5,6.5,o.eye??'#2C5AA0')+ne(m*21+1.5,-64,2.8,3.4,O)+ne(m*21+3.4,-66.5,1.6,1.8,'#fff')+`<g transform="scale(${m},1)">`+p('M5 -74 L14 -84 L42 -80 L40 -73 L16 -75Z',O,{w:2})+'</g>'
  // pico
  h+=p('M-19 -46 Q0 -58 19 -46 Q17 -32 4 -24 Q0 -21 -4 -24 Q-17 -32 -19 -46Z',B,{w:5})+l('M-14 -39 Q2 -33 16 -43',4,BS)+n('M-9 -48 Q0 -52 8 -49 Q0 -46 -9 -48Z','#FFC27A')
  // barba (carunculas)
  if(o.wattle!==false) h+=p('M-7 -8 Q-12 8 0 12 Q12 8 7 -8 Q0 -4 -7 -8Z',R,{w:4})
  return `<g transform="translate(${cx} ${y}) scale(${k})">${h}</g>`}

function body(P){ // half drawn on right side then mirrored
  const {ny,S:sw,A,W,hip,T,L}=P
  const sx=200+sw
  let back='',front=''
  // piernas
  back+=mir(p(`M204 ${hip-6} Q${212+T} ${hip-8} ${214+T*1.5} ${hip+26} Q${212+T*1.45} ${hip+58} ${212+T*.9} ${hip+72} L${212+T*.95} 404 L${206+T*.2} 404 Q${204} ${hip+60} 200 ${hip+30}Z`,P.pants??Y)+n(`M206 ${hip+34} Q${212+T*.5} ${hip+66} ${210+T*.4} 398 L${208+T*.2} 398 Q${206} ${hip+60} 204 ${hip+30}Z`,P.pantsS??YS)+foot(210+T*.65,410,1.15))
  // brazos
  const arm=e(sx+6,ny+66,A,40,Y,-12)+ne(sx+1,ny+76,A*.62,26,YS,-12,.9)+ne(sx+A*.3+4,ny+56,A*.35,19,YH,-12,.9)
   +e(sx+18,ny+118,A*.86,42,Y,-8)+ne(sx+12,ny+128,A*.44,28,YS,-8,.9)+ne(sx+22,ny+102,A*.3,14,YH,-8,.8)
   +p(`M${sx+6} ${ny+154} Q${sx+4} ${ny+184} ${sx+24} ${ny+184} Q${sx+44} ${ny+182} ${sx+40} ${ny+154} Q${sx+24} ${ny+146} ${sx+6} ${ny+154}Z`,Y)+l(`M${sx+16} ${ny+180} V${ny+169} M${sx+26} ${ny+181} V${ny+169}`,4)
  back+=mir(arm)
  // torso
  const lat=200+sw*.92
  const half=`Q${200+sw*.55} ${ny} ${sx} ${ny+18} Q${sx+10} ${ny+50} ${lat} ${ny+84} Q${200+W+10} ${hip-50} ${200+W} ${hip}`
  const m=v=>400-v
  front+=p(`M200 ${ny-6} ${half} Q200 ${hip+16} ${m(200+W)} ${hip} Q${m(200+W+10)} ${hip-50} ${m(lat)} ${ny+84} Q${m(sx+10)} ${ny+50} ${m(sx)} ${ny+18} Q${m(200+sw*.55)} ${ny} 200 ${ny-6}Z`,Y)
  front+=mir(n(`M${lat-3} ${ny+82} Q${200+W+7} ${hip-50} ${200+W-3} ${hip-2} L${200+W-18} ${hip} Q${200+W-8} ${hip-54} ${lat-20} ${ny+92}Z`,YS))
  // pectorales
  front+=mir(n(`M202 ${ny+78} Q${200+sw*.45} ${ny+92} ${200+sw*.86} ${ny+66} Q${200+sw*.8} ${ny+82} ${200+sw*.5} ${ny+90} Q${200+sw*.2} ${ny+92} 202 ${ny+84}Z`,YS)+l(`M200 ${ny+34} V${ny+76} Q${200+sw*.45} ${ny+92} ${200+sw*.84} ${ny+62}`,4.5)+ne(200+sw*.42,ny+46,sw*.24,12,YH,-8,.8))
  // abdomen
  const ab=(hip-ny-98)/3
  front+=l(`M200 ${ny+88} V${hip-4}`,4)
  for(let i=1;i<3;i++)front+=l(`M${200-W*.5} ${ny+88+ab*i} Q200 ${ny+94+ab*i} ${200+W*.5} ${ny+88+ab*i}`,4)
  // deltoides
  front+=mir(e(sx+2,ny+34,A*1.08,A*1.02,Y)+ne(sx+4,ny+26,A*.55,A*.36,YH,20,.9))
  return {back,front,sx}}

function s3(){
  const P={ny:178,S:62,A:23,W:38,hip:306,T:22,pants:'#2E4A7D',pantsS:'#1D3158'}
  const b=body(P)
  let c=shadow(84)+b.back+b.front
  // tirantes de gym
  c+=p('M160 176 Q156 226 144 262 Q156 296 161 310 Q200 322 239 310 Q244 296 256 262 Q244 226 240 176 L222 178 Q220 214 200 216 Q180 214 178 178Z',K)+n('M236 262 Q232 296 224 312 L236 308 Q240 294 250 262 Q242 246 238 228Z',KS)+p('M190 252 h20 M200 242 v20','none',{s:Y,w:7})
  c+=p('M162 302 Q200 316 238 302 L240 318 Q200 332 160 318Z','#1D3158',{w:5})
  c+=chadHead(200,182,1.02)
  return wrap(c)}

const paul=(sx,ny,k,main,sh,hi,trim)=>`<g transform="translate(${sx} ${ny+22}) scale(${k})">`+p('M-34 14 Q-36 -30 4 -36 Q44 -32 50 16 Q48 34 34 40 Q10 22 -34 14Z',main)+n('M-8 -26 Q24 -28 38 0 Q20 -14 -14 -12Z',hi)+n('M46 16 Q46 28 34 36 Q10 20 -26 12 Q10 10 46 16Z',sh)+p('M-32 14 Q12 20 34 40 Q24 52 14 52 Q-4 32 -30 28Z',trim,{w:5})+'</g>'
const gaunt=(sx,ny,A,main,sh,trim)=>p(`M${sx+20-A} ${ny+104} Q${sx+20} ${ny+94} ${sx+22+A} ${ny+100} L${sx+20+A*.85} ${ny+154} Q${sx+24} ${ny+162} ${sx+8} ${ny+156}Z`,main)+n(`M${sx+23-A} ${ny+108} L${sx+10} ${ny+152} L${sx+20} ${ny+154} L${sx+30-A} ${ny+106}Z`,sh)+p(`M${sx+18-A} ${ny+104} Q${sx+20} ${ny+90} ${sx+24+A} ${ny+100} L${sx+23+A} ${ny+112} Q${sx+20} ${ny+104} ${sx+19-A} ${ny+116}Z`,trim,{w:4.5})
const boot=(T,hip,main,sh,trim)=>p(`M${206+T*.1} ${hip+62} Q${212+T*.7} ${hip+52} ${214+T*1.3} ${hip+60} L${214+T*.95} 402 L${206+T*.2} 402Z`,main)+n(`M${209+T*.1} ${hip+66} L${209+T*.25} 398 L${218+T*.3} 398 L${220+T*.2} ${hip+64}Z`,sh)+p(`M${203+T*.1} ${hip+56} Q${212+T*.7} ${hip+40} ${217+T*1.3} ${hip+54} L${215+T*1.3} ${hip+68} Q${212+T*.7} ${hip+58} ${206+T*.1} ${hip+70}Z`,trim,{w:4.5})

function s4(){
  const P={ny:172,S:86,A:34,W:46,hip:308,T:29,pants:'#3A3F4F',pantsS:'#262B36'}
  const b=body(P)
  let c=shadow(104)+b.back
  c+=mir(boot(P.T,P.hip,S,SS,K)+gaunt(b.sx,P.ny,P.A*.9,S,SS,K))
  c+=b.front
  c+=p('M142 176 L252 292 L240 304 L128 190Z','#7A4A22')+l('M146 186 L240 288',3,'#B98147')
  c+=`<g transform="translate(200 246)">`+e(0,0,17,17,G)+p('M-6 -3 L0 -9 L6 -3 L3 8 H-3Z',R,{w:3})+'</g>'
  c+=p('M156 298 Q200 314 244 298 L247 320 Q200 338 153 320Z','#7A4A22')+p('M188 304 h24 v22 h-24Z',G,{w:5})
  c+=mir(p('M216 324 L246 318 L250 356 L228 364Z',S,{w:5})+n('M220 330 L230 328 L234 356 L230 358Z',SS))
  c+=paul(b.sx,P.ny,1,S,SS,SH,K)
  c+=`<g transform="translate(400,0) scale(-1,1)">`+paul(b.sx,P.ny,.82,'#7A4A22','#54300F','#B98147',K)+'</g>'
  c+=chadHead(200,178,1.06)
  return wrap(c)}

function sword(){ // plantada a la derecha
 return p('M334 96 L348 70 L362 96 L360 330 L336 330Z',S)+n('M348 78 L358 98 L356 326 L348 326Z',SS)+l('M348 100 V300',4,SH)+p('M306 328 Q348 314 390 328 L386 344 Q348 334 310 344Z',G)+p('M340 342 H356 V384 H340Z',K,{w:5})+e(348,392,12,12,R)}

function s5(){
  const P={ny:166,S:96,A:37,W:50,hip:304,T:31,pants:K,pantsS:KS}
  const b=body(P)
  const bg=`<defs><radialGradient id="a5"><stop offset="0" stop-color="#FFD874" stop-opacity=".85"/><stop offset=".6" stop-color="#FF7A2B" stop-opacity=".25"/><stop offset="1" stop-color="#FF7A2B" stop-opacity="0"/></radialGradient></defs><ellipse cx="200" cy="200" rx="200" ry="200" fill="url(#a5)"/>`
  let c=shadow(132)
  // capa
  c+=p('M122 170 Q60 270 46 404 L78 392 L98 412 L128 394 L160 410 L200 396 L240 410 L272 394 L302 412 L322 392 L354 404 Q340 270 278 170Z',R)
  c+=n('M130 180 Q86 280 84 390 L98 406 L122 390 Q112 280 150 190Z M270 180 Q314 280 316 390 L302 406 L278 390 Q288 280 250 190Z',RS)
  c+=b.back+mir(boot(P.T,P.hip,K,KS,G)+gaunt(b.sx,P.ny,P.A*.92,K,KS,G))
  c+=b.front
  // peto
  c+=p('M200 174 Q252 170 288 194 Q292 232 266 254 Q240 268 200 260 Q160 268 134 254 Q108 232 112 194 Q148 170 200 174Z',K)
  c+=n('M208 184 Q246 180 268 200 Q262 214 208 208Z M192 184 Q154 180 132 200 Q138 214 192 208Z',KH)
  c+=n('M268 226 Q264 246 250 254 Q226 260 204 252 Q246 250 268 226Z M132 226 Q136 246 150 254 Q174 260 196 252 Q154 250 132 226Z',KS)
  c+=l('M130 198 Q160 180 200 184 Q240 180 270 198',5,G)+l('M200 188 V256',4,KS)
  c+=p('M200 200 L222 216 L214 242 L200 254 L186 242 L178 216Z',G,{w:5})+p('M200 210 L212 219 L207 236 L200 243 L193 236 L188 219Z',R,{w:3})+n('M200 212 L193 220 L197 232Z','#FF8B80')
  // faldon
  c+=p('M150 292 Q200 310 250 292 L254 314 Q200 332 146 314Z',G)+l('M152 304 Q200 322 248 304',3.5,GS)
  c+=mir(p('M214 322 L254 312 L264 352 L236 368 L222 352Z',K)+l('M222 330 L250 322 L256 348 L238 358',4,G))
  c+=p('M186 322 H214 L210 372 L200 384 L190 372Z',R)
  // hombreras
  c+=mir(paul(b.sx+2,P.ny,1.2,K,KS,KH,G)+p(`M${b.sx+8} ${P.ny-14} Q${b.sx+30} ${P.ny-50} ${b.sx+54} ${P.ny-56} Q${b.sx+46} ${P.ny-26} ${b.sx+44} ${P.ny+2}Z`,G,{w:5}))
  c+='<g transform="translate(32 0)">'+sword()
  // mano sobre la espada
  c+=p('M328 344 Q322 372 340 374 L358 374 Q374 370 368 346 Q348 336 328 344Z',K)+l('M334 354 H364 M334 364 H362',4,KH)+'</g>'
  c+=chadHead(200,170,1.08,{eye:'#E8890C'})
  // diadema
  c+=`<g transform="translate(200 170) scale(1.08)">`+p('M-49 -88 Q0 -106 49 -88 L48 -102 Q28 -110 14 -111 L0 -126 L-14 -111 Q-28 -110 -48 -102Z',G,{w:5})+p('M0 -117 L7 -106 L0 -97 L-7 -106Z',R,{w:3})+'</g>'
  return wrap(c,bg)}

module.exports={s1,s2,s3,s4,s5}

// ---------- logos ----------
const sq=(c,bg)=>`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">${bg}${c}</svg>`
const m5=c=>c+`<g transform="translate(512,0) scale(-1,1)">${c}</g>`
const bgA=`<defs><linearGradient id="bgA" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1A1D25"/><stop offset="1" stop-color="#0B0C10"/></linearGradient><linearGradient id="st" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#F2F5FA"/><stop offset=".55" stop-color="#A9B3C4"/><stop offset="1" stop-color="#5D687C"/></linearGradient></defs><rect width="512" height="512" fill="url(#bgA)"/>`
// casco propio: cresta central, visera en V con rendijas
function helmet(){
 let c=''
 c+=n('M256 58 Q142 120 132 262 L150 352 L256 452 L362 352 L380 262 Q370 120 256 58Z','url(#st)')
 c+=n('M256 58 Q370 120 380 262 L362 352 L256 452 L256 58Z','#0B0C10',.28)
 c+=n('M256 58 L246 236 L256 262 L266 236Z','#fff',.75)
 // visera
 c+=n('M142 236 L256 278 L370 236 L356 346 L256 440 L156 346Z','#12141A')
 c+=m5(n('M276 300 L352 262 L350 276 L276 318Z M276 332 L346 292 L344 306 L276 350Z M276 364 L338 322 L334 336 L276 382Z','#D7262B'))
 // marcas de batalla
 c+=n('M196 128 l34 26 l-6 6 l-32 -22Z M164 190 l40 14 l-3 7 l-40 -10Z M300 120 l26 34 l-8 2 l-24 -28Z M318 186 l36 -8 l-1 8 l-34 8Z M214 196 l18 22 l-6 3 l-16 -20Z M288 206 l22 12 l-4 6 l-20 -12Z','#12141A',.75)
 return c}
const logoA=()=>sq(helmet(),bgA)
const logoB=()=>sq(`<g transform="translate(256 256) scale(.82) translate(-256 -268)">${helmet()}</g>`
  +m5(n('M392 226 H424 V286 H392Z','#8792A6')+n('M418 168 Q418 160 426 160 H444 Q452 160 452 168 V344 Q452 352 444 352 H426 Q418 352 418 344Z','#D7262B')+n('M458 196 Q458 190 464 190 H476 Q482 190 482 196 V316 Q482 322 476 322 H464 Q458 322 458 316Z','#8F1118')),bgA)
function logoC(){
 let c=''
 c+=n('M256 92 Q196 86 178 30 Q216 40 232 58 Q230 26 262 6 Q268 34 282 52 Q300 28 336 30 Q326 82 256 92Z','#D7262B')
 c+=n('M256 80 Q138 118 128 262 L140 356 Q160 430 256 462 Q352 430 372 356 L384 262 Q374 118 256 80Z','url(#st)')
 c+=n('M256 80 Q374 118 384 262 L372 356 Q352 430 256 462Z','#0B0C10',.25)
 c+=n('M256 84 L247 214 L256 236 L265 214Z','#fff',.75)
 c+=n('M144 226 L256 262 L368 226 L362 322 Q330 340 300 342 L256 330 L212 342 Q182 340 150 322Z','#12141A')
 c+=m5(n('M286 288 L350 262 Q352 296 318 304 Q296 306 286 288Z','#FFD23F'))
 c+=n('M196 322 Q256 280 316 322 Q304 378 256 410 Q208 378 196 322Z','#FF8A1F')+n('M196 322 Q256 350 316 322 Q304 378 256 410 Q208 378 196 322Z','#D9600B')
 c+=n('M190 144 l34 24 l-6 6 l-32 -20Z M156 198 l34 10 l-3 7 l-33 -7Z M310 136 l24 32 l-8 2 l-22 -26Z M326 196 l32 -10 l1 8 l-30 10Z','#12141A',.7)
 return sq(`<g transform="translate(256 262) scale(.92) translate(-256 -240)">${c}</g>`,bgA)}
Object.assign(module.exports,{logoA,logoB,logoC})
