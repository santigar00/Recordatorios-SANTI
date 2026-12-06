(()=>{
'use strict';
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const DEF=()=>({items:[],set:{accent:'#007aff',theme:'auto',sound:true,adv:0,cal:false},updated:0});
let KEY='',S=DEF();
const save=quiet=>{if(!quiet){S.updated=Date.now();try{S.set.tz=Intl.DateTimeFormat().resolvedOptions().timeZone}catch(e){}}if(KEY){try{localStorage.setItem(KEY,JSON.stringify(S))}catch(e){}}if(!quiet&&window.Auth)Auth.push(S)};
function load(id){KEY='recuerdame.v3.'+id;S=DEF();try{const j=JSON.parse(localStorage.getItem(KEY)||'null');if(j){S.items=j.items||[];Object.assign(S.set,j.set);S.updated=j.updated||0}}catch(e){}}
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,6);
let view='hoy',cal=new Date(),selDay=L.key(new Date()),q='',tagF='',showDone=false,alertQ=[],cur=null,fd=null;

const TPL=[
 {i:'💊',n:'Medicina',t:'Tomar la medicina',rep:'interval',nn:8,u:'hours',tag:'Salud'},
 {i:'🧾',n:'Facturas',t:'Pagar facturas',rep:'interval',nn:1,u:'months',tag:'Pagos',sub:['Luz','Agua','Internet']},
 {i:'🎂',n:'Cumpleaños',t:'Cumpleaños de ',rep:'interval',nn:1,u:'years',tag:'Personal',adv:1440},
 {i:'💧',n:'Beber agua',t:'Beber agua',rep:'interval',nn:2,u:'hours',tag:'Salud'},
 {i:'🪴',n:'Plantas',t:'Regar las plantas',rep:'interval',nn:3,u:'days',tag:'Casa'},
 {i:'🛒',n:'Compra',t:'Hacer la compra',rep:'weekdays',days:[6],tag:'Casa',sub:['Fruta','Leche','Pan']},
 {i:'🚗',n:'Coche',t:'Revisión del coche',rep:'interval',nn:1,u:'years',tag:'Casa',adv:10080},
 {i:'📞',n:'Llamar',t:'Llamar a la familia',rep:'interval',nn:1,u:'weeks',tag:'Personal'}
];
const ADV=[[0,'A la hora'],[5,'5 min antes'],[15,'15 min antes'],[30,'30 min antes'],[60,'1 hora antes'],[1440,'1 día antes'],[10080,'1 semana antes']];
const advOpts=v=>ADV.map(([m,n])=>`<option value="${m}" ${+v===m?'selected':''}>${n}</option>`).join('');
const mk=o=>({id:uid(),title:'',notes:'',due:0,rep:'none',n:1,unit:'weeks',days:[],end:'',adv:S.set.adv,tag:'',sub:[],done:false,fired:null,snooze:null,...o});

/* ---------- Tema ---------- */
const mq=matchMedia('(prefers-color-scheme: dark)');
function theme(){
  const dk=S.set.theme==='dark'||(S.set.theme==='auto'&&mq.matches);
  document.documentElement.classList.toggle('dark',dk);
  document.documentElement.style.setProperty('--accent',S.set.accent);
  $('meta[name=theme-color]').content=dk?'#000000':'#f2f2f7';
}
if(mq.addEventListener)mq.addEventListener('change',theme);

/* ---------- Utilidades ---------- */
const fmtT=ms=>new Date(ms).toLocaleTimeString('es-ES',{hour:'2-digit',minute:'2-digit'});
function fmtD(ms){
  const d=new Date(ms),n=Date.now(),k=L.key(d),h=fmtT(ms);
  if(k===L.key(new Date(n)))return 'Hoy '+h;
  if(k===L.key(new Date(n+864e5)))return 'Mañana '+h;
  if(k===L.key(new Date(n-864e5)))return 'Ayer '+h;
  return d.toLocaleDateString('es-ES',{weekday:'short',day:'numeric',month:'short',...(d.getFullYear()!==new Date().getFullYear()?{year:'numeric'}:{})})+', '+h;
}
function toast(t){const e=$('#toast');e.textContent=t;e.classList.add('on');clearTimeout(toast.t);toast.t=setTimeout(()=>e.classList.remove('on'),1800)}
function download(txt,name,type){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([txt],{type}));a.download=name;document.body.appendChild(a);a.click();a.remove()}
function complete(r){
  if(r.rep==='none'){r.done=true;r.doneAt=Date.now()}
  else{const n=L.next(r,Date.now());if(n){r.due=n;r.fired=null;r.snooze=null;(r.sub||[]).forEach(s=>s.d=false)}else{r.done=true;r.doneAt=Date.now()}}
  save();render();
}

/* ---------- Vistas ---------- */
function row(r,t){
  const late=!r.done&&t<Date.now(),sub=r.sub||[],dn=sub.filter(s=>s.d).length;
  return `<div class="row ${r.done?'done':''}" data-act="edit" data-id="${r.id}">
    <button class="ring" data-act="ok" data-id="${r.id}" aria-label="Completar">${r.done?'✓':''}</button>
    <div class="rb"><div class="rt">${esc(r.title)}</div>
    <div class="rs ${late?'late':''}">${fmtD(t)}${r.rep!=='none'?' · ↻ '+L.repText(r):''}${r.tag?' · '+esc(r.tag):''}${sub.length?` · ${dn}/${sub.length}`:''}</div>
    ${sub.length?`<div class="subs">${sub.map((s,i)=>`<span class="sb ${s.d?'on':''}" data-act="sub" data-id="${r.id}" data-i="${i}"><i></i>${esc(s.t)}</span>`).join('')}</div>`:''}
    </div></div>`;
}
function vHoy(){
  const now=Date.now(),eod=new Date();eod.setHours(23,59,59,999);
  const p=S.items.filter(r=>!r.done).sort((a,b)=>a.due-b.due);
  const late=p.filter(r=>r.due<now),today=p.filter(r=>r.due>=now&&r.due<=eod.getTime()),nx=p.filter(r=>r.due>eod.getTime()).slice(0,12);
  const sec=(t,l,c='')=>l.length?`<h2 class="${c}">${t}</h2><div class="group">${l.map(r=>row(r,r.due)).join('')}</div>`:'';
  return `<h1>Hoy</h1><p class="sub">${new Date().toLocaleDateString('es-ES',{weekday:'long',day:'numeric',month:'long'})} · ${p.length} pendiente${p.length!==1?'s':''}</p>
  <form id="qf" class="qa"><input id="nl" autocomplete="off" enterkeyhint="done" placeholder="Ej: mañana a las 9 llamar a mamá"><button aria-label="Añadir">↑</button></form>
  <div id="pv" class="pv"></div>
  <div class="tpl">${TPL.map((t,i)=>`<button data-act="tpl" data-i="${i}"><span>${t.i}</span>${t.n}</button>`).join('')}</div>
  ${sec('Vencidos',late,'red')}${sec('Hoy',today)}${sec('Próximos',nx)}
  ${p.length?'':'<div class="empty"><b>Todo al día</b>Escribe arriba o pulsa + para crear un recordatorio.</div>'}`;
}
function vCal(){
  const y=cal.getFullYear(),m=cal.getMonth(),first=new Date(y,m,1),map={};
  S.items.forEach(r=>{if(!r.done)L.occ(r,first.getTime(),new Date(y,m+1,1).getTime()).forEach(t=>(map[L.key(new Date(t))]=map[L.key(new Date(t))]||[]).push([r,t]))});
  const off=(first.getDay()+6)%7,dim=new Date(y,m+1,0).getDate(),tk=L.key(new Date());
  let cells='<i></i>'.repeat(off);
  for(let d=1;d<=dim;d++){const k=`${y}-${m}-${d}`,n=(map[k]||[]).length;
    cells+=`<button data-act="day" data-k="${k}" class="${k===tk?'tod ':''}${k===selDay?'sel':''}">${d}<em>${n?'•'.repeat(Math.min(n,3)):''}</em></button>`}
  const list=(map[selDay]||[]).sort((a,b)=>a[1]-b[1]),[sy,sm,sd]=selDay.split('-').map(Number);
  return `<h1>Calendario</h1>
  <div class="cm"><button data-act="mon" data-d="-1" aria-label="Mes anterior">‹</button><b>${cal.toLocaleDateString('es-ES',{month:'long',year:'numeric'})}</b><button data-act="mon" data-d="1" aria-label="Mes siguiente">›</button></div>
  <div class="cal">${['L','M','X','J','V','S','D'].map(x=>`<span>${x}</span>`).join('')}${cells}</div>
  <h2>${new Date(sy,sm,sd).toLocaleDateString('es-ES',{weekday:'long',day:'numeric',month:'long'})}</h2>
  ${list.length?`<div class="group">${list.map(([r,t])=>row(r,t)).join('')}</div>`:'<div class="empty small">Nada este día.</div>'}`;
}
function listTodos(){
  const l=S.items.filter(r=>(showDone||!r.done)&&(!tagF||r.tag===tagF)&&(!q||(r.title+r.notes+r.tag).toLowerCase().includes(q.toLowerCase()))).sort((a,b)=>a.done-b.done||a.due-b.due);
  return l.length?`<div class="group">${l.map(r=>row(r,r.due)).join('')}</div>`:'<div class="empty small">Sin resultados.</div>';
}
function vTodos(){
  const tags=[...new Set(S.items.map(r=>r.tag).filter(Boolean))];
  return `<h1>Todos</h1><input id="sq" class="search" type="search" placeholder="Buscar" value="${esc(q)}">
  <div class="chips"><button class="${!tagF?'on':''}" data-act="tag" data-t="">Todas</button>${tags.map(t=>`<button class="${tagF===t?'on':''}" data-act="tag" data-t="${esc(t)}">${esc(t)}</button>`).join('')}<button class="${showDone?'on':''}" data-act="done">Hechos</button></div>
  <div id="tl">${listTodos()}</div>`;
}
function vSet(){
  const A=['#007aff','#5856d6','#af52de','#ff2d55','#ff9500','#34c759','#00c7be','#8e8e93'];
  return `<h1>Ajustes</h1>
  <h2>Cuenta</h2><div class="group"><div class="fr"><span>${esc(Auth.name())}</span><em class="mu">${Auth.mode()==='cloud'?'☁️ Sincronizado':'📱 Solo este dispositivo'}</em></div>
    <button class="fr lnk red" data-act="logout">Cerrar sesión</button></div>
  <h2>Apariencia</h2><div class="group pad">
    <div class="seg">${[['auto','Auto'],['light','Claro'],['dark','Oscuro']].map(([v,n])=>`<button data-act="theme" data-v="${v}" class="${S.set.theme===v?'on':''}">${n}</button>`).join('')}</div>
    <div class="dots">${A.map(c=>`<button class="dot ${c===S.set.accent?'on':''}" data-act="acc" data-c="${c}" style="background:${c}" aria-label="Color ${c}"></button>`).join('')}<label class="dot pick" aria-label="Color personalizado"><input type="color" id="accIn" value="${S.set.accent}"></label></div></div>
  <h2>Avisos</h2><div class="group">
    <div class="fr"><span>Sonido y vibración</span><input type="checkbox" class="sw" id="sSound" ${S.set.sound?'checked':''}></div>
    <div class="fr"><span>Aviso por defecto</span><select id="sAdv">${advOpts(S.set.adv)}</select></div>
    <div class="fr"><span>Ofrecer añadir al Calendario al guardar</span><input type="checkbox" class="sw" id="sCal" ${S.set.cal?'checked':''}></div>
    <button class="fr lnk" data-act="notif">Activar notificaciones</button></div>
  ${Auth.mode()==='cloud'?`<h2>Calendario del iPhone</h2><div class="group">
    <button class="fr lnk" data-act="feed">${S.set.feed?'Volver a abrir la suscripción':'Conectar con el Calendario del iPhone'}</button>
    ${S.set.feed?'<button class="fr lnk red" data-act="unfeed">Desconectar</button>':''}</div>
  <p class="foot">Tus recordatorios aparecen en una agenda «Recuérdame» dentro de la app Calendario, con su repetición y su aviso. iOS la actualiza cada cierto tiempo, no al instante.</p>`:''}
  <h2>Datos</h2><div class="group">
    <button class="fr lnk" data-act="ics">Exportar al Calendario (.ics)</button>
    <button class="fr lnk" data-act="exp">Copia de seguridad (.json)</button>
    <button class="fr lnk" data-act="imp">Restaurar copia</button>
    <button class="fr lnk red" data-act="wipe">Borrar todo</button></div>
  <p class="foot">Todo se guarda solo en este dispositivo. Para recibir avisos con la app cerrada, exporta tus recordatorios al Calendario.</p>`;
}
function render(){
  $('#view').innerHTML={hoy:vHoy,cal:vCal,todos:vTodos,ajustes:vSet}[view]();
  $$('#tabbar button').forEach(b=>b.classList.toggle('on',b.dataset.v===view));
  $('#fab').style.display=view==='ajustes'?'none':'';
}

/* ---------- Formulario ---------- */
const sRow=s=>`<div class="fr sbr"><button class="ring ${s.d?'on':''}" data-act="sbt" aria-label="Marcar"></button><input value="${esc(s.t)}" placeholder="Subtarea"><button class="x" data-act="sbx" aria-label="Quitar">✕</button></div>`;
function vis(){const v=$('#fR').value;$('#bI').style.display=v==='interval'?'flex':'none';$('#bW').style.display=v==='weekdays'?'flex':'none';$('#bE').style.display=v==='none'?'none':'flex'}
function form(d){
  const ex=S.items.includes(d);fd=d;
  const tags=[...new Set(S.items.map(r=>r.tag).filter(Boolean))];
  $('#sheet').innerHTML=`<div class="bd" data-act="close"></div><div class="sheet">
  <div class="sh"><button data-act="close">Cancelar</button><b>${ex?'Editar':'Nuevo'}</b><button class="b" data-act="save">${ex?'Guardar':'Añadir'}</button></div>
  <div class="sc">
  <div class="group"><input id="fT" class="big" placeholder="Título" value="${esc(d.title)}"><textarea id="fN" placeholder="Notas" rows="2">${esc(d.notes)}</textarea></div>
  <h2>Cuándo</h2><div class="group">
    <div class="fr"><span>Fecha y hora</span><input type="datetime-local" id="fD" value="${L.local(d.due)}"></div>
    <div class="fr"><span>Repetir</span><select id="fR">${[['none','Nunca'],['interval','Cada cierto tiempo'],['weekdays','Días de la semana']].map(([v,n])=>`<option value="${v}" ${d.rep===v?'selected':''}>${n}</option>`).join('')}</select></div>
    <div class="fr" id="bI"><span>Cada</span><div class="two"><input type="number" id="fNum" min="1" inputmode="numeric" value="${d.n||1}"><select id="fU">${Object.keys(L.UL).map(u=>`<option value="${u}" ${d.unit===u?'selected':''}>${L.UL[u][1]}</option>`).join('')}</select></div></div>
    <div class="fr" id="bW"><div class="days">${[[1,'L'],[2,'M'],[3,'X'],[4,'J'],[5,'V'],[6,'S'],[0,'D']].map(([i,n])=>`<b data-act="wd" data-d="${i}" class="${(d.days||[]).includes(i)?'on':''}">${n}</b>`).join('')}</div></div>
    <div class="fr" id="bE"><span>Termina el</span><input type="date" id="fE" value="${d.end||''}"></div>
    <div class="fr"><span>Avisar</span><select id="fA">${advOpts(d.adv)}</select></div></div>
  <h2>Organizar</h2><div class="group"><div class="fr"><span>Etiqueta</span><input id="fG" list="tgs" placeholder="Personal, Trabajo…" value="${esc(d.tag)}"><datalist id="tgs">${tags.map(t=>`<option value="${esc(t)}">`).join('')}</datalist></div></div>
  <h2>Subtareas</h2><div class="group" id="fS">${(d.sub||[]).map(sRow).join('')}<button class="fr lnk" data-act="addsub">Añadir subtarea</button></div>
  ${ex?'<div class="group" style="margin-top:22px"><button class="fr lnk" data-act="icsone">Añadir al Calendario</button><button class="fr lnk red" data-act="delete">Eliminar recordatorio</button></div>':''}
  </div></div>`;
  $('#sheet').classList.add('open');vis();
  if(!ex)setTimeout(()=>{const t=$('#fT');t&&t.focus();if(d.title)t.setSelectionRange(99,99)},350);
}
function closeSheet(){$('#sheet').classList.remove('open');setTimeout(()=>{if(!$('#sheet').classList.contains('open'))$('#sheet').innerHTML=''},300)}
function saveForm(){
  const t=$('#fT').value.trim();if(!t){$('#fT').focus();return}
  const due=new Date($('#fD').value).getTime();if(!due){toast('Elige fecha y hora');return}
  const rep=$('#fR').value,days=$$('.days b.on').map(b=>+b.dataset.d);
  if(rep==='weekdays'&&!days.length){toast('Elige al menos un día');return}
  Object.assign(fd,{title:t,notes:$('#fN').value.trim(),due,rep,n:Math.max(1,+$('#fNum').value||1),unit:$('#fU').value,days:rep==='weekdays'?days:[],
    end:rep==='none'?'':$('#fE').value,adv:+$('#fA').value,tag:$('#fG').value.trim(),
    sub:$$('#fS .sbr').map(r=>({t:r.querySelector('input').value.trim(),d:r.querySelector('.ring').classList.contains('on')})).filter(s=>s.t),
    done:false,fired:null,snooze:null});
  if(!S.items.includes(fd))S.items.push(fd);
  save();closeSheet();render();toast('Guardado');if(S.set.cal)download(L.ics([fd]),'recordatorio.ics','text/calendar');
}

/* ---------- Avisos ---------- */
function beep(){if(!S.set.sound)return;if(navigator.vibrate)navigator.vibrate([250,120,250]);
  try{const c=new(window.AudioContext||window.webkitAudioContext)(),o=c.createOscillator(),g=c.createGain();o.connect(g);g.connect(c.destination);o.frequency.value=880;g.gain.value=.15;o.start();o.stop(c.currentTime+.35)}catch(e){}}
function showAlert(id){
  const r=S.items.find(x=>x.id===id);if(!r)return;cur=r;
  $('#alert').innerHTML=`<div class="bd"></div><div class="al"><div class="ico">⏰</div><h3>${esc(r.title)}</h3><p>${r.notes?esc(r.notes)+' · ':''}${fmtD(r.due)}</p>
  <button class="b wide" data-act="adone">Hecho</button><div class="sn"><button data-act="snz" data-m="10">10 min</button><button data-act="snz" data-m="60">1 hora</button><button data-act="snz" data-m="1440">Mañana</button></div></div>`;
  $('#alert').classList.add('open');beep();
  if('Notification' in window&&Notification.permission==='granted'&&document.hidden){try{new Notification(r.title,{body:r.notes||fmtD(r.due)})}catch(e){}}
}
function closeAlert(){cur=null;$('#alert').classList.remove('open');$('#alert').innerHTML='';render();if(alertQ.length)showAlert(alertQ.shift())}
function check(){
  const now=Date.now();
  S.items.forEach(r=>{if(r.done)return;
    const at=r.due-(r.adv||0)*6e4;
    if(((now>=at&&r.fired!==r.due)||(r.snooze&&now>=r.snooze))&&!alertQ.includes(r.id)&&!(cur&&cur.id===r.id)){r.fired=r.due;r.snooze=null;alertQ.push(r.id);save()}});
  if(!cur&&alertQ.length)showAlert(alertQ.shift());
}

/* ---------- Eventos ---------- */
document.addEventListener('click',e=>{
  const b=e.target.closest('[data-act]');if(!b)return;
  const a=b.dataset.act,id=b.dataset.id,r=id&&S.items.find(x=>x.id===id),D=b.dataset;
  const tmr=()=>{const d=new Date();d.setDate(d.getDate()+1);d.setHours(9,0,0,0);return d.getTime()};
  switch(a){
    case 'nav':view=D.v;scrollTo(0,0);render();break;
    case 'new':form(mk({due:Math.ceil((Date.now()+36e5)/36e5)*36e5}));break;
    case 'ok':if(!r)break;if(r.done){r.done=false;r.fired=null;save();render()}else{complete(r);toast(r.done?'Completado ✓':'Siguiente: '+fmtD(r.due))}break;
    case 'edit':if(r)form(r);break;
    case 'sub':if(r){r.sub[+D.i].d=!r.sub[+D.i].d;save();render()}break;
    case 'tpl':{const t=TPL[+D.i];form(mk({title:t.t,rep:t.rep,n:t.nn||1,unit:t.u||'weeks',days:t.days||[],tag:t.tag,adv:t.adv!==undefined?t.adv:S.set.adv,sub:(t.sub||[]).map(x=>({t:x,d:false})),due:tmr()}));break}
    case 'day':selDay=D.k;render();break;
    case 'mon':cal=new Date(cal.getFullYear(),cal.getMonth()+ +D.d,1);render();break;
    case 'tag':tagF=D.t;render();break;
    case 'done':showDone=!showDone;render();break;
    case 'theme':S.set.theme=D.v;save();theme();render();break;
    case 'acc':S.set.accent=D.c;save();theme();render();break;
    case 'notif':if(!('Notification' in window))toast('Usa la exportación al Calendario');else Notification.requestPermission().then(p=>toast(p==='granted'?'Notificaciones activadas':'Permiso no concedido'));break;
    case 'ics':{const l=S.items.filter(x=>!x.done);l.length?download(L.ics(l),'recordatorios.ics','text/calendar'):toast('No hay nada pendiente')}break;
    case 'icsone':download(L.ics([fd]),'recordatorio.ics','text/calendar');break;
    case 'exp':download(JSON.stringify(S),'recuerdame-copia.json','application/json');break;
    case 'imp':$('#file').click();break;
    case 'wipe':if(confirm('¿Borrar todos los recordatorios?')){S.items=[];save();render()}break;
    case 'feed':{
      if(!window.CAL_FEED){toast('Falta activar el servidor del calendario (ver README)');break}
      if(!S.set.feed){const a=new Uint8Array(24);crypto.getRandomValues(a);S.set.feed=[...a].map(x=>(x%36).toString(36)).join('')}
      const tk=S.set.feed;
      Auth.feed(tk).then(()=>{save();render();location.href=Auth.feedUrl(tk).replace(/^https/,'webcal')}).catch(()=>{S.set.feed='';toast('No se pudo conectar')});break}
    case 'unfeed':Auth.unfeed(S.set.feed).then(()=>{S.set.feed='';save();render();toast('Desconectado. Quita la agenda en Ajustes › Calendario › Cuentas')}).catch(()=>toast('No se pudo desconectar'));break;
    case 'logout':Auth.logout();break;
    case 'close':closeSheet();break;
    case 'save':saveForm();break;
    case 'delete':if(confirm('¿Eliminar este recordatorio?')){S.items=S.items.filter(x=>x!==fd);save();closeSheet();render()}break;
    case 'addsub':b.insertAdjacentHTML('beforebegin',sRow({t:'',d:false}));b.previousElementSibling.querySelector('input').focus();break;
    case 'sbt':b.classList.toggle('on');break;
    case 'sbx':b.closest('.sbr').remove();break;
    case 'wd':b.classList.toggle('on');break;
    case 'adone':complete(cur);closeAlert();break;
    case 'snz':cur.snooze=Date.now()+ +D.m*6e4;save();closeAlert();break;
  }
});
document.addEventListener('input',e=>{
  const t=e.target;
  if(t.id==='nl'){const v=t.value.trim();$('#pv').innerHTML=v?(p=>`<span>🗓 ${fmtD(p.due)}</span>${p.rep!=='none'?`<span>↻ ${L.repText(p)}</span>`:''}<span>${esc(p.title||'…')}</span>`)(L.parse(v)):''}
  else if(t.id==='sq'){q=t.value;$('#tl').innerHTML=listTodos()}
  else if(t.id==='accIn'){S.set.accent=t.value;save();theme()}
});
document.addEventListener('change',e=>{
  const t=e.target;
  if(t.id==='fR')vis();
  else if(t.id==='sSound'){S.set.sound=t.checked;save()}
  else if(t.id==='sAdv'){S.set.adv=+t.value;save()}
  else if(t.id==='sCal'){S.set.cal=t.checked;save()}
  else if(t.id==='file'&&t.files[0]){
    t.files[0].text().then(x=>{try{const j=JSON.parse(x),l=Array.isArray(j)?j:j.items;if(!Array.isArray(l))throw 0;
      S.items=l.map(i=>mk(i));if(j.set)Object.assign(S.set,j.set);save();theme();render();toast('Copia restaurada')}catch(_){toast('Archivo no válido')}});t.value='';
  }
});
document.addEventListener('submit',e=>{
  if(e.target.id!=='qf')return;e.preventDefault();
  const v=$('#nl').value.trim();if(!v)return;
  const p=L.parse(v);if(!p.title){toast('Escribe qué quieres recordar');return}
  const it=mk({title:p.title,due:p.due,rep:p.rep,n:p.n,unit:p.unit,days:p.days});S.items.push(it);
  save();render();if(S.set.cal)download(L.ics([it]),'recordatorio.ics','text/calendar');toast('Añadido para '+fmtD(p.due).toLowerCase());
});
document.addEventListener('visibilitychange',()=>{if(!document.hidden){check();if(!$('#sheet').classList.contains('open')&&!(document.activeElement&&/INPUT|TEXTAREA/.test(document.activeElement.tagName)))render()}});

window.App={
  start(id){load(id);view='hoy';alertQ=[];cur=null;theme();render();check();if(!App.t)App.t=setInterval(check,15000)},
  remote(d){if(d&&d.updated>S.updated){S.items=d.items||[];Object.assign(S.set,d.set);S.updated=d.updated;save(true);theme();render()}},
  stop(){S=DEF();KEY='';alertQ=[];cur=null;$('#sheet').classList.remove('open');$('#alert').classList.remove('open');theme();render()},
  get state(){return S}
};
theme();
if('serviceWorker' in navigator&&/^https?:/.test(location.protocol))navigator.serviceWorker.register('sw.js').catch(()=>{});
})();
