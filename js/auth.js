/* Cuentas: nube (Firebase Auth + Firestore) con copia local, o cuentas locales si no hay Firebase */
const Auth=(()=>{
const cfg=window.FIREBASE_CONFIG,cloud=!!(cfg&&cfg.apiKey&&cfg.projectId);
const $=s=>document.querySelector(s),el=$('#authv'),DOM='@usuarios.recuerdame.app';
let au,db,uid=null,name='',unsub=null,tm=null,reg=false;
const norm=u=>{u=u.trim().toLowerCase();return u.includes('@')?u:u.replace(/[^a-z0-9._-]/g,'')+DOM};
const shown=e=>e.endsWith(DOM)?e.slice(0,-DOM.length):e;
const ERR={'auth/invalid-credential':'Usuario o contraseña incorrectos.','auth/user-not-found':'Usuario o contraseña incorrectos.','auth/wrong-password':'Usuario o contraseña incorrectos.','auth/email-already-in-use':'Ese usuario ya existe.','auth/weak-password':'La contraseña necesita al menos 6 caracteres.','auth/invalid-email':'Usuario o correo no válido.','auth/network-request-failed':'Sin conexión. Inténtalo de nuevo.','auth/too-many-requests':'Demasiados intentos. Espera un momento.'};
const msg=t=>{const m=$('#amsg');if(m)m.textContent=t||''};

function ui(){
  el.innerHTML=`<div class="auth"><div class="ico">🔔</div><h1>Recuérdame</h1>
  <p class="sub" style="text-transform:none">${reg?'Crea tu cuenta':'Inicia sesión para ver tus recordatorios'}</p>
  <form id="af"><input id="au" placeholder="${cloud?'Usuario o correo':'Usuario'}" autocapitalize="none" autocorrect="off" autocomplete="username" required>
  <input id="ap" type="password" placeholder="Contraseña (mínimo 6)" autocomplete="${reg?'new-password':'current-password'}" required>
  <button class="b wide">${reg?'Crear cuenta':'Entrar'}</button></form>
  <p class="msg" id="amsg" role="alert"></p>
  <button class="lnk" id="amode">${reg?'Ya tengo cuenta':'Crear una cuenta'}</button>
  ${cloud&&!reg?'<button class="lnk" id="arst">Olvidé mi contraseña</button>':''}
  <small>${cloud?'☁️ Tus recordatorios se sincronizan en la nube y se guardan también en este dispositivo.':'📱 Modo local: las cuentas y los datos se guardan solo en este dispositivo.'}</small></div>`;
  el.classList.add('open');
}
function enter(id,n){
  uid=id;name=n;el.classList.remove('open');el.innerHTML='';
  App.start(id);
  if(cloud){
    try{localStorage.setItem('recuerdame.last',JSON.stringify({id,n}))}catch(e){}
    if(db)unsub=db.collection('users').doc(id).onSnapshot(s=>{
      if(s.metadata.hasPendingWrites)return;
      if(!s.exists){push(true);return}
      try{const r=JSON.parse(s.data().data),l=App.state.updated;if(r.updated>l)App.remote(r);else if(r.updated<l)push(true)}catch(e){}
    },()=>{});
  }
}
function leave(){uid=null;if(unsub){unsub();unsub=null}App.stop();reg=false;ui()}
function push(now){
  if(!cloud||!uid||!db)return;clearTimeout(tm);
  const go=()=>db.collection('users').doc(uid).set({data:JSON.stringify(App.state),updated:App.state.updated}).catch(()=>{});
  now?go():tm=setTimeout(go,700);
}

/* Cuentas locales (sin Firebase) */
const users=()=>{try{return JSON.parse(localStorage.getItem('recuerdame.users')||'{}')}catch(e){return{}}};
const hash=async(p,s)=>{if(!(window.crypto&&crypto.subtle))throw{message:'Abre la app desde una dirección https.'};
  return [...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s+':'+p)))].map(b=>b.toString(16).padStart(2,'0')).join('')};
async function localSign(u,p,create){
  const k=u.trim().toLowerCase().replace(/[^a-z0-9._-]/g,'');
  if(!k)throw{message:'Usuario no válido.'};
  const all=users();
  if(create){
    if(all[k])throw{code:'auth/email-already-in-use'};
    if(p.length<6)throw{code:'auth/weak-password'};
    const s=[...crypto.getRandomValues(new Uint32Array(2))].join('');
    all[k]={s,h:await hash(p,s)};localStorage.setItem('recuerdame.users',JSON.stringify(all));
  }else{const a=all[k];if(!a||a.h!==await hash(p,a.s))throw{code:'auth/invalid-credential'}}
  localStorage.setItem('recuerdame.session',k);enter('local-'+k,k);
}

document.addEventListener('submit',async e=>{
  if(e.target.id!=='af')return;e.preventDefault();msg('');
  const u=$('#au').value,p=$('#ap').value;
  try{
    if(cloud){if(!au)throw{code:'auth/network-request-failed'};await(reg?au.createUserWithEmailAndPassword(norm(u),p):au.signInWithEmailAndPassword(norm(u),p))}
    else await localSign(u,p,reg);
  }catch(x){msg(ERR[x.code]||x.message||'No se pudo completar.')}
});
document.addEventListener('click',e=>{
  if(e.target.id==='amode'){reg=!reg;ui()}
  if(e.target.id==='arst'){const u=$('#au').value.trim();
    if(!u.includes('@')){msg('Escribe tu correo para enviarte el enlace.');return}
    au.sendPasswordResetEmail(u).then(()=>msg('Te hemos enviado un correo para restablecerla.')).catch(x=>msg(ERR[x.code]||'No se pudo enviar.'))}
});

function loadSDK(){
  const b='https://www.gstatic.com/firebasejs/10.12.2/firebase-';
  return ['app','auth','firestore'].reduce((p,n)=>p.then(()=>new Promise((ok,ko)=>{const s=document.createElement('script');s.src=b+n+'-compat.js';s.onload=ok;s.onerror=ko;document.head.appendChild(s)})),Promise.resolve());
}
function init(){
  if(!cloud){const s=localStorage.getItem('recuerdame.session');s&&users()[s]?enter('local-'+s,s):ui();return}
  loadSDK().then(()=>{
    firebase.initializeApp(cfg);au=firebase.auth();db=firebase.firestore();
    au.onAuthStateChanged(u=>u?enter(u.uid,shown(u.email||'')):leave());
  }).catch(()=>{
    let l=null;try{l=JSON.parse(localStorage.getItem('recuerdame.last')||'null')}catch(e){}
    if(l)enter(l.id,l.n);else{ui();msg('Sin conexión. Conéctate para entrar por primera vez.')}
  });
}
function logout(){
  if(cloud){push(true);const id=uid;try{localStorage.removeItem('recuerdame.last');localStorage.removeItem('recuerdame.v3.'+id)}catch(e){}
    au?au.signOut():leave()}
  else{localStorage.removeItem('recuerdame.session');leave()}
}
init();
const feedUrl=t=>`https://europe-west1-${cfg.projectId}.cloudfunctions.net/cal/${t}.ics`;
return {push,logout,name:()=>name,mode:()=>cloud?'cloud':'local',
  feed:t=>db.collection('feeds').doc(t).set({uid}),unfeed:t=>db.collection('feeds').doc(t).delete(),feedUrl};
})();
