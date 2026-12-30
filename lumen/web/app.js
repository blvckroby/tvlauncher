/* Parte attiva solo nell'app: collega l'interfaccia ad Android. */
(() => {
if(!window.Native) return;
tv.classList.add('tvapp');

/* ---------- dock e tutte le app ---------- */
let ALL = [];
const GRID = '<svg viewBox="0 0 24 24" fill="currentColor"><rect x="3" y="3" width="8" height="8" rx="2.500"/><rect x="13" y="3" width="8" height="8" rx="2.500"/><rect x="3" y="13" width="8" height="8" rx="2.500"/><rect x="13" y="13" width="8" height="8" rx="2.500"/></svg>';
const icon = a => `<img src="${esc(a.icon)}" alt="">`;
function renderDock(){
  ALL = JSON.parse(Native.apps());
  // finché non si tocca la barra: le 8 più usate; poi la scelta salvata
  const dockApps = cfg.dock ? cfg.dock.map(p=>ALL.find(a=>a.pkg===p)).filter(Boolean) : ALL.slice(0,8);
  APPS.splice(0, APPS.length, ...dockApps.map(a=>[a.label,'','transparent','#fff',a]),
    ['Tutte le app','','#3a3a3e','#fff']);
  $('#dock').innerHTML = APPS.map((a,i)=>`<button class="app" data-i="${i}" aria-label="${esc(a[0])}" style="background:${a[2]};color:${a[3]}">${a[4]?icon(a[4]):GRID}<em>${esc(a[0])}</em></button>`).join('');
}
tv.insertAdjacentHTML('beforeend','<div class="panel" id="apps" role="dialog" aria-modal="true" aria-label="Tutte le app"><div class="appsHead"><h3>Tutte le app <small id="appCount"></small></h3><p class="tip">Tieni premuto OK per le opzioni</p></div><div class="appsView"><div class="grid" id="grid"></div></div></div>');
let appSel = 0, LIST = [], showSystem = false;
// preinstallate che sono app vere: restano sempre visibili, come quelle messe nella barra
const KEEP = /netflix|youtube|prime ?video|amazon|disney|^now|sky|dazn|raiplay|infinity|spotify|play store|google play|apple tv|paramount|plex|twitch|downloader/i;
const appList = () => showSystem ? ALL : ALL.filter(a=>!a.system || KEEP.test(a.label) || dockPkgs().includes(a.pkg));
const COLS = 5;
function appFocus(i){
  const g=$('#grid'), c=[...g.children]; appSel=Math.max(0,Math.min(c.length-1,i));
  c.forEach((b,n)=>b.classList.toggle('f',n===appSel));
  if(!c.length) return;
  // scorre per righe, tenendo quella scelta in seconda posizione
  const row=c[appSel].offsetTop-c[0].offsetTop, step=c[COLS] ? c[COLS].offsetTop-c[0].offsetTop : 0;
  const max=Math.max(0, g.scrollHeight-g.parentElement.clientHeight);
  g.style.transform=`translateY(${-Math.min(max, Math.max(0,row-step))}px)`;
}
const tile = (a,i) => `<button class="tile${dockPkgs().includes(a.pkg)?' on':''}" data-i="${i}">
  <div class="art${a.banner?'':' plain'}"><img src="${esc(a.banner||a.icon)}" alt=""></div><span>${esc(a.label)}</span></button>`;
function renderGrid(){
  LIST = appList();
  const more = ALL.some(a=>a.system)
    ? `<button class="tile more"><div class="art plain">${showSystem?'−':'+'}</div><span>${showSystem?'Nascondi app di sistema':'App di sistema'}</span></button>` : '';
  $('#grid').innerHTML=LIST.map(tile).join('')+more; $('#appCount').textContent=LIST.length;
}
function toggleSystem(){ showSystem=!showSystem; renderGrid(); appFocus(LIST.length); }
function openApps(){ showSystem=false; renderGrid(); openPanel('apps'); appFocus(0); }
tv.insertAdjacentHTML('beforeend','<div class="panel" id="appMenu" role="dialog" aria-modal="true" aria-label="Opzioni app"><div class="menuCard"><div id="menuHead"></div><div id="menuItems"></div></div></div>');
let menuApp = null, menuSel = 0;
const menuOpen = () => $('#appMenu').classList.contains('on');
function menuFocus(i){ const c=[...$('#menuItems').children]; menuSel=Math.max(0,Math.min(c.length-1,i)); c.forEach((b,n)=>b.classList.toggle('f',n===menuSel)); }
function openMenu(i){
  const a=LIST[i]; if(!a) return;
  menuApp=i;
  $('#menuHead').innerHTML=`<img src="${esc(a.icon)}" alt=""><b>${esc(a.label)}</b>${a.system?'<small>App di sistema: non si può disinstallare</small>':''}`;
  const items=[['bar', dockPkgs().includes(a.pkg)?'Togli dalla barra':'Aggiungi alla barra'], ['open','Apri'],
    a.system?['info','Informazioni app']:['remove','Disinstalla'], ['close','Annulla']];
  $('#menuItems').innerHTML=items.map(([id,t])=>`<button class="mi" type="button" data-do="${id}">${t}</button>`).join('');
  $('#appMenu').classList.add('on'); menuFocus(0);
}
function closeMenu(){ $('#appMenu').classList.remove('on'); }
function menuDo(what){
  const a=LIST[menuApp]; closeMenu();
  if(what==='bar') toggle(menuApp);
  else if(what==='open'){ closePanel(); run(a); }
  else if(what==='remove'){ if(!Native.uninstall(a.pkg)) toast('Non riesco a disinstallare '+a.label); }
  else if(what==='info'){ if(!Native.appInfo(a.pkg)) toast('Menu non disponibile'); }
}
$('#appMenu').addEventListener('click', e=>{ e.stopPropagation(); const b=e.target.closest('.mi'); if(b) menuDo(b.dataset.do); else if(!e.target.closest('.menuCard')) closeMenu(); });
function run(a){ if(!Native.launch(a.pkg)) toast('Non riesco ad aprire '+a.label); }
$('#grid').addEventListener('click', e=>{ const b=e.target.closest('.tile'); if(!b) return; e.stopPropagation(); if(b.classList.contains('more')) return toggleSystem(); closePanel(); run(LIST[b.dataset.i]); });
const openByName = n => { if(!Native.openByName(n)) toast(n+' non è installata su questa TV'); };

/* ---------- barra: scelta e ordine (tieni premuto OK) ---------- */
const MAX = 10;
const dockPkgs = () => APPS.filter(a=>a[4]).map(a=>a[4].pkg);
function keep(list){ cfg.dock=list; save(); renderDock(); }
function toggle(i){
  const p=LIST[i].pkg, list=dockPkgs(), had=list.includes(p);
  if(!had && list.length>=MAX) return toast(`La barra è piena: massimo ${MAX} app`);
  keep(had ? list.filter(x=>x!==p) : [...list,p]);
  $('#grid').children[i].classList.toggle('on',!had);
  toast(LIST[i].label+(had?' tolta dalla barra':' aggiunta alla barra'));
}
tv.insertAdjacentHTML('beforeend','<p id="moveTip">◀ ▶ sposta · OK conferma · ▼ togli dalla barra · Indietro annulla</p>');
let moving=null, held=false, timer=null;      // moving: ordine di partenza, per annullare
function startMove(){ moving=dockPkgs(); focused.classList.add('moving'); $('#moveTip').classList.add('on'); }
function endMove(list){
  const at=idx[3]; moving=null; $('#moveTip').classList.remove('on');
  if(String(list)===String(dockPkgs())){ cfg.dock=list; save(); focused?.classList.remove('moving'); return; }   // confermato: niente ridisegno
  keep(list); focus(3,at);
}
function glideDock(change){
  const items=[...$('#dock').children], before=items.map(b=>b.offsetLeft);
  change();
  items.forEach((b,n)=>{ const d=before[n]-b.offsetLeft;
    if(d) b.animate([{transform:`translateX(${d}px)`},{transform:'translateX(0)'}], {duration:240, easing:'cubic-bezier(.22,1,.36,1)', composite:'add'}); });
}
function moveKey(k){
  const i=idx[3], n=APPS.filter(a=>a[4]).length;
  if(k==='ArrowLeft'||k==='ArrowRight'){
    const t=i+(k==='ArrowRight'?1:-1); if(t<0||t>=n) return;
    const dock=$('#dock'), el=dock.children[i], other=dock.children[t];
    glideDock(()=>{
      dock.insertBefore(other, t>i ? el : el.nextSibling);      // si sposta la vicina: quella scelta resta ferma nel DOM
      APPS.splice(t,0,APPS.splice(i,1)[0]);
      [...dock.children].forEach((b,x)=>b.dataset.i=x);
      focus(3,t);
    });
  } else if(k==='Enter'||k===' ') endMove(dockPkgs());
  else if(k==='Escape'||k==='Backspace') endMove(moving);
  else if(k==='ArrowDown') endMove(dockPkgs().filter((_,x)=>x!==i));
}
const holdable = () => (panel==='apps' && !menuOpen()) || (!panel && !sheetOpen && zone===3 && !!APPS[idx[3]]?.[4]);
addEventListener('keydown', e=>{
  const ok = e.key==='Enter'||e.key===' ';
  if(!moving && !(ok && (held || holdable()))) return;
  e.preventDefault(); e.stopImmediatePropagation();
  if(ok){
    if(held || e.repeat) return;      // il tasto è ancora giù
    held=true;
    if(moving) return moveKey(e.key);
    timer=setTimeout(()=>{ timer=null; panel==='apps' ? openMenu(appSel) : startMove(); }, 600);
  } else moveKey(e.key);
}, true);
addEventListener('keyup', e=>{
  if(e.key!=='Enter' && e.key!==' ') return;
  held=false;
  if(!timer) return;
  clearTimeout(timer); timer=null;      // pressione breve: apre l'app
  if(panel==='apps'){ if(!LIST[appSel]) return toggleSystem(); const a=LIST[appSel]; closePanel(); run(a); } else activate(focused);
}, true);
function dropHold(){ clearTimeout(timer); timer=null; held=false; if(moving) endMove(moving); }

/* ---------- sorgenti ---------- */
const BRANDS_IN = [[/play\s?station|\bps ?[1-5]\b|\bpsx\b/i,'playstation.svg','PlayStation'], [/xbox/i,'xbox.svg','Xbox'],
  [/nintendo|\bswitch\b/i,'switch.svg','Nintendo Switch'], [/fire ?tv|fire ?stick/i,'firetv.png','Fire TV Stick']];
function inIcon(x){
  if(x[0]==='TV') return TVICON;
  const b=BRANDS_IN.find(b=>b[0].test(x[1]));
  if(!b) return PLUG;
  return `<img class="brand${b[1]==='firetv.png'?' wide':''}" decoding="sync" src="marche/${b[1]}" alt="${b[2]}">`;
}
BRANDS_IN.forEach(b=>preload('marche/'+b[1]));
openSources = function(){
  const list = JSON.parse(Native.inputs());
  if(!list.length) return toast('La TV non mostra ingressi HDMI');
  INPUTS.splice(0, INPUTS.length, ...list.map(x=>[x.name, x.on ? (x.label.replace(/\s/g,'').toLowerCase()===x.name.replace(/\s/g,'').toLowerCase()?'Collegato':x.label) : 'Nessun segnale', x.on, x.id]));
  $('#inputs').innerHTML = INPUTS.map((x,i)=>`<button class="in${x[2]?'':' off'}" data-i="${i}"><i class="ic">${inIcon(x)}</i><b>${esc(x[0])}</b><span>${esc(x[1])}</span></button>`).join('');
  openPanel('sources'); inFocus(0);
};
pickInput = function(i){ const x=INPUTS[i]; closePanel(); if(!Native.openInput(x[3])) toast('Non riesco ad aprire '+x[0]); };

/* ---------- aperture ---------- */
const baseActivate = activate;
activate = function(el){
  if(el.id==='me'){ if(!Native.openSettings('system')) toast('Menu non disponibile'); return; }
  if(el.classList.contains('app')){
    const a=APPS[el.dataset.i];
    if(a[4]) return run(a[4]);
    return openApps();
  }
  if(el.classList.contains('ev') || el.id==='hWatch') return openByName(shown.ch);
  return baseActivate(el);
};
$('#sGo').addEventListener('click', e=>{ e.stopPropagation(); const p=provider(); closeSheet(); openByName(p); });
const rm=$('#hRemind'); rm.style.display='none'; tv.append(rm);      // i promemoria non ci sono ancora (fuori dalla zona di focus)

/* ---------- impostazioni ---------- */
$('#kProv').closest('label').insertAdjacentHTML('beforebegin','<label>Città per il meteo<input type="text" id="kCity"></label>');
$('#form .actions').insertAdjacentHTML('afterend',`<div class="actions">
  <button class="btn" type="button" id="bPhone">Foto e chiavi dal telefono</button><button class="btn" type="button" id="bUsage">Ordina per uso</button>
  <button class="btn" type="button" id="bHome">Imposta come Home</button><button class="btn" type="button" id="bSys">Impostazioni TV</button><button class="btn" type="button" id="bUpd">Cerca aggiornamenti</button></div>`);
tv.insertAdjacentHTML('beforeend',`<div class="panel" id="qr" role="dialog" aria-modal="true" aria-label="Collega il telefono">
  <h3>Collega il telefono</h3><p class="tip">Inquadra il codice con la fotocamera. Telefono e TV sulla stessa rete Wi-Fi.</p>
  <div id="qrImg"></div><div class="qrText"><span id="qrUrl"></span><b id="qrCode"></b></div><p class="tip">Premi Indietro per chiudere</p></div>`);
const qrOpen = () => $('#qr').classList.contains('on');
function closeQr(){ $('#qr').classList.remove('on'); Native.stopPairing(); }
$('#bPhone').onclick = ()=>{
  const info = Native.startPairing();
  if(!info) return toast('La TV non è collegata alla rete');
  const {url, code} = JSON.parse(info);
  const q = qrcode(0,'M'); q.addData(url+'?c='+code); q.make();
  $('#qrImg').innerHTML = q.createSvgTag({cellSize:8, margin:0, scalable:true});
  $('#qrUrl').textContent = url.replace(/\/$/,''); $('#qrCode').textContent = 'Codice '+code;
  $('#qr').classList.add('on');
};
$('#qr').addEventListener('click', e=>{ e.stopPropagation(); closeQr(); });
$('#bUsage').onclick = ()=>{ if(Native.hasUsage()) return toast('L’accesso è già attivo'); if(!Native.openSettings('usage')) toast('Menu non disponibile: vedi LEGGIMI'); };
$('#bHome').onclick = ()=>{ if(!Native.openSettings('home')) toast('Menu non disponibile: vedi LEGGIMI'); };
$('#bSys').onclick = ()=>Native.openSettings('system');
const [mainActions, moreActions] = $('#form').querySelectorAll('.actions');
mainActions.append(...moreActions.children); moreActions.remove(); mainActions.append($('#cancel'));
const ICONS = {bUpd:'M12 4v11m0 0l-5-5m5 5l5-5M5 20h14', save:'M5 12.500l4.500 4.500L19 7.500', bPhone:'M8 3h8a1 1 0 011 1v16a1 1 0 01-1 1H8a1 1 0 01-1-1V4a1 1 0 011-1zM11 18h2',
  bUsage:'M5 20v-7M12 20V5M19 20v-10', bHome:'M4 11l8-7 8 7M6 10v10h12V10', bSys:'M3 5h18v12H3zM8 21h8', cancel:'M6 6l12 12M18 6L6 18'};
for(const [id,d] of Object.entries(ICONS)) $('#'+id).insertAdjacentHTML('afterbegin',`<svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`);
const basePanelKey = panelKey;
panelKey = function(e){
  const k=e.key;
  if(panel==='apps'){
    e.preventDefault();
    if(menuOpen()){
      if(k==='Escape'||k==='Backspace') closeMenu();
      else if(k==='ArrowUp') menuFocus(menuSel-1); else if(k==='ArrowDown') menuFocus(menuSel+1);
      else if((k==='Enter'||k===' ') && !e.repeat) menuDo($('#menuItems').children[menuSel].dataset.do);
      return;
    }
    if(k==='Escape'||k==='Backspace') return closePanel();
    if(k==='ArrowLeft') appFocus(appSel-1); else if(k==='ArrowRight') appFocus(appSel+1);
    else if(k==='ArrowUp') appFocus(appSel-COLS); else if(k==='ArrowDown') appFocus(appSel+COLS);
    else if((k==='Enter'||k===' ') && !e.repeat){ if(!LIST[appSel]) return toggleSystem(); const a=LIST[appSel]; closePanel(); run(a); }
    return;
  }
  if(panel==='upd'){
    e.preventDefault();
    if(k==='Escape'||k==='Backspace') return $('#updNo').click();
    if(k==='ArrowUp') updFocus(0); else if(k==='ArrowDown') updFocus(1);
    else if((k==='Enter'||k===' ') && !e.repeat) $(updSel ? '#updNo' : '#updGo').click();
    return;
  }
  if(panel!=='settings') return basePanelKey(e);
  const at=document.activeElement, ok=k==='Enter';
  if(qrOpen()){ e.preventDefault(); if(!e.repeat && (ok||k==='Escape'||k==='Backspace')) closeQr(); return; }
  if(at?.matches('input:not([readonly])')){      // si sta scrivendo: sinistra, destra e Canc restano al campo
    if(ok||k==='Escape'){ e.preventDefault(); if(!e.repeat) stopEdit(at); return; }
    if(k!=='ArrowUp' && k!=='ArrowDown') return;
    stopEdit(at);
  }
  if(k==='Escape'||k==='Backspace'){ e.preventDefault(); return closePanel(); }
  if(k.startsWith('Arrow')){ e.preventDefault(); return move(k.slice(5)); }
  if(!ok && k!==' ') return;
  e.preventDefault(); if(e.repeat) return;
  if(at?.tagName==='INPUT'){ at.readOnly=false; at.blur(); at.focus({preventScroll:true}); Native.keyboard(); }
  else if(at?.tagName==='SELECT') at.selectedIndex=(at.selectedIndex+1)%at.options.length;      // OK passa alla scelta seguente
  else at?.click();
};
/* la tastiera si apre solo con OK: finché il campo è in sola lettura, passarci sopra non la richiama */
const fields = () => [...$('#form').querySelectorAll('input,select,button')];
function pick(el){ fields().forEach(x=>x.classList.remove('f')); el.focus({preventScroll:true}); if(el.matches('.btn')) el.classList.add('f'); }
function stopEdit(el){ el.readOnly=true; el.blur(); pick(el); }
// spostamento libero: si va al controllo più vicino nella direzione premuta
function move(dir){
  const all=fields(), at=document.activeElement;
  if(!all.includes(at)) return pick(all[0]);
  const a=at.getBoundingClientRect(), side=dir==='Left'||dir==='Right', sign=dir==='Right'||dir==='Down'?1:-1;
  let best, score=Infinity;
  for(const el of all){
    const b=el.getBoundingClientRect();
    const ahead = side ? sign*((b.left+b.right)-(a.left+a.right))/2 : sign*((b.top+b.bottom)-(a.top+a.bottom))/2;
    const along = side ? (sign>0 ? b.left-a.right : a.left-b.right) : (sign>0 ? b.top-a.bottom : a.top-b.bottom);
    if(el===at || ahead<=0 || along<-4) continue;
    const gap = side ? Math.max(0,a.top-b.bottom,b.top-a.bottom) : Math.max(0,a.left-b.right,b.left-a.right);
    const off = side ? Math.abs(b.top+b.bottom-a.top-a.bottom) : Math.abs(b.left+b.right-a.left-a.right);
    const n = Math.max(0,along) + gap*4 + off*.1;
    if(n<score){ score=n; best=el; }
  }
  if(best) pick(best);
}
const baseClose = closePanel;
closePanel = function(){ if(panel==='settings') closeQr(); closeMenu(); baseClose(); };
const baseOpenSettings = openSettings;
openSettings = function(){
  $('#form').querySelectorAll('input').forEach(x=>x.readOnly=true);
  baseOpenSettings(); $('#kCity').value = cfg.city||'';
  setTimeout(()=>{ if(panel==='settings') pick($('#kName')); }, 90);
};
function save(){ try{ localStorage.setItem('lumen', JSON.stringify(cfg)); }catch(_){} }
$('#form').addEventListener('submit', ()=>{ cfg.city=$('#kCity').value.trim(); save(); weather(); });
window.paired = v => {
  for(const k of ['tmdb','mdb','fd','city','name','photo']) if(typeof v[k]==='string' && v[k]) cfg[k]=v[k];
  save(); showMe(); if(panel) closePanel(); if(v.photo) toast('Foto del profilo aggiornata'); weather(); loadReal(true); loadedAt=Date.now();
};

/* ---------- meteo (Open-Meteo, senza chiave) ---------- */
async function weather(){
  try{
    const city = cfg.city || 'Milano';
    const g = (await getJSON('https://geocoding-api.open-meteo.com/v1/search?count=1&language=it&name='+encodeURIComponent(city))).results?.[0];
    if(!g) return toast('Città non trovata: '+city);
    const w = await getJSON(`https://api.open-meteo.com/v1/forecast?latitude=${g.latitude}&longitude=${g.longitude}&current=temperature_2m`);
    $('.wx').lastChild.textContent = ` ${Math.round(w.current.temperature_2m)}° ${g.name}`;
    $('.wx').hidden = false;
  }catch(_){}
}
$('.wx').hidden = true;      // niente numeri finti prima della risposta

/* ---------- sfondi tuoi: assets/sfondi/serie-a.jpg, formula-1.jpg ... ---------- */
const mine = JSON.parse(Native.backgrounds());
const baseStadium = stadium;
stadium = function(e){
  const slug = e.comp.split(',')[0].toLowerCase().replace(/[^a-z0-9]+/g,'-');
  const file = mine.find(f=>f.replace(/\.(jpe?g|png|webp)$/i,'')===slug);
  return file ? cover('sfondi/'+file) : baseStadium(e);
};

/* ---------- tasto Sorgenti del telecomando ---------- */
window.sources = () => { if(panel==='sources') return closePanel(); if(panel) closePanel(); if(sheetOpen) closeSheet(); openSources(); };

/* ---------- aggiornamenti dalle release di GitHub ---------- */
tv.insertAdjacentHTML('beforeend',`<div class="panel" id="upd" role="dialog" aria-modal="true" aria-label="Aggiornamento"><div class="menuCard">
  <h3 id="updTitle"></h3><p id="updNotes"></p><p id="updState" role="status"></p>
  <button class="mi" type="button" id="updGo">Aggiorna ora</button><button class="mi" type="button" id="updNo">Più tardi</button></div></div>`);
let updSel=0, checkedAt=0, later={};
try{ later=JSON.parse(localStorage.getItem('later')||'{}'); }catch(_){}
const updFocus = i => { updSel=Math.max(0,Math.min(1,i)); [$('#updGo'),$('#updNo')].forEach((b,n)=>b.classList.toggle('f',n===updSel)); };
function checkUpdate(asked){ if(!Native.checkUpdate) return; checkedAt=Date.now(); Native.checkUpdate(!!asked); }
window.updateInfo = v => {
  if(!v.version){ if(v.asked) toast(v.error ? 'Non riesco a controllare: riprova tra poco' : `Hai già l’ultima versione (${v.current})`); return; }
  // da solo non si ripresenta per un giorno, e non interrompe quello che si sta facendo
  if(!v.asked && (panel || sheetOpen || (later.v===v.version && Date.now()-later.t < 864e5))) return;
  if(panel) closePanel();
  $('#updTitle').textContent='Lumen '+v.version;
  $('#updNotes').textContent=(v.notes||'').replace(/^#+ */gm,'').replace(/\r/g,'').replace(/\n{2,}/g,'\n').trim().split('\n').slice(0,8).join('\n');
  $('#updState').textContent=''; $('#upd').dataset.v=v.version;
  openPanel('upd'); updFocus(0);
};
window.updateState = s => { $('#updState').textContent = {
  permesso:'Consenti a Lumen di installare app, poi torna qui e premi di nuovo Aggiorna.', scarico:'Scarico…',
  installo:'Conferma l’installazione quando la TV lo chiede.', annullato:'Installazione annullata.', errore:'Aggiornamento non riuscito. Riprova.'}[s]||''; };
$('#updGo').addEventListener('click', e=>{ e.stopPropagation(); Native.installUpdate(); });
$('#updNo').addEventListener('click', e=>{ e.stopPropagation(); later={v:$('#upd').dataset.v, t:Date.now()};
  try{ localStorage.setItem('later', JSON.stringify(later)); }catch(_){} closePanel(); });
$('#upd').addEventListener('click', e=>e.stopPropagation());
$('#bUpd').onclick = ()=>{ toast('Controllo…'); checkUpdate(true); };
setTimeout(checkUpdate, 8000);

/* ---------- vita dell'app ---------- */
let loadedAt = Date.now();
window.tvBack = () => dispatchEvent(new KeyboardEvent('keydown',{key:'Escape'}));
// fromApp: si sta tornando da un'altra app, quindi si resta dove si era
window.goHome = fromApp => { dropHold(); if(fromApp) return; if(panel) closePanel(); if(sheetOpen) closeSheet(); setTab(cfg.home||'sport'); focus(1,0); };
function refresh(){ if(Date.now()-loadedAt > 30*6e4){ loadedAt=Date.now(); loadReal(); weather(); } }
window.resumed = () => { dropHold(); const at = zone===3 ? idx[3] : -1; renderDock(); if(at>=0 && !panel) focus(3,at);
  if(panel==='apps'){      // al ritorno da una disinstallazione l'elenco va ridisegnato
    closeMenu(); renderGrid(); appFocus(appSel);
  }
  refresh(); if(Date.now()-checkedAt > 6*36e5) checkUpdate(); };
setInterval(refresh, 6e4);

renderDock(); weather();
// se Android ha chiuso Lumen mentre si usava un'altra app, si riapre sull'ultima scheda
if((cfg.home||localStorage.getItem('tab'))==='cine'){ setTab('cine'); focus(1,0); }
if(!cfg.tmdb) setTimeout(()=>toast('Film e serie di esempio: aggiungi la chiave TMDB in Impostazioni'), 2500);
bgKey=''; if(tab==='sport') showEvent(shown);
})();
