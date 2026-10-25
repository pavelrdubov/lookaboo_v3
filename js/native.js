/* приложение на Android (обёртка Capacitor, папка app/): геопозиция, уведомления, кнопка «назад».
   В браузере APP=false — всё здесь молчит, сайт работает как раньше */
const CAPN=window.Capacitor, APP=!!(CAPN&&CAPN.isNativePlatform&&CAPN.isNativePlatform());
const SITE='https://lookaboo-v3.kate-kochurova.workers.dev';
/* ссылки «показать бабушке», список, размеры — в приложении ведут на сайт, а не на внутренний адрес приложения */
const siteBase=()=>APP?SITE+'/':location.origin+location.pathname;
const siteOrigin=()=>APP?SITE:location.origin;
function plug(n){ if(!APP)return null; try{ return (CAPN.Plugins&&CAPN.Plugins[n])||CAPN.registerPlugin(n); }catch(e){ return null; } }

/* геопозиция: в приложении спрашиваем через систему (Capacitor Geolocation), а код погоды зовёт
   привычный navigator.geolocation — подменяем его, чтобы не трогать остальное */
if(APP&&navigator.geolocation){
  navigator.geolocation.getCurrentPosition=async(ok,fail,opt)=>{
    const G=plug('Geolocation');
    try{
      let p=await G.checkPermissions();
      if(p.location!=='granted'&&p.coarseLocation!=='granted')p=await G.requestPermissions({permissions:['coarseLocation']});
      if(p.location!=='granted'&&p.coarseLocation!=='granted')throw {code:1};
      ok(await G.getCurrentPosition({enableHighAccuracy:false,timeout:(opt&&opt.timeout)||10000,maximumAge:600000}));
    }catch(e){ if(fail)fail({code:e&&e.code===1||/denied|permission/i.test(String(e&&e.message))?1:2}); }
  };
}

/* «Поделиться» (показать бабушке, список, картинка образа): во встроенном браузере Android его нет —
   подставляем системное меню через Capacitor Share; картинку сначала кладём во временный файл */
if(APP){
  const blob64=b=>new Promise((ok,no)=>{const r=new FileReader(); r.onload=()=>ok(String(r.result).split(',')[1]); r.onerror=no; r.readAsDataURL(b);});
  navigator.canShare=()=>true;
  navigator.share=async d=>{
    const SH=plug('Share'), FS=plug('Filesystem');
    if(d&&d.files&&d.files.length){
      const f=d.files[0], w=await FS.writeFile({path:f.name||'lookaboo.png',data:await blob64(f),directory:'CACHE'});
      return SH.share({files:[w.uri],dialogTitle:'Поделиться'});
    }
    return SH.share({title:d.title,text:d.text,url:d.url,dialogTitle:'Поделиться'});
  };
}

/* ===== уведомления: ставим на телефоне заранее (сервер не нужен), пересобираем при каждом обновлении погоды =====
   утро — что надеть; ★ лучшее время прогулки; за час до сна — спальник по температуре в комнате */
const NOTIF_DEF={on:false,morning:true,mtime:'08:30',walk:true,sleep:true};
function notifCfg(){ try{ return Object.assign({},NOTIF_DEF,JSON.parse(store.get('mpp-notif')||'{}')); }catch(e){ return Object.assign({},NOTIF_DEF); } }
function notifSave(c){ try{ store.set('mpp-notif',JSON.stringify(c)); }catch(e){} }
function atTime(day,hhmm){ const [h,m]=hhmm.split(':').map(Number), d=new Date(); d.setDate(d.getDate()+day); d.setHours(h,m||0,0,0); return d; }
/* погода в прогнозе на час: «+13°, дождь» */
function hourWx(d){
  const H=S.hourly; if(!H||!H.time)return null;
  const i=H.time.indexOf(hourKey(d)+':00'); if(i<0)return null;
  const t=Math.round(H.temperature_2m[i]), code=(H.weather_code||[])[i], pp=(H.precipitation_probability||[])[i]||0;
  const w=PRECIP.includes(code)&&pp>=40?([71,73,75,77,85,86].includes(code)?'снег':'дождь'):'';
  return {t,w,txt:(t>0?'+':'')+t+'°'+(w?', '+w:'')};
}
function notifPlan(){
  const c=notifCfg(), out=[], now=Date.now(), nm=kidName(kid());
  if(!c.on||expecting())return out;
  const who=nm?nameCases(nm).dat:'малышу';
  if(c.morning)for(const day of [0,1]){ const at=atTime(day,c.mtime); if(+at<now+60000)continue;
    const w=hourWx(new Date(+at+3*3600e3));            // погода к обеду: собираться будут на прогулку
    out.push({id:100+day,at,k:'morning',title:'Что надеть сегодня',
      body:w?`Днём ${w.txt} — посмотрите, что надеть ${who}`:`Посмотрите, что надеть ${who} сегодня`}); }
  if(c.walk&&S.live&&typeof walkGood==='function'){
    const sl=walkSlots(), good=walkGood(); const g=good.find(x=>x.label!=='сейчас'&&!/завтра/.test(x.label));
    if(g){ const at=new Date(S.hourly.time[g.i]+':00'); at.setMinutes(at.getMinutes()-15);
      if(+at>now+60000){ const w=hourWx(new Date(S.hourly.time[g.i]+':00'));
        out.push({id:110,at,k:'walk',title:`★ Хорошее время для прогулки — ${g.label}`,body:w?`${w.txt}${w.w?'':', без дождя'}`:'Посмотрите, что надеть на прогулку'}); } } }
  if(c.sleep&&typeof sleepSets==='function')for(const day of [0,1]){
    const b=homeBed(), [h,m]=b.split(':').map(Number), at=atTime(day,`${h}:${m}`); at.setMinutes(at.getMinutes()-60);
    if(+at<now+60000)continue;
    const room=homeRoom(), tog=((sleepSets(room)[0].it.find(x=>x[0]==='sleepbag')||[])[1]||'').replace(/^спальник /,'');
    out.push({id:120+day,at,k:'sleep',title:`Через час сон`,body:`В комнате +${room}° — ${tog?'спальник '+tog:'спальник по сезону'}. Откройте «На ночь».`}); }
  return out;
}
let NOTIF_T=null;
function notifSync(){ if(!APP)return; clearTimeout(NOTIF_T); NOTIF_T=setTimeout(notifDo,800); }
async function notifDo(){
  const LN=plug('LocalNotifications'); if(!LN)return;
  try{
    const pend=await LN.getPending(); const mine=(pend.notifications||[]).filter(n=>n.id>=100&&n.id<200).map(n=>({id:n.id}));
    if(mine.length)await LN.cancel({notifications:mine});
    const list=notifPlan(); if(!list.length)return;
    await LN.schedule({notifications:list.map(n=>({id:n.id,title:n.title,body:n.body,schedule:{at:n.at,allowWhileIdle:true},
      channelId:'lookaboo',smallIcon:'ic_stat_lookaboo',extra:{k:n.k}}))});
  }catch(e){}
}
async function notifEnable(on){
  const c=notifCfg(), LN=plug('LocalNotifications');
  if(on&&LN){ try{ let p=await LN.checkPermissions(); if(p.display!=='granted')p=await LN.requestPermissions();
      if(p.display!=='granted'){ alert('Уведомления выключены в настройках телефона. Включите их для Lookaboo в «Настройки → Приложения».'); on=false; } }catch(e){} }
  c.on=on; notifSave(c); notifSync(); notifOpen();
  if(S.screen==='prof')profPaint();
}
function notifSet(k,v){ const c=notifCfg(); c[k]=v; notifSave(c); notifSync(); notifOpen(); if(S.screen==='prof')profPaint(); }
function notifSummary(){ const c=notifCfg(); if(!c.on)return 'выкл'; const a=[c.morning?'утро '+c.mtime:'',c.walk?'прогулка':'',c.sleep?'сон':''].filter(Boolean); return a.length?a.join(' · '):'вкл'; }
function notifOpen(){
  notifClose();
  const c=notifCfg(), scr=document.querySelector('.screen.on')||document.body;
  const times=[];for(let m=6*60;m<=11*60;m+=30)times.push(`${String(Math.floor(m/60)).padStart(2,'0')}:${String(m%60).padStart(2,'0')}`);
  const row=(k,t,s)=>`<label style="display:flex;align-items:center;gap:10px;padding:10px 2px;border-top:1px solid #F0E8DA;opacity:${c.on?1:.45}">
    <input type="checkbox" ${c[k]?'checked':''} ${c.on?'':'disabled'} onchange="notifSet('${k}',this.checked)" style="width:20px;height:20px;accent-color:var(--accent)">
    <span style="flex:1"><b style="display:block;font-size:13.5px;color:var(--ink-strong)">${t}</b><s style="text-decoration:none;font-size:11.5px;font-weight:600;color:var(--muted)">${s}</s></span></label>`;
  scr.insertAdjacentHTML('beforeend',`<div id="notifOv" style="position:absolute;inset:0;z-index:60;background:rgba(48,38,30,.38);display:flex;align-items:flex-end" onclick="if(event.target===this)notifClose()">
    <div style="background:#fff;border-radius:26px 26px 0 0;padding:18px 20px 26px;width:100%;box-sizing:border-box">
    <h3 style="margin:0 0 4px;font-size:17px;font-weight:800;color:var(--ink-strong)">Уведомления</h3>
    <p style="margin:0 0 12px;font-size:12px;font-weight:600;color:var(--muted)">Напомним по погоде — сам телефон, без интернета и рекламы.</p>
    <div class="seg"><button class="${c.on?'on':''}" onclick="notifEnable(true)">вкл</button><button class="${c.on?'':'on'}" onclick="notifEnable(false)">выкл</button></div>
    ${row('morning','Утром — что надеть',`погода днём и подсказка, в ${c.mtime}`)}
    <div class="fld" style="opacity:${c.on&&c.morning?1:.45}"><span>Во сколько</span><select ${c.on&&c.morning?'':'disabled'} onchange="notifSet('mtime',this.value)" style="font:inherit;font-weight:800;border:none;background:transparent;color:var(--ink-strong)">
      ${times.map(x=>`<option${x===c.mtime?' selected':''}>${x}</option>`).join('')}</select></div>
    ${row('walk','★ Лучшее время для прогулки','за 15 минут до хорошего окна: без дождя и сильного ветра')}
    ${row('sleep','За час до сна','какой спальник при температуре в комнате')}
    <button class="ghost2" onclick="notifClose()">Готово</button></div></div>`);
}
function notifClose(){ const o=document.getElementById('notifOv'); if(o)o.remove(); }

/* кнопка «назад» на Android: закрываем всплывающее окно, иначе — на предыдущий экран, с главного — сворачиваем */
const BACK={wl:'main',tl:'main',prof:'main',trip:'tl',ev:'tl',wd:'prof',shared:'main',o3:'prof',o4:'o1',oH:'o1'};
function appBack(){
  const ov=document.querySelector('[id$="Ov"]'); if(ov){ ov.remove(); return; }
  const sc=document.getElementById('shareCard'); if(sc&&getComputedStyle(sc).display!=='none'){ sc.style.display='none'; return; }
  if(S.screen==='sizes'){ szBack(); return; }
  if(S.screen==='o1'&&typeof O1ADD!=='undefined'&&O1ADD){ o1Cancel(); return; }
  if(BACK[S.screen]&&S.onb){ go(BACK[S.screen]); return; }
  const A=plug('App'); if(A)A.minimizeApp();
}
if(APP){
  const A=plug('App'), LN=plug('LocalNotifications');
  if(A){ A.addListener('backButton',appBack);
    // вернулись в приложение через пару часов — обновляем погоду и уведомления
    let away=0; A.addListener('pause',()=>{away=Date.now();});
    A.addListener('resume',()=>{ if(away&&Date.now()-away>30*60e3&&typeof retryWeather==='function')retryWeather(); else notifSync(); }); }
  if(LN){ LN.createChannel({id:'lookaboo',name:'Подсказки Lookaboo',description:'Что надеть, время прогулки, сон',importance:3}).catch(()=>{});
    // нажали на уведомление «сон» — сразу открываем «На ночь»
    LN.addListener('localNotificationActionPerformed',e=>{ const k=e&&e.notification&&e.notification.extra&&e.notification.extra.k;
      if(S.onb){ if(k==='sleep'){S.ctx='home';} go('main'); paintMain(); } }); }
  document.documentElement.classList.add('app');
}
