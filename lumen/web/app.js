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
  const dockApps = ALL.slice(0,8);
  APPS.splice(0, APPS.length, ...dockApps.map(a=>[a.label,'','transparent','#fff',a]),
    ['Tutte le app','','#3a3a3e','#fff'], ['Impostazioni','','#55555c','#fff']);
  $('#dock').innerHTML = APPS.map((a,i)=>`<button class="app" data-i="${i}" aria-label="${esc(a[0])}" style="background:${a[2]};color:${a[3]}">${a[4]?icon(a[4]):a[0]==='Impostazioni'?GEAR:GRID}<em>${esc(a[0])}</em></button>`).join('');
}
tv.insertAdjacentHTML('beforeend','<div class="panel" id="apps" role="dialog" aria-modal="true" aria-label="Tutte le app"><h3>Tutte le app</h3><div class="grid" id="grid"></div></div>');
let appSel = 0;
function appFocus(i){ const c=[...$('#grid').children]; appSel=Math.max(0,Math.min(c.length-1,i)); c.forEach((b,n)=>b.classList.toggle('f',n===appSel)); c[appSel]?.scrollIntoView({block:'nearest'}); }
function openApps(){ $('#grid').innerHTML=ALL.map((a,i)=>`<button class="tile" data-i="${i}">${icon(a)}<span>${esc(a.label)}</span></button>`).join(''); openPanel('apps'); appFocus(0); }
function run(a){ if(!Native.launch(a.pkg)) toast('Non riesco ad aprire '+a.label); }
$('#grid').addEventListener('click', e=>{ const b=e.target.closest('.tile'); if(b){ e.stopPropagation(); closePanel(); run(ALL[b.dataset.i]); } });
const openByName = n => { if(!Native.openByName(n)) toast(n+' non è installata su questa TV'); };

/* ---------- sorgenti ---------- */
openSources = function(){
  const list = JSON.parse(Native.inputs());
  if(!list.length) return toast('La TV non mostra ingressi HDMI');
  INPUTS.splice(0, INPUTS.length, ...list.map(x=>[x.name, x.on ? (x.label===x.name?'Collegato':x.label) : 'Nessun segnale', x.on, x.id]));
  $('#inputs').innerHTML = INPUTS.map((x,i)=>`<button class="in${x[2]?'':' off'}" data-i="${i}">${x[0]==='TV'?TVICON:PLUG}<b>${esc(x[0])}</b><span>${esc(x[1])}</span></button>`).join('');
  openPanel('sources'); inFocus(0);
};
pickInput = function(i){ const x=INPUTS[i]; closePanel(); if(!Native.openInput(x[3])) toast('Non riesco ad aprire '+x[0]); };

/* ---------- aperture ---------- */
const baseActivate = activate;
activate = function(el){
  if(el.classList.contains('app')){
    const a=APPS[el.dataset.i];
    if(a[4]) return run(a[4]);
    return a[0]==='Impostazioni' ? openSettings() : openApps();
  }
  if(el.classList.contains('ev') || el.id==='hWatch') return openByName(shown.ch);
  return baseActivate(el);
};
$('#sGo').addEventListener('click', e=>{ e.stopPropagation(); const p=provider(); closeSheet(); openByName(p); });
const rm=$('#hRemind'); rm.style.display='none'; tv.append(rm);      // i promemoria non ci sono ancora (fuori dalla zona di focus)

/* ---------- impostazioni ---------- */
$('#kProv').closest('label').insertAdjacentHTML('beforebegin','<label>Città per il meteo<input type="text" id="kCity"></label>');
$('#form .actions').insertAdjacentHTML('afterend',`<div class="actions">
  <button class="btn" type="button" id="bPhone">Scrivi dal telefono</button><button class="btn" type="button" id="bUsage">Ordina per uso</button>
  <button class="btn" type="button" id="bHome">Imposta come Home</button><button class="btn" type="button" id="bSys">Impostazioni TV</button></div><p id="pair"></p>`);
$('#bPhone').onclick = ()=>{ $('#pair').textContent = Native.startPairing() || 'La TV non è collegata alla rete'; };
$('#bUsage').onclick = ()=>{ if(Native.hasUsage()) return toast('L’accesso è già attivo'); if(!Native.openSettings('usage')) toast('Menu non disponibile: vedi LEGGIMI'); };
$('#bHome').onclick = ()=>{ if(!Native.openSettings('home')) toast('Menu non disponibile: vedi LEGGIMI'); };
$('#bSys').onclick = ()=>Native.openSettings('system');
const basePanelKey = panelKey;
panelKey = function(e){
  const k=e.key;
  if(panel==='apps'){
    e.preventDefault();
    if(k==='Escape'||k==='Backspace') return closePanel();
    if(k==='ArrowLeft') appFocus(appSel-1); else if(k==='ArrowRight') appFocus(appSel+1);
    else if(k==='ArrowUp') appFocus(appSel-7); else if(k==='ArrowDown') appFocus(appSel+7);
    else if(k==='Enter'||k===' '){ const a=ALL[appSel]; closePanel(); run(a); }
    return;
  }
  if(panel!=='settings') return basePanelKey(e);
  if(k==='Escape'){ e.preventDefault(); return closePanel(); }
  const f=[...$('#form').querySelectorAll('input,select,button')], at=document.activeElement, i=f.indexOf(at);
  const side = at?.tagName==='BUTTON' && (k==='ArrowLeft'||k==='ArrowRight');
  if(k==='ArrowDown'||k==='ArrowUp'||side){
    e.preventDefault();
    const n=f[Math.max(0,Math.min(f.length-1,i+(k==='ArrowDown'||k==='ArrowRight'?1:-1)))];
    f.forEach(x=>x.classList.remove('f')); n.focus(); if(n.matches('.btn')) n.classList.add('f');
  } else if(k==='Enter' && at?.tagName==='INPUT'){ e.preventDefault(); Native.keyboard(); }
};
const baseClose = closePanel;
closePanel = function(){ if(panel==='settings'){ Native.stopPairing(); $('#pair').textContent=''; } baseClose(); };
const baseOpenSettings = openSettings;
openSettings = function(){ baseOpenSettings(); $('#kCity').value = cfg.city||''; };
function save(){ try{ localStorage.setItem('lumen', JSON.stringify(cfg)); }catch(_){} }
$('#form').addEventListener('submit', ()=>{ cfg.city=$('#kCity').value.trim(); save(); weather(); });
window.paired = v => {
  for(const k of ['tmdb','omdb','fd','city']) if(typeof v[k]==='string' && v[k]) cfg[k]=v[k];
  save(); if(panel) closePanel(); weather(); loadReal(true); loadedAt=Date.now();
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

/* ---------- vita dell'app ---------- */
let loadedAt = Date.now();
window.tvBack = () => dispatchEvent(new KeyboardEvent('keydown',{key:'Escape'}));
window.goHome = () => { if(panel) closePanel(); if(sheetOpen) closeSheet(); setTab('sport'); focus(1,0); };
function refresh(){ if(Date.now()-loadedAt > 30*6e4){ loadedAt=Date.now(); loadReal(); weather(); } }
window.resumed = () => { const at = zone===3 ? idx[3] : -1; renderDock(); if(at>=0 && !panel) focus(3,at); refresh(); };
setInterval(refresh, 6e4);

renderDock(); weather();
if(!cfg.tmdb) setTimeout(()=>toast('Film e serie di esempio: aggiungi la chiave TMDB in Impostazioni'), 2500);
bgKey=''; if(tab==='sport') showEvent(shown);
})();
