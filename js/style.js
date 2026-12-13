/* сочетание цветов: из картинок каждой вещи собираем «журнальный» образ, а не случайный набор.
   Правила (как у стилистов, принцип 60-30-10):
   - база нейтральная: молочный, белый, бежевый, серый, тёмно-синий;
   - акцентных оттенков не больше двух;
   - цвета рядом на цветовом круге (тон в тон, соседние) — хорошо;
     противоположные — только если хотя бы один приглушённый; «через четверть круга» — спорят;
   - яркое с пастельным рядом не ставим;
   - тёплые нейтральные (молочный, беж) с холодными (голубовато-серый) — хуже;
   - аксессуар в цвет одной из вещей — плюс: образ выглядит собранным.
   Цвет каждой картинки определяет tools/catalog.py (COLOR[id] = [основной, второй?]). */

function hexHsl(hex){
  const n=parseInt(String(hex).slice(1),16), r=(n>>16&255)/255, g=(n>>8&255)/255, b=(n&255)/255;
  const mx=Math.max(r,g,b), mn=Math.min(r,g,b), l=(mx+mn)/2, c=mx-mn;
  let h=0;
  if(c){ if(mx===r)h=((g-b)/c)%6; else if(mx===g)h=(b-r)/c+2; else h=(r-g)/c+4; h=(h*60+360)%360; }
  return {h,l,c};                          // c — насыщенность «по-честному» (хрома), 0..1
}
const HSL_CACHE={};
function colOf(id){
  if(!HSL_CACHE[id]){const c=(COLOR[id]||[])[0]; HSL_CACHE[id]=c?hexHsl(c):{h:0,l:.85,c:0};}
  return HSL_CACHE[id];
}
/* нейтральные: молочный, белый, серый, бежевый — и из тёмных только тёмно-синий и графит
   (тёмно-бордовый, шоколадный — уже цвет) */
function isNeutral(x){ return x.c<.13 || x.l>.9 || (x.l<.3&&x.c<.35&&(x.c<.15||(x.h>=190&&x.h<=250))); }
/* розовый — светлый и пыльно-розовый (и розоватая «карамель»).
   Не розовый: бордовый и тёмно-малиновый (тёмные), фиолетовый, терракота и рыжий — их мальчику можно */
function isPinkC(x){ return x.c>=.1&&x.l>=.5&&(x.h>=320||(x.h<=16&&x.c<=.35)); }
function isBlueC(x){ return x.c>=.1&&x.h>=185&&x.h<=250&&x.l>=.3; }
const PINK_CACHE={};
function pinkish(id){ if(!(id in PINK_CACHE))PINK_CACHE[id]=(COLOR[id]||[]).some(c=>isPinkC(hexHsl(c))); return PINK_CACHE[id]; }
function hueDist(a,b){ const d=Math.abs(a-b)%360; return d>180?360-d:d; }
/* насколько вещь «весит» в образе: верх и основная одежда — главное, аксессуары и игрушка — акцент */
const LOOKW={envelope:1.3,ovWinter:1.3,ovDemi:1.3,ovFleece:1.2,jacket:1.2,vest:1,hat:.6,hatWarm:.6,panama:.6,socks:.5,mittens:.5,
  muslin:.5,blanket:.5,toy:.3,headband:.3};
const lookW=k=>LOOKW[k]||1;

function lookScore(ids,keys){
  const it=ids.map((id,i)=>Object.assign({w:lookW(keys[i])},colOf(id)));
  const chrom=it.filter(x=>!isNeutral(x));
  // нейтральная вещь — всегда спокойная база (60-30-10: основа образа — нейтральная)
  let s=it.filter(isNeutral).reduce((t,x)=>t+.5*x.w,0);
  // сколько разных акцентных оттенков (соседние в пределах 35° — один оттенок)
  const fam=[]; chrom.forEach(x=>{if(!fam.some(h=>hueDist(h,x.h)<=35))fam.push(x.h);});
  s-=Math.max(0,fam.length-2)*3;
  if(fam.length===1&&chrom.length<it.length)s+=.5;      // один акцент на нейтральной базе
  // пары акцентных цветов
  for(let i=0;i<chrom.length;i++)for(let j=i+1;j<chrom.length;j++){
    const a=chrom[i], b=chrom[j], w=a.w*b.w, d=hueDist(a.h,b.h);
    if(d<=35)s+=.6*w;                                     // тон в тон, соседние
    else if(d>=140)s+=(Math.min(a.c,b.c)<.35?.1:-1)*w;    // противоположные: можно, если приглушённые
    else s-=1.5*w*Math.min(1,a.c+b.c);                    // «через четверть круга» — спорят
    if(Math.abs(a.c-b.c)>.4)s-=.5*w;                      // яркое рядом с пастельным
  }
  // тёплые и холодные нейтральные вместе
  const warm=it.filter(x=>isNeutral(x)&&x.c>.04&&x.h>=15&&x.h<=60&&x.l>.45).length;
  const cool=it.filter(x=>isNeutral(x)&&x.c>.04&&x.h>=180&&x.h<=260&&x.l>.45).length;
  s-=.3*Math.min(warm,cool);
  // главная вещь (самая «весомая») нейтральная — база
  let top=it[0]; it.forEach(x=>{if(x.w>top.w)top=x;});
  if(isNeutral(top))s+=.8;
  // аксессуар перекликается по цвету с одеждой
  it.forEach(a=>{ if(a.w>=1||isNeutral(a))return;
    if(it.some(b=>b!==a&&b.w>=1&&!isNeutral(b)&&hueDist(a.h,b.h)<=25))s+=.6; });
  // девочке голубое можно отдельными вещами, но не весь образ: голубого не больше половины одежды.
  // И розового тоже не больше половины — нейтральная база (молочный, беж, серый, шалфей) смотрится стильнее
  if(S.gender==='girl'){ const cl=it.filter(x=>x.w>=1), all=cl.reduce((t,x)=>t+x.w,0);
    const blue=cl.filter(isBlueC).reduce((t,x)=>t+x.w,0); if(all&&blue/all>.5)s-=3;
    const pink=cl.filter(isPinkC).reduce((t,x)=>t+x.w,0); if(all&&pink/all>.5)s-=2.5;
    const pinkAcc=it.filter(x=>x.w<1&&isPinkC(x)).length; if(pinkAcc>1&&pink>0)s-=1; }
  // два комбинезона почти одного цвета рядом выглядят как одна вещь дважды
  const OV=['ovWinter','ovDemi','ovFleece','jacket','slip','slipKnit'];
  for(let i=0;i<it.length;i++)for(let j=i+1;j<it.length;j++){
    if(!OV.includes(keys[i])||!OV.includes(keys[j]))continue;
    const a=it[i],b=it[j]; if(Math.abs(a.l-b.l)<.08&&Math.abs(a.c-b.c)<.08&&(hueDist(a.h,b.h)<20||Math.max(a.c,b.c)<.1))s-=2.5;
  }
  // слишком много цвета в целом
  const loud=chrom.reduce((t,x)=>t+x.w*Math.min(1,x.c*2),0);
  if(loud>2.5)s-=(loud-2.5);
  return s;
}

/* картинки для образа: keys — виды вещей. Перебираем сочетания, берём лучшие и разные между собой;
   стрелки «другой образ» сначала листают наборы, потом — следующий удачный вариант картинок. */
const LOOK_CACHE={};
const LOOK_VARIANTS=4;          // сколько разных сочетаний картинок подбираем на один набор
/* сколько образов листать: 3–5, сначала разные наборы, потом другие сочетания картинок.
   Каждый день подборка сдвигается — образы не повторяются изо дня в день */
function lookTotal(n){ return Math.max(Math.min(3,n*LOOK_VARIANTS),Math.min(5,n*LOOK_VARIANTS)); }
function daySeed(){ const d=new Date(); return Math.floor((d-new Date(d.getFullYear(),0,1))/864e5); }
function curSet(list){ return list[(S.setIdx+daySeed())%list.length]; }
let LASTLOOK={};
/* соседние образы при листании не должны быть «теми же картинками»: если у прошлого образа те же боди,
   шапка и комбинезон — берём другое удачное сочетание. Выбор запоминаем, чтобы при возврате образ не менялся */
let SEEN={ctx:'',pick:{},ids:{}};
function seenPick(looks,keys,variant){
  const ctx=[S.ctx,S.gender,Math.floor(ageMonthsExact()),effTemp(),daySeed(),S.weather].join('|');
  if(SEEN.ctx!==ctx)SEEN={ctx,pick:{},ids:{}};
  const me=S.setIdx+'|'+keys.join(','); if(SEEN.pick[me]!=null&&SEEN.pick[me]<looks.length)return SEEN.pick[me];
  const prev=SEEN.ids[S.setIdx-1]||[], start=variant%looks.length;
  let best=start, bo=1e9;
  for(let k=0;k<looks.length;k++){ const i=(start+k)%looks.length, ov=looks[i].filter(id=>id&&prev.includes(id)).length;
    if(ov<bo){bo=ov;best=i;} if(ov===0)break; }
  SEEN.pick[me]=best;
  SEEN.ids[S.setIdx]=Array.from(new Set((SEEN.ids[S.setIdx]||[]).concat(looks[best].filter(Boolean))));
  return best;
}
function lookImgs(keys){
  const n=setsFor(bandFor(effTemp())).length||1, variant=Math.floor(S.setIdx/n)+daySeed();
  const ck=[keys.join(','),S.gender,Math.floor(ageMonthsExact()),effTemp()<=3?'cold':'',effTemp()<=0?'frost':'',S.ctx==='home'?'home':'',typeof DISCH_ON!=='undefined'&&DISCH_ON?'disch':'','d'+(S.ctx==='home'?-1:DENS_LV)].join('|');
  if(!LOOK_CACHE[ck])LOOK_CACHE[ck]=bestLooks(keys);
  const looks=LOOK_CACHE[ck];
  const pick=looks.length?looks[seenPick(looks,keys,variant)]:[];
  const out={}; keys.forEach((k,i)=>{out[k]=pick[i]?IMG[pick[i]]:(pickImg(k)||'');});
  return LASTLOOK=out;
}
function bestLooks(keys){
  // виды без картинок пропускаем: сочетание подбираем по тем вещам, что есть
  const all0=keys.map(k=>{const l=candFor(k).filter(id=>IMG[id]), daily=l.filter(id=>!FANCY[id]||/_disch/.test(id)); return (daily.length?daily:l).slice(0,8);});
  const at=keys.map((k,i)=>i).filter(i=>all0[i].length);
  if(!at.length)return [];
  let lists=at.map(i=>all0[i]); const ks=at.map(i=>keys[i]);
  // ограничиваем перебор: урезаем самые длинные списки
  const prod=()=>lists.reduce((p,l)=>p*l.length,1);
  while(prod()>20000){let mi=0;lists.forEach((l,i)=>{if(l.length>lists[mi].length)mi=i;});lists[mi]=lists[mi].slice(0,lists[mi].length-1);}
  const all=[]; const cur=[];
  (function walk(i){
    if(i===lists.length){all.push({ids:cur.slice(),s:lookScore(cur,ks)});return;}
    for(const id of lists[i]){if(cur.slice(0,i).includes(id))continue;cur[i]=id;walk(i+1);}   // одна картинка — не на две вещи
  })(0);
  all.sort((a,b)=>b.s-a.s);
  // 4 лучших, заметно отличающихся друг от друга (хотя бы половина вещей — другие)
  const need=Math.max(1,Math.ceil(ks.length/2)), picked=[];
  for(const c of all){
    if(picked.length>=LOOK_VARIANTS)break;
    if(picked.every(p=>p.ids.filter((id,i)=>id!==c.ids[i]).length>=need))picked.push(c);
  }
  for(const c of all){ if(picked.length>=LOOK_VARIANTS)break; if(!picked.includes(c))picked.push(c); }
  // обратно в порядок keys: у видов без картинок — пусто
  return picked.map(c=>{const r=keys.map(()=>null); at.forEach((i,j)=>{r[i]=c.ids[j];}); return r;});
}

/* картинки для образа + список без вещей, для которых картинок пока нет.
   Одна вещь в образе смотрится одиноко — в прохладу добавляем носочки, если есть картинка */
function lookWithImgs(list){
  // на картинке не больше 5 вещей — так они крупнее; мелочь (носки, варежки, игрушка, пелёнка) остаётся в строке под образом
  // носки с картинки не убираем, если стопу больше ничего не закрывает (у комбинезона или слипа без стопы — «_nofeet» в имени)
  const FOOTED=['envelope','slip','slipKnit','footpants','ovFleece','ovDemi','ovWinter'];
  // праздник дома: вещи — конкретные картинки (костюм, нарядное), носки не добавляем
  if(S.ctx==='home'){ const L0=lookImgs(list.filter(x=>!IMG[x[0]]).map(x=>x[0])); list.forEach(x=>{if(IMG[x[0]])L0[x[0]]=IMG[x[0]];});
    const out0=list.filter(x=>L0[x[0]]); return {list:out0,LOOK:L0}; }
  let L=lookImgs(list.map(x=>x[0]));
  const feetOK=list.some(x=>FOOTED.includes(x[0])&&L[x[0]]&&!/nofeet/.test(L[x[0]]));
  const sockL=effTemp()<=5?'тёплые пинетки':'носки или пинетки';
  if(!feetOK&&!list.some(x=>x[0]==='socks')&&effTemp()<=22)list=list.concat([['socks',sockL]]);
  // дождевик и крем — на картинке что-то одно (второе остаётся строкой под образом): дождь скоро или идёт — дождевик, иначе крем
  if(list.some(x=>x[0]==='raincover'||x[0]==='umbrella')&&list.some(x=>x[0]==='spf'))list=list.filter(x=>x[0]!=='spf');
  // на коллаже не больше 5 вещей: сначала убираем мелочь, носки — только если стопу закрывает другая вещь
  const DROP=['toy','mittens','muslin','blanket','spf','socks'];
  for(const k of DROP){ if(list.length<=5)break; if(S.ctx==='car'&&k==='blanket')continue; if(k==='socks'&&!feetOK)continue; list=list.filter(x=>x[0]!==k); }
  L=lookImgs(list.map(x=>x[0]));
  // после пересборки могла выпасть другая картинка комбинезона — ещё раз проверяем стопы
  if(!list.some(x=>FOOTED.includes(x[0])&&L[x[0]]&&!/nofeet/.test(L[x[0]]))&&!list.some(x=>x[0]==='socks')&&effTemp()<=22){
    const drop=['mittens','toy','muslin','blanket'].find(k=>list.some(x=>x[0]===k)&&!(S.ctx==='car'&&k==='blanket'));
    if(drop&&list.length>=5)list=list.filter(x=>x[0]!==drop);
    list=list.concat([['socks',effTemp()<=5?'тёплые пинетки':'носки или пинетки']]); L=lookImgs(list.map(x=>x[0]));
  }
  // верхний комбинезон без стопы (манжеты) — ножки снаружи открыты: обязательно тёплые пинетки поверх
  const OUTERK=['ovWinter','ovDemi','envelope'].find(k=>list.some(x=>x[0]===k)&&L[k]&&/nofeet/.test(L[k]));
  if(OUTERK&&!list.some(x=>x[0]==='booties')&&(CAND.booties||[]).length){
    const keep=L[OUTERK]; list=list.filter(x=>x[0]!=='socks');
    if(list.length>=5){const drop=['mittens','toy','muslin','blanket'].find(k=>list.some(x=>x[0]===k)&&!(S.ctx==='car'&&k==='blanket')); if(drop)list=list.filter(x=>x[0]!==drop);}
    list=list.concat([['booties','тёплые пинетки поверх комбинезона']]); L=lookImgs(list.map(x=>x[0])); L[OUTERK]=keep; LASTLOOK=L;
  }
  // флисовый слип на голое тело не надевают — под него боди (или хотя бы маечка)
  if(/_fleece/.test(L.slip||'')&&!list.some(x=>['bodyL','bodyS','bodyT','wrapbody','wrap','tank'].includes(x[0]))){
    if(list.length>=6){const drop=['toy','mittens','muslin','blanket'].find(k=>list.some(x=>x[0]===k)&&!(S.ctx==='car'&&k==='blanket')); if(drop)list=list.filter(x=>x[0]!==drop);}
    const keep=L.slip; list=[[ageMonthsExact()<2?'wrapbody':'bodyL',ageMonthsExact()<2?'боди-распашонка д/р':'боди д/р']].concat(list); L=lookImgs(list.map(x=>x[0])); L.slip=keep; LASTLOOK=L;
  }
  let out=list.filter(x=>L[x[0]]);
  if(out.length<2&&effTemp()<22&&!out.some(x=>x[0]==='socks')&&pickImg('socks'))out.push(['socks','носочки']);
  if(out.length!==list.length)L=lookImgs(out.map(x=>x[0]));
  out=out.map(x=>{const l=matLabel(x[0],x[1],L[x[0]]); return l===x[1]?x:[x[0],l,x[1]];});       // подпись — по картинке; третий элемент — прежняя подпись
  return {list:out,LOOK:L};
}
