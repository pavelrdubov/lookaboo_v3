/* раскладка коллажа: шаблоны MAGV (дуга, сетка, «слева крупно»…) остаются — они дают узнаваемые
   журнальные композиции и чередуются по набору и дню. Внутри шаблона раскладываем аккуратно:
   1) вещь вписывается в свой слот по самой вещи, без прозрачных полей картинки
      (CATALOG: b — где вещь в кадре, r — пропорция кадра);
   2) главное крупно, аксессуары мельче: крупные вещи — в крупные слоты, мелочь не раздувается;
   3) нахлёст лёгкий: сильнее — раздвигаем;
   4) никто не «улетает»: далёкую от соседей вещь чуть подтягиваем к группе;
   5) группа по центру, поля вокруг одинаковые, не заходит за скругление арки и под стрелки.
   Вещь держится за точку своего слота — двигаем только сколько нужно, композиция шаблона сохраняется.
   Пометка ставится ПОСЛЕ раскладки — только на свободное место, никогда не на вещь (см. fitNote). */

/* относительный размер вещи — какая вещь главнее */
const ROLE={envelope:1,suit:.96,ovWinter:1,ovDemi:1,ovFleece:.98,slip:.96,slipKnit:.96,romper:.92,dress:.92,dungarees:.92,
  bodyL:.84,bodyS:.8,bodyT:.78,wrapbody:.8,wrap:.76,cardigan:.84,sweater:.84,jacket:.88,vest:.76,tank:.74,
  pants:.8,shorts:.66,footpants:.78,muslin:.62,blanket:.66,hat:.46,hatWarm:.48,panama:.48,socks:.36,mittens:.38,toy:.38,booties:.38,headband:.36,spf:.34,umbrella:.5,raincover:.5};
const roleOf=k=>ROLE[k]||.7;
const BOX={}; CATALOG.forEach(c=>{BOX[c.file]={b:c.b||[0,0,1,1],r:c.r||1};});

/* items: [{key, src}], W×H — поле для вещей; seed — какой шаблон; notes — пометки [{key, text, fs}];
   arch — скругление верха арки {r, ox, oy}: радиус и сдвиг поля от края арки.
   Возвращает вещи (rects) и rects.notes — где стоят пометки. */
const LAYOUT_CACHE={};
function layoutLook(items,W,H,seed,notes,arch){
  if(!items.length){const e=[];e.notes=[];return e;}            // картинок для образа пока нет
  const n=Math.min(6,Math.max(2,items.length)), tpls=MAGV[n]||MAGV[4], tpl=tpls[seed%tpls.length];
  const ck=[items.map(i=>i.src).join(','),Math.round(W),Math.round(H),seed%tpls.length,(notes||[]).map(x=>x.key+x.text+x.fs).join(';'),arch&&arch.r].join('|');
  if(LAYOUT_CACHE[ck])return LAYOUT_CACHE[ck];
  const keys=(notes||[]).map(x=>x.key);
  const place=(R,ns)=>{ const placed=[];
    // 1) сначала вещи, 2) потом пометка — на свободное место; нет места — чуть уменьшаем коллаж (до 88%)
    for(const nt of (ns||notes||[])){
      // первая пометка может чуть уменьшить коллаж; следующие — только в готовой раскладке и не на другие пометки
      const obst=placed.map(q=>({x:q.x+q.w/2,y:q.y+q.h/2,w:q.w,h:q.h}));
      let p=null;
      for(let k=1;k>=.88&&!p;k-=.04){ if(k<1&&placed.length)break;
        const S2=k<1?scaleRects(R,k,W,H):R; p=fitNote(S2,nt,W,H,arch,obst); if(p)R=S2; }
      if(p)placed.push(p);
    }
    return {R,placed}; };
  let res=place(solveLayout(items,tpl,W,H,arch,keys));
  // первой пометке не нашлось места со стрелкой не сквозь вещи — меняем её вещь местами с другими (кроме главной)
  if(keys.length&&!res.placed.some(p=>p.key===keys[0]))
    for(let q=1;q<items.length;q++){ const r2=place(solveLayout(items,tpl,W,H,arch,keys,q));
      if(r2.placed.some(p=>p.key===keys[0])){res=r2;break;} }
  // и так не встала — пробуем запасные пометки (к другим вещам), по одной
  if(keys.length&&!res.placed.length&&notes.alts)
    for(const alt of notes.alts.slice(0,3)){ const r2=place(solveLayout(items,tpl,W,H,arch,[alt.key]),[alt]); if(r2.placed.length){res=r2;break;} }
  const R=res.R, placed=res.placed;
  return LAYOUT_CACHE[ck]=finishRects(R,placed);
}

function solveLayout(items,tpl,W,H,arch,noteKeys,swapTo){
  const U=Math.min(W,H*.99);                       // базовый модуль шаблона, как раньше
  // крупные вещи — в крупные слоты шаблона
  const order=items.map((it,i)=>i).sort((a,b)=>roleOf(items[b].key)-roleOf(items[a].key));
  const slots=tpl.slice(0,items.length).sort((a,b)=>b.w*b.h-a.w*a.h);
  /* место под подпись в шаблоне: у какого слота больше свободного места снизу или сверху
     (по номинальным размерам слотов). Вещь с пометкой ставим в такой слот, если он соседний
     по величине с её «родным» — композиция почти не меняется, а тексту есть где встать */
  const room=sl=>{ const x0=sl.x-sl.w*U/W/2, x1=sl.x+sl.w*U/W/2, top=sl.y-sl.h*U/H/2-.05, bot=sl.y+sl.h*U/H/2-.05;
    let below=1-bot, above=top;
    slots.forEach(o=>{ if(o===sl)return; const ox0=o.x-o.w*U/W/2, ox1=o.x+o.w*U/W/2; if(ox1<=x0||ox0>=x1)return;
      const ot=o.y-o.h*U/H/2-.05, ob=o.y+o.h*U/H/2-.05;
      if(ot>=bot)below=Math.min(below,ot-bot); if(ob<=top)above=Math.min(above,top-ob); });
    return Math.max(0,below,above)*(x1-x0); };
  const used=new Set();
  (noteKeys||[]).forEach(k=>{
    const pos=order.findIndex(ii=>items[ii].key===k); if(pos<0||used.has(pos))return;
    let best=pos, bestRoom=room(slots[Math.min(pos,slots.length-1)]);
    [pos-1,pos+1].forEach(q=>{ if(q<1&&pos!==0||q<0||q>=order.length||q>=slots.length||used.has(q))return;   // главный слот не трогаем
      const rm=room(slots[q]); if(rm>bestRoom*1.25){best=q;bestRoom=rm;} });
    if(best!==pos){const t=order[pos];order[pos]=order[best];order[best]=t;}
    used.add(best);
  });
  // запасной ход: вещь с первой пометкой — в слот swapTo (главную вещь с места не сдвигаем)
  if(swapTo!=null&&noteKeys&&noteKeys.length){ const pos=order.findIndex(ii=>items[ii].key===noteKeys[0]);
    if(pos>0&&swapTo!==pos&&swapTo<order.length&&swapTo<slots.length){const t=order[pos];order[pos]=order[swapTo];order[swapTo]=t;} }
  /* высокие вещи (штанишки, ползунки, слип) в верхний угол под аркой не ставим — их там обрезает
     и они «уезжают»; меняем местами с плоской вещью (плед, пелёнка, шапка, носки) из середины */
  const corner=sl=>sl&&sl.y<.36&&(sl.x<.3||sl.x>.7);
  const TALL=['envelope','suit','pants','footpants','slip','slipKnit','dungarees'], FLATK=['blanket','muslin','hat','hatWarm','panama','socks','booties','mittens','toy','headband','spf','umbrella','raincover'];
  order.forEach((ii,rank)=>{
    if(rank===0||!TALL.includes(items[ii].key)||!corner(slots[Math.min(rank,slots.length-1)]))return;
    const q=order.findIndex((jj,r2)=>r2>0&&r2<slots.length&&FLATK.includes(items[jj].key)&&!corner(slots[r2])&&!(noteKeys||[]).includes(items[jj].key));
    const q2=q>=0?q:order.findIndex((jj,r2)=>r2>0&&r2<slots.length&&!TALL.includes(items[jj].key)&&!corner(slots[r2])&&!(noteKeys||[]).includes(items[jj].key));
    if(q2>=0){const t=order[rank];order[rank]=order[q2];order[q2]=t;}
  });
  const R=items.map(()=>null), FREEROT=['spf'];
  order.forEach((ii,rank)=>{
    const it=items[ii], sl=slots[Math.min(rank,slots.length-1)], bx=BOX[it.src]||{b:[0,0,1,1],r:1};
    const cw=bx.b[2]-bx.b[0], ch=bx.b[3]-bx.b[1], a=Math.max(.25,Math.min(4,cw*bx.r/ch));   // пропорция самой вещи
    const bw=sl.w*U, bh=sl.h*U, w0=Math.min(bw,bh*a);                                       // вписываем в слот
    R[ii]={key:it.key,src:it.src,f:roleOf(it.key),a,bx,w0,h0:w0/a,
      ax:sl.x*W, ay:sl.y*H-H*.05, x:sl.x*W, y:sl.y*H-H*.05,
      rot:sl.r+(FREEROT.includes(it.key)?[-38,32,-55,48,-20][((S.setIdx||0)%5+5)%5]:0), main:rank===0,   // тюбик лежит как попало — у него нет верха и низа
      z:sl.z+(FLAT.includes(it.key)?-3:(NOTLAYER.includes(it.key)?3:0))};
  });
  // мелочь не раздуваем: аксессуар не больше, чем положено ему рядом с главной вещью
  const main=R.find(r=>r.main), mainSide=Math.sqrt(main.w0*main.h0);
  R.forEach(r=>{ if(r.main)return; const lim=mainSide*r.f/main.f*1.08, side=Math.sqrt(r.w0*r.h0);
    if(side>lim){const k=lim/side; r.w0*=k; r.h0*=k;} });

  let g=1;                                           // общий масштаб
  const M=6, GAP=Math.min(W,H)*.05;
  const dims=r=>{r.w=r.w0*g; r.h=r.h0*g;};
  // лёгкий нахлёст можно, но дождевик прозрачный — сквозь него видно соседнюю вещь, поэтому с ним без нахлёста
  const allow=(a,b)=>((a.key==='raincover'||b.key==='raincover')?.025:.08)*Math.min(a.w*a.h,b.w*b.h);
  const gapOf=(a,b)=>Math.max(Math.abs(a.x-b.x)-(a.w+b.w)/2,Math.abs(a.y-b.y)-(a.h+b.h)/2);
  const clamp=r=>{
    r.x=Math.max(M+r.w/2,Math.min(W-M-r.w/2,r.x)); r.y=Math.max(M+r.h/2,Math.min(H-M-r.h/2,r.y));
    archOut(r,W,arch,M).forEach(c=>{const k=(c.d-c.rr)/c.d; r.x-=(c.px-c.cx)*k; r.y-=(c.py-c.cy)*k;}); };
  const groupBox=()=>({x0:Math.min(...R.map(r=>r.x-r.w/2)),x1:Math.max(...R.map(r=>r.x+r.w/2)),
                       y0:Math.min(...R.map(r=>r.y-r.h/2)),y1:Math.max(...R.map(r=>r.y+r.h/2))});
  const tooClose=()=>R.some((a,i)=>R.some((b,j)=>j>i&&overlap(a,b)>allow(a,b)*1.5))||R.some(r=>archOut(r,W,arch,M).length);

  for(let round=0;round<10;round++){
    R.forEach(dims);
    R.forEach(r=>{r.x=r.ax;r.y=r.ay;});            // каждый раунд — от точек шаблона
    for(let it=0;it<70;it++){
      // нахлёст: раздвигаем, мелкая вещь отходит больше
      for(let i=0;i<R.length;i++)for(let j=i+1;j<R.length;j++){
        const a=R[i], b=R[j], ov=overlap(a,b)-allow(a,b); if(ov<=0)continue;
        let dx=b.x-a.x, dy=b.y-a.y; const d=Math.hypot(dx,dy)||1; dx/=d; dy/=d;
        const p=Math.sqrt(ov)*.25, wa=b.f/(a.f+b.f), wb=a.f/(a.f+b.f);
        a.x-=dx*p*wa; a.y-=dy*p*wa; b.x+=dx*p*wb; b.y+=dy*p*wb;
      }
      // «улетевшую» вещь — к ближайшему соседу
      R.forEach(a=>{ let nb=null,gm=1e9; R.forEach(b=>{if(b!==a){const gg=gapOf(a,b);if(gg<gm){gm=gg;nb=b;}}});
        if(nb&&gm>GAP){const k=Math.min(.08,(gm-GAP)/(Math.hypot(nb.x-a.x,nb.y-a.y)||1)); a.x+=(nb.x-a.x)*k; a.y+=(nb.y-a.y)*k;} });
      // держимся за точку шаблона
      R.forEach(r=>{ r.x+=(r.ax-r.x)*.06; r.y+=(r.ay-r.y)*.06; });
      R.forEach(clamp);
    }
    // группа по центру — поля вокруг одинаковые
    const gb=groupBox(), dx=W/2-(gb.x0+gb.x1)/2, dy=H/2-(gb.y0+gb.y1)/2;
    R.forEach(r=>{r.x+=dx;r.y+=dy;r.ax+=dx;r.ay+=dy;}); R.forEach(clamp);
    // масштаб: тесно — уменьшаем, есть место — чуть увеличиваем
    const fit=Math.min((W-2*M)/(gb.x1-gb.x0),(H-2*M)/(gb.y1-gb.y0));
    if(tooClose())g*=.95; else if(fit>1.03&&g<1.2)g*=Math.min(1.05,fit*.98); else break;
  }
  R.forEach(dims);
  return R.map(r=>({key:r.key,src:r.src,main:r.main,z:r.z,rot:r.rot,bx:r.bx,x:r.x,y:r.y,w:r.w,h:r.h}));
}

/* общие помощники: пересечение прямоугольников (по центру и размерам) и выход за скругление арки */
function overlap(a,b){
  return Math.max(0,Math.min(a.x+a.w/2,b.x+b.w/2)-Math.max(a.x-a.w/2,b.x-b.w/2))
        *Math.max(0,Math.min(a.y+a.h/2,b.y+b.h/2)-Math.max(a.y-a.h/2,b.y-b.h/2));
}
/* верхние углы арки скруглены: угол прямоугольника (с запасом ins — вещи не прямоугольные) должен быть внутри дуги */
function archOut(r,W,arch,M,ins){
  if(!arch)return [];
  ins=ins==null?.18:ins;
  const rr=arch.r-M, cy=arch.r-(arch.oy||0), out=[];
  [[-1,arch.r-(arch.ox||0)],[1,W-(arch.r-(arch.ox||0))]].forEach(([sd,cx])=>{
    const px=r.x+sd*r.w*(.5-ins), py=r.y-r.h*(.5-ins);
    if(py<cy&&(sd<0?px<cx:px>cx)){const d=Math.hypot(px-cx,py-cy); if(d>rr)out.push({px,py,cx,cy,d,rr});}});
  return out;
}
/* уменьшить весь коллаж вокруг центра поля — чтобы освободить место под пометку */
function scaleRects(R,k,W,H){
  return R.map(r=>Object.assign({},r,{x:W/2+(r.x-W/2)*k,y:H/2+(r.y-H/2)*k,w:r.w*k,h:r.h*k}));
}

/* пометка — только на полностью свободное место: рядом с её вещью (под, над, сбоку, по углам),
   ни на какую вещь не заходит (с запасом PAD), внутри поля и арки. Нет такого места — null */
function fitNote(R,nt,W,H,arch,obst){
  // текст крупнее, если есть место (журнально: подписи разного размера), мельче — если тесно
  const scales=nt.style==='fact'?[1,.9,.8]:[1.3,1.15,1,.88,.76];
  for(const sc of scales){ const p=fitNoteAt(R,Object.assign({},nt,{fs:nt.fs*sc}),W,H,arch,obst||[]); if(p)return p; }
  return null;
}
function fitNoteAt(R,nt,W,H,arch,obst){
  const m=R.find(r=>r.key===nt.key); if(!m)return null;
  const M=6, PAD=5, BOT=22, fs=nt.fs;              // BOT — нижняя полоса под кнопками
  const cw=.44, lh=1.12;                            // Caveat ≈ 0,39–0,42 em на символ — берём с запасом
  const full=nt.text.length*fs*cw+8, maxW=W*.5, lines=Math.ceil(full/maxW);   // длинное — в две строки
  if(lines>2)return null;                           // в три строки не пишем — пусть шрифт будет мельче
  const w=lines>1?Math.min(maxW,full/2*1.22+10):Math.min(maxW,full), h=fs*lh*lines+2;   // две строки — поровну, без «висящего» слова
  const L=m.x-m.w/2, Rr=m.x+m.w/2, T=m.y-m.h/2, B=m.y+m.h/2, g=fs*.45;
  /* другие вещи для проверки стрелки — «ужатые» на 15% с каждой стороны: вещи не прямоугольные,
     и касание по краю допустимо, а сквозь вещь — нет */
  const others=R.filter(r=>r!==m).map(r=>({x0:r.x-r.w*.35,x1:r.x+r.w*.35,y0:r.y-r.h*.35,y1:r.y+r.h*.35}));
  const arrowFor=(cx,cy,flip)=>{
    const x0=cx-w/2, y0=cy-h/2;
    const sx=cx<m.x?x0+w:x0, sy=cy<m.y?y0+h:y0;                                 // угол текста к вещи
    // остриё — внутри вещи; если текст совсем рядом, ведём глубже, чтобы стрелка была заметной
    const exX=Math.max(L,Math.min(Rr,sx)), exY=Math.max(T,Math.min(B,sy)), minLen=Math.max(30,fs*1.9);
    let f=.55, tx, ty;
    do{ tx=m.x+(exX-m.x)*f; ty=m.y+(exY-m.y)*f; f-=.08; }while(f>.1&&Math.hypot(tx-sx,ty-sy)<minLen);
    const len=Math.hypot(tx-sx,ty-sy)||1, bend=(cx<m.x?1:-1)*(flip?-1:1)*Math.min(26,len*.35);   // завиток
    return {sx,sy,tx,ty,qx:(sx+tx)/2-(ty-sy)/len*bend,qy:(sy+ty)/2+(tx-sx)/len*bend};
  };
  const crosses=a=>{ let n=0;                                                    // сколько точек дуги внутри чужих вещей
    for(let i=0;i<=20;i++){ const t=i/20, u=1-t, px=u*u*a.sx+2*u*t*a.qx+t*t*a.tx, py=u*u*a.sy+2*u*t*a.qy+t*t*a.ty;
      if(others.some(o=>px>o.x0&&px<o.x1&&py>o.y0&&py<o.y1))n++; }
    return n; };
  const okArrow=(cx,cy)=>{ for(const fl of [false,true]){ const a=arrowFor(cx,cy,fl); if(crosses(a)<=1)return a; } return null; };
  const free=(cx,cy)=>{ const c={x:cx,y:cy,w:w+2*PAD,h:h+2*PAD};
    return !(cx-w/2<M||cx+w/2>W-M||cy-h/2<M||cy+h/2>H-BOT)                    // в поле и не на кнопках внизу
      &&!archOut({x:cx,y:cy,w,h},W,arch,M,0).length                            // не за скруглением арки
      &&!R.some(r=>overlap(r,c)>0)&&!obst.some(o=>overlap(o,c)>0); };          // не на вещах и не на пометках
  const cand=[                                     // центр текста — вплотную к вещи
    [L+w/2,B+g+h/2,'b'],[Rr-w/2,B+g+h/2,'b'],[m.x,B+g+h/2,'b'],
    [Rr+g+w/2,m.y,'r'],[L-g-w/2,m.y,'l'],[Rr+g+w/2,B-h/2,'r'],[L-g-w/2,B-h/2,'l'],
    [Rr+g+w/2,T+h/2,'r'],[L-g-w/2,T+h/2,'l'],[L+w/2,T-g-h/2,'t'],[Rr-w/2,T-g-h/2,'t']];
  let best=null;
  cand.forEach(([cx,cy,side],i)=>{ if(best||!free(cx,cy))return; const a=okArrow(cx,cy); if(a)best={cx,cy,side,a}; });
  // вплотную места нет — ближайшее свободное место рядом (не дальше 25% поля), стрелка — не сквозь вещи
  if(!best){
    const step=fs*.6, maxD=Math.max(W,H)*.25; let bd=1e9;
    for(let cy=M+h/2;cy<=H-BOT-h/2;cy+=step)for(let cx=M+w/2;cx<=W-M-w/2;cx+=step){
      const dx=Math.max(0,Math.max(L-(cx+w/2),(cx-w/2)-Rr)), dy=Math.max(0,Math.max(T-(cy+h/2),(cy-h/2)-B)), d=Math.hypot(dx,dy);
      if(d>maxD||d>=bd||!free(cx,cy))continue;
      const a=okArrow(cx,cy); if(!a)continue;
      bd=d; best={cx,cy,side:dy>=dx?(cy<m.y?'t':'b'):(cx<m.x?'l':'r'),a};
    }
  }
  if(!best)return null;
  const a=best.a;
  return {key:nt.key,text:nt.text,fs:nt.fs,style:nt.style,x:best.cx-w/2,y:best.cy-h/2,w,h,
    ax:a.tx,ay:a.ty,ex:a.sx,ey:a.sy,qx:a.qx,qy:a.qy,side:best.side};
}

/* стрелка пометки: пунктирная дуга от текста к вещи и остриё; ox — сдвиг поля по x */
function noteArrow(n,ox){
  ox=ox||0; const f=v=>v.toFixed(1);
  const sx=n.ex+ox, sy=n.ey, qx=n.qx+ox, qy=n.qy, tx=n.ax+ox, ty=n.ay;
  const dx=tx-qx, dy=ty-qy, d=Math.hypot(dx,dy)||1, ux=dx/d, uy=dy/d, k=Math.max(6,(n.fs||16)*.4);
  const l1x=tx-ux*k-uy*k*.55, l1y=ty-uy*k+ux*k*.55, l2x=tx-ux*k+uy*k*.55, l2y=ty-uy*k-ux*k*.55;
  return {curve:`M${f(sx)} ${f(sy)}Q${f(qx)} ${f(qy)} ${f(tx)} ${f(ty)}`,
          head:`M${f(l1x)} ${f(l1y)}L${f(tx)} ${f(ty)}L${f(l2x)} ${f(l2y)}`,sx,sy,qx,qy,tx,ty,l1x,l1y,l2x,l2y};
}

/* в координаты картинки: вещь (без полей) — в прямоугольник r, картинка вокруг неё */
function finishRects(R,placed){
  const out=R.map(r=>{ const b=r.bx.b, iw=r.w/(b[2]-b[0]), ih=r.h/(b[3]-b[1]);
    return {key:r.key,src:r.src,main:r.main,z:r.z,rot:r.rot,
      cx:r.x,cy:r.y,w:r.w,h:r.h,                                   // сама вещь
      left:r.x-iw*(b[0]+b[2])/2, top:r.y-ih*(b[1]+b[3])/2, iw, ih, // весь кадр картинки
      ox:iw*(b[0]+b[2])/2, oy:ih*(b[1]+b[3])/2}; });               // центр вещи внутри кадра
  out.notes=placed;
  return out;
}

/* ===== пометки на коллаже — как выноски в журнальном разборе образа =====
   Пишем только то, чего не видно на картинке: граммы утеплителя, «на резинке», «швы наружу», совет.
   lookNotes — все уместные пометки по важности; pickNotes — какие показать на этом варианте:
   до 4 вещей — две (в спокойной раскладке есть место), 5–6 вещей — одна; на разных вариантах
   (стрелки) — разные пометки, чтобы, листая, прочитать все. Нечего сказать — текста нет. */
function lookNotes(items,eff){
  const has=k=>items.some(x=>x[0]===k), out=[];
  // все пометки рукописные; факт с цифрами («250 г утеплителя») — чуть мельче, совет — крупнее, если есть место
  const add=(k,text,pr,again)=>{ if(has(k)&&(again||!out.some(n=>n.key===k)))out.push({key:k,text,pr,style:/\d/.test(text)?'fact':'hand'}); };
  if(has('ovWinter')||has('ovDemi')){ const g=insFor(eff).g, k=has('ovWinter')?'ovWinter':'ovDemi'; add(k,/пух/.test(g)?g:g+' утеплителя',10);
    add(k,'ножки закрыты — тепло',9,true); }        // у комбинезонов на утеплителе стопа закрыта
  const img=k=>(typeof LASTLOOK!=='undefined'&&LASTLOOK[k]||'').split('/').pop();
  if(/_seamsout/.test(img('hat')))add('hat','швы наружу — не натирают',8);
  if(S.ctx==='home'){ if(HOMEMODE==='hol'&&items[0])out.push({key:items[0][0],text:'для праздничного фото',pr:12,style:'hand'});
    else add('mittens','царапки — не поцарапает личико',9); return out; }
  if(/_disch/.test(img('envelope')))add('envelope','нарядный — для фото на крыльце',10);
  add('envelope','ножкам свободно и тепло',9);
  if(S.ctx==='car')add('blanket','поверх ремней, не под них',9);
  if(S.ctx==='stroller'&&strollerKind()==='seat'&&eff<=6)add('blanket','укрыть ножки — в прогулочной дует',9);
  // вязаный слип с застёжкой только на груди (с 2 месяцев): спереди гладко — удобно лежать на животике
  const sk=(typeof LASTLOOK!=='undefined'&&LASTLOOK.slipKnit||'').split('/').pop().replace('.webp','');
  if(has('slipKnit')&&sk&&chestImg(sk))add('slipKnit','удобно на животике',9);
  if(/_seamsout/.test(img('wrap')+img('wrapbody'))){add('wrap','швы наружу — коже мягко',8);add('wrapbody','швы наружу — коже мягко',8);}
  add('wrap','на запах — не через голову',7);
  add('wrapbody','на запах — не через голову',8);
  add('mittens',/_string/.test(img('mittens'))?'на тесёмке — не потеряются':'на резинке — не слетят',7);
  // муслин в жару — накрыть малыша (ножки, которые не закрывает капор), а не коляску целиком
  if(eff>=22||(eff>=17&&uvNow()>=3)){ add('muslin','ножки от солнца — не всю коляску',6); add('panama','закрывает шею от солнца',5); add('socks','в жару можно без носков',2); }
  else if(eff>=7)add('muslin','накрыть, если подует',3);
  if(eff<=6)add('blanket','поверх комбинезона',3);
  add('ovFleece',eff<=1?'флис — тёплый слой, дышит':'флис вместо свитера',6);
  if(eff>=11&&typeof hatMax==='function')add('hat',`тонкая шапочка — до +${hatMax()}`,4);
  if(eff<=-5){ add('hatWarm','закрывает уши',4); add('socks','тёплые — стопы мёрзнут первыми',3); }
  if(eff<=1)add('slipKnit','вязаный — греет под комбинезоном',3);
  if(S.ctx==='car')add('cardigan','до машины, в машине снять',7);
  add('cardigan','снять в магазине за секунду',2);
  return out.sort((a,b)=>b.pr-a.pr);
}
function pickNotes(items,eff,variant){
  const all=lookNotes(items,eff); if(!all.length)return [];
  const max=items.length<=4?2:1, k=Math.min(max,all.length), off=((variant||0)*k)%all.length;
  const out=[]; for(let i=0;i<all.length&&out.length<k;i++){const n=all[(off+i)%all.length]; if(!out.some(o=>o.key===n.key))out.push(n);}   // две пометки — к разным вещам
  out.alts=all.filter(n=>!out.includes(n)&&!out.some(o=>o.key===n.key));      // запасные, если эти не встанут
  return out;
}
